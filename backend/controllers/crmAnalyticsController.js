const prisma = require('../utils/prismaClient');

exports.getPerformanceStats = async (req, res) => {
    try {
        const branchId = req.user.branchId;
        const where = branchId ? { branchId } : {};

        const [staffStats, totalWonValue] = await Promise.all([
            prisma.user.findMany({
                where: { 
                    branchId,
                    role: { in: ['user', 'admin'] } 
                },
                select: {
                    id: true,
                    name: true,
                    deals: {
                        where: { stage: 'WON' },
                        select: { value: true }
                    },
                    crmTasks: {
                        where: { status: 'COMPLETED' },
                        select: { id: true }
                    },
                    crmInteractions: {
                        select: { id: true }
                    }
                }
            }),
            prisma.deal.aggregate({
                where: { ...where, stage: 'WON' },
                _sum: { value: true }
            })
        ]);

        const processedStats = staffStats.map(staff => ({
            id: staff.id,
            name: staff.name,
            totalSales: staff.deals.reduce((acc, d) => acc + parseFloat(d.value || 0), 0),
            dealsWon: staff.deals.length,
            tasksCompleted: staff.crmTasks.length,
            interactions: staff.crmInteractions.length
        }));

        res.json({
            staffPerformance: processedStats,
            totalWonValue: totalWonValue._sum.value || 0
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getCRMAnalytics = async (req, res) => {
    try {
        const branchId = req.user.branchId;
        const { startDate, endDate } = req.query;
        const where = branchId ? { branchId } : {};
        
        // Date filters for trends and periodic metrics
        const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const end = endDate ? new Date(endDate) : new Date();
        end.setHours(23, 59, 59, 999);

        const periodWhere = {
            ...where,
            createdAt: { gte: start, lte: end }
        };

        const salePeriodWhere = {
            ...where,
            saleDate: { gte: start, lte: end },
            status: 'completed'
        };

        const visitPeriodWhere = {
            ...where,
            visitDate: { gte: start, lte: end }
        };

        // Parallel Aggregation
        const [
            totalCustomers,
            activeCustomers,
            dealStats,
            leadStats,
            visitStats,
            segmentStats,
            revenueSummary,
            conversionDeals,
            monthlySales
        ] = await Promise.all([
            prisma.customer.count({ where }),
            prisma.customer.count({ 
                where: { 
                    ...where, 
                    OR: [
                        { sales: { some: { saleDate: { gte: new Date(Date.now() - 60*24*60*60*1000) } } } },
                        { crmVisits: { some: { visitDate: { gte: new Date(Date.now() - 60*24*60*60*1000) } } } }
                    ]
                } 
            }),
            prisma.deal.groupBy({
                by: ['stage'],
                where,
                _count: true,
                _sum: { value: true }
            }),
            prisma.lead.groupBy({
                by: ['status'],
                where,
                _count: true
            }),
            prisma.cRMVisit.count({ where: visitPeriodWhere }),
            prisma.cRMSegment.findMany({
                where,
                select: {
                    name: true,
                    _count: { select: { customers: true } }
                }
            }),
            prisma.sale.aggregate({
                where: salePeriodWhere,
                _sum: { totalAmount: true },
                _count: true
            }),
            prisma.deal.count({
                where: { ...periodWhere, stage: 'WON' }
            }),
            // Simple monthly trend for the current year
            prisma.sale.findMany({
                where: {
                    ...where,
                    status: 'completed',
                    saleDate: { gte: new Date(new Date().getFullYear(), 0, 1) }
                },
                select: {
                    saleDate: true,
                    totalAmount: true
                }
            })
        ]);

        // Process monthly revenue into 12 months array
        const processedRevenue = Array(12).fill(0);
        monthlySales.forEach(item => {
            const month = new Date(item.saleDate).getMonth();
            processedRevenue[month] += Number(item.totalAmount || 0);
        });

        // Calculate funnel
        const totalLeads = leadStats.reduce((acc, l) => acc + l._count, 0);
        const totalDeals = dealStats.reduce((acc, d) => acc + d._count, 0);
        const wonDeals = dealStats.find(d => d.stage === 'WON')?._count || 0;

        res.json({
            totalCustomers,
            activeCustomers,
            deals: dealStats,
            leads: leadStats,
            visitCount: visitStats,
            segments: segmentStats,
            revenue: Number(revenueSummary._sum.totalAmount || 0),
            saleCount: revenueSummary._count,
            conversionDeals,
            revenueTrends: processedRevenue,
            funnel: {
                leads: totalLeads,
                deals: totalDeals,
                won: wonDeals,
                conversionRate: visitStats > 0 ? ((wonDeals / visitStats) * 100).toFixed(1) : 0
            }
        });
    } catch (error) {
        console.error('CRM Analytics Error:', error);
        res.status(500).json({ error: error.message });
    }
};
