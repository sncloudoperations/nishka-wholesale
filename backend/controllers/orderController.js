const prisma = require('../utils/prismaClient');

const notificationController = require('./notificationController');

// Helper to generate order number
const generateOrderNumber = async () => {
    const today = new Date();
    const dateStr = today.getFullYear().toString().slice(-2) +
        (today.getMonth() + 1).toString().padStart(2, '0') +
        today.getDate().toString().padStart(2, '0');

    const count = await prisma.order.count({
        where: {
            orderNumber: { startsWith: `ORD-${dateStr}` }
        }
    });

    return `ORD-${dateStr}-${(count + 1).toString().padStart(4, '0')}`;
};

// Create Order
exports.createOrder = async (req, res) => {
    const { items, targetBranchId, remarks } = req.body;
    let branchId = req.user.branchId;

    // If user has no branch (e.g. Admin), allow them to specify source branch
    if (!branchId && req.body.branchId) {
        branchId = parseInt(req.body.branchId);
    }

    if (!branchId) {
        return res.status(400).json({ error: 'Your account is not assigned to a branch. Please select a source branch.' });
    }

    if (!items || items.length === 0) {
        return res.status(400).json({ error: 'Order must contain items' });
    }

    try {
        const orderNumber = await generateOrderNumber();

        // Calculate totals and validate items
        let totalItems = 0;
        let totalWeight = 0;

        const orderItemsData = [];
        for (const item of items) {
            const model = await prisma.productModel.findUnique({
                where: { id: parseInt(item.modelId) }
            });

            if (!model) {
                throw new Error(`Model with ID ${item.modelId} not found`);
            }

            const quantity = parseInt(item.quantity) || 1;
            totalItems += quantity;

            // If expectedWeight is not provided, use minTagWeight from model as a baseline
            const expectedWeight = item.expectedWeight ? parseFloat(item.expectedWeight) : (parseFloat(model.minTagWeight) || 0) * quantity;
            totalWeight += expectedWeight;

            orderItemsData.push({
                modelId: model.id,
                quantity,
                expectedWeight
            });
        }

        const order = await prisma.order.create({
            data: {
                orderNumber,
                branchId,
                targetBranchId: targetBranchId ? parseInt(targetBranchId) : null,
                remarks,
                totalItems,
                totalWeight,
                status: 'PENDING',
                items: {
                    create: orderItemsData
                }
            },
            include: {
                items: {
                    include: { model: true }
                },
                branch: true // Include branch info for notification
            }
        });

        // NOTIFICATION LOGIC: Notify all Head Office users
        try {
            const hoUsers = await prisma.user.findMany({
                where: {
                    branch: {
                        type: 'HEAD_OFFICE'
                    }
                }
            });

            for (const user of hoUsers) {
                await notificationController.createNotification(
                    user.id,
                    'New Order Received',
                    `Branch ${order.branch.name} has placed a new order #${order.orderNumber}`,
                    'ORDER',
                    `/oms/orders`
                );
            }
        } catch (notifError) {
            console.error('Failed to send notifications:', notifError);
            // Don't fail the request if notifications fail
        }

        res.status(201).json(order);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get All Orders (for the user's branch - either sent or received)
exports.getAllOrders = async (req, res) => {
    const branchId = req.user.branchId;
    const { type } = req.query; // 'sent' or 'received' or null (all)

    try {
        const where = {};

        // If user has a branch, filter by that branch
        if (branchId) {
            if (type === 'sent') {
                where.branchId = branchId;
            } else if (type === 'received') {
                where.targetBranchId = branchId;
            } else {
                where.OR = [
                    { branchId },
                    { targetBranchId: branchId }
                ];
            }
        }
        // If no branchId (Admin), 'where' remains empty -> returns all orders

        const orders = await prisma.order.findMany({
            where,
            include: {
                branch: { select: { name: true } },
                targetBranch: { select: { name: true } },
                items: {
                    include: {
                        model: {
                            include: { category: { select: { name: true } } }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get Order By ID
exports.getOrderById = async (req, res) => {
    const { id } = req.params;
    try {
        const order = await prisma.order.findUnique({
            where: { id: parseInt(id) },
            include: {
                branch: { select: { name: true } },
                targetBranch: { select: { name: true } },
                items: {
                    include: {
                        model: {
                            include: { category: { select: { name: true } } }
                        }
                    }
                }
            }
        });
        if (!order) return res.status(404).json({ error: 'Order not found' });
        res.json(order);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Update Order Status
// Update Order Status
exports.updateOrderStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    // Status validation
    const validStatuses = ['PENDING', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
    }

    try {
        const order = await prisma.order.findUnique({
            where: { id: parseInt(id) }
        });

        if (!order) return res.status(404).json({ error: 'Order not found' });

        const user = req.user;
        const userBranchId = user.branchId;

        // Fetch user's branch details to check type (HO or Branch)
        let userBranchType = 'BRANCH';
        if (userBranchId) {
            const branch = await prisma.branch.findUnique({ where: { id: userBranchId } });
            if (branch) userBranchType = branch.type;
        } else if (user.role === 'admin') {
            userBranchType = 'HEAD_OFFICE'; // Treat admin as HO
        }

        // PERMISSION LOGIC
        let isAllowed = false;

        // Case 1: Receiving the order (Status -> DELIVERED)
        // Allowed if user is at the Target Branch AND Order is currently SHIPPED
        if (status === 'DELIVERED') {
            if (userBranchId === order.targetBranchId && order.status === 'SHIPPED') {
                isAllowed = true;
            } else if (userBranchType === 'HEAD_OFFICE') {
                isAllowed = true; // HO can also mark as delivered if needed
            }
        }
        // Case 2: Any other status change
        // Allowed ONLY for Head Office users
        else {
            if (userBranchType === 'HEAD_OFFICE') {
                isAllowed = true;
            }
        }

        if (!isAllowed) {
            return res.status(403).json({
                error: 'You do not have permission to perform this action. Only Head Office can change status, or Target Branch can receive shipped orders.'
            });
        }

        const updatedOrder = await prisma.order.update({
            where: { id: parseInt(id) },
            data: { status }
        });

        // Notify Origin Branch if status changes (Optional enhancement)
        if (status === 'SHIPPED' || status === 'DELIVERED' || status === 'CANCELLED') {
            try {
                // Notify users of the origin branch
                const originUsers = await prisma.user.findMany({ where: { branchId: order.branchId } });
                for (const u of originUsers) {
                    await notificationController.createNotification(
                        u.id,
                        `Order ${status}`,
                        `Your Order #${order.orderNumber} is now ${status}`,
                        'ORDER',
                        `/oms/orders`
                    );
                }
            } catch (e) { console.error("Notif error", e); }
        }

        res.json(updatedOrder);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
