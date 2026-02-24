const prisma = require('../utils/prismaClient');

exports.getDashboardStats = async (req, res) => {
    let branchId = req.query.branchId;

    // Enforce branch filter for non-admin users
    if (req.user.role !== 'admin') {
        if (!req.user.branchId) {
            return res.status(403).json({ error: 'User is not assigned to any branch' });
        }
        if (branchId && parseInt(branchId) !== req.user.branchId) {
            console.warn(`Unauthorized dashboard access attempt for branch ${branchId} by user ${req.user.username}`);
        }
        branchId = req.user.branchId;
    }

    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const parsedBranchId = branchId && !isNaN(parseInt(branchId)) ? parseInt(branchId) : undefined;
        const where = parsedBranchId ? { branchId: parsedBranchId } : {};
        const isStaff = req.user.role !== 'admin';

        // 1. Sales Metrics
        let totalSales = 0;
        let todaySales = 0;
        let totalOrders = 0;
        let todaySalesCount = 0;

        try {
            const totalSalesAgg = await prisma.sale.aggregate({ where, _sum: { totalAmount: true } });
            totalSales = Number(totalSalesAgg._sum.totalAmount) || 0;

            const todaySalesAgg = await prisma.sale.aggregate({
                where: { ...where, saleDate: { gte: today } },
                _sum: { totalAmount: true }
            });
            todaySales = Number(todaySalesAgg._sum.totalAmount) || 0;

            todaySalesCount = await prisma.sale.count({
                where: { ...where, saleDate: { gte: today } }
            });
            totalOrders = await prisma.sale.count({ where });
        } catch (e) {
            console.error("Sales metrics error:", e);
        }

        // 2. Inventory Metrics
        let totalProducts = 0;
        let inStockProducts = 0;
        let stockBalance = [];

        try {
            totalProducts = await prisma.product.count();
            inStockProducts = await prisma.productStock.count({
                where: {
                    branchId: parsedBranchId,
                    quantity: { gt: 0 }
                }
            });

            const stockBalanceRaw = await prisma.productStock.findMany({
                where: { branchId: parsedBranchId },
                orderBy: { quantity: 'asc' },
                take: 5,
                include: { product: true }
            });

            stockBalance = stockBalanceRaw.map(s => ({
                name: s.product ? s.product.name : 'Unknown Product',
                category: (s.product && s.product.categoryName) ? s.product.categoryName : 'Uncategorized',
                stock: s.quantity,
                price: s.product ? Number(s.product.price) : 0
            }));
        } catch (e) {
            console.error("Inventory metrics error:", e);
        }

        // 3. Customer Metrics
        let totalCustomers = 0;
        let activeCustomers = 0;
        try {
            totalCustomers = await prisma.customer.count({ where });
            const customerWhere = { ...where };
            if (parsedBranchId) {
                customerWhere.sales = { some: { branchId: parsedBranchId } };
            }
            if (!parsedBranchId) {
                customerWhere.sales = { some: {} };
            }

            activeCustomers = await prisma.customer.count({ where: customerWhere });
        } catch (e) {
            console.error("Customer metrics error:", e);
        }

        // 4. Financial Summary
        let totalReceipts = 0;
        let totalExpenses = 0;
        let totalPurchases = 0;

        try {
            const receiptsAgg = await prisma.payment.aggregate({
                where: { ...where, type: 'receipt' },
                _sum: { amount: true }
            });
            totalReceipts = Number(receiptsAgg._sum.amount) || 0;
        } catch (e) { console.error("Receipts error:", e); }

        try {
            const expensesAgg = await prisma.expense.aggregate({ where, _sum: { amount: true } });
            totalExpenses = Number(expensesAgg._sum.amount) || 0;
        } catch (e) { console.error("Expenses error:", e); }

        try {
            const purchases = await prisma.purchase.findMany({
                where,
                select: {
                    items: {
                        select: { quantity: true, unitCost: true }
                    }
                }
            });
            totalPurchases = purchases.reduce((acc, p) => {
                if (!p.items) return acc;
                const pTotal = p.items.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unitCost)), 0);
                return acc + pTotal;
            }, 0);
        } catch (e) { console.error("Purchases error:", e); }

        const netProfit = totalSales - totalExpenses - totalPurchases;

        // 5. Recent Sales
        let recentSales = [];
        try {
            recentSales = await prisma.sale.findMany({
                where,
                take: 5,
                orderBy: { saleDate: 'desc' },
                include: {
                    customer: true,
                    items: {
                        include: { product: true }
                    }
                }
            });
        } catch (e) { console.error("Recent sales error:", e); }

        // 6. Fast Moving Products
        let fastMovingProducts = [];
        try {
            const fastMovingRaw = await prisma.saleItem.groupBy({
                by: ['productId'],
                _sum: { quantity: true },
                where: { sale: where },
                orderBy: { _sum: { quantity: 'desc' } },
                take: 5
            });

            fastMovingProducts = await Promise.all(fastMovingRaw.map(async item => {
                const product = await prisma.product.findUnique({
                    where: { id: item.productId },
                    select: { name: true, categoryName: true, price: true }
                });
                return {
                    name: product ? product.name : 'Unknown',
                    category: product ? product.categoryName : 'Uncategorized',
                    sold: item._sum.quantity || 0,
                    price: product ? Number(product.price) : 0
                };
            }));
        } catch (e) { console.error("Fast moving products error:", e); }

        // 7. Today's Celebrations
        let todaysBirthdays = [];
        let workAnniversaries = [];
        let weddingAnniversaries = [];

        try {
            const usersWithDates = await prisma.user.findMany({
                where: { employeeProfile: { isNot: null } },
                select: {
                    id: true,
                    name: true,
                    profileImage: true,
                    branch: { select: { name: true } },
                    employeeProfile: {
                        select: {
                            dob: true,
                            joiningDate: true,
                            weddingDate: true,
                            designation: { select: { name: true } }
                        }
                    }
                }
            });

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
        } catch (e) { console.error("Celebration fetch error:", e); }

        res.json({
            sales: { total: totalSales, today: todaySales, count: totalOrders, todayCount: todaySalesCount },
            inventory: { totalProducts, inStock: inStockProducts, stockBalance },
            customers: { total: totalCustomers, active: activeCustomers },
            finance: { receipts: totalReceipts, expenses: totalExpenses, purchases: totalPurchases, netProfit },
            recentSales, fastMovingProducts, todaysBirthdays, workAnniversaries, weddingAnniversaries
        });
    } catch (error) {
        console.error('Critical Error in getDashboardStats:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard stats', details: error.message });
    }
};

// Sales Dashboard Statistics
exports.getSalesDashboardStats = async (req, res) => {
    let branchId = req.query.branchId;
    const { startDate, endDate } = req.query;

    if (req.user.role !== 'admin') {
        branchId = req.user.branchId;
    }

    try {
        const parsedBranchId = branchId && !isNaN(parseInt(branchId)) ? parseInt(branchId) : undefined;
        const where = { status: { not: 'cancelled' } };
        if (parsedBranchId) where.branchId = parsedBranchId;

        if (startDate && endDate) {
            where.saleDate = { gte: new Date(startDate), lte: new Date(endDate) };
        } else {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            where.saleDate = { gte: thirtyDaysAgo };
        }

        const overall = await prisma.sale.aggregate({
            where, _sum: { totalAmount: true, grossWeight: true, netWeight: true, stoneWeight: true },
            _count: { id: true }, _avg: { totalAmount: true }
        });

        const salesTrendRaw = await prisma.sale.groupBy({
            by: ['saleDate'], where, _sum: { totalAmount: true, netWeight: true }, orderBy: { saleDate: 'asc' }
        });

        const salesTrend = salesTrendRaw.map(s => ({
            date: s.saleDate.toISOString().split('T')[0],
            amount: Number(s._sum.totalAmount) || 0,
            weight: Number(s._sum.netWeight) || 0
        }));

        const categoryDataRaw = await prisma.saleItem.groupBy({
            by: ['productId'], where: { sale: where }, _sum: { total: true, netWeight: true, quantity: true }
        });

        const catMap = {};
        for (const item of categoryDataRaw) {
            const product = await prisma.product.findUnique({
                where: { id: item.productId }, select: { categoryName: true }
            });
            const catName = product?.categoryName || 'Uncategorized';
            if (!catMap[catName]) catMap[catName] = { name: catName, amount: 0, weight: 0, count: 0 };
            catMap[catName].amount += Number(item._sum.total) || 0;
            catMap[catName].weight += Number(item._sum.netWeight) || 0;
            catMap[catName].count += item._sum.quantity || 0;
        }
        const categoryBreakdown = Object.values(catMap).sort((a, b) => b.amount - a.amount);

        const salesmanPerformanceRaw = await prisma.sale.groupBy({
            by: ['salesmanId'], where, _sum: { totalAmount: true, netWeight: true }, _count: { id: true }
        });

        const salesmanPerformance = await Promise.all(salesmanPerformanceRaw.map(async s => {
            let name = 'System';
            if (s.salesmanId) {
                const user = await prisma.user.findUnique({ where: { id: s.salesmanId }, select: { name: true } });
                name = user?.name || 'Unknown';
            }
            return {
                name, revenue: Number(s._sum.totalAmount) || 0, weight: Number(s._sum.netWeight) || 0, invoices: s._count.id
            };
        }));

        const topItemsRaw = await prisma.saleItem.groupBy({
            by: ['productId'], where: { sale: where }, _sum: { quantity: true, total: true },
            orderBy: { _sum: { total: 'desc' } }, take: 10
        });

        const topItems = await Promise.all(topItemsRaw.map(async item => {
            const product = await prisma.product.findUnique({
                where: { id: item.productId }, select: { name: true, categoryName: true }
            });
            return {
                name: product?.name || 'Unknown', category: product?.categoryName || 'General',
                sold: item._sum.quantity, revenue: Number(item._sum.total)
            };
        }));

        res.json({
            metrics: {
                totalRevenue: Number(overall._sum.totalAmount) || 0,
                grossWeight: Number(overall._sum.grossWeight) || 0,
                netWeight: Number(overall._sum.netWeight) || 0,
                stoneWeight: Number(overall._sum.stoneWeight) || 0,
                invoiceCount: overall._count.id,
                averageInvoice: Number(overall._avg.totalAmount) || 0
            },
            trends: salesTrend,
            categories: categoryBreakdown,
            salesmen: salesmanPerformance.sort((a, b) => b.revenue - a.revenue),
            topItems
        });
    } catch (error) {
        console.error('Sales Dashboard Stats Error:', error);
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
