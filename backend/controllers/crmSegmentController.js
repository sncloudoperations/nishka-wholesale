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

        // Criteria based dynamic filtering
        if (segment.criteria && Object.keys(segment.criteria).length > 0) {
            const { 
                minPurchase, 
                minVisits, 
                customerType, 
                minBalance, 
                schemeStatus, 
                lastActivityDays 
            } = segment.criteria;
            
            const where = { branchId: segment.branchId };
            if (customerType) where.customerType = customerType;

            // Fetch base data
            let customers = await prisma.customer.findMany({
                where,
                include: {
                    sales: { select: { totalAmount: true, saleDate: true, status: true } },
                    crmVisits: { select: { visitDate: true } },
                    schemeRegistrations: { select: { status: true } },
                    payments: { select: { amount: true } }
                }
            });

            // Filter dynamically based on CRM intelligence
            let results = customers.filter(c => {
                const totalSales = c.sales.reduce((sum, s) => sum + (s.status === 'completed' ? Number(s.totalAmount) : 0), 0);
                const totalPayments = c.payments.reduce((sum, p) => sum + Number(p.amount), 0);
                const balance = totalSales - totalPayments;
                
                const visitCount = c.crmVisits.length;
                const hasActiveScheme = c.schemeRegistrations.some(r => r.status === 'active' || r.status === 'ACTIVE');
                
                // Recency calculation
                const allActivityDates = [
                    ...c.sales.map(s => new Date(s.saleDate).getTime()),
                    ...c.crmVisits.map(v => new Date(v.visitDate).getTime())
                ];
                const lastActivity = allActivityDates.length > 0 ? Math.max(...allActivityDates) : 0;
                const daysSinceActivity = lastActivity > 0 ? (Date.now() - lastActivity) / (1000 * 60 * 60 * 24) : Infinity;

                if (minPurchase && totalSales < Number(minPurchase)) return false;
                if (minVisits && visitCount < Number(minVisits)) return false;
                if (minBalance && balance < Number(minBalance)) return false;
                if (schemeStatus && schemeStatus === 'ACTIVE' && !hasActiveScheme) return false;
                if (lastActivityDays && daysSinceActivity > Number(lastActivityDays)) return false;
                
                return true;
            }).map(c => ({
                id: c.id,
                name: c.name,
                phone: c.phone,
                email: c.email,
                customerType: c.customerType
            }));

            // If static customers exist, merge them (unique)
            if (segment.customers.length > 0) {
                const combined = [...results];
                segment.customers.forEach(sc => {
                    if (!combined.find(r => r.id === sc.id)) combined.push(sc);
                });
                return res.json(combined);
            }

            return res.json(results);
        }

        res.json(segment.customers);
    } catch (error) {
        console.error('Segmentation Filter Error:', error);
        res.status(500).json({ error: error.message });
    }
};
