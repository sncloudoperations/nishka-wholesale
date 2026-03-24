const prisma = require('../utils/prismaClient');

exports.getSegments = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const segments = await prisma.cRMSegment.findMany({
            where,
            include: {
                _count: { select: { customers: true, campaigns: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(segments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createSegment = async (req, res) => {
    const { name, description, criteria, customerIds } = req.body;
    try {
        const segment = await prisma.cRMSegment.create({
            data: {
                name,
                description,
                criteria: criteria || {},
                branchId: req.user.branchId,
                customers: customerIds ? {
                    connect: customerIds.map(id => ({ id: parseInt(id) }))
                } : undefined
            }
        });
        res.json(segment);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateSegment = async (req, res) => {
    const { id } = req.params;
    const { name, description, criteria, customerIds } = req.body;
    try {
        const segment = await prisma.cRMSegment.update({
            where: { id: parseInt(id) },
            data: {
                name,
                description,
                criteria: criteria || undefined,
                customers: customerIds ? {
                    set: customerIds.map(id => ({ id: parseInt(id) }))
                } : undefined
            }
        });
        res.json(segment);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteSegment = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.cRMSegment.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Segment deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getSegmentCustomers = async (req, res) => {
    const { id } = req.params;
    try {
        const segment = await prisma.cRMSegment.findUnique({
            where: { id: parseInt(id) },
            include: {
                customers: {
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                        email: true,
                        customerType: true
                    }
                }
            }
        });
        if (!segment) return res.status(404).json({ error: 'Segment not found' });
        res.json(segment.customers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
