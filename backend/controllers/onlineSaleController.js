const prisma = require('../utils/prismaClient');
const { postTransaction } = require('../services/dynamicPostingService');

// ─── Helpers ──────────────────────────────────────────────────
const generateOnlineSaleNo = () => {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `OS-${datePart}-${rand}`;
};

// ─── GET: SKU Details ──────────────────────────────────────────
exports.getSkuDetails = async (req, res) => {
    const { code } = req.params;
    const { branchId } = req.query;

    try {
        const barcode = await prisma.barcodeMaster.findFirst({
            where: {
                barcodeNo: code,
                ...(branchId ? { branchId: parseInt(branchId) } : {}),
                status: { not: 'SOLD' }
            },
            include: {
                product: { include: { category: true } },
                design: true,
                stones: {
                    include: { stone: true }
                },
                branch: { select: { id: true, name: true } }
            }
        });

        if (!barcode) {
            return res.status(404).json({ error: 'SKU not found or not available in this branch' });
        }

        if (barcode.status === 'IN_TRANSIT') {
            return res.status(400).json({ error: 'This SKU is already in transit' });
        }

        res.json({
            barcodeId: barcode.id,
            barcodeNo: barcode.barcodeNo,
            productId: barcode.productId,
            modelName: barcode.design?.name || barcode.product?.name || 'N/A',
            categoryName: barcode.product?.category?.name || 'N/A',
            categoryId: barcode.product?.categoryId || null,
            designCode: barcode.designCode || barcode.design?.designCode || '',
            purity: barcode.purity || barcode.product?.purity || (barcode.product?.baseTouch != null ? barcode.product.baseTouch.toString() : ''),
            karat: barcode.product?.karat || '',
            // Touch / base touch from product master and barcode
            baseTouch: barcode.baseTouch != null ? barcode.baseTouch.toString() : (barcode.product?.baseTouch != null ? barcode.product.baseTouch.toString() : ''),
            touch: parseFloat(barcode.touch || 0),
            touchCode: barcode.touchCode || barcode.design?.touchCode || '',
            grossWeight: parseFloat(barcode.grossWeight || 0),
            stoneWeight: parseFloat(barcode.stoneWeight || 0),
            netWeight: parseFloat(barcode.netWeight || 0),
            purchaseCost: parseFloat(barcode.purchaseCost || 0),
            stoneCharge: parseFloat(barcode.stoneCharge || 0),
            metalCost: parseFloat(barcode.metalCost || barcode.purchaseCost || 0),
            stoneCost: parseFloat(barcode.stoneCost || barcode.stoneCharge || 0),
            makingCost: parseFloat(barcode.makingCost || 0),
            hsnCode: barcode.product?.hsnCode || '',
            taxPercent: parseFloat(barcode.product?.taxPercent || barcode.product?.taxRate || 0),
            status: barcode.status,
            stones: (barcode.stones || []).map(s => ({
                stoneId: s.stoneId,
                stoneName: s.stone?.name || 'Stone',
                pieces: s.pieces || 0,
                weight: parseFloat(s.weight || 0),
                rate: parseFloat(s.rate || 0),
                amount: parseFloat(s.amount || 0)
            }))
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Bulk Stock (for Branch) ──────────────────────────────
exports.getBulkStock = async (req, res) => {
    const { branchId, category, purity, search, page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    try {
        const where = {
            status: 'Approved',
            ...(branchId ? { branchId: parseInt(branchId) } : {}),
            ...(purity ? { purity } : {}),
            ...(search ? {
                OR: [
                    { barcodeNo: { contains: search, mode: 'insensitive' } },
                    { designCode: { contains: search, mode: 'insensitive' } },
                    { design: { name: { contains: search, mode: 'insensitive' } } }
                ]
            } : {}),
            ...(category ? { product: { category: { name: { contains: category, mode: 'insensitive' } } } } : {})
        };

        const [items, total] = await Promise.all([
            prisma.barcodeMaster.findMany({
                where,
                include: {
                    product: { include: { category: true } },
                    design: true,
                    stones: { include: { stone: true } }
                },
                skip,
                take: parseInt(limit),
                orderBy: { createdAt: 'desc' }
            }),
            prisma.barcodeMaster.count({ where })
        ]);

        res.json({
            items: items.map(b => ({
                barcodeId: b.id,
                barcodeNo: b.barcodeNo,
                productId: b.productId,
                modelName: b.design?.name || b.product?.name || 'N/A',
                categoryName: b.product?.category?.name || 'N/A',
                categoryId: b.product?.categoryId || null,
                designCode: b.designCode || b.design?.designCode || '',
                purity: b.purity || '',
                grossWeight: parseFloat(b.grossWeight || 0),
                stoneWeight: parseFloat(b.stoneWeight || 0),
                netWeight: parseFloat(b.netWeight || 0),
                purchaseCost: parseFloat(b.purchaseCost || 0),
                stoneCharge: parseFloat(b.stoneCharge || 0),
                hsnCode: b.product?.hsnCode || '',
                taxPercent: parseFloat(b.product?.taxPercent || b.product?.taxRate || 0),
                stones: (b.stones || []).map(s => ({
                    stoneId: s.stoneId,
                    stoneName: s.stone?.name || 'Stone',
                    pieces: s.pieces || 0,
                    weight: parseFloat(s.weight || 0),
                    amount: parseFloat(s.amount || 0)
                }))
            })),
            total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit))
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── POST: Create Online Sale ─────────────────────────────────────
exports.createOnlineSale = async (req, res) => {
    const { 
        toBranchId, items, remarks, transferType, status = 'DRAFT',
        totalTaxAmount, cgstAmount, sgstAmount, igstAmount, roundOff, globalMetalRate 
    } = req.body;
    let fromBranchId = req.body.fromBranchId;
    const user = req.user || { id: 1 };

    if (user.role !== 'admin') {
        if (!user.branchId) return res.status(403).json({ error: 'User not assigned to branch' });
        fromBranchId = user.branchId;
    }

    // Validation
    if (!fromBranchId || isNaN(parseInt(fromBranchId))) {
        return res.status(400).json({ error: 'Valid source branch is required' });
    }
    if (!toBranchId || isNaN(parseInt(toBranchId))) {
        return res.status(400).json({ error: 'Valid destination branch is required' });
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            const branch = await tx.branch.findUnique({ where: { id: parseInt(fromBranchId) } });
            const billDate = branch?.billDate || new Date();
            const now = new Date();
            const effectiveDate = new Date(billDate);
            effectiveDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds());

            let totalGrossWt = 0, totalNetWt = 0, totalStoneWt = 0, totalValue = 0;
            const transferItems = [];
            const marginWhere = {
                fromBranchId: parseInt(fromBranchId),
                toBranchId: parseInt(toBranchId),
                isActive: true
            };
            const [metalMargins, stoneMargins] = await Promise.all([
                tx.marginMaster.findMany({ where: marginWhere }),
                tx.stoneMarginMaster.findMany({ where: marginWhere })
            ]);
            const metalMarginMap = new Map(metalMargins.map(m => [m.categoryId, parseFloat(m.marginPercentage || 0)]));
            const stoneMarginMap = new Map(stoneMargins.map(m => [m.stoneId, parseFloat(m.marginPercentage || 0)]));

            for (const item of items) {
                const qty = parseInt(item.quantity) || 1;
                const metalCost = parseFloat(item.metalCost || item.unitCost || 0);
                const stoneCost = parseFloat(item.stoneCost || item.stoneCharge || 0);
                const makingCost = parseFloat(item.makingCost || 0);

                // ── Override logic ──────────────────────────────────────────────
                // If user has entered an override metal value, use it for totals.
                // Original metalCost is always preserved for audit.
                const hasOverride = item.overrideMetalValue != null && item.overrideMetalValue !== '';
                const effectiveMetalCost = hasOverride
                    ? parseFloat(item.overrideMetalValue)
                    : metalCost;

                const totalCost = effectiveMetalCost + stoneCost + makingCost;
                const grossWt = parseFloat(item.grossWeight || 0);
                const netWt = parseFloat(item.netWeight || 0);
                const stoneWt = parseFloat(item.stoneWeight || 0);
                let categoryId = item.categoryId ? parseInt(item.categoryId) : null;
                let barcodeStones = Array.isArray(item.stones) ? item.stones : [];

                if (item.barcodeId) {
                    const barcode = await tx.barcodeMaster.findUnique({
                        where: { id: parseInt(item.barcodeId) },
                        include: {
                            product: { select: { categoryId: true } },
                            stones: true
                        }
                    });
                    categoryId = barcode?.product?.categoryId || categoryId;
                    barcodeStones = barcode?.stones || barcodeStones;
                }

                const metalMarginPercentage = categoryId ? (metalMarginMap.get(categoryId) || 0) : 0;
                const metalMarginAmount = effectiveMetalCost * (metalMarginPercentage / 100);
                const stoneMarginAmount = barcodeStones.reduce((sum, stone) => {
                    const pct = stoneMarginMap.get(parseInt(stone.stoneId)) || 0;
                    const amount = parseFloat(stone.amount || stone.barcodeStoneAmount || 0);
                    return sum + (amount * (pct / 100));
                }, 0);
                const stoneMarginPercentage = stoneCost > 0 ? (stoneMarginAmount / stoneCost) * 100 : 0;
                const marginAmount = metalMarginAmount + stoneMarginAmount;

                totalGrossWt += grossWt * qty;
                totalNetWt += netWt * qty;
                totalStoneWt += stoneWt * qty;
                totalValue += totalCost * qty;

                transferItems.push({
                    productId: item.productId ? parseInt(item.productId) : null,
                    barcodeId: item.barcodeId ? parseInt(item.barcodeId) : null,
                    barcodeNo: item.barcodeNo || null,
                    quantity: qty,
                    unitCost: effectiveMetalCost,  // effective (override-aware) unit cost
                    taxPercent: parseFloat(item.taxPercent || 0),
                    taxAmount: parseFloat(item.taxAmount || 0),
                    cgstAmount: parseFloat(item.cgstAmount || 0),
                    sgstAmount: parseFloat(item.sgstAmount || 0),
                    igstAmount: parseFloat(item.igstAmount || 0),
                    hsnCode: item.hsnCode || null,
                    totalCost: parseFloat(item.totalCost || totalCost),
                    grossWeight: grossWt,
                    netWeight: netWt,
                    stoneWeight: stoneWt,
                    metalCost,                     // original system-calculated value (preserved)
                    stoneCost,
                    makingCost,
                    salePrice: parseFloat(item.salePrice || 0),
                    purity: item.purity || null,
                    overrideMetalValue: hasOverride ? parseFloat(item.overrideMetalValue) : null,
                    baseTouch: item.baseTouch || null,
                    designCode: item.designCode || null,
                    modelName: item.modelName || null,
                    categoryName: item.categoryName || null,
                    marginPercentage: metalMarginPercentage,
                    marginAmount,
                    metalMarginPercentage,
                    metalMarginAmount,
                    stoneMarginPercentage,
                    stoneMarginAmount,
                });
            }

            // Ensure unique transfer number
            let transferNo;
            let tries = 0;
            do {
                transferNo = generateOnlineSaleNo();
                tries++;
                const existing = await tx.onlineSale.findUnique({ where: { transferNo } });
                if (!existing) break;
            } while (tries < 5);

            const onlineSale = await tx.onlineSale.create({
                data: {
                    transferNo,
                    fromBranchId: parseInt(fromBranchId),
                    toBranchId: parseInt(toBranchId),
                    transferType: transferType || 'NORMAL',
                    remarks,
                    transferDate: effectiveDate,
                    status: status === 'SUBMITTED' ? 'PENDING' : 'DRAFT',
                    createdById: user.id,
                    totalValue: parseFloat(req.body.totalValue || totalValue),
                    totalTaxAmount: parseFloat(totalTaxAmount || 0),
                    cgstAmount: parseFloat(cgstAmount || 0),
                    sgstAmount: parseFloat(sgstAmount || 0),
                    igstAmount: parseFloat(igstAmount || 0),
                    roundOff: parseFloat(roundOff || 0),
                    globalMetalRate: globalMetalRate ? parseFloat(globalMetalRate) : null,
                    isReceived: false,
                    visibleInReceive: false,
                    items: { create: transferItems }
                }
            });

            // If status is PENDING (submitted), lock the barcodes as IN_TRANSIT
            if (status === 'SUBMITTED') {
                for (const item of items) {
                    if (item.barcodeId) {
                        await tx.barcodeMaster.update({
                            where: { id: parseInt(item.barcodeId) },
                            data: { status: 'IN_TRANSIT' }
                        });
                    }
                }

                try {
                    await postTransaction(tx, 'ONLINE_SALE', { ...onlineSale, items: transferItems, totalAmount: totalValue }, user.id, `${transferNo}`, `Online Sale ${transferNo}`);
                } catch (e) { console.error('Accounting error:', e); }
            }

            return onlineSale;
        });

        res.status(201).json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── PUT: Approve Online Sale ─────────────────────────────────────
exports.approveOnlineSale = async (req, res) => {
    const { id } = req.params;
    const user = req.user || { id: 1 };
    try {
        const onlineSale = await prisma.onlineSale.findUnique({ where: { id: parseInt(id) } });
        if (!onlineSale) return res.status(404).json({ error: 'Online sale not found' });
        if (onlineSale.status !== 'PENDING') return res.status(400).json({ error: 'Only PENDING sales can be approved' });

        const updated = await prisma.onlineSale.update({
            where: { id: parseInt(id) },
            data: { status: 'APPROVED', approvedById: user.id, approvedAt: new Date() }
        });
        res.json(updated);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── PUT: Dispatch Online Sale ─────────────────────────────────────
exports.dispatchOnlineSale = async (req, res) => {
    const { id } = req.params;
    try {
        const onlineSale = await prisma.onlineSale.findUnique({ where: { id: parseInt(id) }, include: { items: true } });
        if (!onlineSale) return res.status(404).json({ error: 'Online sale not found' });
        if (!['APPROVED', 'PENDING'].includes(onlineSale.status)) return res.status(400).json({ error: 'Online sale cannot be dispatched in current state' });

        await prisma.$transaction(async (tx) => {
            // Lock barcodes as IN_TRANSIT if not already done
            for (const item of onlineSale.items) {
                if (item.barcodeId) {
                    await tx.barcodeMaster.updateMany({
                        where: { id: item.barcodeId, status: { notIn: ['IN_TRANSIT', 'SOLD'] } },
                        data: { status: 'IN_TRANSIT' }
                    });
                }
            }
            await tx.onlineSale.update({
                where: { id: parseInt(id) },
                data: { 
                    status: 'DISPATCHED', 
                    dispatchedById: req.user?.id || 1,
                    dispatchedAt: new Date(),
                    visibleInReceive: true
                }
            });
        });

        res.json({ message: 'Online sale dispatched successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── PUT: Receive Online Sale ─────────────────────────────────────
exports.receiveOnlineSale = async (req, res) => {
    const { id } = req.params;
    const user = req.user || { id: 1 };

    try {
        const result = await prisma.$transaction(async (tx) => {
            const onlineSale = await tx.onlineSale.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!onlineSale) throw new Error('Online sale not found');
            if (!['PENDING', 'APPROVED', 'DISPATCHED'].includes(onlineSale.status)) {
                throw new Error('Online sale already processed');
            }

            // 1. Update status
            await tx.onlineSale.update({
                where: { id: parseInt(id) },
                data: { 
                    status: 'RECEIVED', 
                    receivedById: user.id, 
                    receivedAt: new Date(),
                    isReceived: true,
                    visibleInReceive: false
                }
            });

            // 2. Move barcodes to destination branch & update Stock Balance
            for (const item of onlineSale.items) {
                if (item.barcodeId) {
                    await tx.barcodeMaster.update({
                        where: { id: item.barcodeId },
                        data: { branchId: onlineSale.toBranchId, status: 'Approved' }
                    });
                }
                
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: onlineSale.toBranchId, productId: item.productId } },
                        update: { 
                            quantity: { increment: item.quantity },
                            grossWeight: { increment: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
                            netWeight: { increment: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
                        },
                        create: { 
                            branchId: onlineSale.toBranchId, 
                            productId: item.productId, 
                            quantity: item.quantity,
                            grossWeight: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1),
                            netWeight: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1)
                        }
                    });
                }
            }

            // 3. Accounting
            const totalAmount = onlineSale.totalValue || onlineSale.items.reduce((s, i) => s + parseFloat(i.totalCost || 0), 0);
            try {
                await postTransaction(tx, 'ONLINE_SALE_RECEIPT', { ...onlineSale, totalAmount }, user.id, `OSR-${onlineSale.id}`, `Online Sale Receipt #${onlineSale.id}`);
            } catch (e) { console.error('Accounting error:', e); }

            return { message: 'Online sale received successfully' };
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Online Sales List ───────────────────────────────────────
exports.getOnlineSales = async (req, res) => {
    const { type, branchId: queryBranchId, status, search, page = 1, limit = 50 } = req.query;
    let branchId = queryBranchId;

    if (req.user.role !== 'admin') {
        branchId = req.user.branchId;
    }

    const parsedBranchId = branchId ? parseInt(branchId) : null;

    const currentBranchId = parsedBranchId || req.user.branchId;

    const where = {
        ...(status ? { status } : {}),
        ...(search ? {
            OR: [
                { transferNo: { contains: search, mode: 'insensitive' } },
                { items: { some: { barcodeNo: { contains: search, mode: 'insensitive' } } } }
            ]
        } : {})
    };

    // Strict tab filtering
    if (type === 'outgoing') {
        if (currentBranchId) where.fromBranchId = currentBranchId;
    } else if (type === 'incoming') {
        if (currentBranchId) where.toBranchId = currentBranchId;
    } else {
        // For general list or when type is not specified, scope to branch if not admin
        // or if a branch context is available.
        if (currentBranchId) {
            where.OR = [
                { fromBranchId: currentBranchId },
                { toBranchId: currentBranchId }
            ];
        }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    try {
        const [onlineSales, total] = await Promise.all([
            prisma.onlineSale.findMany({
                where,
                include: {
                    fromBranch: true,
                    toBranch: true,
                    createdBy: { select: { name: true, username: true } },
                    approvedBy: { select: { name: true, username: true } },
                    dispatchedBy: { select: { name: true, username: true } },
                    receivedBy: { select: { name: true, username: true } },
                    cancelRequest: {
                        include: {
                            requestedBy: { select: { name: true, username: true } },
                            admin: { select: { name: true, username: true } }
                        }
                    },
                    items: {
                        include: {
                            product: { include: { category: true } }
                        }
                    }
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: parseInt(limit)
            }),
            prisma.onlineSale.count({ where })
        ]);

        res.json({ onlineSales, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── POST: Request Cancellation ──────────────────────────────────
exports.requestOnlineSaleCancellation = async (req, res) => {
    const { id } = req.params;
    const { adminId, reason } = req.body;
    const requestedById = req.user.id;

    if (!reason) {
        return res.status(400).json({ error: "Reason for cancellation is required" });
    }

    try {
        const onlineSale = await prisma.onlineSale.findUnique({
            where: { id: parseInt(id) },
            include: { cancelRequest: true }
        });

        if (!onlineSale) {
            return res.status(404).json({ error: "Online sale not found" });
        }

        if (onlineSale.status === 'RECEIVED' || onlineSale.status === 'CANCELLED') {
            return res.status(400).json({ error: `Cannot request cancellation for order with status ${onlineSale.status}` });
        }

        if (onlineSale.cancelRequest && onlineSale.cancelRequest.status === 'PENDING') {
            return res.status(400).json({ error: "A cancellation request is already pending for this order" });
        }

        const request = await prisma.onlineSaleCancelRequest.upsert({
            where: { onlineSaleId: parseInt(id) },
            update: {
                requestedById,
                adminId: parseInt(adminId),
                reason,
                status: 'PENDING',
                adminNote: null
            },
            create: {
                onlineSaleId: parseInt(id),
                requestedById,
                adminId: parseInt(adminId),
                reason,
                status: 'PENDING'
            }
        });

        // Optional: Create a notification for the admin
        await prisma.notification.create({
            data: {
                userId: parseInt(adminId),
                title: "Online Sale Cancellation Request",
                message: `User ${req.user.username} requested to cancel Order #${onlineSale.transferNo || onlineSale.id}. Reason: ${reason}`,
                type: "APPROVAL_REQUEST",
                link: "/inventory/online-sale"
            }
        });

        res.json({ message: "Cancellation request sent successfully", request });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── POST: Handle Cancellation Action (Approve/Reject) ────────────
exports.handleOnlineSaleCancelAction = async (req, res) => {
    const { id } = req.params; // Request ID
    const { action, adminNote } = req.body; // action: 'APPROVE' or 'REJECT'
    const adminId = req.user.id;

    try {
        const cancelRequest = await prisma.onlineSaleCancelRequest.findUnique({
            where: { id: parseInt(id) },
            include: { onlineSale: { include: { items: true } } }
        });

        if (!cancelRequest) {
            return res.status(404).json({ error: "Cancellation request not found" });
        }

        if (cancelRequest.status !== 'PENDING') {
            return res.status(400).json({ error: "This request has already been processed" });
        }

        if (action === 'APPROVE') {
            await prisma.$transaction(async (tx) => {
                const onlineSale = cancelRequest.onlineSale;

                // 1. Restore Stock
                for (const item of onlineSale.items) {
                    if (item.barcodeId) {
                        await tx.barcodeMaster.update({
                            where: { id: item.barcodeId },
                            data: { status: 'Approved' }
                        });
                    }
                    
                    if (item.productId && onlineSale.status !== 'DRAFT') {
                        await tx.productStock.update({
                            where: { branchId_productId: { branchId: onlineSale.fromBranchId, productId: item.productId } },
                            data: { 
                                quantity: { increment: item.quantity },
                                grossWeight: { increment: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
                                netWeight: { increment: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
                            }
                        });
                    }
                }

                // 2. Update Order Status
                await tx.onlineSale.update({
                    where: { id: onlineSale.id },
                    data: { status: 'CANCELLED' }
                });

                // 3. Update Request Status
                await tx.onlineSaleCancelRequest.update({
                    where: { id: parseInt(id) },
                    data: { status: 'APPROVED', adminNote }
                });
            });

            return res.json({ message: "Cancellation approved and order cancelled" });
        } else if (action === 'REJECT') {
            await prisma.onlineSaleCancelRequest.update({
                where: { id: parseInt(id) },
                data: { status: 'REJECTED', adminNote }
            });

            return res.json({ message: "Cancellation request rejected" });
        } else {
            return res.status(400).json({ error: "Invalid action" });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Cancel Request Status for Order ─────────────────────────
exports.getOnlineSaleCancelStatus = async (req, res) => {
    const { id } = req.params; // Online Sale ID

    try {
        const request = await prisma.onlineSaleCancelRequest.findUnique({
            where: { onlineSaleId: parseInt(id) },
            include: {
                requestedBy: { select: { name: true, username: true } },
                admin: { select: { name: true, username: true } }
            }
        });
        res.json(request);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: All Pending Cancel Requests for Admin ────────────────────
exports.getPendingCancelRequests = async (req, res) => {
    try {
        const requests = await prisma.onlineSaleCancelRequest.findMany({
            where: {
                status: 'PENDING',
                adminId: req.user.id
            },
            include: {
                requestedBy: { select: { name: true, username: true } },
                onlineSale: {
                    include: {
                        fromBranch: true,
                        toBranch: true,
                        items: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Cancel Approval History (for Settings module) ─────────────
exports.getCancelApprovalHistory = async (req, res) => {
    const { status, dateFrom, dateTo, search } = req.query;
    const user = req.user;

    try {
        const where = {};

        // Role-based scoping
        if (user.role !== 'admin') {
            where.requestedById = user.id;
        } else if (user.branchId) {
            // Admin: filter by branch via the onlineSale's fromBranchId or toBranchId
            where.onlineSale = {
                OR: [
                    { fromBranchId: parseInt(user.branchId) },
                    { toBranchId: parseInt(user.branchId) }
                ]
            };
        }

        // Status filter
        if (status && status !== 'ALL') {
            where.status = status;
        }

        // Date range filter
        if (dateFrom || dateTo) {
            where.createdAt = {};
            if (dateFrom) where.createdAt.gte = new Date(dateFrom);
            if (dateTo) {
                const end = new Date(dateTo);
                end.setHours(23, 59, 59, 999);
                where.createdAt.lte = end;
            }
        }

        // Search by Sale No
        if (search) {
            where.onlineSale = {
                ...(where.onlineSale || {}),
                transferNo: { contains: search, mode: 'insensitive' }
            };
        }

        const records = await prisma.onlineSaleCancelRequest.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                onlineSale: {
                    include: {
                        fromBranch: { select: { name: true } },
                        toBranch: { select: { name: true } },
                        _count: { select: { items: true } },
                        createdBy: { select: { name: true, username: true } },
                        approvedBy: { select: { name: true, username: true } },
                        dispatchedBy: { select: { name: true, username: true } },
                        receivedBy: { select: { name: true, username: true } }
                    }
                },
                requestedBy: { select: { id: true, name: true, username: true } },
                admin: { select: { id: true, name: true, username: true } }
            }
        });

        res.json(records);
    } catch (err) {
        console.error('getCancelApprovalHistory error:', err);
        res.status(500).json({ error: err.message });
    }
};
