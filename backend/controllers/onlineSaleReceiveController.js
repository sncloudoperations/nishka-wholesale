const prisma = require('../utils/prismaClient');
const sequenceUtils = require('../utils/sequenceUtils');
const { postTransaction } = require('../services/dynamicPostingService');

// Helper to record history
const recordBarcodeHistory = async (tx, barcodeId, action, details, userId) => {
    try {
        await tx.barcodeHistory.create({
            data: {
                barcodeId,
                action,
                details,
                userId,
                date: new Date()
            }
        });
    } catch (err) {
        console.error('Error recording barcode history:', err);
    }
};

// ─── POST: Create Online Sale Receive (DRAFT) ──────────────────────────
exports.createOnlineReceive = async (req, res) => {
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
                finalReceiptNo = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'ONLINE_SALE_RECEIVE', new Date());
            }

            // 2. Calculate Header Totals
            const totalGrossWt = items.reduce((acc, item) => acc + (parseFloat(item.grossWeight) || 0), 0);
            const totalStoneWt = items.reduce((acc, item) => acc + (parseFloat(item.stoneWeight) || 0), 0);
            const totalNetWt = totalGrossWt - totalStoneWt;
            const totalValue = items.reduce((acc, item) => acc + (parseFloat(item.totalCost) || 0), 0);

            // 3. Create Header
            const receipt = await tx.onlineSaleReceive.create({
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
        console.error('Online Sale Receive Error:', error);
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: History ───────────────────────────────────────────────
exports.getOnlineReceiveHistory = async (req, res) => {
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

        const receipts = await prisma.onlineSaleReceive.findMany({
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

// ─── GET: Incoming Transfers ─────────────────────────────────────
exports.getIncomingTransfers = async (req, res) => {
    console.log(`[DEBUG_TRACE] getIncomingTransfers hit at ${new Date().toISOString()}`);
    
    // 1. Defensive check for req.user
    if (!req.user) {
        console.error('[OnlineSaleReceive] Missing req.user in getIncomingTransfers');
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const userBranchId = req.user.branchId;
    const isAdmin = req.user.role === 'admin';

    // If not admin and no branch assigned, block access
    if (!isAdmin && !userBranchId) {
        console.warn(`[OnlineSaleReceive] Access denied for user ${req.user.username}: No branch assigned and not admin`);
        return res.status(403).json({ success: false, message: 'User branch not assigned' });
    }

    try {
        console.log(`[OnlineSaleReceive] Fetching incoming transfers for user: ${req.user.username}, Role: ${req.user.role}, Branch: ${userBranchId || 'ALL (Admin)'}`);
        
        const where = {
            status: { in: ['DISPATCHED', 'READY', 'SENT'] },
            visibleInReceive: true,
            isReceived: false,
            // Either no receipt exists, or it exists but is not yet approved
            OR: [
                { onlineReceive: { is: null } },
                { onlineReceive: { status: { not: 'APPROVED' } } }
            ]
        };

        // Apply branch filter only if user is NOT admin or if admin HAS a branch assigned
        if (userBranchId) {
            where.toBranchId = parseInt(userBranchId);
        } else if (!isAdmin) {
             // Redundant check but safe
             return res.status(403).json({ success: false, message: 'User branch not assigned' });
        }

        console.log('[OnlineSaleReceive] Executing findMany with filter:', JSON.stringify(where, null, 2));

        const transfers = await prisma.onlineSale.findMany({
            where,
            include: {
                fromBranch: { select: { name: true } },
                onlineReceive: { select: { id: true, status: true } },
                _count: { select: { items: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        
        console.log(`[OnlineSaleReceive] Successfully found ${transfers.length} incoming transfers`);
        res.json(transfers);
    } catch (error) {
        console.error('[OnlineSaleReceive] getIncomingTransfers CRITICAL ERROR:', error);
        res.status(500).json({ 
            success: false, 
            message: "Failed to fetch incoming transfers", 
            error: error.message 
        });
    }
};

// ─── POST: Start Verification Session ──────────────────────────
exports.startVerification = async (req, res) => {
    const { transferId } = req.params;
    const user = req.user;

    if (!transferId || isNaN(parseInt(transferId))) {
        return res.status(400).json({ error: 'Valid Transfer ID is required' });
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch original transfer and check for existing receipt
            const transfer = await tx.onlineSale.findUnique({
                where: { id: parseInt(transferId) },
                include: {
                    items: true,
                    onlineReceive: { include: { items: true } }
                }
            });

            if (!transfer) throw new Error('Transfer not found');
            if (transfer.status !== 'DISPATCHED') throw new Error('Transfer not in dispatched state');

            // 2. If a receipt already exists and it's not approved, return it
            if (transfer.onlineReceive) {
                if (transfer.onlineReceive.status === 'APPROVED') {
                    throw new Error('This transfer has already been received and approved');
                }
                console.log(`[OnlineSaleReceive] Resuming existing verification session: ${transfer.onlineReceive.receiptNo}`);
                return transfer.onlineReceive;
            }

            // 3. Bulk-fetch BarcodeMaster for enriched product data
            const barcodeIds = transfer.items.map(i => i.barcodeId).filter(Boolean);
            const barcodeMasters = barcodeIds.length > 0
                ? await tx.barcodeMaster.findMany({ 
                    where: { id: { in: barcodeIds } },
                    include: { product: true }
                  })
                : [];
            const bmMap = {};
            barcodeMasters.forEach(bm => { bmMap[bm.id] = bm; });

            // 4. Generate Receipt No
            const receiptNo = await sequenceUtils.getNextVoucherNumber(tx, user.branchId, 'ONLINE_SALE_RECEIVE', new Date());

            // 5. Create Receipt Header with enriched item data
            const receipt = await tx.onlineSaleReceive.create({
                data: {
                    receiptNo,
                    receiptDate: new Date(),
                    receiptType: 'TRANSFER',
                    branchId: transfer.toBranchId,
                    fromBranchId: transfer.fromBranchId,
                    originalTransferId: transfer.id,
                    receivedById: user.id,
                    status: 'PENDING',
                    totalGrossWt: transfer.totalGrossWt || 0,
                    totalStoneWt: transfer.totalStoneWt || 0,
                    totalNetWt: transfer.totalNetWt || 0,
                    totalValue: transfer.totalValue || 0,
                    items: {
                        create: transfer.items.map(item => {
                            const bm = item.barcodeId ? bmMap[item.barcodeId] : null;
                            return {
                                skuCode: item.barcodeNo,
                                barcodeId: item.barcodeId,
                                productId: item.productId,
                                modelName: item.modelName,
                                categoryName: item.categoryName,
                                productName: bm?.product?.name || item.productName || item.modelName || 'Unknown Product',
                                purity: item.purity || bm?.purity,
                                grossWeight: parseFloat(item.grossWeight || bm?.grossWeight || 0),
                                stoneWeight: parseFloat(item.stoneWeight || bm?.stoneWeight || 0),
                                netWeight: parseFloat(item.netWeight || bm?.netWeight || 0),
                                goldRate: parseFloat(bm?.goldRate || 0),
                                goldCost: parseFloat(item.metalCost || bm?.goldCost || 0),
                                stoneCost: parseFloat(item.stoneCost || bm?.stoneCost || 0),
                                makingCost: parseFloat(item.makingCost || bm?.makingCost || 0),
                                otherCharges: parseFloat(bm?.otherCharges || 0),
                                totalCost: parseFloat(item.totalCost || bm?.purchaseCost || 0),
                                salePrice: parseFloat(item.salePrice || bm?.salePrice || 0),
                                verificationStatus: 'PENDING'
                            };
                        })
                    }
                },
                include: { items: true }
            });

            return receipt;
        });

        res.json(result);
    } catch (error) {
        console.error('Start Verification Error:', error);
        res.status(500).json({ error: error.message });
    }
};


// ─── POST: Verify Barcode ───────────────────────────────────────
exports.verifyBarcode = async (req, res) => {
    const { id } = req.params; // Receipt ID
    const { barcode } = req.body;

    console.log(`[DEBUG_TRACE] verifyBarcode hit with ID: ${id}, Barcode: ${barcode}`);

    if (!id || id === 'undefined' || isNaN(parseInt(id))) {
        console.error(`[OnlineSaleReceive] Invalid Receipt ID in verifyBarcode: ${id}`);
        return res.status(400).json({ error: 'Valid Receipt ID is required' });
    }

    try {
        const item = await prisma.onlineSaleReceiveItem.findFirst({
            where: {
                receiptId: parseInt(id),
                skuCode: barcode
            }
        });

        if (!item) return res.status(404).json({ error: 'Item not found in this receipt' });
        if (item.verificationStatus === 'VERIFIED') return res.status(400).json({ error: 'Item already verified' });

        const updatedItem = await prisma.onlineSaleReceiveItem.update({
            where: { id: item.id },
            data: { verificationStatus: 'VERIFIED', purityVerified: true, weightVerified: true }
        });

        // Check if all items are verified
        const pendingCount = await prisma.onlineSaleReceiveItem.count({
            where: { receiptId: parseInt(id), verificationStatus: 'PENDING' }
        });

        if (pendingCount === 0) {
            await prisma.onlineSaleReceive.update({
                where: { id: parseInt(id) },
                data: { status: 'VERIFIED' }
            });
        } else {
            await prisma.onlineSaleReceive.update({
                where: { id: parseInt(id) },
                data: { status: 'PARTIALLY_VERIFIED' }
            });
        }

        res.json({ message: 'Item verified', item: updatedItem });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── POST: Reverse Barcode Verification ──────────────────────────
exports.reverseBarcode = async (req, res) => {
    const { id } = req.params; // Receipt ID
    const { barcode } = req.body;

    if (!id || id === 'undefined' || isNaN(parseInt(id))) {
        return res.status(400).json({ error: 'Valid Receipt ID is required' });
    }

    try {
        const item = await prisma.onlineSaleReceiveItem.findFirst({
            where: {
                receiptId: parseInt(id),
                skuCode: barcode
            }
        });

        if (!item) return res.status(404).json({ error: 'Item not found in this receipt' });

        const updatedItem = await prisma.onlineSaleReceiveItem.update({
            where: { id: item.id },
            data: { 
                verificationStatus: 'PENDING', 
                purityVerified: false, 
                weightVerified: false 
            }
        });

        // Always set status to PARTIALLY_VERIFIED when reversing a verified item
        await prisma.onlineSaleReceive.update({
            where: { id: parseInt(id) },
            data: { status: 'PARTIALLY_VERIFIED' }
        });

        res.json({ message: 'Barcode verification reversed', item: updatedItem });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── POST: Reset All Barcodes ───────────────────────────────────────
exports.resetAllBarcodes = async (req, res) => {
    const { id } = req.params; // Receipt ID

    if (!id || id === 'undefined' || isNaN(parseInt(id))) {
        return res.status(400).json({ error: 'Valid Receipt ID is required' });
    }

    try {
        await prisma.onlineSaleReceiveItem.updateMany({
            where: { receiptId: parseInt(id) },
            data: { 
                verificationStatus: 'PENDING', 
                purityVerified: false, 
                weightVerified: false 
            }
        });

        await prisma.onlineSaleReceive.update({
            where: { id: parseInt(id) },
            data: { status: 'PENDING' }
        });

        res.json({ message: 'All barcodes reset to pending' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Details ───────────────────────────────────────────────
exports.getOnlineReceiveDetails = async (req, res) => {
    const { id } = req.params;

    console.log(`[DEBUG_TRACE] getOnlineReceiveDetails hit with ID: ${id}`);

    if (!id || id === 'undefined' || isNaN(parseInt(id))) {
        console.error(`[OnlineSaleReceive] Invalid Receipt ID in getOnlineReceiveDetails: ${id}`);
        return res.status(400).json({ 
            success: false, 
            message: 'Valid Receipt ID is required',
            receivedId: id 
        });
    }

    try {
        const receipt = await prisma.onlineSaleReceive.findUnique({
            where: { id: parseInt(id) },
            include: {
                items: {
                    include: { 
                        stones: true,
                        product: { select: { name: true } }
                    }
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
exports.verifyOnlineReceive = async (req, res) => {
    const { id } = req.params;
    const { verifiedItems } = req.body;

    if (!id || isNaN(parseInt(id))) {
        return res.status(400).json({ error: 'Valid Receipt ID is required' });
    }

    try {
        await prisma.$transaction(async (tx) => {
            for (const item of verifiedItems) {
                await tx.onlineSaleReceiveItem.update({
                    where: { id: item.itemId },
                    data: {
                        weightVerified: item.weightVerified,
                        stoneVerified: item.stoneVerified,
                        hallmarkVerified: item.hallmarkVerified,
                    }
                });
            }

            await tx.onlineSaleReceive.update({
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
exports.approveOnlineReceive = async (req, res) => {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
        return res.status(400).json({ error: 'Valid Receipt ID is required' });
    }

    try {
        console.log(`[OnlineSaleReceive] Approval started for Receipt ID: ${id}`);
        const result = await prisma.$transaction(async (tx) => {
            const receipt = await tx.onlineSaleReceive.findUnique({
                where: { id: parseInt(id) },
                include: { items: { include: { stones: true } } }
            });

            if (!receipt) throw new Error('Receipt not found');
            if (receipt.status === 'APPROVED') throw new Error('Receipt already approved');

            // ─── VALIDATION: Ensure all items are verified ───
            const unverified = receipt.items.filter(i => i.verificationStatus !== 'VERIFIED');
            if (unverified.length > 0) {
                console.warn(`[OnlineSaleReceive] Approval blocked: ${unverified.length} items unverified`);
                throw new Error(`Cannot approve: ${unverified.length} items are still unverified. Please verify all barcodes first.`);
            }

            for (const item of receipt.items) {
                console.log(`[OnlineSaleReceive] Processing item: ${item.skuCode} (${receipt.receiptType})`);
                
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
                            designCode: item.skuCode,
                            purity: item.purity,
                            grossWeight: item.grossWeight,
                            stoneWeight: item.stoneWeight,
                            netWeight: item.netWeight,
                            purchaseCost: item.totalCost,
                            status: 'Approved',
                            isLocked: false,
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
                    await tx.onlineSaleReceiveItem.update({
                        where: { id: item.id },
                        data: { barcodeId: barcode.id }
                    });

                    // Log History
                    await recordBarcodeHistory(tx, barcode.id, 'Received', `Received via ${receipt.receiptType} Receipt: ${receipt.receiptNo}`, receipt.receivedById);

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
                    const barcode = await tx.barcodeMaster.findFirst({
                        where: { barcodeNo: item.skuCode }
                    });

                    if (!barcode) throw new Error(`SKU ${item.skuCode} not found in master records`);

                    // 1. Move barcode to destination branch and set status Available
                    await tx.barcodeMaster.update({
                        where: { id: barcode.id },
                        data: {
                            branchId: receipt.branchId,
                            status: 'Approved',
                            isLocked: false
                        }
                    });

                    // Log History
                    await recordBarcodeHistory(tx, barcode.id, 'Received', `Received via Online Sale Receipt: ${receipt.receiptNo}`, receipt.receivedById);

                    // 2. Update ProductStock (CRITICAL FIX: Stock Balance Update)
                    if (item.productId) {
                        console.log(`[OnlineSaleReceive] Updating ProductStock for Product ID: ${item.productId}, Branch: ${receipt.branchId}`);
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

                    // 3. StockLedger Entry
                    await tx.stockLedger.create({
                        data: {
                            barcodeId: barcode.id,
                            barcodeNo: barcode.barcodeNo,
                            inwardWt: item.netWeight,
                            quantity: 1,
                            balanceWt: item.netWeight
                        }
                    });
                }
            }

            if (receipt.originalTransferId) {
                await tx.onlineSale.update({
                    where: { id: receipt.originalTransferId },
                    data: { 
                        status: 'RECEIVED', 
                        receivedById: receipt.receivedById, 
                        receivedAt: new Date(),
                        isReceived: true,
                        visibleInReceive: false
                    }
                });
            }

            // ─── ACCOUNTING: Dynamic Posting ───
            try {
                const totalAmount = receipt.items.reduce((s, i) => s + parseFloat(i.totalCost || 0), 0);
                await postTransaction(tx, 'ONLINE_SALE_RECEIPT', { ...receipt, totalAmount }, receipt.receivedById, `OSR-${receipt.receiptNo}`, `Online Sale Receipt: ${receipt.receiptNo}`);
            } catch (accErr) {
                console.error('[OnlineSaleReceive] Accounting posting failed (non-critical):', accErr);
            }

            return await tx.onlineSaleReceive.update({
                where: { id: parseInt(id) },
                data: { status: 'APPROVED' }
            });
        });

        res.json({ message: 'Online Sale Receipt approved and inventory updated', data: result });
    } catch (error) {
        console.error('Approval Error:', error);
        res.status(500).json({ error: error.message });
    }
};
