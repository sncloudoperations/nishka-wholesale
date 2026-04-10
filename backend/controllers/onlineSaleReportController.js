const prisma = require('../utils/prismaClient');

// ─── Metadata Definition ──────────────────────────────────────
const ONLINE_SALE_METADATA = {
    fields: [
        { key: 'transferNo', label: 'Transfer No', type: 'string', filterable: true, sortable: true },
        { key: 'status', label: 'Status', type: 'enum', filterable: true, sortable: true, options: ['DRAFT', 'PENDING', 'APPROVED', 'DISPATCHED', 'RECEIVED', 'CANCELLED'] },
        { key: 'transferType', label: 'Type', type: 'enum', filterable: true, sortable: true, options: ['NORMAL', 'URGENT'] },
        { key: 'transferDate', label: 'Date', type: 'date', filterable: true, sortable: true },
        { key: 'fromBranch', label: 'From Branch', type: 'relation', relationField: 'name', filterable: true },
        { key: 'toBranch', label: 'To Branch', type: 'relation', relationField: 'name', filterable: true },
        { key: 'totalValue', label: 'Total Value', type: 'number', summable: true, sortable: true },
        { key: 'totalGrossWt', label: 'Gross Wt', type: 'number', summable: true, sortable: true },
        { key: 'totalNetWt', label: 'Net Wt', type: 'number', summable: true, sortable: true },
        { key: 'isReceived', label: 'Received', type: 'boolean', filterable: true },
    ],
    relations: {
        fromBranch: { model: 'branch', select: { id: true, name: true } },
        toBranch: { model: 'branch', select: { id: true, name: true } },
        createdBy: { model: 'user', select: { id: true, name: true } },
        items: { model: 'onlineSaleItem', include: { product: true } }
    }
};

// ─── GET: Metadata ──────────────────────────────────────────────
exports.getMetadata = async (req, res) => {
    try {
        // Dynamic discovery simulation: Merge static meta with some "real" insights from data
        const statuses = await prisma.onlineSale.groupBy({ by: ['status'] });
        const meta = { ...ONLINE_SALE_METADATA };
        
        // Update enum options based on real data found
        const statusField = meta.fields.find(f => f.key === 'status');
        if (statusField) {
            statusField.options = statuses.map(s => s.status);
        }

        res.json(meta);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── GET: Report Data ───────────────────────────────────────────
exports.getReportData = async (req, res) => {
    const { 
        startDate, 
        endDate, 
        status, 
        branchId, 
        type, 
        search,
        page = 1, 
        limit = 50 
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    try {
        // 1. Build dynamic where clause
        const where = {
            ...(status ? { status } : {}),
            ...(type ? { transferType: type } : {}),
            ...(startDate || endDate ? {
                transferDate: {
                    ...(startDate ? { gte: new Date(startDate) } : {}),
                    ...(endDate ? { lte: new Date(endDate) } : {})
                }
            } : {}),
            ...(branchId ? {
                OR: [
                    { fromBranchId: parseInt(branchId) },
                    { toBranchId: parseInt(branchId) }
                ]
            } : {}),
            ...(search ? {
                OR: [
                    { transferNo: { contains: search, mode: 'insensitive' } },
                    { remarks: { contains: search, mode: 'insensitive' } }
                ]
            } : {})
        };

        // 2. Fetch Data and Aggregates in parallel
        const [data, total, aggregates] = await Promise.all([
            prisma.onlineSale.findMany({
                where,
                include: {
                    fromBranch: { select: { name: true } },
                    toBranch: { select: { name: true } },
                    createdBy: { select: { name: true } },
                    _count: { select: { items: true } }
                },
                orderBy: { transferDate: 'desc' },
                skip,
                take: parseInt(limit)
            }),
            prisma.onlineSale.count({ where }),
            prisma.onlineSale.aggregate({
                where,
                _sum: {
                    totalValue: true,
                    totalGrossWt: true,
                    totalNetWt: true,
                    totalStoneWt: true
                },
                _count: { id: true }
            })
        ]);

        // 3. Format result
        res.json({
            data,
            total,
            aggregates: aggregates._sum,
            count: aggregates._count.id,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit))
        });

    } catch (error) {
        console.error('[OnlineSaleReport] Error:', error);
        res.status(500).json({ error: error.message });
    }
};
