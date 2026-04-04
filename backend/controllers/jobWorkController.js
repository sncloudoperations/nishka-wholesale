const prisma = require('../utils/prismaClient');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');
const FinancePostingEngine = require('../utils/financePostingEngine');

/**
 * Job Work Issue Controller
 * 
 * Manages issuance of metal/stock to workers/suppliers for job work.
 * Supports "Rate Fixing" toggle to control stock impact.
 */

exports.createJobWorkIssue = async (req, res) => {
    const { 
        supplierId, 
        processTypeId, 
        issueDate, 
        items, 
        rateFixing, 
        remarks, 
        transactionMode,
        deliveredBy,
        vehicleNumber,
        branchId: bodyBranchId 
    } = req.body;
    
    const user = req.user;
    let branchId;
    
    if (user?.role === 'admin') {
        if (!bodyBranchId) return res.status(400).json({ error: 'Branch is required for Admin' });
        branchId = parseInt(bodyBranchId);
    } else {
        branchId = user?.branchId;
    }

    if (!branchId) return res.status(400).json({ error: 'Branch is required' });
    if (!supplierId) return res.status(400).json({ error: 'Supplier is required' });
    if (!items || items.length === 0) return res.status(400).json({ error: 'At least one item is required' });

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Resolve Supplier and Branch
            const supplier = await tx.supplier.findUnique({ where: { id: parseInt(supplierId) } });
            if (!supplier) throw new Error('Supplier not found');

            // 2. Generate Issue Number
            const effectiveDate = issueDate ? new Date(issueDate) : new Date();
            const issueNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'JOB_WORK_ISSUE', effectiveDate);

            // 3. Process Items and Calculate Totals
            let totalAmount = 0;
            const processedItems = items.map(item => {
                const grossWeight = parseFloat(item.grossWeight || 0);
                const stoneWeight = parseFloat(item.stoneWeight || 0);
                const netWeight = parseFloat(item.netWeight || 0);
                const touch = parseFloat(item.touch || 0);
                const pureWeight = parseFloat(item.pureWeight || (netWeight * touch) / 100);
                const metalRate = parseFloat(item.metalRate || 0);
                const gstPercent = parseFloat(item.gstPercent || 3);
                
                const taxableAmount = parseFloat((pureWeight * metalRate).toFixed(2));
                const gstAmount = parseFloat((taxableAmount * gstPercent / 100).toFixed(2));
                const itemTotalAmount = parseFloat((taxableAmount + gstAmount).toFixed(2));
                
                totalAmount += itemTotalAmount;

                return {
                    productId: parseInt(item.productId),
                    stockId: item.stockId ? parseInt(item.stockId) : null,
                    barcodeNo: item.barcodeNo || null,
                    grossWeight,
                    stoneWeight,
                    netWeight,
                    pureWeight,
                    touch,
                    metalRate,
                    gstPercent,
                    gstAmount,
                    totalAmount: itemTotalAmount
                };
            });

            // 4. Create Job Work Issue Record
            const jobWorkIssue = await tx.jobWorkIssue.create({
                data: {
                    issueNumber,
                    issueDate: effectiveDate,
                    supplierId: parseInt(supplierId),
                    processTypeId: processTypeId ? parseInt(processTypeId) : null,
                    totalAmount: parseFloat(totalAmount.toFixed(2)),
                    rateFixing: !!rateFixing,
                    remarks,
                    transactionMode,
                    deliveredBy,
                    vehicleNumber,
                    branchId,
                    status: 'PENDING',
                    items: {
                        create: processedItems
                    }
                }
            });

            // 5. Update Inventory (ONLY IF rateFixing is OFF)
            if (!rateFixing) {
                for (const item of processedItems) {
                    // Update Product Stock
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId, productId: item.productId } },
                        update: { quantity: { decrement: 1 } }, // Assuming issues are by piece, or adjust if quantity is provided
                        create: { branchId, productId: item.productId, quantity: -1 }
                    });

                    // If barcode is provided, we might want to mark it as issued
                    if (item.barcodeNo) {
                        await tx.barcodeMaster.updateMany({
                            where: { barcodeNo: item.barcodeNo, branchId },
                            data: { isActive: false } // Or a new status like 'ISSUED_TO_JOBWORK'
                        });
                    }
                }
            }

            // 6. Accounting Posting
            // Resolve Party Ledger (Supplier)
            const supplierLedger = await FinancePostingEngine.resolvePartyLedger(tx, supplier.name, 'Sundry Creditors');
            
            // Resolve Control/Revenue Ledger
            // For Job Work Issue, we'll try to find JOB_WORK_ISSUE role in mappings
            let controlLedger;
            try {
                controlLedger = await FinancePostingEngine.resolveLedger(tx, 'JOB_WORK_ISSUE', 'CONTROL_ACCOUNT');
            } catch (e) {
                // Fallback to a default name
                controlLedger = await FinancePostingEngine.resolvePartyLedger(tx, 'Job Work Control Account', 'Direct Expenses');
            }

            // Mapping weight fields to entries
            const totalWeights = processedItems.reduce((acc, item) => {
                acc.gross += item.grossWeight;
                acc.stone += item.stoneWeight;
                acc.net += item.netWeight;
                acc.pure += item.pureWeight;
                return acc;
            }, { gross: 0, stone: 0, net: 0, pure: 0 });

            const voucherEntries = [
                {
                    ledgerId: supplierLedger.id,
                    side: 'DEBIT', // We issued to them, they are now "invested" with our gold
                    amount: totalAmount,
                    description: `Job Work Issue #${issueNumber} to ${supplier.name}`,
                    // Only include weights if NOT rate fixing
                    ...(!rateFixing ? {
                        grossWeight: totalWeights.gross,
                        stoneWeight: totalWeights.stone,
                        netWeight: totalWeights.net,
                        pureWeight: totalWeights.pure,
                        touch: processedItems.length === 1 ? processedItems[0].touch : null
                    } : {})
                },
                {
                    ledgerId: controlLedger.id,
                    side: 'CREDIT',
                    amount: totalAmount,
                    description: `Job Work Issue #${issueNumber}`,
                    // Only include weights if NOT rate fixing
                    ...(!rateFixing ? {
                        grossWeight: totalWeights.gross,
                        stoneWeight: totalWeights.stone,
                        netWeight: totalWeights.net,
                        pureWeight: totalWeights.pure,
                        touch: processedItems.length === 1 ? processedItems[0].touch : null
                    } : {})
                }
            ];

            const voucher = await VoucherPostingService.postVoucher(tx, {
                type: 'JOURNAL', // Or 'JOB_WORK' if defined
                date: effectiveDate,
                narration: remarks || `Job Work Issue #${issueNumber} to ${supplier.name}`,
                reference: issueNumber,
                branchId,
                userId: user.id
            }, voucherEntries);

            // Link Voucher to Issue
            await tx.jobWorkIssue.update({
                where: { id: jobWorkIssue.id },
                data: { voucherId: voucher.id }
            });

            return {
                ...jobWorkIssue,
                voucherNumber: voucher.voucherNumber
            };
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Job Work Issue creation failed:', error.message);
        res.status(500).json({ error: error.message });
    }
};

exports.getJobWorkIssues = async (req, res) => {
    const { branchId } = req.query;
    const user = req.user;

    try {
        const where = {};
        if (user.role !== 'admin' && user.branchType !== 'HEAD_OFFICE') {
            where.branchId = user.branchId;
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        const issues = await prisma.jobWorkIssue.findMany({
            where,
            include: {
                supplier: true,
                processType: true,
                branch: true,
                voucher: true,
                items: {
                    include: {
                        product: true
                    }
                }
            },
            orderBy: { issueDate: 'desc' }
        });

        res.json(issues);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getJobWorkIssueById = async (req, res) => {
    const { id } = req.params;
    try {
        const issue = await prisma.jobWorkIssue.findUnique({
            where: { id: parseInt(id) },
            include: {
                supplier: true,
                processType: true,
                branch: true,
                voucher: true,
                items: {
                    include: {
                        product: true
                    }
                }
            }
        });
        if (!issue) return res.status(404).json({ error: 'Issue not found' });
        res.json(issue);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
