const prisma = require('../utils/prismaClient');
const { calculateClosingBalance } = require('./accountingReportsController');

/**
 * Get Cash Balance Report
 */
exports.getCashBalanceReport = async (req, res) => {
    try {
        let { startDate, endDate, branchId } = req.query;
        const user = req.user;

        if (user.role !== 'admin') {
            branchId = user.branchId;
        } else if (branchId) {
            branchId = parseInt(branchId);
        }

        const start = startDate ? new Date(startDate) : new Date();
        start.setHours(0, 0, 0, 0);
        const end = endDate ? new Date(endDate) : new Date();
        end.setHours(23, 59, 59, 999);

        // 1. Fetch Company & Branch Info
        const company = await prisma.companyProfile.findFirst();
        const branch = branchId ? await prisma.branch.findUnique({ where: { id: branchId } }) : null;

        // 2. OPENING CASH
        // We need the balance of the "Cash" ledger at the start of the period.
        const cashLedger = await prisma.ledger.findFirst({
            where: { name: { contains: 'Cash', mode: 'insensitive' } }
        });

        let openingCash = 0;
        if (cashLedger) {
            // Use calculateClosingBalance for accurate as-of-date balance
            const balData = await calculateClosingBalance(cashLedger.id, new Date(start.getTime() - 1), branchId);
            openingCash = parseFloat(balData.total || 0);
        }

        // 3. SALES BREAKDOWN (Grouped by Category)
        const saleItems = await prisma.saleItem.findMany({
            where: {
                sale: {
                    saleDate: { gte: start, lte: end },
                    branchId: branchId || undefined,
                    status: 'completed',
                    isReturn: false
                }
            },
            include: {
                product: { include: { category: true } }
            }
        });

        const salesByCategory = {};
        saleItems.forEach(item => {
            const catName = item.product?.category?.name || 'OTHERS';
            if (!salesByCategory[catName]) {
                salesByCategory[catName] = {
                    name: catName,
                    gw: 0, sw: 0, nw: 0,
                    metalValue: 0, making: 0, stoneChrg: 0,
                    discount: 0, gst: 0, total: 0,
                    avgRate: 0, avgMcPercent: 0,
                    count: 0
                };
            }
            const cat = salesByCategory[catName];
            cat.gw += parseFloat(item.grossWeight || 0);
            cat.sw += parseFloat(item.stoneWeight || 0);
            cat.nw += parseFloat(item.netWeight || 0);
            cat.metalValue += parseFloat(item.metalRate || 0) * parseFloat(item.netWeight || 0);
            cat.making += parseFloat(item.makingCharge || 0);
            cat.stoneChrg += parseFloat(item.stoneCharges || 0);
            cat.discount += parseFloat(item.discountAmount || 0);
            cat.gst += parseFloat(item.taxAmount || 0);
            cat.total += parseFloat(item.total || 0);
            cat.avgRate += parseFloat(item.boardRate || item.metalRate || 0);
            cat.avgMcPercent += parseFloat(item.makingChargePercent || 0);
            cat.count++;
        });

        Object.values(salesByCategory).forEach(cat => {
            if (cat.count > 0) {
                cat.avgRate /= cat.count;
                cat.avgMcPercent /= cat.count;
            }
        });

        // 4. OLD GOLD/SILVER PURCHASES
        const oldPurchases = await prisma.oldGoldPurchase.findMany({
            where: {
                purchaseDate: { gte: start, lte: end },
                branchId: branchId || undefined
            },
            include: { items: true }
        });

        // 5. SALES RETURN
        const returns = await prisma.saleItem.findMany({
            where: {
                sale: {
                    saleDate: { gte: start, lte: end },
                    branchId: branchId || undefined,
                    status: 'completed',
                    isReturn: true
                }
            }
        });

        // 6. SCHEME & ADVANCE COLLECTIONS (Simplified - fetching from Payment model)
        const payments = await prisma.payment.findMany({
            where: {
                paymentDate: { gte: start, lte: end },
                branchId: branchId || undefined
            }
        });

        const paymentSummary = {
            CASH: 0, CARD: 0, ONLINE: 0, UPI: 0, CREDIT: 0, CHEQUE: 0
        };
        payments.forEach(p => {
            const mode = p.mode || 'CASH';
            paymentSummary[mode] = (paymentSummary[mode] || 0) + parseFloat(p.amount);
        });

        // 7. INCOME & EXPENSES (From Vouchers)
        const vouchers = await prisma.voucher.findMany({
            where: {
                date: { gte: start, lte: end },
                branchId: branchId || undefined,
                status: 'POSTED',
                voucherType: { in: ['PAYMENT', 'RECEIPT'] }
            },
            include: {
                entries: {
                    include: {
                        debitLedger: true,
                        creditLedger: true
                    }
                }
            }
        });

        const incomeExpenses = [];
        vouchers.forEach(v => {
            v.entries.forEach(je => {
                // We want the side that is NOT Cash/Bank
                const ledger = je.debitLedger || je.creditLedger;
                const isCashBank = ledger?.name?.toLowerCase().includes('cash') || ledger?.name?.toLowerCase().includes('bank');

                if (!isCashBank && ledger) {
                    incomeExpenses.push({
                        ledgerName: ledger.name,
                        type: v.voucherType,
                        amount: parseFloat(je.amount),
                        mode: v.voucherType === 'PAYMENT' ? 'Payment' : 'Receipt'
                    });
                }
            });
        });

        const response = {
            company,
            branch,
            period: { start, end },
            openingCash,
            salesByCategory: Object.values(salesByCategory),
            oldPurchases,
            returns,
            paymentSummary,
            incomeExpenses,
            paymentDetails: paymentSummary // Alias for UI
        };

        res.json(response);

    } catch (error) {
        console.error('Cash Balance Report Error:', error);
        res.status(500).json({ error: error.message });
    }
};
