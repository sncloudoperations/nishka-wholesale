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

        // If staff, also filter inStockProducts by their branch specifically
        // (The 'where' above handles most things, but some metrics might need careful handling)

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
            // If parsedBranchId is undefined, we count customers with ANY sales implies active? 
            // Or just all customers? The original logic was "active = has sales".
            // Let's keep logic simple: Customers with at least one sale.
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
            // Fetch purchases safely by calculating from items to avoid 'Column not found' if totalAmount is missing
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

        // 7. Today's Celebrations (Birthdays, Work Anniversaries, Wedding Anniversaries)
        let todaysBirthdays = [];
        let workAnniversaries = [];
        let weddingAnniversaries = [];

        try {
            const usersWithDates = await prisma.user.findMany({
                where: {
                    employeeProfile: {
                        isNot: null
                    }
                },
                select: {
                    id: true,
                    name: true,
                    profileImage: true,
                    branch: { select: { name: true } },
                    employeeProfile: {
                        select: {
                            employeeCode: true,
                            dob: true,
                            joiningDate: true,
                            weddingDate: true,
                            designation: { select: { name: true } }
                        }
                    }
                }
            });

            // Helper to check date match (Local OR UTC)
            const isSameDate = (d1, d2Server) => {
                if (!d1) return false;
                const date = new Date(d1);
                // Check Local
                const matchLocal = date.getDate() === d2Server.getDate() && date.getMonth() === d2Server.getMonth();
                // Check UTC (in case DB stores as UTC and Server is Local or vice versa)
                const matchUTC = date.getUTCDate() === d2Server.getUTCDate() && date.getUTCMonth() === d2Server.getUTCMonth();

                // Check IST Offset (UTC+5:30) - covers "previous day late night" storage
                const dateIST = new Date(date.getTime() + (5.5 * 60 * 60 * 1000));
                const matchIST = dateIST.getUTCDate() === d2Server.getUTCDate() && dateIST.getUTCMonth() === d2Server.getUTCMonth();

                return matchLocal || matchUTC || matchIST;
            };

            usersWithDates.forEach(u => {
                if (!u.employeeProfile) return;

                // Check Birthday
                if (u.employeeProfile.dob) {
                    if (isSameDate(u.employeeProfile.dob, today)) {
                        todaysBirthdays.push({
                            id: u.id,
                            name: u.name,
                            type: 'BIRTHDAY',
                            imageUrl: u.profileImage,
                            date: u.employeeProfile.dob,
                            designation: u.employeeProfile.designation ? u.employeeProfile.designation.name : 'Staff',
                            branch: u.branch ? u.branch.name : 'Main Branch'
                        });
                    }
                }

                // Check Work Anniversary
                if (u.employeeProfile.joiningDate) {
                    const joinDate = new Date(u.employeeProfile.joiningDate);
                    // Ensure it's not the same year
                    if (isSameDate(joinDate, today) && joinDate.getFullYear() !== today.getFullYear()) {
                        const years = today.getFullYear() - joinDate.getFullYear();
                        workAnniversaries.push({
                            id: u.id,
                            name: u.name,
                            type: 'WORK_ANNIVERSARY',
                            years: years,
                            imageUrl: u.profileImage,
                            date: u.employeeProfile.joiningDate,
                            designation: u.employeeProfile.designation ? u.employeeProfile.designation.name : 'Staff',
                            branch: u.branch ? u.branch.name : 'Main Branch'
                        });
                    }
                }

                // Check Wedding Anniversary
                if (u.employeeProfile.weddingDate) {
                    const weddingDate = new Date(u.employeeProfile.weddingDate);
                    if (isSameDate(weddingDate, today)) {
                        const years = today.getFullYear() - weddingDate.getFullYear();
                        weddingAnniversaries.push({
                            id: u.id,
                            name: u.name,
                            type: 'WEDDING_ANNIVERSARY',
                            years: years,
                            imageUrl: u.profileImage,
                            date: u.employeeProfile.weddingDate,
                            designation: u.employeeProfile.designation ? u.employeeProfile.designation.name : 'Staff',
                            branch: u.branch ? u.branch.name : 'Main Branch'
                        });
                    }
                }
            });

        } catch (e) { console.error("Celebration fetch error:", e); }

        res.json({
            sales: {
                total: totalSales,
                today: todaySales,
                count: totalOrders,
                todayCount: todaySalesCount
            },
            inventory: {
                totalProducts,
                inStock: inStockProducts,
                stockBalance
            },
            customers: {
                total: totalCustomers,
                active: activeCustomers
            },
            finance: {
                receipts: totalReceipts,
                expenses: totalExpenses,
                purchases: totalPurchases,
                netProfit
            },
            recentSales,
            fastMovingProducts,
            todaysBirthdays,
            workAnniversaries,
            weddingAnniversaries
        });

    } catch (error) {
        console.error('Critical Error in getDashboardStats:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard stats', details: error.message });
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
                employeeProfile: {
                    select: { dob: true, joiningDate: true }
                }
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
