const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');

/**
 * Create Old Gold Sale
 * (Sale of old gold to refineries or other parties)
 */
exports.createOldGoldSale = async (req, res) => {
    const { supplierId, items, branchId: bodyBranchId, remarks, saleDate } = req.body;
    const user = req.user;

    let branchId = user?.role === 'admin' ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId) : user?.branchId;
    if (!branchId) return res.status(403).json({ error: 'Unauthorized: No branch assigned.' });

    if (!items || items.length === 0) return res.status(400).json({ error: 'At least one item required for Old Gold sale.' });

    try {
        const result = await prisma.$transaction(async (tx) => {
            // Fetch Branch Settings for Bill Date if not provided
            const branch = await tx.branch.findUnique({ where: { id: branchId } });
            const effectiveDate = saleDate ? new Date(saleDate) : (branch?.billDate || new Date());

            let totalPureWeight = 0;
            let totalAmount = 0;
            let totalNetWeight = 0;

            const processedItems = [];
            
            for (const item of items) {
                const nw = parseFloat(item.netWeight || 0);
                const touch = parseFloat(item.touch || 0);
                const pureWt = JewelleryValuationEngine.getPureWeight(nw, touch);
                const amount = parseFloat(item.amount || 0);

                totalPureWeight += parseFloat(pureWt);
                totalNetWeight += nw;
                totalAmount += amount;

                processedItems.push({
                    description: item.description,
                    grossWeight: parseFloat(item.grossWeight || 0),
                    stoneWeight: parseFloat(item.stoneWeight || 0),
                    netWeight: nw,
                    touch: touch,
                    pureWeight: pureWt,
                    rate: parseFloat(item.rate || 0),
                    amount: amount,
                    barcodeId: item.barcodeNo ? (await tx.barcodeMaster.findFirst({ where: { barcodeNo: item.barcodeNo, branchId } }))?.id : null,
                    categoryId: item.categoryId ? parseInt(item.categoryId) : null
                });

                // Update Stock & Barcode Status if it's a barcoded item
                if (item.barcodeNo) {
                    const barcode = await tx.barcodeMaster.findFirst({
                        where: { barcodeNo: item.barcodeNo, branchId }
                    });

                    if (barcode) {
                        await tx.barcodeMaster.update({
                            where: { id: barcode.id },
                            data: {
                                status: 'SOLD',
                                isLocked: false,
                                lockedById: null,
                                lockedAt: null
                            }
                        });

                        // Also update productStock (decrement quantity)
                        if (barcode.productId) {
                            await tx.productStock.update({
                                where: { branchId_productId: { branchId, productId: barcode.productId } },
                                data: { quantity: { decrement: 1 } }
                            });
                        }
                    }
                }
            }

            // 1. Create Old Gold Sale Record
            const invoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'OLDGOLD_SALE', effectiveDate);
            const oldGoldSale = await tx.oldGoldSale.create({
                data: {
                    invoiceNumber,
                    supplierId: supplierId ? parseInt(supplierId) : null,
                    saleDate: effectiveDate,
                    totalAmount,
                    totalPureWeight,
                    remarks,
                    branchId,
                    items: { create: processedItems }
                },
                include: { supplier: true }
            });

            // 2. FINANCIAL POSTING
            const entries = [];
            const ref = oldGoldSale.invoiceNumber;

            // Debit: Supplier / Cash (Receiving money or increasing debt)
            const partyLedger = await FinancePostingEngine.resolvePartyLedger(tx, oldGoldSale.supplier?.name || 'Cash', oldGoldSale.supplier ? 'Sundry Creditors' : 'Cash-in-Hand');
            entries.push({ ledgerId: partyLedger.id, side: 'DEBIT', amount: totalAmount, description: `Old Gold Sale #${ref}` });

            // Credit: Old Gold Sale Account (Revenue/Income)
            const ogSaleLedger = await FinancePostingEngine.resolveLedger(tx, 'OLDGOLD_SALE', 'MAIN_ACCOUNT').catch(() =>
                FinancePostingEngine.resolvePartyLedger(tx, 'Old Gold Sale Account', 'Sales Accounts')
            );
            entries.push({ ledgerId: ogSaleLedger.id, side: 'CREDIT', amount: totalAmount, description: `Old Gold Sale Revenue #${ref}` });

            // Atomic Voucher
            await VoucherPostingService.postVoucher(tx, {
                type: 'OLDGOLD_SALE', date: effectiveDate, reference: ref, branchId, userId: user.id
            }, entries);

            return oldGoldSale;
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Old Gold Sale Failed:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get all Old Gold Sales
 */
exports.getOldGoldSales = async (req, res) => {
    const { branchId, startDate, endDate } = req.query;
    const user = req.user;

    try {
        const where = {};
        if (user.role === 'admin') {
            if (branchId && branchId !== 'all') where.branchId = parseInt(branchId);
        } else {
            where.branchId = user.branchId;
        }

        if (startDate || endDate) {
            where.saleDate = {};
            if (startDate) where.saleDate.gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                where.saleDate.lte = end;
            }
        }

        const sales = await prisma.oldGoldSale.findMany({
            where,
            include: { supplier: true, items: { include: { category: true } } },
            orderBy: { saleDate: 'desc' }
        });
        res.json(sales);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get single Old Gold Sale
 */
exports.getOldGoldSale = async (req, res) => {
    const { id } = req.params;
    try {
        const sale = await prisma.oldGoldSale.findUnique({
            where: { id: parseInt(id) },
            include: { supplier: true, items: { include: { category: true } }, branch: true }
        });
        if (!sale) return res.status(404).json({ error: 'Old Gold Sale not found' });
        res.json(sale);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
