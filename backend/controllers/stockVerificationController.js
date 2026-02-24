const prisma = require('../utils/prismaClient');

// 1. Create a new Verification Session
exports.createSession = async (req, res) => {
    try {
        const { branchId, userId, filters, remarks } = req.body;

        // 1. Calculate System Stock based on filters (Optional snapshot)
        // For now, we will calculate dynamic totals when fetching the session
        // But we can store an initial snapshot if needed.

        const session = await prisma.stockVerification.create({
            data: {
                branchId: parseInt(branchId),
                verifiedById: parseInt(userId),
                filters: filters || {},
                remarks,
                status: 'OPEN',
                startDate: new Date()
            }
        });

        res.json(session);
    } catch (error) {
        console.error("Error creating session:", error);
        res.status(500).json({ error: "Failed to create session" });
    }
};

// 2. Get Active Session Details (with lists)
exports.getSession = async (req, res) => {
    try {
        const { id } = req.params;
        const session = await prisma.stockVerification.findUnique({
            where: { id: parseInt(id) },
            include: {
                items: {
                    include: { product: true },
                    orderBy: { scannedAt: 'desc' }
                }
            }
        });

        if (!session) return res.status(404).json({ error: "Session not found" });

        // 3. Fetch "Non Verified" Items (System Stock - Scanned Items)
        // This can be heavy, so we might want to optimize or paginate
        // Build filter for BarcodeMaster
        const whereClause = {
            branchId: session.branchId,
            status: { in: ['Active', 'In Stock', 'Approved', 'Draft'] }, // Adjust based on your 'In Stock' status
            isLocked: false // Assuming locked items shouldn't be verified? Or maybe they should.
        };

        const filters = { ...session.filters, ...req.query };

        if (filters.categoryId && filters.categoryId !== 'undefined' && filters.categoryId !== '') {
            whereClause.productId = {
                in: await prisma.product.findMany({
                    where: { categoryId: parseInt(filters.categoryId) },
                    select: { id: true }
                }).then(products => products.map(p => p.id))
            };
            // Note: Prisma whereClause for relation filtering on findMany depends on schema. 
            // If barcodeMaster has relation to product, we can do whereClause.product = { categoryId: ... }
            // Let's stick to the simpler relation filter if schema supports it:
            whereClause.product = { categoryId: parseInt(filters.categoryId) };
        }
        if (filters.productId && filters.productId !== 'undefined' && filters.productId !== '') {
            whereClause.productId = parseInt(filters.productId);
        }

        // Exclude already scanned barcodes
        const scannedBarcodes = session.items.map(i => i.barcode);
        if (scannedBarcodes.length > 0) {
            whereClause.barcodeNo = { notIn: scannedBarcodes };
        }

        const nonVerifiedItems = await prisma.barcodeMaster.findMany({
            where: whereClause,
            include: { product: true },
            take: 100 // Limit for UI performance? Or fetch all if needed
        });

        // Calculate Totals for NonVerified (Snapshot of what's remaining)
        // Ideally this should be an aggregate query
        const nonVerifiedStats = await prisma.barcodeMaster.aggregate({
            where: whereClause,
            _count: { barcodeNo: true },
            _sum: {
                grossWeight: true,
                stoneWeight: true,
                netWeight: true
            }
        });

        res.json({
            session,
            nonVerifiedItems,
            nonVerifiedStats: {
                qty: nonVerifiedStats._count.barcodeNo,
                grossWt: nonVerifiedStats._sum.grossWeight || 0,
                stoneWt: nonVerifiedStats._sum.stoneWeight || 0,
                netWt: nonVerifiedStats._sum.netWeight || 0
            }
        });

    } catch (error) {
        console.error("Error fetching session:", error);
        res.status(500).json({ error: "Failed to fetch session" });
    }
};

// 3. Scan Item
exports.scanItem = async (req, res) => {
    try {
        const { verificationId, barcode } = req.body;

        const session = await prisma.stockVerification.findUnique({
            where: { id: parseInt(verificationId) }
        });

        if (!session || session.status === 'CLOSED') {
            return res.status(400).json({ error: "Invalid or Closed Session" });
        }

        // 1. Check if already scanned
        const existingItem = await prisma.stockVerificationItem.findUnique({
            where: {
                verificationId_barcode: {
                    verificationId: parseInt(verificationId),
                    barcode
                }
            }
        });

        if (existingItem) {
            return res.status(400).json({ error: "Item already scanned", code: "ALREADY_SCANNED" });
        }

        // 2. Fetch Item from System
        const systemItem = await prisma.barcodeMaster.findFirst({
            where: {
                barcodeNo: barcode,
                branchId: session.branchId
            },
            include: { product: true }
        });

        let status = 'MATCHED';
        let sysData = {
            systemGrossWt: 0,
            systemNetWt: 0,
            systemStoneWt: 0,
            productId: null
        };

        if (!systemItem) {
            status = 'EXTRA'; // Not found in system for this branch
        } else {
            sysData = {
                systemGrossWt: systemItem.grossWeight,
                systemNetWt: systemItem.netWeight,
                systemStoneWt: systemItem.stoneWeight,
                productId: systemItem.productId
            };
        }

        // 3. Create Verification Item
        // By default, we assume Scanned Wt = System Wt (unless edited later)
        // If EXTRA, user must provide weight (handled in separate "Scan with Edit" API or defaulted to 0)

        const newItem = await prisma.stockVerificationItem.create({
            data: {
                verificationId: parseInt(verificationId),
                barcode,
                status,
                ...sysData,
                scannedGrossWt: sysData.systemGrossWt,
                scannedNetWt: sysData.systemNetWt,
                scannedStoneWt: sysData.systemStoneWt,
                productId: sysData.productId
            },
            include: { product: true }
        });

        // Update Session Totals
        await prisma.stockVerification.update({
            where: { id: session.id },
            data: {
                totalScannedQty: { increment: 1 },
                totalScannedWt: { increment: newItem.scannedGrossWt }
            }
        });

        res.json(newItem);

    } catch (error) {
        console.error("Error scanning item:", error);
        res.status(500).json({ error: "Failed to scan item" });
    }
};

// 4. Update Scanned Item (Edit Mode)
exports.updateItem = async (req, res) => {
    try {
        const { itemId, scannedGrossWt, scannedStoneWt } = req.body;

        const item = await prisma.stockVerificationItem.findUnique({
            where: { id: parseInt(itemId) }
        });

        if (!item) return res.status(404).json({ error: "Item not found" });

        const scannedNetWt = parseFloat(scannedGrossWt) - parseFloat(scannedStoneWt || 0);

        // Determine status
        let status = item.status;
        if (parseFloat(scannedGrossWt) !== parseFloat(item.systemGrossWt)) {
            status = 'MISMATCHED_WEIGHT';
        }

        const updatedItem = await prisma.stockVerificationItem.update({
            where: { id: parseInt(itemId) },
            data: {
                scannedGrossWt,
                scannedStoneWt,
                scannedNetWt,
                status,
                isEdited: true
            }
        });

        // Recalculate Session Total (Naive approach: decrement old, increment new)
        await prisma.stockVerification.update({
            where: { id: item.verificationId },
            data: {
                totalScannedWt: {
                    decrement: item.scannedGrossWt,
                    increment: scannedGrossWt
                }
            }
        });

        res.json(updatedItem);

    } catch (error) {
        console.error("Error updating item:", error);
        res.status(500).json({ error: "Failed to update item" });
    }
};

// 5. Close Session
exports.closeSession = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.stockVerification.update({
            where: { id: parseInt(id) },
            data: { status: 'CLOSED', endDate: new Date() }
        });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to close session" });
    }
};
