const prisma = require('../utils/prismaClient');
const sequenceUtils = require('../utils/sequenceUtils');

// ─── POST: Create Stock Receipt (DRAFT) ──────────────────────────
exports.createReceipt = async (req, res) => {
    const {
        receiptNo,
        receiptDate,
        receiptType,
        supplierId,
        branchId,
        fromBranchId,
        jobCardId,
        invoiceNo,
        invoiceDate,
        remarks,
        items
    } = req.body;
    const user = req.user;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Generate Receipt No if not provided
            let finalReceiptNo = receiptNo;
            if (!finalReceiptNo) {
                finalReceiptNo = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'STOCK_RECEIPT', new Date());
            }

            // 2. Calculate Header Totals
            const totalGrossWt = items.reduce((acc, item) => acc + (parseFloat(item.grossWeight) || 0), 0);
            const totalStoneWt = items.reduce((acc, item) => acc + (parseFloat(item.stoneWeight) || 0), 0);
            const totalNetWt = totalGrossWt - totalStoneWt;
            const totalValue = items.reduce((acc, item) => acc + (parseFloat(item.totalCost) || 0), 0);

            // 3. Create Header
            const receipt = await tx.stockReceipt.create({
                data: {
                    receiptNo: finalReceiptNo,
                    receiptDate: receiptDate ? new Date(receiptDate) : new Date(),
                    receiptType: receiptType || 'PURCHASE',
                    supplierId: supplierId ? parseInt(supplierId) : null,
                    branchId: parseInt(branchId),
                    fromBranchId: fromBranchId ? parseInt(fromBranchId) : null,
                    jobCardId: jobCardId ? parseInt(jobCardId) : null,
                    invoiceNo,
                    invoiceDate: invoiceDate ? new Date(invoiceDate) : null,
                    receivedById: user.id,
                    remarks,
                    status: 'DRAFT',
                    totalGrossWt,
                    totalStoneWt,
                    totalNetWt,
                    totalValue,
                    items: {
                        create: items.map(item => ({
                            skuCode: item.skuCode,
                            productId: item.productId ? parseInt(item.productId) : null,
                            modelId: item.modelId ? parseInt(item.modelId) : null,
                            modelName: item.modelName,
                            categoryName: item.categoryName,
                            purity: item.purity,
                            grossWeight: item.grossWeight,
                            stoneWeight: item.stoneWeight || 0,
                            netWeight: (parseFloat(item.grossWeight) - parseFloat(item.stoneWeight || 0)).toFixed(3),
                            makingCharge: item.makingCharge || 0,
                            goldRate: item.goldRate || 0,
                            goldCost: item.goldCost || 0,
                            stoneCost: item.stoneCost || 0,
                            makingCost: item.makingCost || 0,
                            otherCharges: item.otherCharges || 0,
                            totalCost: item.totalCost || 0,
                            salePrice: item.salePrice || 0,
                            stones: {
                                create: (item.stones || []).map(s => ({
                                    stoneType: s.stoneType,
                                    pieces: parseInt(s.pieces) || 0,
                                    weight: parseFloat(s.weight) || 0,
                                    rate: parseFloat(s.rate) || 0,
                                    amount: parseFloat(s.amount) || 0,
                                }))
                            }
                        }))
                    }
                },
                include: { items: { include: { stones: true } } }
            });

            return receipt;
        });

        res.json(result);
    } catch (error) {
        console.error('Stock Receipt Error:', error);
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: History ───────────────────────────────────────────────
exports.getHistory = async (req, res) => {
    const { branchId, status, fromDate, toDate, type } = req.query;

    try {
        const where = {
            ...(branchId ? { branchId: parseInt(branchId) } : {}),
            ...(status ? { status } : {}),
            ...(type ? { receiptType: type } : {}),
            ...(fromDate || toDate ? {
                receiptDate: {
                    ...(fromDate ? { gte: new Date(fromDate) } : {}),
                    ...(toDate ? { lte: new Date(toDate) } : {})
                }
            } : {})
        };

        const receipts = await prisma.stockReceipt.findMany({
            where,
            include: {
                branch: { select: { name: true } },
                supplier: { select: { name: true } },
                receivedBy: { select: { name: true } },
                _count: { select: { items: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(receipts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Details ───────────────────────────────────────────────
exports.getReceiptDetails = async (req, res) => {
    const { id } = req.params;

    try {
        const receipt = await prisma.stockReceipt.findUnique({
            where: { id: parseInt(id) },
            include: {
                items: {
                    include: { stones: true }
                },
                branch: true,
                fromBranch: true,
                supplier: true,
                receivedBy: true
            }
        });

        if (!receipt) return res.status(404).json({ error: 'Receipt not found' });
        res.json(receipt);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── PUT: Verify Items (QC Check) ───────────────────────────────
exports.verifyReceipt = async (req, res) => {
    const { id } = req.params;
    const { verifiedItems } = req.body; // Array of { itemId, weightVerified, stoneVerified, hallmarkVerified }

    try {
        await prisma.$transaction(async (tx) => {
            for (const item of verifiedItems) {
                await tx.stockReceiptItem.update({
                    where: { id: item.itemId },
                    data: {
                        weightVerified: item.weightVerified,
                        stoneVerified: item.stoneVerified,
                        hallmarkVerified: item.hallmarkVerified,
                    }
                });
            }

            await tx.stockReceipt.update({
                where: { id: parseInt(id) },
                data: { status: 'VERIFIED' }
            });
        });

        res.json({ message: 'Receipt verified successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── POST: Approve Receipt (Inventory Update) ────────────────────
exports.approveReceipt = async (req, res) => {
    const { id } = req.params;

    try {
        const result = await prisma.$transaction(async (tx) => {
            const receipt = await tx.stockReceipt.findUnique({
                where: { id: parseInt(id) },
                include: { items: { include: { stones: true } } }
            });

            if (!receipt) throw new Error('Receipt not found');
            if (receipt.status === 'APPROVED') throw new Error('Receipt already approved');

            for (const item of receipt.items) {
                if (receipt.receiptType === 'PURCHASE' || receipt.receiptType === 'MANUFACTURING') {
                    // 1. Check if SKU already exists in BarcodeMaster
                    const existing = await tx.barcodeMaster.findFirst({
                        where: { barcodeNo: item.skuCode, branchId: receipt.branchId }
                    });
                    if (existing) throw new Error(`SKU ${item.skuCode} already exists in this branch`);

                    // 2. Create BarcodeMaster
                    const barcode = await tx.barcodeMaster.create({
                        data: {
                            barcodeNo: item.skuCode,
                            branchId: receipt.branchId,
                            productId: item.productId,
                            designId: item.modelId,
                            designCode: item.skuCode, // Often same as SKU if custom
                            purity: item.purity,
                            grossWeight: item.grossWeight,
                            stoneWeight: item.stoneWeight,
                            netWeight: item.netWeight,
                            purchaseCost: item.totalCost,
                            status: 'Available',
                            createdById: receipt.receivedById,
                            stones: {
                                create: item.stones.map(s => ({
                                    stoneType: s.stoneType,
                                    pieces: s.pieces,
                                    weight: s.weight,
                                    rate: s.rate,
                                    amount: s.amount
                                }))
                            }
                        }
                    });

                    // 3. Update Item with barcode link
                    await tx.stockReceiptItem.update({
                        where: { id: item.id },
                        data: { barcodeId: barcode.id }
                    });

                    // 4. Update ProductStock
                    if (item.productId) {
                        const stock = await tx.productStock.findFirst({
                            where: { productId: item.productId, branchId: receipt.branchId }
                        });

                        if (stock) {
                            await tx.productStock.update({
                                where: { id: stock.id },
                                data: {
                                    quantity: { increment: 1 },
                                    grossWeight: { increment: item.grossWeight },
                                    netWeight: { increment: item.netWeight }
                                }
                            });
                        } else {
                            await tx.productStock.create({
                                data: {
                                    productId: item.productId,
                                    branchId: receipt.branchId,
                                    quantity: 1,
                                    grossWeight: item.grossWeight,
                                    netWeight: item.netWeight
                                }
                            });
                        }
                    }

                    // 5. StockLedger Entry
                    await tx.stockLedger.create({
                        data: {
                            barcodeId: barcode.id,
                            barcodeNo: barcode.barcodeNo,
                            inwardWt: item.netWeight,
                            quantity: 1,
                            balanceWt: item.netWeight
                        }
                    });

                } else if (receipt.receiptType === 'TRANSFER') {
                    // Handle Transfer Receipt (Items already exist in BarcodeMaster)
                    const barcode = await tx.barcodeMaster.findFirst({
                        where: { barcodeNo: item.skuCode }
                    });

                    if (!barcode) throw new Error(`SKU ${item.skuCode} not found in master records`);

                    // Update Barcode location and status
                    await tx.barcodeMaster.update({
                        where: { id: barcode.id },
                        data: {
                            branchId: receipt.branchId,
                            status: 'Available'
                        }
                    });

                    // StockLedger Entry
                    await tx.stockLedger.create({
                        data: {
                            barcodeId: barcode.id,
                            barcodeNo: barcode.barcodeNo,
                            inwardWt: item.netWeight,
                            quantity: 1,
                            balanceWt: item.netWeight
                        }
                    });

                    // Note: StockTransfer record status should also be updated if linked, 
                    // but for now we follow the general Receipt approval.
                }
            }

            // Finalize Receipt Status
            return await tx.stockReceipt.update({
                where: { id: parseInt(id) },
                data: { status: 'APPROVED' }
            });
        });

        res.json({ message: 'Receipt approved and inventory updated', data: result });
    } catch (error) {
        console.error('Approval Error:', error);
        res.status(500).json({ error: error.message });
    }
};
