const prisma = require('../utils/prismaClient');
const { getIO } = require('../utils/socket');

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
        // We don't throw here to avoid failing the main transaction for a log error
        // unless it's a critical audit requirement. In this case, we just log it.
    }
};

// Get barcodable lines for a purchase
exports.getBarcodablePurchaseLines = async (req, res) => {
    const { purchaseId } = req.params;
    const { type } = req.query; // Optional type hint

    try {
        let purchase = null;
        let isRetail = false;

        // 1. Try Wholesale if no type or type is wholesale
        if (!type || type === 'wholesale') {
            purchase = await prisma.purchase.findUnique({
                where: { id: parseInt(purchaseId) },
                include: {
                    supplier: true,
                    items: {
                        include: {
                            product: { include: { category: true } },
                            lockedBy: { select: { id: true, name: true, username: true } },
                            stones: { include: { stone: true } },
                            platinum: true
                        },
                        orderBy: { id: 'asc' }
                    }
                }
            });
        }

        // 2. Try Retail if not found and allowed
        if (!purchase && (!type || type === 'retail')) {
            purchase = await prisma.retailPurchase.findUnique({
                where: { id: parseInt(purchaseId) },
                include: {
                    supplier: true,
                    items: {
                        include: {
                            product: { include: { category: true } },
                            lockedBy: { select: { id: true, name: true, username: true } },
                            stones: { include: { stone: true } },
                            platinum: true
                        },
                        orderBy: { id: 'asc' }
                    }
                }
            });
            if (purchase) isRetail = true;
        }

        if (!purchase) {
            return res.status(404).json({ error: 'Purchase not found' });
        }

        // Filter lines where product is barcoded
        const barcodableLines = await Promise.all(purchase.items
            // .filter(item => item.product && item.product.hasBarcode) // Removed restriction to allow any item
            .map(async item => {
                // Fetch all stones used in existing barcodes for this line item
                const usedStones = await prisma.barcodeStone.findMany({
                    where: {
                        barcode: {
                            ...(isRetail ? { retailPurchaseItemId: item.id } : { purchaseItemId: item.id })
                        }
                    },
                    select: {
                        stoneId: true,
                        pieces: true,
                        weight: true
                    }
                });

                // Aggregate usage by stoneId
                const usageMap = usedStones.reduce((acc, s) => {
                    const id = s.stoneId;
                    if (!acc[id]) acc[id] = { pieces: 0, weight: 0 };
                    acc[id].pieces += s.pieces || 0;
                    acc[id].weight += parseFloat(s.weight) || 0;
                    return acc;
                }, {});

                // Attach balance info to each stone in the line
                const stonesWithBalance = item.stones.map(s => {
                    const used = usageMap[s.stoneId] || { pieces: 0, weight: 0 };
                    return {
                        ...s,
                        balancePieces: Math.max(0, (s.pieces || 0) - used.pieces),
                        balanceWeight: Math.max(0, parseFloat(s.weight || 0) - used.weight)
                    };
                });

                return {
                    ...item,
                    balanceQty: item.quantity - item.barcodedQty,
                    balanceGrossWeight: parseFloat(item.grossWeight || 0) - parseFloat(item.barcodedGrossWeight || 0),
                    balanceStoneWeight: parseFloat(item.stoneWeight || 0) - parseFloat(item.barcodedStoneWeight || 0),
                    balanceNetWeight: parseFloat(item.netWeight || 0) - parseFloat(item.barcodedWeight || 0),
                    productName: item.product.name,
                    hasBarcode: item.product.hasBarcode,
                    unitQuantity: item.product.unitQuantity,
                    category: item.product.category?.name || 'Uncategorized',
                    categoryId: item.product.category?.id,
                    labelTemplateId: item.product.category?.labelTemplateId,
                    purity: item.product.purity || '-',
                    baseTouch: item.baseTouch,
                    enteredTouch: item.purity,
                    lockedBy: item.lockedBy,
                    stones: stonesWithBalance,
                    metalAmount: parseFloat(item.unitCost || 0) * parseFloat(item.netWeight || 0),
                    makingCharges: parseFloat(item.makingCharges || 0),
                    stoneValue: parseFloat(item.stoneValue || 0),
                    otherCharges: parseFloat(item.otherCharges || 0),
                    taxableAmount: parseFloat(item.totalCost || 0)
                };
            }));

        res.json({
            purchaseNumber: purchase.invoiceNumber || purchase.voucher?.voucherNumber,
            supplierName: purchase.supplier?.name,
            totalQty: purchase.items.reduce((sum, item) => sum + item.quantity, 0),
            purchaseType: isRetail ? 'retail' : 'wholesale',
            lines: barcodableLines
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Generate unique barcode based on prefix
exports.getNextBarcodeNumber = async (req, res) => {
    const { prefix } = req.query; // T112, etc.

    try {
        // Basic running number logic: finding the highest number with this prefix
        const lastBarcode = await prisma.barcodeMaster.findFirst({
            where: {
                barcodeNo: {
                    startsWith: prefix || ''
                }
            },
            orderBy: {
                barcodeNo: 'desc'
            }
        });

        let nextNumber = 1;
        if (lastBarcode) {
            const currentNumberStr = lastBarcode.barcodeNo.replace(prefix || '', '');
            const currentNumber = parseInt(currentNumberStr);
            if (!isNaN(currentNumber)) {
                nextNumber = currentNumber + 1;
            }
        }

        const paddedNumber = nextNumber.toString().padStart(5, '0');
        res.json({ barcode: `${prefix || ''}${paddedNumber}` });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create Barcode Drafts
exports.createBarcodeDrafts = async (req, res) => {
    const { purchaseId, lineId, barcodes, purchaseType } = req.body;

    try {
        // 0. Check for duplicates within this branch
        let purchase;
        if (purchaseType === 'retail') {
            purchase = await prisma.retailPurchase.findUnique({ where: { id: parseInt(purchaseId) }, select: { branchId: true, invoiceNumber: true } });
        } else {
            purchase = await prisma.purchase.findUnique({ where: { id: parseInt(purchaseId) }, select: { branchId: true, invoiceNumber: true } });
        }
        
        if (!purchase) throw new Error('Purchase not found');

        const barcodeNumbers = barcodes.map(b => b.barcodeNo);
        const existingBarcodes = await prisma.barcodeMaster.findMany({
            where: {
                barcodeNo: { in: barcodeNumbers },
                branchId: purchase.branchId
            },
            select: { barcodeNo: true }
        });

        if (existingBarcodes.length > 0) {
            const duplicates = existingBarcodes.map(b => b.barcodeNo).join(', ');
            return res.status(400).json({ error: `Duplicate barcodes found: ${duplicates}. Please regenerate sequence.` });
        }

        const result = await prisma.$transaction(async (tx) => {
            let line;
            if (purchaseType === 'retail') {
                line = await tx.retailPurchaseItem.findUnique({ where: { id: parseInt(lineId) } });
            } else {
                line = await tx.purchaseItem.findUnique({ where: { id: parseInt(lineId) } });
            }

            if (!line) throw new Error('Purchase line not found');

            const createdBarcodes = [];
            for (const b of barcodes) {
                // Sanitize optional fields: convert empty strings to null for Prisma
                const designId = b.designId && b.designId !== '' ? parseInt(b.designId) : null;
                const baseTouch = b.baseTouch !== undefined && b.baseTouch !== null && b.baseTouch !== '' ? parseFloat(b.baseTouch) : (line.baseTouch !== undefined && line.baseTouch !== null ? parseFloat(line.baseTouch) : 0);
                const touch = b.touch !== undefined && b.touch !== null && b.touch !== '' ? parseFloat(b.touch) : (line.purity !== undefined && line.purity !== null && line.purity !== '' ? parseFloat(line.purity) : null);
                const touchCode = b.touchCode && b.touchCode !== '' ? b.touchCode : null;
                const stoneCharge = b.stoneCharge !== undefined && b.stoneCharge !== null && b.stoneCharge !== '' ? parseFloat(b.stoneCharge) : 0;

                const barcode = await tx.barcodeMaster.create({
                    data: {
                        barcodeNo: b.barcodeNo,
                        purchaseId: purchaseType !== 'retail' ? parseInt(purchaseId) : null,
                        purchaseItemId: purchaseType !== 'retail' ? line.id : null,
                        retailPurchaseId: purchaseType === 'retail' ? parseInt(purchaseId) : null,
                        retailPurchaseItemId: purchaseType === 'retail' ? line.id : null,
                        productId: b.productId ? parseInt(b.productId) : line.productId,
                        branchId: purchase.branchId, // Scoped to Branch
                        designId: designId,
                        designCode: b.designCode, // Store design code if present
                        grossWeight: parseFloat(b.grossWeight) || 0,
                        stoneWeight: parseFloat(b.stoneWeight) || 0,
                        netWeight: parseFloat(b.netWeight) || 0,
                        platinumWeight: b.platinumWeight !== undefined && b.platinumWeight !== null && b.platinumWeight !== '' ? parseFloat(b.platinumWeight) : 0,
                        purchaseCost: b.purchaseCost ? parseFloat(b.purchaseCost) : null,
                        purity: b.purity || null,
                        baseTouch: baseTouch,
                        metalCost: b.metalCost ? parseFloat(b.metalCost) : 0,
                        makingCost: b.makingCost ? parseFloat(b.makingCost) : 0,
                        stoneCost: b.stoneCost ? parseFloat(b.stoneCost) : 0,
                        platinumCost: b.platinumCost ? parseFloat(b.platinumCost) : 0,
                        otherCost: b.otherCost ? parseFloat(b.otherCost) : 0,
                        touch: touch,
                        touchCode: touchCode,
                        stoneCharge: stoneCharge,
                        priceSpec: b.priceSpec || null,
                        mcPercent: b.mcPercent !== undefined && b.mcPercent !== null && b.mcPercent !== '' ? parseFloat(b.mcPercent) : 0,
                        mcPerGram: b.mcPerGram !== undefined && b.mcPerGram !== null && b.mcPerGram !== '' ? parseFloat(b.mcPerGram) : 0,
                        pieceRate: b.pieceRate !== undefined && b.pieceRate !== null && b.pieceRate !== '' ? parseFloat(b.pieceRate) : 0,
                        mrp: b.mrp !== undefined && b.mrp !== null && b.mrp !== '' ? parseFloat(b.mrp) : 0,
                        isMrpTaxInclusive: b.isMrpTaxInclusive !== undefined ? b.isMrpTaxInclusive : true,
                        hmCharge: b.hmCharge !== undefined && b.hmCharge !== null && b.hmCharge !== '' ? parseFloat(b.hmCharge) : 0,
                        certificationCharge: b.certificationCharge !== undefined && b.certificationCharge !== null && b.certificationCharge !== '' ? parseFloat(b.certificationCharge) : 0,
                        grandTotal: b.grandTotal !== undefined && b.grandTotal !== null && b.grandTotal !== '' ? parseFloat(b.grandTotal) : 0,
                        quantity: parseInt(b.quantity) || 1,
                        status: 'Draft',
                        createdById: req.user.id,
                        stones: {
                            create: (b.stones || []).map(s => ({
                                stoneId: parseInt(s.stoneId),
                                pieces: parseInt(s.pieces) || 0,
                                weight: parseFloat(s.weight) || 0,
                                unit: s.unit || 'ct',
                                rate: parseFloat(s.rate) || 0, // Barcoding Rate
                                purchaseStoneRate: parseFloat(s.purchaseStoneRate) || 0,
                                amount: parseFloat(s.amount) || 0, // This is already cost (weight * purchaseRate) from frontend
                                barcodeStoneAmount: parseFloat(s.barcodeStoneAmount) || 0, // Reference for UI
                                description: s.description
                            }))
                        },
                        platinum: {
                            create: (b.platinum || []).map(p => ({
                                pieces: parseInt(p.pieces) || 0,
                                weight: parseFloat(p.weight) || 0,
                                purity: p.purity || 'PT950',
                                rate: parseFloat(p.rate) || 0,
                                amount: parseFloat(p.amount) || 0,
                                description: p.description
                            }))
                        }
                    }
                });
                createdBarcodes.push(barcode);
                // Log History
                await recordBarcodeHistory(tx, barcode.id, 'Created', `Generated via Purchase ${purchase.invoiceNumber || 'N/A'}`, req.user.id);
            }

            return createdBarcodes;
        });

        res.status(201).json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Finalize Barcodes and Add to Stock
exports.addToStock = async (req, res) => {
    const { barcodeIds } = req.body;

    try {
        const result = await prisma.$transaction(async (tx) => {
            const updatedBarcodes = [];

            for (const id of barcodeIds) {
                const barcode = await tx.barcodeMaster.findUnique({
                    where: { id: parseInt(id) },
                    include: { purchase: true }
                });

                if (!barcode || barcode.status !== 'Draft') {
                    throw new Error(`Barcode ${barcode?.barcodeNo || id} is not in Draft status`);
                }

                // 1. Update Barcode status
                const updatedBarcode = await tx.barcodeMaster.update({
                    where: { id: barcode.id },
                    data: { status: 'Approved' }
                });

                // 2. Reduce Purchase Line Balance
                if (barcode.purchaseItemId) {
                    await tx.purchaseItem.update({
                        where: { id: barcode.purchaseItemId },
                        data: {
                            barcodedQty: { increment: barcode.quantity || 1 },
                            barcodedGrossWeight: { increment: barcode.grossWeight },
                            barcodedStoneWeight: { increment: barcode.stoneWeight },
                            barcodedWeight: { increment: barcode.netWeight }
                        }
                    });
                } else if (barcode.retailPurchaseItemId) {
                    await tx.retailPurchaseItem.update({
                        where: { id: barcode.retailPurchaseItemId },
                        data: {
                            barcodedQty: { increment: barcode.quantity || 1 },
                            barcodedGrossWeight: { increment: barcode.grossWeight },
                            barcodedStoneWeight: { increment: barcode.stoneWeight },
                            barcodedWeight: { increment: barcode.netWeight }
                        }
                    });
                } else {
                    // Fallback to legacy productId search if purchaseItemId is missing
                    // Note: This logic might need refinement for retail if no ID is present, 
                    // but usually modern barcodes have the ID linked.

                    if (purchaseLine) {
                        await tx.purchaseItem.update({
                            where: { id: purchaseLine.id },
                            data: {
                                barcodedQty: { increment: barcode.quantity || 1 },
                                barcodedGrossWeight: { increment: barcode.grossWeight },
                                barcodedStoneWeight: { increment: barcode.stoneWeight },
                                barcodedWeight: { increment: barcode.netWeight }
                            }
                        });
                    }
                }

                // 3. Create Stock Ledger Entry
                await tx.stockLedger.create({
                    data: {
                        barcodeId: barcode.id, // Use ID relation
                        inwardWt: barcode.netWeight,
                        balanceWt: barcode.netWeight,
                        quantity: barcode.quantity || 1
                    }
                });

                // Log History
                await recordBarcodeHistory(tx, barcode.id, 'Stock In', `Inward Wt: ${barcode.netWeight}`, req.user.id);

                updatedBarcodes.push(updatedBarcode);
            }

            return updatedBarcodes;
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Delete Draft Barcode
exports.deleteBarcode = async (req, res) => {
    const { id } = req.params;

    try {
        const barcode = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) }
        });

        if (barcode.status !== 'Draft') return res.status(400).json({ error: 'Cannot delete approved or sold barcode' });

        await prisma.barcodeMaster.delete({ where: { id: barcode.id } });
        res.json({ message: 'Barcode deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Lock a Purchase Line for processing
exports.lockPurchaseLine = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query; // wholesale or retail
    const userId = req.user.id;
    const LOCK_TIMEOUT_MINUTES = 60;

    try {
        let line = null;
        if (type === 'retail') {
            line = await prisma.retailPurchaseItem.findUnique({
                where: { id: parseInt(id) },
                include: { lockedBy: true }
            });
        } else {
            line = await prisma.purchaseItem.findUnique({
                where: { id: parseInt(id) },
                include: { lockedBy: true }
            });
        }

        if (!line) return res.status(404).json({ error: 'Purchase line not found' });

        if (line.lockedById && line.lockedById !== userId) {
            const lockTime = new Date(line.lockedAt);
            const now = new Date();
            const diffMinutes = (now - lockTime) / 1000 / 60;
            if (diffMinutes < LOCK_TIMEOUT_MINUTES) {
                return res.status(409).json({
                    error: `Item is currently locked by ${line.lockedBy?.name || 'another user'}`,
                    lockedBy: line.lockedBy
                });
            }
        }

        const updateData = { lockedById: userId, lockedAt: new Date() };
        if (type === 'retail') {
            await prisma.retailPurchaseItem.update({ where: { id: line.id }, data: updateData });
        } else {
            await prisma.purchaseItem.update({ where: { id: line.id }, data: updateData });
        }

        res.json({ message: 'Line locked successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Unlock a Purchase Line
exports.unlockPurchaseLine = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query;
    const userId = req.user.id;

    try {
        let line = null;
        if (type === 'retail') {
            line = await prisma.retailPurchaseItem.findUnique({ where: { id: parseInt(id) } });
        } else {
            line = await prisma.purchaseItem.findUnique({ where: { id: parseInt(id) } });
        }

        if (!line) return res.status(404).json({ error: 'Purchase line not found' });

        if (line.lockedById && line.lockedById !== userId) {
            return res.json({ message: 'Line unlocked (or was not locked by you)' });
        }

        const updateData = { lockedById: null, lockedAt: null };
        if (type === 'retail') {
            await prisma.retailPurchaseItem.update({ where: { id: line.id }, data: updateData });
        } else {
            await prisma.purchaseItem.update({ where: { id: line.id }, data: updateData });
        }

        res.json({ message: 'Line unlocked successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Search Barcodes (SKU Enquiry)
exports.searchBarcodes = async (req, res) => {
    const {
        startDate,
        endDate,
        supplierId,
        productId,
        designId,
        categoryId,
        minWeight,
        maxWeight,
        barcode,
        branchId // Add branchId to destructured query params
    } = req.query;

    const where = {};

    // Filter by Branch
    if (branchId && branchId !== 'all') {
        const bId = parseInt(branchId);
        where.OR = [
            { branchId: bId },
            { purchase: { branchId: bId } }
        ];
    }

    // Date Filter (Skip if searching by specific barcode to ensure Global Search finds it)
    if (!barcode) {
        if (startDate && endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            where.createdAt = {
                gte: new Date(startDate),
                lte: end
            };
        } else if (startDate) {
            where.createdAt = { gte: new Date(startDate) };
        }
    }

    if (supplierId) {
        // Find purchase IDs from this supplier to filter barcodes
        const purchases = await prisma.purchase.findMany({
            where: { supplierId: parseInt(supplierId) },
            select: { id: true }
        });
        const purchaseIds = purchases.map(p => p.id);
        where.purchaseId = { in: purchaseIds };
    }

    if (productId) where.productId = parseInt(productId);
    if (designId) where.designId = parseInt(designId);

    if (categoryId) {
        // Products in this category
        const products = await prisma.product.findMany({
            where: { categoryId: parseInt(categoryId) },
            select: { id: true }
        });
        const productIds = products.map(p => p.id);
        // Combine with existing productId filter if any
        if (where.productId) {
            if (!productIds.includes(where.productId)) {
                // Conflict: The selected product is not in the selected category
                return res.json([]);
            }
            // else: productId is already specific enough
        } else {
            where.productId = { in: productIds };
        }
    }

    if (minWeight) where.grossWeight = { ...where.grossWeight, gte: parseFloat(minWeight) };
    if (maxWeight) where.grossWeight = { ...where.grossWeight, lte: parseFloat(maxWeight) };

    if (barcode) where.barcodeNo = { contains: barcode, mode: 'insensitive' };


    try {
        // 1. Fetch Barcoded Items
        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            include: {
                product: {
                    include: { category: true }
                },
                purchase: {
                    include: { supplier: true }
                },
                retailPurchase: {
                    include: { supplier: true }
                },
                design: true,
                createdBy: {
                    select: { name: true, username: true }
                },
                stones: { include: { stone: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        // 2. Fetch Bulk Stock (only if searching by barcode is NOT the primary goal, or if specific filters match)
        let bulkResults = [];
        if (!barcode || barcodes.length === 0) {
            const bulkWhere = {
                quantity: { gt: 0 },
                product: { hasBarcode: false }
            };

            if (branchId && branchId !== 'all') bulkWhere.branchId = parseInt(branchId);
            if (productId) bulkWhere.productId = parseInt(productId);
            if (categoryId) bulkWhere.product = { ...bulkWhere.product, categoryId: parseInt(categoryId) };

            const bulkStocks = await prisma.productStock.findMany({
                where: bulkWhere,
                include: {
                    product: {
                        include: { category: true }
                    }
                }
            });

            bulkResults = bulkStocks.map(s => ({
                id: `bulk-${s.id}`,
                barcode: 'BULK',
                productName: s.product?.name,
                category: s.product?.category?.name,
                categoryId: s.product?.category?.id,
                supplierName: '-',
                grossWeight: (s.product?.grossWeight || 0) * s.quantity,
                netWeight: (s.product?.netWeight || 0) * s.quantity,
                stoneWeight: (s.product?.stoneWeight || 0) * s.quantity,
                status: 'STOCK',
                createdAt: s.product?.createdAt || new Date(),
                purity: s.product?.purity || '-',
                quantity: s.quantity,
                isBulk: true
            }));
        }

        const barcodedResults = barcodes.map(b => ({
            id: b.id,
            barcode: b.barcodeNo,
            productName: b.product?.name,
            category: b.product?.category?.name,
            categoryId: b.product?.category?.id,
            labelTemplateId: b.product?.category?.labelTemplateId,
            supplierName: b.purchase?.supplier?.name || b.retailPurchase?.supplier?.name,
            designId: b.designId,
            grossWeight: b.grossWeight,
            netWeight: b.netWeight,
            stoneWeight: b.stoneWeight,
            status: b.status,
            createdAt: b.createdAt,
            purity: b.purity || b.product?.purity || (b.touch ? `${b.touch}%` : '-'),
            baseTouch: b.baseTouch,
            huid: b.huid,
            designCode: b.designCode,
            designId: b.designId,
            touch: b.touch,
            touchCode: b.touchCode,
            purchaseCost: b.purchaseCost,
            hmCharge: b.hmCharge,
            certificationCharge: b.certificationCharge,
            grandTotal: b.grandTotal,
            createdBy: b.createdBy?.name || b.createdBy?.username,
            createdById: b.createdById,
            stones: b.stones,
            isBulk: false
        }));

        res.json([...barcodedResults, ...bulkResults]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get Barcode History
exports.getBarcodeHistory = async (req, res) => {
    const { id } = req.params;

    try {
        const barcode = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) },
            include: {
                purchase: { include: { supplier: true } },
                createdBy: { select: { name: true, username: true } },
                stockLedger: { orderBy: { createdAt: 'desc' } },
                history: {
                    include: { user: { select: { name: true, username: true } } },
                    orderBy: { date: 'desc' }
                }
            }
        });

        if (!barcode) return res.status(404).json({ error: 'Barcode not found' });

        const history = [];

        // 1. Legacy/Supplementary: Creation Event (if not in BarcodeHistory yet)
        const hasCreationInHistory = barcode.history.some(h => h.action === 'Created');
        if (!hasCreationInHistory) {
            history.push({
                id: 'creation',
                date: barcode.createdAt,
                action: 'Created',
                details: `Generated via Purchase ${barcode.purchase?.invoiceNumber || 'N/A'}`,
                user: barcode.createdBy?.name || barcode.createdBy?.username || 'System'
            });
        }

        // 2. Legacy/Supplementary: Stock Ledger Events (if not in BarcodeHistory)
        barcode.stockLedger.forEach((entry) => {
            const isStockIn = entry.inwardWt > 0;
            const isStockOut = entry.outwardWt > 0;

            if (isStockIn || isStockOut) {
                const action = isStockIn ? 'Stock In' : 'Stock Out';
                // Check if this ledger event is already recorded in new history
                const isAlreadyInHistory = barcode.history.some(h =>
                    h.action === action &&
                    Math.abs(new Date(h.date) - new Date(entry.createdAt)) < 5000 // Within 5 seconds
                );

                if (!isAlreadyInHistory) {
                    history.push({
                        id: `ledger-${entry.id}`,
                        date: entry.createdAt,
                        action: action,
                        details: isStockIn
                            ? `Inward Wt: ${entry.inwardWt}`
                            : `Outward Wt: ${entry.outwardWt}`,
                        user: 'System'
                    });
                }
            }
        });

        // 3. New History Records
        barcode.history.forEach((h) => {
            history.push({
                id: `history-${h.id}`,
                date: h.date,
                action: h.action,
                details: h.details,
                user: h.user?.name || h.user?.username || 'System'
            });
        });

        // Sort by date descending
        history.sort((a, b) => new Date(b.date) - new Date(a.date));

        res.json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get Full Barcode Details
exports.getBarcode = async (req, res) => {
    const { id } = req.params;

    if (isNaN(parseInt(id))) {
        return res.status(400).json({ error: 'Invalid barcode ID format' });
    }

    try {
        const barcode = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) },
            include: {
                product: { include: { category: true } },
                purchase: { include: { supplier: true } },
                retailPurchase: { include: { supplier: true } },
                createdBy: { select: { name: true, username: true } },
                stockLedger: { orderBy: { createdAt: 'desc' }, take: 5 }, // Recent movements
                stones: { include: { stone: true } }
            }
        });

        if (!barcode) return res.status(404).json({ error: 'Barcode not found' });

        // Include Model Details if designId exists
        if (barcode.designId) {
            barcode.productModel = await prisma.productModel.findUnique({
                where: { id: parseInt(barcode.designId) }
            });
        }

        res.json(barcode);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Update Barcode Details (Touch, Stone Charge, Price Spec, Stones)
exports.updateBarcodeDetails = async (req, res) => {
    const { id } = req.params;
    const { touch, stoneCharge, priceSpec, stones, requestId } = req.body;

    try {
        await prisma.$transaction(async (tx) => {
            // Build update payload
            const updateData = {};
            if (touch !== undefined) updateData.touch = touch === '' ? null : parseFloat(touch);
            if (stoneCharge !== undefined) updateData.stoneCharge = stoneCharge === '' ? 0 : parseFloat(stoneCharge);
            if (priceSpec !== undefined) updateData.priceSpec = priceSpec || null;

            await tx.barcodeMaster.update({
                where: { id: parseInt(id) },
                data: updateData
            });

            // Replace stones if provided
            if (Array.isArray(stones)) {
                await tx.barcodeStone.deleteMany({ where: { barcodeId: parseInt(id) } });
                if (stones.length > 0) {
                    await tx.barcodeStone.createMany({
                        data: stones.map(s => ({
                            barcodeId: parseInt(id),
                            stoneId: parseInt(s.stoneId),
                            pieces: parseInt(s.pieces) || 0,
                            weight: parseFloat(s.weight) || 0,
                            unit: s.unit || 'ct',
                            rate: parseFloat(s.rate) || 0,
                            purchaseStoneRate: parseFloat(s.purchaseStoneRate) || 0,
                            amount: parseFloat(s.amount) || 0,
                            barcodeStoneAmount: parseFloat(s.barcodeStoneAmount) || 0,
                            description: s.description || null
                        }))
                    });
                }
            }

            // Mark the edit request as CONSUMED if provided
            if (requestId) {
                await tx.barcodeEditRequest.updateMany({
                    where: { id: parseInt(requestId), barcodeId: parseInt(id), status: 'APPROVED' },
                    data: { status: 'CONSUMED' }
                });
            }

            // Log history
            await recordBarcodeHistory(tx, parseInt(id), 'Details Updated',
                `Touch: ${touch ?? 'unchanged'}, StoneCharge: ${stoneCharge ?? 'unchanged'}${priceSpec ? `, PriceSpec: ${priceSpec}` : ''}`,
                req.user?.id
            );
        });

        const updated = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) },
            include: { stones: { include: { stone: true } } }
        });
        res.json(updated);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ── Barcode Edit Request Handlers ─────────────────────────────────────────────

// POST /barcodes/:id/edit-request
exports.createBarcodeEditRequest = async (req, res) => {
    const { id } = req.params;
    const { reason, adminId } = req.body;
    const requestedById = req.user.id;

    try {
        // Check for existing PENDING request
        const existing = await prisma.barcodeEditRequest.findFirst({
            where: { barcodeId: parseInt(id), status: 'PENDING' }
        });
        if (existing) {
            return res.status(409).json({ error: 'An edit request is already pending for this barcode.', requestId: existing.id });
        }

        const barcode = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) },
            select: { barcodeNo: true, branchId: true, product: { select: { name: true } } }
        });

        // Resolve admin: use provided adminId or find a branch admin
        let resolvedAdminId = adminId ? parseInt(adminId) : null;
        if (!resolvedAdminId) {
            const admin = await prisma.user.findFirst({
                where: { role: 'admin', branchId: barcode?.branchId, isActive: true }
            });
            if (!admin) return res.status(400).json({ error: 'No admin found to send request to.' });
            resolvedAdminId = admin.id;
        }

        const editReq = await prisma.barcodeEditRequest.create({
            data: {
                barcodeId: parseInt(id),
                requestedById,
                adminId: resolvedAdminId,
                reason: reason || null,
                status: 'PENDING'
            },
            include: { admin: { select: { id: true, name: true, username: true } } }
        });

        // Send chat message (so admin sees it in ChatSidebar as a special card)
        const payload = JSON.stringify({
            __type: 'BARCODE_EDIT_REQUEST',
            requestId: editReq.id,
            barcodeId: parseInt(id),
            barcodeNo: barcode?.barcodeNo || 'N/A',
            productName: barcode?.product?.name || 'Unknown Product',
            requestedBy: req.user.name || req.user.username,
            reason: reason || 'No reason provided'
        });
        const chatMsg = await prisma.chatMessage.create({
            data: {
                senderId: requestedById,
                receiverId: resolvedAdminId,
                message: payload,
                isRead: false
            },
            include: { sender: { select: { id: true, name: true, username: true, profileImage: true } } }
        });

        // Emit via socket
        try {
            const io = getIO();
            io.to(`user_${resolvedAdminId}`).emit('receive_message', { ...chatMsg, senderId: requestedById, receiverId: resolvedAdminId });
            io.to(`user_${resolvedAdminId}`).emit('new_notification', {
                type: 'BARCODE_EDIT_REQUEST',
                title: '🏷️ Barcode Edit Request',
                message: `${req.user.name || req.user.username} wants to edit barcode details`
            });
        } catch (socketErr) {
        }

        res.status(201).json({ requestId: editReq.id, adminName: editReq.admin?.name || editReq.admin?.username });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// GET /barcodes/:id/edit-request/status
exports.getBarcodeEditRequestStatus = async (req, res) => {
    const { id } = req.params;
    try {
        const latest = await prisma.barcodeEditRequest.findFirst({
            where: { barcodeId: parseInt(id) },
            orderBy: { createdAt: 'desc' },
            include: { admin: { select: { name: true, username: true } } }
        });
        if (!latest) return res.json({ status: 'NONE' });
        res.json({
            id: latest.id,
            status: latest.status,
            adminNote: latest.adminNote,
            admin: latest.admin
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// POST /barcodes/:id/edit-request/:reqId/approve
exports.approveBarcodeEditRequest = async (req, res) => {
    const { id, reqId } = req.params;
    const { adminNote } = req.body;

    try {
        const editReq = await prisma.barcodeEditRequest.findUnique({
            where: { id: parseInt(reqId) },
            include: { requestedBy: { select: { id: true } } }
        });

        if (!editReq) {
            return res.status(404).json({ error: 'Edit request not found' });
        }

        const updated = await prisma.barcodeEditRequest.update({
            where: { id: parseInt(reqId) },
            data: { status: 'APPROVED', adminNote: adminNote || null }
        });


        // Notify the requester via socket
        try {
            const io = getIO();
            const requesterRoom = `user_${editReq.requestedBy.id}`;
            io.to(requesterRoom).emit('barcode_edit_request_response', {
                requestId: updated.id,
                barcodeId: parseInt(id),
                status: 'APPROVED'
            });
        } catch (socketErr) {
        }

        res.json({ message: 'Approved', requestId: updated.id });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// POST /barcodes/:id/edit-request/:reqId/reject
exports.rejectBarcodeEditRequest = async (req, res) => {
    const { id, reqId } = req.params;
    const { adminNote } = req.body;

    try {
        const editReq = await prisma.barcodeEditRequest.findUnique({
            where: { id: parseInt(reqId) },
            include: { requestedBy: { select: { id: true } } }
        });

        if (!editReq) {
            return res.status(404).json({ error: 'Edit request not found' });
        }

        const updated = await prisma.barcodeEditRequest.update({
            where: { id: parseInt(reqId) },
            data: { status: 'REJECTED', adminNote: adminNote || null }
        });


        try {
            const io = getIO();
            const requesterRoom = `user_${editReq.requestedBy.id}`;
            io.to(requesterRoom).emit('barcode_edit_request_response', {
                requestId: updated.id,
                barcodeId: parseInt(id),
                status: 'REJECTED',
                adminNote: adminNote || ''
            });
        } catch (socketErr) {
        }

        res.json({ message: 'Rejected', requestId: updated.id });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// GET /barcodes/branch-admins
exports.getBranchAdmins = async (req, res) => {
    try {
        const storedUser = req.user;
        const admins = await prisma.user.findMany({
            where: { role: 'admin', branchId: storedUser.branchId, isActive: true },
            select: { id: true, name: true, username: true }
        });
        res.json(admins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};



// Scan Barcode by Code
exports.getBarcodeByCode = async (req, res) => {
    const { code } = req.params;
    const { branchId } = req.query; // Branch context is now required for accurate scan

    try {
        const where = { barcodeNo: code };
        if (branchId) {
            where.branchId = parseInt(branchId);
        }

        const barcodes = await prisma.barcodeMaster.findMany({
            where: where,
            include: {
                product: { include: { category: true } },
                purchase: { include: { supplier: true } },
                createdBy: { select: { name: true, username: true } },
                stockLedger: { orderBy: { createdAt: 'desc' }, take: 1 },
                stones: { include: { stone: true } }
            }
        });

        if (barcodes.length === 0) return res.status(404).json({ error: 'Barcode not found' });

        const barcode = barcodes[0];

        // Include Model Details if designId exists
        if (barcode.designId) {
            barcode.productModel = await prisma.productModel.findUnique({
                where: { id: parseInt(barcode.designId) }
            });
        }

        if (barcodes.length > 1) {
            // Ambiguous scan: return list of branches to let user select
            return res.status(300).json({
                error: 'Ambiguous barcode',
                message: 'Barcode found in multiple branches. Please specify branch.',
                candidates: barcodes.map(b => ({
                    id: b.id,
                    branchId: b.branchId,
                    purchaseId: b.purchaseId,
                    productName: b.product?.name
                }))
            });
        }

        res.json(barcodes[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
// Lock a Barcode for POS scanning
exports.lockBarcode = async (req, res) => {
    const { barcode } = req.body;
    const userId = req.user.id;
    const LOCK_TIMEOUT_MINUTES = 20; // Auto-unlock after 20 mins if abandoned

    try {
        const barcodeRecord = await prisma.barcodeMaster.findFirst({
            where: { barcodeNo: barcode }
        });

        if (!barcodeRecord) {
            return res.status(404).json({ error: 'Barcode not found' });
        }

        // Check if already locked
        if (barcodeRecord.isLocked && barcodeRecord.lockedById && barcodeRecord.lockedById !== userId) {
            const lockTime = new Date(barcodeRecord.lockedAt);
            const now = new Date();
            const diffMinutes = (now - lockTime) / 1000 / 60;

            if (diffMinutes < LOCK_TIMEOUT_MINUTES) {
                // Fetch locker's name
                const locker = await prisma.user.findUnique({
                    where: { id: barcodeRecord.lockedById },
                    select: { name: true, username: true }
                });
                return res.status(409).json({
                    error: `Item is currently being billed by ${locker?.name || locker?.username || 'another user'}`,
                    lockedBy: locker
                });
            }
            // If timeout exceeded, we can steal the lock
        }

        // Use Prisma's optimistic concurrency control or just simple update since we checked above
        // For robustness in high concurrency, we could use updateMany with 'where isLocked=false OR lockedById=userId'
        // AND handle the case where the barcode might have been locked in the milliseconds between check and update.
        const updated = await prisma.barcodeMaster.updateMany({
            where: {
                id: barcodeRecord.id,
                OR: [
                    { isLocked: false },
                    { lockedById: userId },
                    { lockedAt: { lt: new Date(Date.now() - LOCK_TIMEOUT_MINUTES * 60 * 1000) } } // Steal expired lock
                ]
            },
            data: {
                isLocked: true,
                status: 'Locked',
                lockedById: userId,
                lockedAt: new Date()
            }
        });

        if (updated.count === 0) {
            return res.status(409).json({ error: 'Could not lock item. It may have just been locked by someone else.' });
        }

        // Log History (Best effort, outside main lock logic but helps track)
        await recordBarcodeHistory(prisma, barcodeRecord.id, 'Locked', 'Locked for POS scan', userId);

        res.json({ message: 'Barcode locked successfully' });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Unlock a Barcode (e.g., removed from cart)
exports.unlockBarcode = async (req, res) => {
    const { barcode } = req.body;
    const userId = req.user.id;

    try {
        // Find barcode ID first
        const barcodeRecord = await prisma.barcodeMaster.findFirst({
            where: { barcodeNo: barcode },
            select: { id: true }
        });

        // Unlock only if locked by this user (or if admin override needed later)
        const updated = await prisma.barcodeMaster.updateMany({
            where: {
                barcodeNo: barcode,
                lockedById: userId
            },
            data: {
                isLocked: false,
                status: 'Approved',
                lockedById: null,
                lockedAt: null
            }
        });

        if (updated.count > 0 && barcodeRecord) {
            await recordBarcodeHistory(prisma, barcodeRecord.id, 'Unlocked', 'Unlocked from cart', userId);
        }

        res.json({ message: 'Barcode unlocked' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Batch Unlock Barcodes (e.g., closing session)
exports.unlockBatch = async (req, res) => {
    const { barcodes } = req.body; // Array of barcode strings
    const userId = req.user.id;

    if (!barcodes || !Array.isArray(barcodes) || barcodes.length === 0) {
        return res.json({ message: 'No barcodes to unlock' });
    }

    try {
        await prisma.barcodeMaster.updateMany({
            where: {
                barcodeNo: { in: barcodes },
                lockedById: userId
            },
            data: {
                isLocked: false,
                status: 'Approved',
                lockedById: null,
                lockedAt: null
            }
        });

        // Record history for all (Best effort, maybe noisy but accurate)
        const records = await prisma.barcodeMaster.findMany({
            where: { barcodeNo: { in: barcodes } },
            select: { id: true }
        });

        for (const rec of records) {
            await recordBarcodeHistory(prisma, rec.id, 'Unlocked', 'Batch unlocked (session exit)', userId);
        }

        res.json({ message: `${barcodes.length} barcodes unlocked` });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// SKU Reversal (Reverse generated barcode back to purchase line)
exports.reverseBarcode = async (req, res) => {
    const { barcodeNo, type = 'NORMAL' } = req.body;
    const userId = req.user.id;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch barcode details
            const barcode = await tx.barcodeMaster.findFirst({
                where: { barcodeNo },
                include: {
                    purchase: { include: { supplier: true } },
                    product: { include: { category: true } }
                }
            });

            if (!barcode) {
                throw new Error('Barcode not found');
            }

            if (barcode.status === 'Sold') {
                throw new Error('Cannot reverse a sold barcode');
            }

            if (barcode.status === 'Reversed') {
                throw new Error('Barcode is already reversed');
            }

            if (barcode.isLocked || barcode.status === 'Locked') {
                throw new Error('Barcode is currently locked in a transaction. Unlock it first.');
            }

            // 2. Create Reversal Record
            await tx.barcodeReversal.create({
                data: {
                    barcodeNo: barcode.barcodeNo,
                    purchaseId: barcode.purchaseId,
                    purchaseItemId: barcode.purchaseItemId,
                    productId: barcode.productId,
                    productName: barcode.product?.name,
                    categoryName: barcode.product?.category?.name,
                    supplierName: barcode.purchase?.supplier?.name,
                    designId: barcode.designId,
                    designCode: barcode.designCode,
                    grossWeight: barcode.grossWeight,
                    stoneWeight: barcode.stoneWeight,
                    netWeight: barcode.netWeight,
                    quantity: barcode.quantity,
                    reversalById: userId,
                    reversalType: type,
                    branchId: barcode.branchId,
                    purchaseInvoice: barcode.purchase?.invoiceNumber
                }
            });

            // 3. Update Purchase Item Balance (Restore)
            // Fix: Only restore balance if the barcode was finalized (not Draft)
            // Draft barcodes haven't incremented the line balance yet.
            if (barcode.purchaseItemId && barcode.status !== 'Draft') {
                await tx.purchaseItem.update({
                    where: { id: barcode.purchaseItemId },
                    data: {
                        barcodedQty: { decrement: barcode.quantity },
                        barcodedGrossWeight: { decrement: barcode.grossWeight },
                        barcodedStoneWeight: { decrement: barcode.stoneWeight },
                        barcodedWeight: { decrement: barcode.netWeight }
                    }
                });
            }

            // 4. Delete related records that don't cascade automatically
            // StockLedger must be removed so it doesn't show in current stock
            await tx.stockLedger.deleteMany({
                where: { barcodeId: barcode.id }
            });

            // 5. Update Barcode Master Status instead of deleting
            // This preserves historical data for SKU Enquiry
            await tx.barcodeMaster.update({
                where: { id: barcode.id },
                data: {
                    status: 'Reversed',
                    isLocked: false,
                    saleId: null
                }
            });

            // 6. Record History
            await recordBarcodeHistory(tx, barcode.id, 'Reversed', `SKU Reversed - Type: ${type}`, userId);

            return { message: 'Barcode reversed successfully', barcodeNo };
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get Reversal History
exports.getReversalHistory = async (req, res) => {
    const { startDate, endDate, branchId, barcode } = req.query;

    try {
        const where = {};

        if (branchId && branchId !== 'all') {
            where.branchId = parseInt(branchId);
        }

        if (startDate && endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            where.reversalDate = {
                gte: new Date(startDate),
                lte: end
            };
        }

        if (barcode) {
            where.barcodeNo = { contains: barcode, mode: 'insensitive' };
        }

        const history = await prisma.barcodeReversal.findMany({
            where,
            include: {
                reversalBy: { select: { name: true, username: true } },
                design: true
            },
            orderBy: { reversalDate: 'desc' }
        });

        res.json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.lockPurchaseLine = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query;
    const userId = req.user.id;

    try {
        if (type === 'retail') {
            await prisma.retailPurchaseItem.update({
                where: { id: parseInt(id) },
                data: { lockedById: userId, lockedAt: new Date() }
            });
        } else {
            await prisma.purchaseItem.update({
                where: { id: parseInt(id) },
                data: { lockedById: userId, lockedAt: new Date() }
            });
        }
        res.json({ message: 'Line locked successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.unlockPurchaseLine = async (req, res) => {
    const { id } = req.params;
    const { type } = req.query;

    try {
        if (type === 'retail') {
            await prisma.retailPurchaseItem.update({
                where: { id: parseInt(id) },
                data: { lockedById: null, lockedAt: null }
            });
        } else {
            await prisma.purchaseItem.update({
                where: { id: parseInt(id) },
                data: { lockedById: null, lockedAt: null }
            });
        }
        res.json({ message: 'Line unlocked successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
