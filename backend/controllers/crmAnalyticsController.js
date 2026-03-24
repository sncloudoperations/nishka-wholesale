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
        const where = branchId ? { branchId } : {};

        const [dealStats, leadStats, visitStats, segmentStats] = await Promise.all([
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
            prisma.cRMVisit.groupBy({
                by: ['status'],
                where,
                _count: true
            }),
            prisma.cRMSegment.findMany({
                where,
                select: {
                    name: true,
                    _count: { select: { customers: true } }
                }
            })
        ]);

        res.json({
            deals: dealStats,
            leads: leadStats,
            visits: visitStats,
            segments: segmentStats
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
