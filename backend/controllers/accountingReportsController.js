const prisma = require('../utils/prismaClient');
const { calculateLedgerBalance } = require('./accountingController');

// ==================== TRIAL BALANCE ====================

exports.getTrialBalance = async (req, res) => {
  try {
    const { startDate, endDate, branchId } = req.query;
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : new Date();

    const voucherFilter = { status: 'POSTED' };
    if (branchId) voucherFilter.creator = { branchId: parseInt(branchId) };

    const ledgers = await prisma.ledger.findMany({
      where: { isActive: true },
      include: {
        group: true
      },
      orderBy: { name: 'asc' }
    });

    const trialBalance = await Promise.all(
      ledgers.map(async (ledger) => {
        // 1. Calculate Opening Balance (entries before startDate)
        let openingBalance = parseFloat(ledger.openingBalance);

        if (start) {
          const preDebit = await prisma.journalEntry.aggregate({
            _sum: { amount: true },
            where: {
              debitLedgerId: ledger.id,
              voucher: { ...voucherFilter, date: { lt: start } }
            }
          });
          const preCredit = await prisma.journalEntry.aggregate({
            _sum: { amount: true },
            where: {
              creditLedgerId: ledger.id,
              voucher: { ...voucherFilter, date: { lt: start } }
            }
          });

          openingBalance += (preDebit._sum.amount || 0) - (preCredit._sum.amount || 0);
        }

        // 2. Calculate Period Transactions (within range)
        const periodDebit = await prisma.journalEntry.aggregate({
          _sum: { amount: true },
          where: {
            debitLedgerId: ledger.id,
            voucher: {
              ...voucherFilter,
              date: {
                gte: start || new Date(0),
                lte: end
              }
            }
          }
        });
        const periodCredit = await prisma.journalEntry.aggregate({
          _sum: { amount: true },
          where: {
            creditLedgerId: ledger.id,
            voucher: {
              ...voucherFilter,
              date: {
                gte: start || new Date(0),
                lte: end
              }
            }
          }
        });

        const debitValue = parseFloat(periodDebit._sum.amount || 0);
        const creditValue = parseFloat(periodCredit._sum.amount || 0);
        const closingBalance = parseFloat(openingBalance) + debitValue - creditValue;

        return {
          ledgerId: ledger.id,
          ledgerName: ledger.name,
          groupName: ledger.group.name,
          groupType: ledger.group.groupType,
          openingBalance: parseFloat(openingBalance),
          debit: debitValue,
          credit: creditValue,
          closingBalance: parseFloat(closingBalance)
        };
      })
    );

    // Filter out ledgers with zero transactions and zero balance
    const filteredResults = trialBalance.filter(item =>
      Math.abs(item.openingBalance) > 0.01 ||
      item.debit > 0 ||
      item.credit > 0 ||
      Math.abs(item.closingBalance) > 0.01
    );

    const totalOpening = filteredResults.reduce((sum, item) => sum + item.openingBalance, 0);
    const totalDebit = filteredResults.reduce((sum, item) => sum + item.debit, 0);
    const totalCredit = filteredResults.reduce((sum, item) => sum + item.credit, 0);
    const totalClosing = filteredResults.reduce((sum, item) => sum + item.closingBalance, 0);

    res.json({
      trialBalance: filteredResults,
      totalOpening,
      totalDebit,
      totalCredit,
      totalClosing,
      balanced: Math.abs(totalClosing) < 0.01 // In a net trial balance, sum of net should be ~0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== PROFIT & LOSS ====================

// Helper to calculate Stock Value and Weight as of a date
const calculateStockData = async (date, branchId) => {
  if (!date) return { value: 0, weight: 0 };

  const whereBranch = branchId ? { branchId } : {};
  const dateFilter = { lt: date };
  const dateFilterLte = { lte: date }; // For range checks if needed, but usually strictly < for opening, <= for closing.
  // Actually:
  // Opening Stock of Jan 1 = Closing Stock of Dec 31 (up to end of day).
  // Usually "As of X" means "End of Day X".
  // So for Opening Stock (Start Date), we want stock BEFORE the start date. (< StartDate)
  // For Closing Stock (End Date), we want stock AT THE END of end date. (<= EndDate)

  // Use strictly less than date (assuming date is set to 00:00:00 for start, and 23:59:59 for end)
  // But caller passes simple Dates.

  // Let's refine:
  // Opening: Everything < startDate (00:00:00)
  // Closing: Everything <= endDate (23:59:59)

  const products = await prisma.product.findMany({
    select: { id: true, costPrice: true, netWeight: true }
  });

  let totalValue = 0;
  let totalWeight = 0;

  // Optimised: Aggregate all movements globally first? 
  // No, grouping by ProductID is complex in Prisma. Loop is safest for now given existing patterns.

  // To avoid N+1 query spam, let's fetch all movements in bulk if possible, but that might crush memory.
  // Let's stick to per-product for safety but use Promise.all chunks if needed.
  // Given time constraints, I'll use the loop pattern but clean.

  for (const prod of products) {
    const pId = prod.id;

    // Aggregates
    const [purchases, sales, sReturns, transIn, transOut, challans] = await Promise.all([
      // Purchases
      prisma.purchaseItem.aggregate({
        _sum: { quantity: true },
        where: { productId: pId, purchase: { purchaseDate: dateFilterLte, ...whereBranch } }
      }),
      // Sales (Normal)
      prisma.saleItem.aggregate({
        _sum: { quantity: true },
        where: { productId: pId, sale: { isReturn: false, saleDate: dateFilterLte, status: { not: 'cancelled' }, ...whereBranch } }
      }),
      // Sales (Returns)
      prisma.saleItem.aggregate({
        _sum: { quantity: true },
        where: { productId: pId, sale: { isReturn: true, saleDate: dateFilterLte, status: { not: 'cancelled' }, ...whereBranch } }
      }),
      // Transfers In
      prisma.stockTransferItem.aggregate({
        _sum: { quantity: true },
        where: { productId: pId, transfer: { status: 'RECEIVED', transferDate: dateFilterLte, ...(branchId ? { toBranchId: branchId } : {}) } }
      }),
      // Transfers Out
      prisma.stockTransferItem.aggregate({
        _sum: { quantity: true },
        where: { productId: pId, transfer: { status: { not: 'CANCELLED' }, transferDate: dateFilterLte, ...(branchId ? { fromBranchId: branchId } : {}) } }
      }),
      // Challans (Out)
      prisma.deliveryChallanItem.aggregate({
        _sum: { quantity: true },
        where: { productId: pId, challan: { status: { not: 'cancelled' }, challanDate: dateFilterLte, ...whereBranch } }
      })
    ]);

    const inQty = (purchases._sum.quantity || 0) + (sReturns._sum.quantity || 0) + (transIn._sum.quantity || 0);
    const outQty = (sales._sum.quantity || 0) + (transOut._sum.quantity || 0) + (challans._sum.quantity || 0);
    const netQty = inQty - outQty;

    if (netQty > 0) {
      const cost = Number(prod.costPrice) || 0;
      const weight = Number(prod.netWeight) || 0;

      totalValue += netQty * cost;
      totalWeight += netQty * weight;
    }
  }

  return { value: totalValue, weight: totalWeight };
};

exports.getProfitLoss = async (req, res) => {
  try {
    const { startDate, endDate, branchId } = req.query;
    // Start of day
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), 0, 1);
    start.setHours(0, 0, 0, 0);

    // End of day
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const branch = branchId ? parseInt(branchId) : null;

    // Get all income and expense ledgers
    const ledgers = await prisma.ledger.findMany({
      where: {
        isActive: true,
        group: {
          groupType: {
            in: ['INCOME', 'EXPENSES']
          }
        }
      },
      include: {
        group: true
      }
    });

    const incomeItems = [];
    const expenseItems = [];

    for (const ledger of ledgers) {
      const balance = await calculateNetChange(ledger.id, start, end, branch);

      if (Math.abs(balance) > 0.01) {
        const item = {
          ledgerId: ledger.id,
          ledgerName: ledger.name,
          groupName: ledger.group.name,
          amount: Math.abs(balance),
          weight: 0 // Regular ledgers don't have weight usually
        };

        if (ledger.group.groupType === 'INCOME') {
          incomeItems.push(item);
        } else {
          expenseItems.push(item);
        }
      }
    }

    // --- STOCK CALCULATIONS ---
    // Opening Stock (As of Start Date - 1ms)
    const openDate = new Date(start);
    openDate.setMilliseconds(openDate.getMilliseconds() - 1);
    const openingStock = await calculateStockData(openDate, branch);

    // Closing Stock (As of End Date)
    const closingStock = await calculateStockData(end, branch);

    // Add Opening Stock to Expenses (Debit)
    if (openingStock.value > 0) {
      expenseItems.unshift({
        ledgerId: 'stock-open',
        ledgerName: 'Opening Stock',
        groupName: 'Stock',
        amount: openingStock.value,
        weight: openingStock.weight
      });
    }

    // Add Closing Stock to Income (Credit)
    if (closingStock.value > 0) {
      incomeItems.push({
        ledgerId: 'stock-close',
        ledgerName: 'Closing Stock',
        groupName: 'Stock',
        amount: closingStock.value,
        weight: closingStock.weight
      });
    }

    const totalIncome = incomeItems.reduce((sum, item) => sum + item.amount, 0);
    const totalExpenses = expenseItems.reduce((sum, item) => sum + item.amount, 0);
    const netProfit = totalIncome - totalExpenses;

    res.json({
      income: incomeItems,
      expenses: expenseItems,
      totalIncome,
      totalExpenses,
      netProfit,
      isProfitable: netProfit >= 0,
      openingStock, // Send transparently if needed
      closingStock
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== BALANCE SHEET ====================

exports.getBalanceSheet = async (req, res) => {
  try {
    const { asOfDate, branchId } = req.query;
    const date = asOfDate ? new Date(asOfDate) : new Date();
    const branch = branchId ? parseInt(branchId) : null;

    // Get all asset, liability, and equity ledgers
    const ledgers = await prisma.ledger.findMany({
      where: {
        isActive: true,
        group: {
          groupType: {
            in: ['ASSETS', 'LIABILITIES', 'EQUITY']
          }
        }
      },
      include: {
        group: true
      }
    });

    const assets = [];
    const liabilities = [];
    const equity = [];

    for (const ledger of ledgers) {
      const balance = await calculateClosingBalance(ledger.id, date, branch);

      if (Math.abs(balance) > 0.01) {
        const item = {
          ledgerId: ledger.id,
          ledgerName: ledger.name,
          groupName: ledger.group.name,
          amount: balance // ALLOW NEGATIVE (Contra)
        };

        if (ledger.group.groupType === 'ASSETS') {
          assets.push(item);
        } else if (ledger.group.groupType === 'LIABILITIES') {
          liabilities.push(item);
        } else {
          equity.push(item);
        }
      }
    }

    // Calculate P&L and add to equity
    const plResult = await getProfitLossData(date, branch);
    if (Math.abs(plResult.netProfit) > 0.01) {
      equity.push({
        ledgerId: null,
        ledgerName: plResult.netProfit >= 0 ? 'Net Profit' : 'Net Loss',
        groupName: 'Retained Earnings',
        amount: plResult.netProfit // ALLOW NEGATIVE
      });
    }

    const totalAssets = assets.reduce((sum, item) => sum + item.amount, 0);
    const totalLiabilities = liabilities.reduce((sum, item) => sum + item.amount, 0);
    const totalEquity = equity.reduce((sum, item) => sum + item.amount, 0);

    const balanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 2.0;

    res.json({
      assets,
      liabilities,
      equity,
      totalAssets,
      totalLiabilities,
      totalEquity,
      balanced
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== LEDGER STATEMENT ====================

exports.getLedgerStatement = async (req, res) => {
  try {
    const { ledgerId, startDate, endDate } = req.query;

    if (!ledgerId) {
      return res.status(400).json({ error: 'Ledger ID is required' });
    }

    const ledger = await prisma.ledger.findUnique({
      where: { id: parseInt(ledgerId) },
      include: { group: true }
    });

    if (!ledger) {
      return res.status(404).json({ error: 'Ledger not found' });
    }

    // 1. Calculate Opening Balance as of startDate
    let calculatedOpeningBalance = parseFloat(ledger.openingBalance); // Initial Opening Balance

    if (startDate) {
      const start = new Date(startDate);

      // aggregate all debits before start date
      const preDebit = await prisma.journalEntry.aggregate({
        _sum: { amount: true },
        where: {
          debitLedgerId: parseInt(ledgerId),
          voucher: {
            status: 'POSTED',
            date: { lt: start }
          }
        }
      });

      // aggregate all credits before start date
      const preCredit = await prisma.journalEntry.aggregate({
        _sum: { amount: true },
        where: {
          creditLedgerId: parseInt(ledgerId),
          voucher: {
            status: 'POSTED',
            date: { lt: start }
          }
        }
      });

      const totalPreDebit = preDebit._sum.amount || 0;
      const totalPreCredit = preCredit._sum.amount || 0;

      if (ledger.balanceType === 'DEBIT') {
        calculatedOpeningBalance = calculatedOpeningBalance + parseFloat(totalPreDebit) - parseFloat(totalPreCredit);
      } else {
        calculatedOpeningBalance = calculatedOpeningBalance + parseFloat(totalPreCredit) - parseFloat(totalPreDebit);
      }
    }

    // 2. Build date filter for current period
    const dateFilter = {};
    if (startDate && endDate) {
      dateFilter.date = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    }

    // 3. Get all entries for this ledger in the period
    const debitEntries = await prisma.journalEntry.findMany({
      where: {
        debitLedgerId: parseInt(ledgerId),
        voucher: {
          status: 'POSTED',
          ...dateFilter
        }
      },
      include: {
        voucher: true,
        creditLedger: true
      }
    });

    const creditEntries = await prisma.journalEntry.findMany({
      where: {
        creditLedgerId: parseInt(ledgerId),
        voucher: {
          status: 'POSTED',
          ...dateFilter
        }
      },
      include: {
        voucher: true,
        debitLedger: true
      }
    });

    // 4. Combine and sort
    const allEntries = [
      ...debitEntries.map(e => ({
        id: e.id,
        date: e.voucher.date,
        voucherNumber: e.voucher.voucherNumber,
        voucherType: e.voucher.voucherType,
        particulars: e.creditLedger?.name || 'Multiple Accounts',
        debit: parseFloat(e.amount),
        credit: 0,
        narration: e.voucher.narration
      })),
      ...creditEntries.map(e => ({
        id: e.id,
        date: e.voucher.date,
        voucherNumber: e.voucher.voucherNumber,
        voucherType: e.voucher.voucherType,
        particulars: e.debitLedger?.name || 'Multiple Accounts',
        debit: 0,
        credit: parseFloat(e.amount),
        narration: e.voucher.narration
      }))
    ].sort((a, b) => new Date(a.date) - new Date(b.date));

    // 5. Calculate running balance
    let runningBalance = calculatedOpeningBalance;
    const statement = allEntries.map(entry => {
      if (ledger.balanceType === 'DEBIT') {
        runningBalance = runningBalance + entry.debit - entry.credit;
      } else {
        runningBalance = runningBalance + entry.credit - entry.debit;
      }

      return {
        ...entry,
        balance: runningBalance
      };
    });

    res.json({
      ledger: {
        id: ledger.id,
        name: ledger.name,
        groupName: ledger.group.name,
        openingBalance: calculatedOpeningBalance, // This is the opening balance FOR THIS PERIOD
        balanceType: ledger.balanceType
      },
      statement,
      closingBalance: runningBalance
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== DAY BOOK ====================

exports.getDayBook = async (req, res) => {
  try {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date is required' });
    }

    const selectedDate = new Date(date);
    const nextDate = new Date(selectedDate);
    nextDate.setDate(nextDate.getDate() + 1);

    const vouchers = await prisma.voucher.findMany({
      where: {
        date: {
          gte: selectedDate,
          lt: nextDate
        },
        status: 'POSTED'
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      },
      orderBy: { voucherNumber: 'asc' }
    });

    const summary = vouchers.reduce((acc, v) => {
      acc[v.voucherType] = (acc[v.voucherType] || 0) + 1;
      return acc;
    }, {});

    res.json({
      date: selectedDate,
      vouchers,
      summary,
      totalVouchers: vouchers.length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== HELPER FUNCTIONS ====================

async function getProfitLossData(asOfDate, branchId) {
  const ledgers = await prisma.ledger.findMany({
    where: {
      isActive: true,
      group: {
        groupType: {
          in: ['INCOME', 'EXPENSES']
        }
      }
    },
    include: {
      group: true
    }
  });

  let totalIncome = 0;
  let totalExpenses = 0;

  // Start from epoch
  const start = new Date(0);

  for (const ledger of ledgers) {
    // Net change (Debit - Credit)
    const balance = await calculateNetChange(ledger.id, start, asOfDate, branchId);

    if (ledger.group.groupType === 'INCOME') {
      totalIncome += Math.abs(balance);
    } else {
      totalExpenses += Math.abs(balance);
    }
  }

  return {
    totalIncome,
    totalExpenses,
    netProfit: totalIncome - totalExpenses
  };
}

async function calculateNetChange(ledgerId, startDate, endDate, branchId) {
  const voucherFilter = { status: 'POSTED' };
  if (branchId) voucherFilter.creator = { branchId: parseInt(branchId) };

  // Period Debit
  const debit = await prisma.journalEntry.aggregate({
    _sum: { amount: true },
    where: {
      debitLedgerId: ledgerId,
      voucher: {
        ...voucherFilter,
        date: { gte: startDate, lte: endDate }
      }
    }
  });

  // Period Credit
  const credit = await prisma.journalEntry.aggregate({
    _sum: { amount: true },
    where: {
      creditLedgerId: ledgerId,
      voucher: {
        ...voucherFilter,
        date: { gte: startDate, lte: endDate }
      }
    }
  });

  return (debit._sum.amount || 0) - (credit._sum.amount || 0);
}

async function calculateClosingBalance(ledgerId, asOfDate, branchId) {
  const ledger = await prisma.ledger.findUnique({ where: { id: ledgerId } });
  if (!ledger) return 0;

  const voucherFilter = { status: 'POSTED' };
  if (branchId) voucherFilter.creator = { branchId: parseInt(branchId) };

  // Total Debit up to date
  const debit = await prisma.journalEntry.aggregate({
    _sum: { amount: true },
    where: {
      debitLedgerId: ledgerId,
      voucher: {
        ...voucherFilter,
        date: { lte: asOfDate }
      }
    }
  });

  // Total Credit up to date
  const credit = await prisma.journalEntry.aggregate({
    _sum: { amount: true },
    where: {
      creditLedgerId: ledgerId,
      voucher: {
        ...voucherFilter,
        date: { lte: asOfDate }
      }
    }
  });

  const totalDebit = parseFloat(debit._sum.amount || 0);
  const totalCredit = parseFloat(credit._sum.amount || 0);

  let balance = parseFloat(ledger.openingBalance || 0);

  if (ledger.balanceType === 'CREDIT') {
    return balance + (totalCredit - totalDebit);
  } else {
    return balance + (totalDebit - totalCredit);
  }
}
