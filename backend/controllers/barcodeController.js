const prisma = require('../utils/prismaClient');

// Get barcodable lines for a purchase
exports.getBarcodablePurchaseLines = async (req, res) => {
    const { purchaseId } = req.params;

    try {
        const purchase = await prisma.purchase.findUnique({
            where: { id: parseInt(purchaseId) },
            include: {
                supplier: true,
                items: {
                    include: {
                        product: {
                            include: { category: true }
                        },
                        lockedBy: { // Include user who locked it
                            select: { id: true, name: true, username: true }
                        },
                        stones: { include: { stone: true } }
                    },
                    orderBy: { id: 'asc' }
                }
            }
        });

        if (!purchase) {
            return res.status(404).json({ error: 'Purchase not found' });
        }

        // Filter lines where product is barcoded
        const barcodableLines = await Promise.all(purchase.items
            .filter(item => item.product && item.product.hasBarcode)
            .map(async item => {
                // Fetch all stones used in existing barcodes for this line item
                const usedStones = await prisma.barcodeStone.findMany({
                    where: {
                        barcode: {
                            purchaseItemId: item.id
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
                    category: item.product.category?.name || 'Uncategorized',
                    categoryId: item.product.category?.id,
                    labelTemplateId: item.product.category?.labelTemplateId,
                    purity: item.product.purity || '-',
                    lockedBy: item.lockedBy,
                    stones: stonesWithBalance
                };
            }));

        res.json({
            purchaseNumber: purchase.invoiceNumber,
            supplierName: purchase.supplier?.name,
            totalQty: purchase.items.reduce((sum, item) => sum + item.quantity, 0),
            lines: barcodableLines
        });
    } catch (error) {
        console.error('Error fetching barcodable lines:', error);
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
    const { purchaseId, lineId, barcodes } = req.body;

    try {
        // 0. Check for duplicates
        const barcodeNumbers = barcodes.map(b => b.barcodeNo);
        const existingBarcodes = await prisma.barcodeMaster.findMany({
            where: {
                barcodeNo: { in: barcodeNumbers }
            },
            select: { barcodeNo: true }
        });

        if (existingBarcodes.length > 0) {
            const duplicates = existingBarcodes.map(b => b.barcodeNo).join(', ');
            return res.status(400).json({ error: `Duplicate barcodes found: ${duplicates}. Please regenerate sequence.` });
        }

        const result = await prisma.$transaction(async (tx) => {
            const line = await tx.purchaseItem.findUnique({
                where: { id: parseInt(lineId) }
            });

            if (!line) throw new Error('Purchase line not found');

            const createdBarcodes = [];
            for (const b of barcodes) {
                // Sanitize optional fields: convert empty strings to null for Prisma
                const designId = b.designId && b.designId !== '' ? parseInt(b.designId) : null;
                const touch = b.touch !== undefined && b.touch !== null && b.touch !== '' ? parseFloat(b.touch) : null;
                const touchCode = b.touchCode && b.touchCode !== '' ? b.touchCode : null;
                const stoneCharge = b.stoneCharge !== undefined && b.stoneCharge !== null && b.stoneCharge !== '' ? parseFloat(b.stoneCharge) : 0;

                const barcode = await tx.barcodeMaster.create({
                    data: {
                        barcodeNo: b.barcodeNo,
                        purchaseId: parseInt(purchaseId),
                        purchaseItemId: line.id,
                        productId: line.productId,
                        designId: designId,
                        grossWeight: parseFloat(b.grossWeight) || 0,
                        stoneWeight: parseFloat(b.stoneWeight) || 0,
                        netWeight: parseFloat(b.netWeight) || 0,
                        purchaseCost: b.purchaseCost ? parseFloat(b.purchaseCost) : null,
                        touch: touch,
                        touchCode: touchCode,
                        stoneCharge: stoneCharge,
                        status: 'Draft',
                        createdById: req.user.id,
                        stones: {
                            create: (b.stones || []).map(s => ({
                                stoneId: parseInt(s.stoneId),
                                pieces: parseInt(s.pieces) || 0,
                                weight: parseFloat(s.weight) || 0,
                                unit: s.unit || 'ct',
                                rate: parseFloat(s.rate) || 0,
                                amount: parseFloat(s.amount) || 0,
                                description: s.description
                            }))
                        }
                    }
                });
                createdBarcodes.push(barcode);
            }

            return createdBarcodes;
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Error creating barcode drafts:', error);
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
                // We need to find the specific PurchaseItem. 
                // Note: A purchase might have multiple lines of the same product, 
                // but typically one line maps to one set of barcodes in this flow.
                const purchaseLine = await tx.purchaseItem.findFirst({
                    where: {
                        purchaseId: barcode.purchaseId,
                        productId: barcode.productId
                    }
                });

                if (purchaseLine) {
                    await tx.purchaseItem.update({
                        where: { id: purchaseLine.id },
                        data: {
                            barcodedQty: { increment: 1 },
                            barcodedGrossWeight: { increment: barcode.grossWeight },
                            barcodedStoneWeight: { increment: barcode.stoneWeight },
                            barcodedWeight: { increment: barcode.netWeight }
                        }
                    });
                }

                // 3. Create Stock Ledger Entry
                await tx.stockLedger.create({
                    data: {
                        barcodeNo: barcode.barcodeNo,
                        inwardWt: barcode.netWeight,
                        balanceWt: barcode.netWeight
                    }
                });

                updatedBarcodes.push(updatedBarcode);
            }

            return updatedBarcodes;
        });

        res.json(result);
    } catch (error) {
        console.error('Error adding to stock:', error);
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
    const userId = req.user.id;
    const LOCK_TIMEOUT_MINUTES = 60; // Auto-unlock after 60 mins

    try {
        const line = await prisma.purchaseItem.findUnique({
            where: { id: parseInt(id) },
            include: { lockedBy: true }
        });

        if (!line) return res.status(404).json({ error: 'Purchase line not found' });

        // Check if already locked by another user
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
            // If timeout exceeded, we can steal the lock (fall through)
        }

        // Lock the line
        await prisma.purchaseItem.update({
            where: { id: line.id },
            data: {
                lockedById: userId,
                lockedAt: new Date()
            }
        });

        res.json({ message: 'Line locked successfully' });
    } catch (error) {
        console.error('Error locking line:', error);
        res.status(500).json({ error: error.message });
    }
};

// Unlock a Purchase Line
exports.unlockPurchaseLine = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    try {
        const line = await prisma.purchaseItem.findUnique({
            where: { id: parseInt(id) }
        });

        if (!line) return res.status(404).json({ error: 'Purchase line not found' });

        // Only allow unlocking if locked by same user (or if forced by admin - simplistic check for now)
        if (line.lockedById && line.lockedById !== userId) {
            // Optional: Allow unlocking if lock is expired? 
            // For now, let's just say "You didn't lock this" to be safe, 
            // but if the frontend calls this on cleanup, we might want to be lenient or silent.
            // Let's return success if it's already unlocked or locked by someone else to avoid blocking frontend cleanup flow.
            return res.json({ message: 'Line unlocked (or was not locked by you)' });
        }

        await prisma.purchaseItem.update({
            where: { id: line.id },
            data: {
                lockedById: null,
                lockedAt: null
            }
        });

        res.json({ message: 'Line unlocked successfully' });
    } catch (error) {
        console.error('Error unlocking line:', error);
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

    // Filter by Branch (Permission check should be done by caller or middleware, but for reports we filter)
    if (branchId && branchId !== 'all') {
        where.purchase = {
            branchId: parseInt(branchId)
        };
    }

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

    console.log('SKU SEARCH Query:', JSON.stringify(where));

    try {
        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            include: {
                product: {
                    include: { category: true }
                },
                purchase: {
                    include: { supplier: true }
                },
                createdBy: {
                    select: { name: true, username: true }
                },
                stones: { include: { stone: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        const result = barcodes.map(b => ({
            id: b.id,
            barcode: b.barcodeNo,
            productName: b.product?.name,
            category: b.product?.category?.name,
            categoryId: b.product?.category?.id,
            labelTemplateId: b.product?.category?.labelTemplateId,
            supplierName: b.purchase?.supplier?.name,
            designId: b.designId,
            grossWeight: b.grossWeight,
            netWeight: b.netWeight,
            stoneWeight: b.stoneWeight,
            status: b.status,
            createdAt: b.createdAt,
            purity: b.product?.purity || b.touch, // Fix: Map from product or fallback to touch
            huid: b.huid,
            touch: b.touch,
            touchCode: b.touchCode,
            purchaseCost: b.purchaseCost,
            createdBy: b.createdBy?.name || b.createdBy?.username,
            createdById: b.createdById,
            stones: b.stones
        }));

        res.json(result);
    } catch (error) {
        console.error('Error searching barcodes:', error);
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
                stockLedger: { orderBy: { createdAt: 'desc' } }
            }
        });

        if (!barcode) return res.status(404).json({ error: 'Barcode not found' });

        const history = [];

        // 1. Creation Event
        history.push({
            id: 'creation',
            date: barcode.createdAt,
            action: 'Created',
            details: `Generated via Purchase ${barcode.purchase?.invoiceNumber || 'N/A'}`,
            user: barcode.createdBy?.name || barcode.createdBy?.username || 'System'
        });

        // 2. Stock Ledger Events
        barcode.stockLedger.forEach((entry, index) => {
            const isStockIn = entry.inwardWt > 0;
            const isStockOut = entry.outwardWt > 0;

            if (isStockIn || isStockOut) {
                history.push({
                    id: `ledger-${entry.id}`,
                    date: entry.createdAt,
                    action: isStockIn ? 'Stock In' : 'Stock Out',
                    details: isStockIn
                        ? `Inward Wt: ${entry.inwardWt}`
                        : `Outward Wt: ${entry.outwardWt}`,
                    user: 'System'
                });
            }
        });

        // Sort by date descending
        history.sort((a, b) => new Date(b.date) - new Date(a.date));

        res.json(history);
    } catch (error) {
        console.error('Error fetching history:', error);
        res.status(500).json({ error: error.message });
    }
};

// Get Full Barcode Details
exports.getBarcode = async (req, res) => {
    const { id } = req.params;

    try {
        const barcode = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) },
            include: {
                product: { include: { category: true } },
                purchase: { include: { supplier: true } },
                createdBy: { select: { name: true, username: true } },
                stockLedger: { orderBy: { createdAt: 'desc' }, take: 5 }, // Recent movements
                stones: { include: { stone: true } }
            }
        });

        if (!barcode) return res.status(404).json({ error: 'Barcode not found' });

        res.json(barcode);
    } catch (error) {
        console.error('Error fetching barcode details:', error);
        res.status(500).json({ error: error.message });
    }
};

// Scan Barcode by Code
exports.getBarcodeByCode = async (req, res) => {
    const { code } = req.params;

    try {
        const barcode = await prisma.barcodeMaster.findFirst({
            where: { barcodeNo: code },
            include: {
                product: { include: { category: true } },
                purchase: { include: { supplier: true } },
                createdBy: { select: { name: true, username: true } },
                stockLedger: { orderBy: { createdAt: 'desc' }, take: 1 },
                stones: { include: { stone: true } }
            }
        });

        if (!barcode) return res.status(404).json({ error: 'Barcode not found' });

        res.json(barcode);
    } catch (error) {
        console.error('Error scanning barcode:', error);
        res.status(500).json({ error: error.message });
    }
};
