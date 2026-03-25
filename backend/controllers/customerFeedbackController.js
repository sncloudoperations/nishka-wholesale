const prisma = require('../utils/prismaClient');

/**
 * Get customers who made a purchase recently but haven't given feedback yet.
 */
exports.getDailyFeedbackFeed = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let dateQuery = {};

        if (startDate && endDate) {
            dateQuery = { gte: new Date(startDate), lte: new Date(endDate) };
        } else {
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            dateQuery = { gte: sevenDaysAgo };
        }

        const sales = await prisma.sale.findMany({
            where: {
                saleDate: dateQuery,
                status: 'completed',
                customerId: { not: null },
                // Only show sales that don't have feedback yet
                customerFeedback: {
                    none: {}
                },
                ...(req.user.role !== 'admin' && req.user.branchId ? { branchId: req.user.branchId } : {})
            },
            include: {
                customer: true,
                branch: { select: { name: true } },
                salesman: { select: { id: true, name: true } }
            },
            orderBy: { saleDate: 'desc' }
        });

        // 2. Also fetch recently created customers who haven't made a sale and haven't given feedback
        const newCustomers = await prisma.customer.findMany({
            where: {
                createdAt: dateQuery,
                customerFeedback: { none: {} },
                sales: { none: {} }, // Only those who haven't made a sale (to avoid duplicates in the feed)
                ...(req.user.role !== 'admin' && req.user.branchId ? { branchId: req.user.branchId } : {})
            },
            include: {
                branch: { select: { name: true } }
            }
        });

        // 3. Combine and normalize
        const feedItems = [
            ...sales.map(s => ({
                id: s.id, // Original Sale ID
                feedId: `sale-${s.id}`, // Unique identifying string for React key
                isSale: true,
                customerId: s.customerId,
                customer: s.customer,
                invoiceNumber: s.invoiceNumber,
                totalAmount: parseFloat(s.totalAmount),
                saleDate: s.saleDate,
                branch: s.branch?.name,
                salesmanId: s.salesmanId,
                salesmanName: s.salesman?.name
            })),
            ...newCustomers.map(c => ({
                id: null, // No Sale ID
                feedId: `cust-${c.id}`, // Unique identifying string for React key
                isSale: false,
                customerId: c.id,
                customer: c,
                invoiceNumber: 'NEW REGISTRATION',
                totalAmount: 0,
                saleDate: c.createdAt,
                branch: c.branch?.name
            }))
        ];

        // Sort by date descending
        feedItems.sort((a, b) => new Date(b.saleDate) - new Date(a.saleDate));

        res.json(feedItems);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Save new customer feedback.
 */
exports.createFeedback = async (req, res) => {
    const { customerId, saleId, salesmanId, visitId, rating, experience, feedback, source } = req.body;
    try {
        const result = await prisma.customerFeedback.create({
            data: {
                customerId: parseInt(customerId),
                saleId: saleId ? parseInt(saleId) : null,
                visitId: visitId ? parseInt(visitId) : null,
                salesmanId: salesmanId ? parseInt(salesmanId) : null,
                userId: req.user.id,
                rating: parseInt(rating),
                experience: experience || 'GOOD',
                feedback,
                source: source || 'CALL',
                branchId: req.user.branchId
            }
        });
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get all collected feedback for history/reporting.
 */
exports.getFeedbackHistory = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const where = {};

        if (startDate && endDate) {
            where.collectedAt = { gte: new Date(startDate), lte: new Date(endDate) };
        }
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const history = await prisma.customerFeedback.findMany({
            where,
            include: {
                customer: { select: { name: true, phone: true, city: true } },
                employee: { select: { name: true } },
                salesman: { select: { name: true } },
                sale: { select: { invoiceNumber: true, totalAmount: true, saleDate: true } }
            },
            orderBy: { collectedAt: 'desc' }
        });
        res.json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Update existing feedback.
 */
exports.updateFeedback = async (req, res) => {
    const { id } = req.params;
    const { rating, experience, feedback, salesmanId } = req.body;
    try {
        const result = await prisma.customerFeedback.update({
            where: { id: parseInt(id) },
            data: {
                rating: parseInt(rating),
                experience,
                feedback,
                salesmanId: salesmanId ? parseInt(salesmanId) : null
            }
        });
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get latest visit info for a customer to auto-assign staff.
 */
exports.getLatestVisitStaff = async (req, res) => {
    const { customerId } = req.params;
    try {
        const latestVisit = await prisma.cRMVisit.findFirst({
            where: { customerId: parseInt(customerId) },
            orderBy: { visitDate: 'desc' },
            select: { id: true, assignedTo: true }
        });
        res.json(latestVisit);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
