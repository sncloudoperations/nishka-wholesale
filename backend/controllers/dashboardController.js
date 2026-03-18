const prisma = require('../utils/prismaClient');

exports.getDashboardStats = async (req, res) => {
    try {
        let branchId = req.query.branchId;

        // Get user's branch for type check
        const userWithBranch = await prisma.user.findFirst({
            where: { id: req.user.id },
            include: { branch: true }
        });

        const isHeadOffice = userWithBranch?.branch?.type === 'HEAD_OFFICE';
        const isAdmin = req.user.role === 'admin';

        if (!isAdmin && !isHeadOffice) {
            branchId = req.user.branchId;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const parsedBranchId = branchId && !isNaN(parseInt(branchId)) && branchId !== 'all' ? parseInt(branchId) : undefined;
        const baseWhere = parsedBranchId ? { branchId: parsedBranchId } : {};
        const activeWhere = { ...baseWhere, status: 'COMPLETED' };
        const isStaff = !isAdmin && !isHeadOffice;

        const customerWhere = { ...baseWhere };
        if (parsedBranchId) {
            customerWhere.sales = { some: { branchId: parsedBranchId } };
        } else {
            customerWhere.sales = { some: {} };
        }

        // Run independent queries in parallel
        const [
            totalSalesAgg, todaySalesAgg, todaySalesCount, totalOrders,
            totalProducts, inStockProducts, stockBalanceRaw,
            totalCustomers, activeCustomers,
            receiptsAgg, expensesAgg, purchasesAgg,
            recentSales, fastMovingRaw, usersWithDates, categoryDataRaw
        ] = await Promise.all([
            // 1. Sales Metrics
            prisma.sale.aggregate({ where: activeWhere, _sum: { totalAmount: true } }).catch(() => ({ _sum: { totalAmount: 0 } })),
            prisma.sale.aggregate({ where: { ...activeWhere, saleDate: { gte: today } }, _sum: { totalAmount: true } }).catch(() => ({ _sum: { totalAmount: 0 } })),
            prisma.sale.count({ where: { ...activeWhere, saleDate: { gte: today } } }).catch(() => 0),
            prisma.sale.count({ where: activeWhere }).catch(() => 0),

            // 2. Inventory Metrics
            prisma.product.count().catch(() => 0),
            prisma.productStock.count({ where: { branchId: parsedBranchId, quantity: { gt: 0 } } }).catch(() => 0),
            prisma.productStock.findMany({ where: { branchId: parsedBranchId }, orderBy: { quantity: 'asc' }, take: 5, include: { product: true } }).catch(() => []),

            // 3. Customer Metrics
            prisma.customer.count({ where: baseWhere }).catch(() => 0),
            prisma.customer.count({ where: { ...customerWhere, ...baseWhere } }).catch(() => 0),

            // 4. Financial Summary
            prisma.payment.aggregate({ where: { ...baseWhere, type: 'receipt' }, _sum: { amount: true } }).catch(() => ({ _sum: { amount: 0 } })),
            prisma.expense.aggregate({ where: baseWhere, _sum: { amount: true } }).catch(() => ({ _sum: { amount: 0 } })),
            prisma.purchase.aggregate({ where: activeWhere, _sum: { totalAmount: true } }).catch(() => ({ _sum: { totalAmount: 0 } })),

            // 5. Recent Sales
            prisma.sale.findMany({ where: activeWhere, take: 5, orderBy: { saleDate: 'desc' }, include: { customer: true, items: { include: { product: true } } } }).catch(() => []),

            // 6. Fast Moving Products (Raw)
            prisma.saleItem.groupBy({ by: ['productId'], _sum: { quantity: true }, where: { sale: activeWhere }, orderBy: { _sum: { quantity: 'desc' } }, take: 5 }).catch(() => []),

            // 7. Today's Celebrations (Raw Users)
            prisma.user.findMany({ where: { employeeProfile: { isNot: null } }, select: { id: true, name: true, profileImage: true, branch: { select: { name: true } }, employeeProfile: { select: { dob: true, joiningDate: true, weddingDate: true, designation: { select: { name: true } } } } } }).catch(() => []),

            // 8. Category-wise Sales (Raw)
            prisma.saleItem.groupBy({ by: ['productId'], where: { sale: activeWhere }, _sum: { total: true, quantity: true } }).catch(() => [])
        ]);

        // Post-process metrics
        const totalSales = Number(totalSalesAgg?._sum?.totalAmount) || 0;
        const todaySales = Number(todaySalesAgg?._sum?.totalAmount) || 0;
        const stockBalance = stockBalanceRaw.map(s => ({
            name: s.product ? s.product.name : 'Unknown Product',
            category: (s.product && s.product.categoryName) ? s.product.categoryName : 'Uncategorized',
            stock: s.quantity,
            price: s.product ? Number(s.product.price) : 0
        }));

        const totalReceipts = Number(receiptsAgg?._sum?.amount) || 0;
        const totalExpenses = Number(expensesAgg?._sum?.amount) || 0;
        const totalPurchases = Number(purchasesAgg?._sum?.totalAmount) || 0;
        const netProfit = totalSales - totalExpenses - totalPurchases;

        // Process Fast Moving Products and Category Sales
        let fastMovingProducts = [];
        let categorySales = [];
        try {
            const productIds = fastMovingRaw.map(r => r.productId);
            const productIdsForCats = [...new Set(categoryDataRaw.map(item => item.productId))];
            const allProductIds = [...new Set([...productIds, ...productIdsForCats])];

            const products = await prisma.product.findMany({
                where: { id: { in: allProductIds } },
                select: { id: true, name: true, categoryName: true, price: true }
            });

            fastMovingProducts = fastMovingRaw.map(item => {
                const product = products.find(p => p.id === item.productId);
                return {
                    name: product ? product.name : 'Unknown',
                    category: product ? product.categoryName : 'Uncategorized',
                    sold: item._sum.quantity || 0,
                    price: product ? Number(product.price) : 0
                };
            });

            const productCatMap = new Map(products.map(p => [p.id, p.categoryName || 'Uncategorized']));
            const catMap = {};
            for (const item of categoryDataRaw) {
                const catName = productCatMap.get(item.productId) || 'Uncategorized';
                if (!catMap[catName]) catMap[catName] = { name: catName, value: 0, count: 0 };
                catMap[catName].value += Number(item._sum.total) || 0;
                catMap[catName].count += item._sum.quantity || 0;
            }
            categorySales = Object.values(catMap).sort((a, b) => b.value - a.value);
        } catch (e) { console.error("Product mapping error:", e); }

        // Process Celebrations
        const todaysBirthdays = [];
        const workAnniversaries = [];
        const weddingAnniversaries = [];
        const isSameDate = (d1, d2Server) => {
            if (!d1) return false;
            const date = new Date(d1);
            const matchLocal = date.getDate() === d2Server.getDate() && date.getMonth() === d2Server.getMonth();
            const matchUTC = date.getUTCDate() === d2Server.getUTCDate() && date.getUTCMonth() === d2Server.getUTCMonth();
            const dateIST = new Date(date.getTime() + (5.5 * 60 * 60 * 1000));
            const matchIST = dateIST.getUTCDate() === d2Server.getUTCDate() && dateIST.getUTCMonth() === d2Server.getUTCMonth();
            return matchLocal || matchUTC || matchIST;
        };

        usersWithDates.forEach(u => {
            if (!u.employeeProfile) return;
            if (u.employeeProfile.dob && isSameDate(u.employeeProfile.dob, today)) {
                todaysBirthdays.push({
                    id: u.id, name: u.name, type: 'BIRTHDAY', imageUrl: u.profileImage, date: u.employeeProfile.dob,
                    designation: u.employeeProfile.designation ? u.employeeProfile.designation.name : 'Staff',
                    branch: u.branch ? u.branch.name : 'Main Branch'
                });
            }
            if (u.employeeProfile.joiningDate) {
                const joinDate = new Date(u.employeeProfile.joiningDate);
                if (isSameDate(joinDate, today) && joinDate.getFullYear() !== today.getFullYear()) {
                    workAnniversaries.push({
                        id: u.id, name: u.name, type: 'WORK_ANNIVERSARY', years: today.getFullYear() - joinDate.getFullYear(),
                        imageUrl: u.profileImage, date: u.employeeProfile.joiningDate,
                        designation: u.employeeProfile.designation ? u.employeeProfile.designation.name : 'Staff',
                        branch: u.branch ? u.branch.name : 'Main Branch'
                    });
                }
            }
            if (u.employeeProfile.weddingDate && isSameDate(u.employeeProfile.weddingDate, today)) {
                weddingAnniversaries.push({
                    id: u.id, name: u.name, type: 'WEDDING_ANNIVERSARY', years: today.getFullYear() - new Date(u.employeeProfile.weddingDate).getFullYear(),
                    imageUrl: u.profileImage, date: u.employeeProfile.weddingDate,
                    designation: u.employeeProfile.designation ? u.employeeProfile.designation.name : 'Staff',
                    branch: u.branch ? u.branch.name : 'Main Branch'
                });
            }
        });

        res.json({
            sales: { total: totalSales, today: todaySales, count: totalOrders, todayCount: todaySalesCount },
            inventory: { totalProducts, inStock: inStockProducts, stockBalance },
            customers: { total: totalCustomers, active: activeCustomers },
            finance: { receipts: totalReceipts, expenses: totalExpenses, purchases: totalPurchases, netProfit },
            recentSales, fastMovingProducts, todaysBirthdays, workAnniversaries, weddingAnniversaries,
            categorySales
        });
    } catch (error) {
        console.error('Critical Error in getDashboardStats:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard stats', details: error.message });
    }
};

// Sales Dashboard Statistics
exports.getSalesDashboardStats = async (req, res) => {
    try {
        let branchId = req.query.branchId;
        const { startDate, endDate } = req.query;

        // Get user's branch for type check
        const userWithBranch = await prisma.user.findFirst({
            where: { id: req.user.id },
            include: { branch: true }
        });

        const isHeadOffice = userWithBranch?.branch?.type === 'HEAD_OFFICE';
        const isAdmin = req.user.role === 'admin';

        if (!isAdmin && !isHeadOffice) {
            branchId = req.user.branchId;
        }
        const parsedBranchId = branchId && !isNaN(parseInt(branchId)) && branchId !== 'all' ? parseInt(branchId) : undefined;
        const where = { status: 'COMPLETED' };
        if (parsedBranchId) where.branchId = parsedBranchId;

        if (startDate && endDate) {
            where.saleDate = { gte: new Date(startDate), lte: new Date(endDate) };
        } else {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            where.saleDate = { gte: thirtyDaysAgo };
        }

        const overall = await prisma.sale.aggregate({
            where, _sum: { totalAmount: true, subTotal: true, grossWeight: true, netWeight: true, stoneWeight: true },
            _count: { id: true }, _avg: { totalAmount: true }
        });

        const advanceWhere = { status: { not: 'CANCELLED' } };
        if (parsedBranchId) advanceWhere.branchId = parsedBranchId;
        if (startDate && endDate) {
            advanceWhere.advanceDate = { gte: new Date(startDate), lte: new Date(endDate) };
        } else {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            advanceWhere.advanceDate = { gte: thirtyDaysAgo };
        }

        const advanceOverall = await prisma.customerAdvance.aggregate({
            where: advanceWhere,
            _sum: { advanceAmount: true, bookingWeight: true, actualWeight: true }
        });

        const salesTrendRaw = await prisma.sale.findMany({
            where,
            select: { saleDate: true, totalAmount: true, netWeight: true },
            orderBy: { saleDate: 'asc' }
        });

        // Aggregate by Day in JS to handle DateTime grouping accurately
        const trendMap = new Map();
        salesTrendRaw.forEach(s => {
            const dateStr = s.saleDate.toISOString().split('T')[0];
            if (!trendMap.has(dateStr)) {
                trendMap.set(dateStr, { date: dateStr, amount: 0, weight: 0 });
            }
            const dayData = trendMap.get(dateStr);
            dayData.amount += Number(s.totalAmount) || 0;
            dayData.weight += Number(s.netWeight) || 0;
        });

        const salesTrend = Array.from(trendMap.values());

        const categoryDataRaw = await prisma.saleItem.groupBy({
            by: ['productId'], where: { sale: where }, _sum: { total: true, netWeight: true, quantity: true }
        });

        const productIdsForCats = [...new Set(categoryDataRaw.map(item => item.productId))];
        const productCats = await prisma.product.findMany({
            where: { id: { in: productIdsForCats } },
            select: { id: true, categoryName: true }
        });
        const productCatMap = new Map(productCats.map(p => [p.id, p.categoryName || 'Uncategorized']));

        // Get bill counts per product to calculate per category
        const productBillCountsRaw = await prisma.saleItem.groupBy({
            by: ['productId'],
            where: { sale: where },
            _count: { saleId: true } // This gives number of times product appeared in bills
        });
        const productBillMap = new Map(productBillCountsRaw.map(p => [p.productId, p._count.saleId]));

        const catMap = {};
        for (const item of categoryDataRaw) {
            const catName = productCatMap.get(item.productId) || 'Uncategorized';
            if (!catMap[catName]) catMap[catName] = { name: catName, amount: 0, weight: 0, count: 0, billCount: 0 };
            catMap[catName].amount += Number(item._sum.total) || 0;
            catMap[catName].weight += Number(item._sum.netWeight) || 0;
            catMap[catName].count += item._sum.quantity || 0;
            catMap[catName].billCount += productBillMap.get(item.productId) || 0;
        }
        const categoryBreakdown = Object.values(catMap).sort((a, b) => b.amount - a.amount);

        const salesmanPerformanceRaw = await prisma.sale.groupBy({
            by: ['salesmanId'],
            where,
            _sum: { totalAmount: true, netWeight: true, grossWeight: true, taxableAmount: true },
            _count: { id: true }
        });

        const salesmanIds = [...new Set(salesmanPerformanceRaw.map(s => s.salesmanId).filter(Boolean))];
        const salesmen = await prisma.user.findMany({
            where: { id: { in: salesmanIds } },
            select: {
                id: true,
                name: true,
                profileImage: true,
                username: true,
                branch: { select: { id: true, name: true } },
                employeeProfile: {
                    select: {
                        employeeCode: true,
                        designation: { select: { name: true } },
                        department: { select: { name: true } },
                        joiningDate: true,
                        dob: true,
                        weddingDate: true
                    }
                }
            }
        });
        const salesmanMap = new Map(salesmen.map(u => [u.id, u]));

        // Get category-wise breakdown per salesman
        const salesmanCategoryRaw = await prisma.saleItem.groupBy({
            by: ['productId', 'saleId'],
            where: { sale: where },
            _sum: { total: true, netWeight: true, quantity: true }
        });

        // We need to link these back to salesman via sales
        const saleIds = [...new Set(salesmanCategoryRaw.map(si => si.saleId))];
        const salesToSalesmen = await prisma.sale.findMany({
            where: { id: { in: saleIds } },
            select: { id: true, salesmanId: true }
        });
        const saleIdToSalesmanId = new Map(salesToSalesmen.map(s => [s.id, s.salesmanId]));

        const salesmanCategoryMap = {}; // { salesmanId: { catName: weight } }

        for (const item of salesmanCategoryRaw) {
            const sid = saleIdToSalesmanId.get(item.saleId);
            if (!sid) continue;
            const catName = productCatMap.get(item.productId) || 'Uncategorized';

            if (!salesmanCategoryMap[sid]) salesmanCategoryMap[sid] = {};
            salesmanCategoryMap[sid][catName] = (salesmanCategoryMap[sid][catName] || 0) + (Number(item._sum.netWeight) || 0);
        }

        const salesmanPerformance = salesmanPerformanceRaw.map(s => {
            const user = s.salesmanId ? salesmanMap.get(s.salesmanId) : null;
            const categories = s.salesmanId ? Object.entries(salesmanCategoryMap[s.salesmanId] || {}).map(([name, weight]) => ({ name, weight })).sort((a, b) => b.weight - a.weight) : [];

            return {
                id: user?.id,
                name: user?.name || (s.salesmanId ? 'Unknown' : 'System'),
                username: user?.username,
                profileImage: user?.profileImage,
                branch: user?.branch?.name,
                designation: user?.employeeProfile?.designation?.name,
                department: user?.employeeProfile?.department?.name,
                employeeCode: user?.employeeProfile?.employeeCode,
                joiningDate: user?.employeeProfile?.joiningDate,
                dob: user?.employeeProfile?.dob,
                weddingDate: user?.employeeProfile?.weddingDate,
                revenue: Number(s._sum.totalAmount) || 0,
                taxableAmount: Number(s._sum.taxableAmount) || 0,
                weight: Number(s._sum.netWeight) || 0,
                grossWeight: Number(s._sum.grossWeight) || 0,
                invoices: s._count.id,
                categories: categories.slice(0, 3) // Top 3 categories
            };
        });

        const topItemsRaw = await prisma.saleItem.groupBy({
            by: ['productId'], where: { sale: where }, _sum: { quantity: true, total: true },
            orderBy: { _sum: { total: 'desc' } }, take: 10
        });

        const topProductIds = topItemsRaw.map(item => item.productId);
        const topProducts = await prisma.product.findMany({
            where: { id: { in: topProductIds } },
            select: {
                id: true,
                name: true,
                categoryName: true,
                imageUrl: true,
                productModels: {
                    select: {
                        id: true,
                        name: true,
                        imageUrl: true,
                        designCode: true
                    },
                    where: { isActive: true }
                }
            }
        });
        const topProductMap = new Map(topProducts.map(p => [p.id, p]));

        const topItems = topItemsRaw.map(item => {
            const product = topProductMap.get(item.productId);
            return {
                id: product?.id,
                name: product?.name || 'Unknown',
                category: product?.categoryName || 'General',
                imageUrl: product?.imageUrl,
                sold: item._sum.quantity,
                revenue: Number(item._sum.total),
                models: product?.productModels || []
            };
        });

        // 8. Country-wise & Category-wise Analytics
        const salesWithBranch = await prisma.sale.findMany({
            where,
            include: {
                branch: { select: { country: true, currencySymbol: true } },
                items: {
                    include: {
                        product: { select: { categoryName: true } }
                    }
                }
            }
        });

        const countryMap = {};
        salesWithBranch.forEach(sale => {
            const country = sale.branch?.country || 'Unknown';
            const currencySymbol = sale.branch?.currencySymbol || '₹';
            if (!countryMap[country]) countryMap[country] = { name: country, currencySymbol, amount: 0, weight: 0, categories: {} };

            countryMap[country].amount += Number(sale.totalAmount) || 0;
            countryMap[country].weight += Number(sale.netWeight) || 0;

            sale.items.forEach(item => {
                const catName = item.product?.categoryName || 'Uncategorized';
                if (!countryMap[country].categories[catName]) countryMap[country].categories[catName] = { name: catName, amount: 0, weight: 0 };
                countryMap[country].categories[catName].amount += Number(item.total) || 0;
                countryMap[country].categories[catName].weight += Number(item.netWeight) || 0;
            });
        });

        const countryWiseSales = Object.values(countryMap).map(c => ({
            ...c,
            categories: Object.values(c.categories).sort((a, b) => b.amount - a.amount)
        })).sort((a, b) => b.amount - a.amount);

        // 9. Stone Type Distribution
        const stoneAnalysisRaw = await prisma.saleItemStone.groupBy({
            by: ['stoneId'],
            where: { saleItem: { sale: where } },
            _sum: { weight: true, amount: true }
        });

        const stoneIds = [...new Set(stoneAnalysisRaw.map(s => s.stoneId))];
        const stoneMasters = await prisma.stoneMaster.findMany({
            where: { id: { in: stoneIds } },
            include: { type: true }
        });
        const stoneMasterMap = new Map(stoneMasters.map(s => [s.id, s]));

        const stoneTypeDistributionMap = {};
        stoneAnalysisRaw.forEach(item => {
            const stone = stoneMasterMap.get(item.stoneId);
            const typeName = stone?.type?.name || 'Other';
            if (!stoneTypeDistributionMap[typeName]) {
                stoneTypeDistributionMap[typeName] = { name: typeName, weight: 0, amount: 0 };
            }
            stoneTypeDistributionMap[typeName].weight += Number(item._sum.weight) || 0;
            stoneTypeDistributionMap[typeName].amount += Number(item._sum.amount) || 0;
        });
        const stoneDistribution = Object.values(stoneTypeDistributionMap).sort((a, b) => b.amount - a.amount);

        // 10. Making Charge Performance
        const mcsAgg = await prisma.saleItem.aggregate({
            where: { sale: where },
            _sum: { makingCharge: true }
        });

        const totalMakingCharges = Number(mcsAgg._sum.makingCharge) || 0;
        const totalTaxable = Number(overall._sum.subTotal) || 0;
        const avgMakingChargePercent = totalTaxable > 0 ? (totalMakingCharges / totalTaxable) * 100 : 0;

        res.json({
            metrics: {
                totalRevenue: Number(overall._sum.totalAmount) || 0,
                taxableAmount: Number(overall._sum.subTotal) || 0,
                grossWeight: Number(overall._sum.grossWeight) || 0,
                netWeight: Number(overall._sum.netWeight) || 0,
                stoneWeight: Number(overall._sum.stoneWeight) || 0,
                invoiceCount: overall._count.id,
                averageInvoice: Number(overall._avg.totalAmount) || 0,
                avgMakingChargePercent: Number(avgMakingChargePercent.toFixed(2)),
                advanceAmount: Number(advanceOverall._sum.advanceAmount) || 0,
                bookingWeight: Number(advanceOverall._sum.bookingWeight) || 0,
                actualWeight: Number(advanceOverall._sum.actualWeight) || 0
            },
            trends: salesTrend,
            categories: categoryBreakdown,
            stoneDistribution,
            countryWise: countryWiseSales,
            salesmen: salesmanPerformance.sort((a, b) => b.revenue - a.revenue),
            topItems
        });
    } catch (error) {
        console.error('Sales Dashboard Stats Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getBranchPerformanceStats = async (req, res) => {
    const { startDate, endDate } = req.query;
    try {
        const where = { status: 'COMPLETED' };
        const advanceWhere = { status: { not: 'CANCELLED' } };
        
        if (startDate && endDate) {
            const start = new Date(startDate);
            const end = new Date(endDate);
            where.saleDate = { gte: start, lte: end };
            advanceWhere.advanceDate = { gte: start, lte: end };
        }

        const [branchPerformanceRaw, branchAdvanceRaw] = await Promise.all([
            prisma.sale.groupBy({
                by: ['branchId'],
                where,
                _sum: { totalAmount: true, netWeight: true, grossWeight: true },
                _count: { id: true }
            }),
            prisma.customerAdvance.groupBy({
                by: ['branchId'],
                where: advanceWhere,
                _sum: { advanceAmount: true, bookingWeight: true, actualWeight: true }
            })
        ]);

        const advanceMap = new Map(branchAdvanceRaw.map(a => [a.branchId, a]));

        const branchIds = branchPerformanceRaw.map(b => b.branchId).filter(Boolean);
        const branches = await prisma.branch.findMany({
            where: { id: { in: branchIds } },
            select: { id: true, name: true, address: true }
        });
        const branchMap = new Map(branches.map(b => [b.id, b]));

        const branchPerformance = branchPerformanceRaw.map(b => {
            const branch = b.branchId ? branchMap.get(b.branchId) : null;
            const advances = advanceMap.get(b.branchId);
            return {
                id: b.branchId,
                name: branch?.name || 'Unknown Branch',
                location: branch?.address || 'N/A',
                revenue: Number(b._sum.totalAmount) || 0,
                weight: Number(b._sum.netWeight) || 0,
                grossWeight: Number(b._sum.grossWeight) || 0,
                invoices: b._count.id,
                advanceAmount: Number(advances?._sum?.advanceAmount) || 0,
                bookingWeight: Number(advances?._sum?.bookingWeight) || 0,
                actualWeight: Number(advances?._sum?.actualWeight) || 0
            };
        });

        // Add branches that have advances but no sales
        const salesBranchIds = new Set(branchPerformanceRaw.map(b => b.branchId));
        branchAdvanceRaw.forEach(adv => {
            if (!salesBranchIds.has(adv.branchId)) {
                const branch = adv.branchId ? branchMap.get(adv.branchId) : null;
                branchPerformance.push({
                    id: adv.branchId,
                    name: branch?.name || 'Unknown Branch',
                    location: branch?.address || 'N/A',
                    revenue: 0,
                    weight: 0,
                    grossWeight: 0,
                    invoices: 0,
                    advanceAmount: Number(adv._sum.advanceAmount) || 0,
                    bookingWeight: Number(adv._sum.bookingWeight) || 0,
                    actualWeight: Number(adv._sum.actualWeight) || 0
                });
            }
        });

        res.json(branchPerformance.sort((a, b) => b.revenue - a.revenue));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.debugDates = async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const users = await prisma.user.findMany({
            where: { employeeProfile: { isNot: null } },
            select: {
                name: true,
                employeeProfile: { select: { dob: true, joiningDate: true } }
            }
        });

        const debugData = users.map(u => ({
            name: u.name,
            dob_raw: u.employeeProfile?.dob,
            dob_iso: u.employeeProfile?.dob ? new Date(u.employeeProfile.dob).toISOString() : null,
            today_server: today.toISOString(),
            today_local_string: today.toString()
        }));

        res.json(debugData);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.getSchemeDashboardStats = async (req, res) => {
    try {
        let branchId = req.query.branchId;
        const { startDate, endDate } = req.query;

        const userWithBranch = await prisma.user.findFirst({
            where: { id: req.user.id },
            include: { branch: true }
        });

        const isHeadOffice = userWithBranch?.branch?.type === 'HEAD_OFFICE';
        const isAdmin = req.user.role === 'admin';

        if (!isAdmin && !isHeadOffice) {
            branchId = req.user.branchId;
        }
        const parsedBranchId = branchId && !isNaN(parseInt(branchId)) && branchId !== 'all' ? parseInt(branchId) : undefined;
        const where = {};
        if (parsedBranchId) where.branchId = parsedBranchId;

        const dateFilter = {};
        if (startDate && endDate) {
            dateFilter.createdAt = { gte: new Date(startDate), lte: new Date(endDate) };
        }

        // 1. KPI Metrics
        // Total (All-time)
        const totalRegistrationsAgg = await prisma.schemeRegistration.aggregate({
            where: where,
            _count: { id: true },
            _sum: { totalPaidAmount: true, totalGoldWeight: true }
        });

        // New in period
        const newRegistrationsCount = await prisma.schemeRegistration.count({
            where: { ...where, ...dateFilter }
        });

        const activeRegistrations = await prisma.schemeRegistration.count({
            where: { ...where, status: 'ACTIVE' }
        });

        const completedRegistrations = await prisma.schemeRegistration.count({
            where: { ...where, status: 'COMPLETED' }
        });

        const closedRegistrations = await prisma.schemeRegistration.count({
            where: { ...where, status: 'CLOSED' }
        });

        const cancelledRegistrations = await prisma.schemeRegistration.count({
            where: { ...where, status: 'CANCELLED' }
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const todayCollection = await prisma.schemeEMI.aggregate({
            where: {
                registration: where,
                paymentDate: { gte: today }
            },
            _sum: { amount: true, goldWeight: true }
        });

        // 2. Monthly Trend (Collections)
        const emiTrendRaw = await prisma.schemeEMI.findMany({
            where: { registration: where },
            select: { paymentDate: true, amount: true, goldWeight: true },
            orderBy: { paymentDate: 'asc' }
        });

        const trendMap = new Map();
        emiTrendRaw.forEach(e => {
            const dateStr = e.paymentDate.toISOString().split('T')[0];
            if (!trendMap.has(dateStr)) {
                trendMap.set(dateStr, { date: dateStr, amount: 0, weight: 0 });
            }
            const dayData = trendMap.get(dateStr);
            dayData.amount += Number(e.amount) || 0;
            dayData.weight += Number(e.goldWeight) || 0;
        });
        const collectionTrend = Array.from(trendMap.values()).slice(-30);

        // 3. Scheme-wise Distribution
        const schemeDistributionRaw = await prisma.schemeRegistration.groupBy({
            by: ['schemeId'],
            where,
            _count: { id: true },
            _sum: { totalPaidAmount: true }
        });

        const schemeIds = schemeDistributionRaw.map(s => s.schemeId);
        const schemesShort = await prisma.schemeMaster.findMany({
            where: { id: { in: schemeIds } },
            select: { id: true, name: true, emiType: true }
        });
        const schemeMap = new Map(schemesShort.map(s => [s.id, s]));

        const schemeDistribution = schemeDistributionRaw.map(s => {
            const scheme = schemeMap.get(s.schemeId);
            return {
                name: scheme?.name || 'Unknown',
                type: scheme?.emiType || 'N/A',
                count: s._count.id,
                amount: Number(s._sum.totalPaidAmount) || 0
            };
        }).sort((a, b) => b.amount - a.amount);

        // 4. Branch-wise Performance with Scheme Type Breakdown
        const branchSchemeDataRaw = await prisma.schemeRegistration.groupBy({
            by: ['branchId', 'schemeId'],
            where,
            _count: { id: true },
            _sum: { totalPaidAmount: true }
        });

        const branchIds = [...new Set(branchSchemeDataRaw.map(b => b.branchId))];
        const branchesShort = await prisma.branch.findMany({
            where: { id: { in: branchIds } },
            select: { id: true, name: true }
        });
        const branchMap = new Map(branchesShort.map(b => [b.id, b]));

        const branchPerformanceMap = {};
        branchSchemeDataRaw.forEach(item => {
            const bId = item.branchId;
            const sId = item.schemeId;
            const branch = branchMap.get(bId);
            const scheme = schemeMap.get(sId);

            if (!branchPerformanceMap[bId]) {
                branchPerformanceMap[bId] = {
                    id: bId,
                    name: branch?.name || 'Unknown',
                    count: 0,
                    amount: 0,
                    types: {}
                };
            }

            const bData = branchPerformanceMap[bId];
            bData.count += item._count.id;
            bData.amount += Number(item._sum.totalPaidAmount) || 0;

            const type = scheme?.emiType || 'Other';
            if (!bData.types[type]) bData.types[type] = { name: type, count: 0, amount: 0 };
            bData.types[type].count += item._count.id;
            bData.types[type].amount += Number(item._sum.totalPaidAmount) || 0;
        });

        const branchPerformance = Object.values(branchPerformanceMap).map(b => ({
            ...b,
            types: Object.values(b.types).sort((a, b) => b.amount - a.amount)
        })).sort((a, b) => b.amount - a.amount);

        // 5. Salesman Performance (Schemes)
        const salesmanPerformanceRaw = await prisma.schemeRegistration.groupBy({
            by: ['salesmanId'],
            where,
            _count: { id: true },
            _sum: { totalPaidAmount: true }
        });

        // Also get collections by salesman (link through registration)
        const collectionsBySalesmanRaw = await prisma.schemeEMI.groupBy({
            by: ['registrationId'],
            where: { registration: where },
            _sum: { amount: true }
        });

        // Map collections back to salesman
        const regToSalesman = await prisma.schemeRegistration.findMany({
            where: { id: { in: collectionsBySalesmanRaw.map(c => c.registrationId) } },
            select: { id: true, salesmanId: true }
        });
        const regToSalesmanMap = new Map(regToSalesman.map(r => [r.id, r.salesmanId]));

        const collectionPerformanceMap = {};
        collectionsBySalesmanRaw.forEach(item => {
            const sId = regToSalesmanMap.get(item.registrationId);
            if (sId) {
                collectionPerformanceMap[sId] = (collectionPerformanceMap[sId] || 0) + (Number(item._sum.amount) || 0);
            }
        });

        const sIds = salesmanPerformanceRaw.map(s => s.salesmanId).filter(Boolean);
        const salesmen = await prisma.user.findMany({
            where: { id: { in: sIds } },
            select: { id: true, name: true, profileImage: true }
        });
        const salesmanMap = new Map(salesmen.map(s => [s.id, s]));

        const salesmanPerformance = salesmanPerformanceRaw.map(s => {
            const user = s.salesmanId ? salesmanMap.get(s.salesmanId) : null;
            return {
                id: s.salesmanId,
                name: user?.name || 'Unknown',
                profileImage: user?.profileImage,
                enrollments: s._count.id,
                totalPaid: Number(s._sum.totalPaidAmount) || 0,
                collections: collectionPerformanceMap[s.salesmanId] || 0
            };
        }).sort((a, b) => b.enrollments - a.enrollments);

        // 6. Recent Activity (Latest EMIs)
        const recentEMIs = await prisma.schemeEMI.findMany({
            where: { registration: where },
            take: 10,
            orderBy: { createdAt: 'desc' },
            include: {
                registration: {
                    include: {
                        customer: { select: { name: true } },
                        scheme: { select: { name: true } }
                    }
                }
            }
        });

        const activities = recentEMIs.map(e => ({
            id: e.id,
            customerName: e.registration.customer.name,
            schemeName: e.registration.scheme.name,
            amount: Number(e.amount),
            date: e.paymentDate,
            receiptNumber: e.receiptNumber
        }));

        res.json({
            metrics: {
                totalRegistrations: totalRegistrationsAgg._count.id,
                newRegistrations: newRegistrationsCount,
                activeRegistrations,
                completedRegistrations,
                closedRegistrations,
                cancelledRegistrations,
                totalCollection: Number(totalRegistrationsAgg._sum.totalPaidAmount) || 0,
                totalWeight: Number(totalRegistrationsAgg._sum.totalGoldWeight) || 0,
                todayCollection: Number(todayCollection._sum.amount) || 0,
                todayWeight: Number(todayCollection._sum.goldWeight) || 0
            },
            trends: collectionTrend,
            schemeDistribution,
            branchPerformance,
            salesmanPerformance,
            activities
        });
    } catch (error) {
        console.error('Scheme Dashboard Error:', error);
        res.status(500).json({ error: error.message });
    }
};
