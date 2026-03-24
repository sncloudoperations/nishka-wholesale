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

        // If there are no static customers but there is criteria, filter dynamically
        if (segment.customers.length === 0 && segment.criteria && Object.keys(segment.criteria).length > 0) {
            const { minPurchase, minVisits, customerType } = segment.criteria;
            
            const where = { branchId: segment.branchId };
            if (customerType) where.customerType = customerType;

            let customers = await prisma.customer.findMany({
                where,
                include: {
                    sales: { select: { totalAmount: true } },
                    crmVisits: { select: { id: true } }
                }
            });

            // Apply advanced filters
            customers = customers.filter(c => {
                const totalSales = c.sales.reduce((sum, s) => sum + Number(s.totalAmount), 0);
                const visitCount = c.crmVisits.length;

                if (minPurchase && totalSales < Number(minPurchase)) return false;
                if (minVisits && visitCount < Number(minVisits)) return false;
                
                return true;
            });

            return res.json(customers.map(c => ({
                id: c.id,
                name: c.name,
                phone: c.phone,
                email: c.email,
                customerType: c.customerType
            })));
        }

        res.json(segment.customers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
