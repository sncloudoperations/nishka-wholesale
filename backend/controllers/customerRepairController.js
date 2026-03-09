const prisma = require('../utils/prismaClient');

// Helper to generate unique repair number
const generateRepairNo = async (branchId) => {
    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    const prefix = `REP-${branch?.storeNumber || '00'}`;
    const count = await prisma.customerRepair.count({
        where: { repairNo: { startsWith: prefix } }
    });
    return `${prefix}-${(count + 1).toString().padStart(4, '0')}`;
};

exports.createRepair = async (req, res) => {
    try {
        const { customerId, branchId, expectedDeliveryDate, items, advancePaid, remarks } = req.body;

        if (!customerId || !branchId || !items || items.length === 0) {
            return res.status(400).json({ error: 'Customer, Branch, and Items are required' });
        }

        const repairNo = await generateRepairNo(branchId);

        let totalEstimatedCost = 0;
        const processedItems = items.map(item => {
            const cost = parseFloat(item.estimatedCost || 0);
            totalEstimatedCost += cost;
            return {
                ...item,
                grossWeight: parseFloat(item.grossWeight || 0),
                netWeight: parseFloat(item.netWeight || 0),
                estimatedCost: cost,
                finalCost: cost, // Defaults to estimated initially
            };
        });

        const repair = await prisma.customerRepair.create({
            data: {
                repairNo,
                customerId: parseInt(customerId),
                branchId: parseInt(branchId),
                receivedById: req.user.id,
                expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
                totalEstimatedCost,
                advancePaid: parseFloat(advancePaid || 0),
                remarks,
                items: {
                    create: processedItems
                }
            },
            include: {
                customer: true,
                items: true
            }
        });

        res.status(201).json(repair);
    } catch (error) {
        console.error('Error creating repair:', error);
        res.status(500).json({ error: 'Failed to create repair job' });
    }
};

exports.getRepairs = async (req, res) => {
    try {
        const { status, branchId, search, page = 1, limit = 20 } = req.query;

        const where = {};
        if (status) where.status = status;
        if (branchId) where.branchId = parseInt(branchId);
        if (search) {
            where.OR = [
                { repairNo: { contains: search, mode: 'insensitive' } },
                { customer: { name: { contains: search, mode: 'insensitive' } } },
                { customer: { phone: { contains: search, mode: 'insensitive' } } }
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [repairs, total] = await Promise.all([
            prisma.customerRepair.findMany({
                where,
                include: {
                    customer: { select: { name: true, phone: true } },
                    branch: { select: { name: true } },
                    _count: { select: { items: true } }
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: parseInt(limit)
            }),
            prisma.customerRepair.count({ where })
        ]);

        res.json({
            repairs,
            total,
            pages: Math.ceil(total / limit)
        });
    } catch (error) {
        console.error('Error fetching repairs:', error);
        res.status(500).json({ error: 'Failed to fetch repairs' });
    }
};

exports.getRepairById = async (req, res) => {
    try {
        const repair = await prisma.customerRepair.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                customer: true,
                branch: true,
                items: true,
                receivedBy: { select: { name: true, username: true } }
            }
        });

        if (!repair) return res.status(404).json({ error: 'Repair not found' });
        res.json(repair);
    } catch (error) {
        console.error('Error fetching repair details:', error);
        res.status(500).json({ error: 'Failed to fetch repair details' });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, remarks } = req.body;

        const validStatuses = ['RECEIVED', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status update' });
        }

        const updated = await prisma.customerRepair.update({
            where: { id: parseInt(id) },
            data: {
                status,
                ...(remarks && { remarks: remarks !== undefined ? remarks : undefined })
            }
        });

        res.json(updated);
    } catch (error) {
        console.error('Error updating repair status:', error);
        res.status(500).json({ error: 'Failed to update repair status' });
    }
};

exports.deliverRepair = async (req, res) => {
    try {
        const { id } = req.params;
        const { items, paymentMethod, paidAmount } = req.body;

        let totalFinalCost = 0;

        // Use a transaction for delivery and billing
        const result = await prisma.$transaction(async (tx) => {
            const repair = await tx.customerRepair.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!repair || repair.status === 'DELIVERED') {
                throw new Error('Repair not found or already delivered');
            }

            // Update item final costs
            for (const submittedItem of items) {
                const finalCost = parseFloat(submittedItem.finalCost || 0);
                totalFinalCost += finalCost;

                await tx.customerRepairItem.update({
                    where: { id: parseInt(submittedItem.id) },
                    data: { finalCost }
                });
            }

            // Calculate remaining balance to be paid
            const balanceDue = totalFinalCost - parseFloat(repair.advancePaid);
            const actualPaid = parseFloat(paidAmount || 0);

            // Mark as delivered
            const updatedRepair = await tx.customerRepair.update({
                where: { id: repair.id },
                data: {
                    status: 'DELIVERED',
                    totalFinalCost
                }
            });

            // Create Payment entry if any payment is collected at delivery
            if (actualPaid > 0) {
                await tx.payment.create({
                    data: {
                        type: 'IN',
                        amount: actualPaid,
                        mode: paymentMethod || 'CASH',
                        description: `Final Payment for Repair ${repair.repairNo}`,
                        customerId: repair.customerId,
                        branchId: repair.branchId,
                    }
                });
            }

            return updatedRepair;
        });

        res.json({ message: 'Repair delivered successfully', result });
    } catch (error) {
        console.error('Error delivering repair:', error);
        res.status(500).json({ error: error.message || 'Failed to deliver repair' });
    }
};
