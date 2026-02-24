const prisma = require('../utils/prismaClient');

exports.getSalesReports = async (req, res) => {
  let { branchId, startDate, endDate } = req.query;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
    branchId = req.user.branchId;
  }

  try {
    const where = {};
    if (branchId) where.branchId = parseInt(branchId);
    if (startDate && endDate) {
      where.saleDate = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    }

    const sales = await prisma.sale.findMany({
      where,
      include: {
        customer: true,
        items: true
      },
      orderBy: {
        saleDate: 'desc'
      }
    });
    res.json(sales);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getDailyPaymentReport = async (req, res) => {
  try {
    const { date } = req.query;
    const searchDate = date ? new Date(date) : new Date();

    // Set range for the whole day
    const startOfDay = new Date(searchDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(searchDate.setHours(23, 59, 59, 999));
    let branchId = req.query.branchId;

    // Enforce branch filter for non-admin users
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId;
    }

    const where = {
      paymentDate: {
        gte: startOfDay,
        lte: endOfDay
      }
    };
    if (branchId) where.branchId = parseInt(branchId);

    const payments = await prisma.payment.findMany({
      where
    });

    // Group by method
    const summary = payments.reduce((acc, p) => {
      const method = p.method || 'Other';
      if (!acc[method]) {
        acc[method] = { method, receipts: 0, payments: 0, net: 0 };
      }

      const amt = parseFloat(p.amount);
      if (p.type === 'receipt') {
        acc[method].receipts += amt;
        acc[method].net += amt;
      } else {
        acc[method].payments += amt;
        acc[method].net -= amt;
      }
      return acc;
    }, {});

    res.json(Object.values(summary));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getStockMovementRegister = async (req, res) => {
  const { productId, branchId, startDate, endDate } = req.query;

  if (!productId) {
    return res.status(400).json({ error: "Product ID is required for Stock Movement Register" });
  }

  try {
    const pId = parseInt(productId);
    let branchIdQuery = req.query.branchId;

    // Enforce branch filter for non-admin users
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchIdQuery = req.user.branchId;
    }

    const bId = branchIdQuery && branchIdQuery !== 'all' ? parseInt(branchIdQuery) : null;
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 1. Calculate Opening Balance (Transactions BEFORE start date)
    const openingCriteria = {
      product: { id: pId },
      dateBefore: start
    };

    const getAggregates = async (beforeDate) => {
      // Purchases
      const purchases = await prisma.purchaseItem.findMany({
        where: {
          productId: pId,
          purchase: {
            purchaseDate: { lt: beforeDate },
            ...(bId ? { branchId: bId } : {})
          }
        },
        select: { quantity: true }
      });
      const purchaseIn = purchases.reduce((sum, item) => sum + item.quantity, 0);

      // Sales
      const sales = await prisma.saleItem.findMany({
        where: {
          productId: pId,
          sale: {
            saleDate: { lt: beforeDate },
            status: { not: 'cancelled' },
            ...(bId ? { branchId: bId } : {})
          }
        },
        include: { sale: { select: { isReturn: true } } }
      });
      const saleOut = sales.reduce((sum, item) => sum + (item.sale.isReturn ? 0 : item.quantity), 0);
      const saleReturnIn = sales.reduce((sum, item) => sum + (item.sale.isReturn ? item.quantity : 0), 0);

      // Transfers In
      const transfersIn = await prisma.stockTransferItem.findMany({
        where: {
          productId: pId,
          transfer: {
            transferDate: { lt: beforeDate },
            status: 'RECEIVED',
            ...(bId ? { toBranchId: bId } : {})
          }
        },
        select: { quantity: true }
      });
      const transferIn = transfersIn.reduce((sum, item) => sum + item.quantity, 0);

      // Purchase Returns (Reduces stock)
      const purchaseReturns = await prisma.purchaseReturnItem.findMany({
        where: {
          productId: pId,
          purchaseReturn: {
            returnDate: { lt: beforeDate },
            status: { not: 'cancelled' },
            ...(bId ? { branchId: bId } : {})
          }
        },
        select: { quantity: true }
      });
      const purchaseReturnOut = purchaseReturns.reduce((sum, item) => sum + item.quantity, 0);

      return (purchaseIn + transferIn + saleReturnIn) - (saleOut + transferOut + challanOut + purchaseReturnOut);
    };

    const openingStock = await getAggregates(start);

    // 2. Fetch Movements (Transactions WITHIN date range)
    const movements = [];

    // Purchases
    const pItems = await prisma.purchaseItem.findMany({
      where: {
        productId: pId,
        purchase: {
          purchaseDate: { gte: start, lte: end },
          ...(bId ? { branchId: bId } : {})
        }
      },
      include: { purchase: { include: { supplier: true } } }
    });
    pItems.forEach(item => {
      movements.push({
        date: item.purchase.purchaseDate,
        reference: item.purchase.invoiceNumber || `Pur #${item.purchase.id}`,
        type: 'Purchase',
        party: item.purchase.supplier?.name || 'Cash Supplier',
        inQty: item.quantity,
        outQty: 0
      });
    });

    // Sales
    const sItems = await prisma.saleItem.findMany({
      where: {
        productId: pId,
        sale: {
          saleDate: { gte: start, lte: end },
          status: { not: 'cancelled' },
          ...(bId ? { branchId: bId } : {})
        }
      },
      include: { sale: { include: { customer: true } } }
    });
    sItems.forEach(item => {
      const isReturn = item.sale.isReturn;
      movements.push({
        date: item.sale.saleDate,
        reference: item.sale.invoiceNumber,
        type: isReturn ? 'Sales Return' : 'Sale',
        party: item.sale.customer?.name || 'Walk-in Customer',
        inQty: isReturn ? item.quantity : 0,
        outQty: isReturn ? 0 : item.quantity
      });
    });

    // Transfers In
    const transIn = await prisma.stockTransferItem.findMany({
      where: {
        productId: pId,
        transfer: {
          transferDate: { gte: start, lte: end },
          status: 'RECEIVED',
          ...(bId ? { toBranchId: bId } : {})
        }
      },
      include: { transfer: { include: { fromBranch: true } } }
    });
    transIn.forEach(item => {
      movements.push({
        date: item.transfer.transferDate,
        reference: `Trf #${item.transfer.id}`,
        type: 'Transfer In',
        party: `From ${item.transfer.fromBranch.name}`,
        inQty: item.quantity,
        outQty: 0
      });
    });

    // Transfers Out
    const transOut = await prisma.stockTransferItem.findMany({
      where: {
        productId: pId,
        transfer: {
          transferDate: { gte: start, lte: end },
          status: { not: 'CANCELLED' },
          ...(bId ? { fromBranchId: bId } : {})
        }
      },
      include: { transfer: { include: { toBranch: true } } }
    });
    transOut.forEach(item => {
      movements.push({
        date: item.transfer.transferDate,
        reference: `Trf #${item.transfer.id}`,
        type: 'Transfer Out',
        party: `To ${item.transfer.toBranch.name}`,
        inQty: 0,
        outQty: item.quantity
      });
    });

    // Purchase Returns
    const prItems = await prisma.purchaseReturnItem.findMany({
      where: {
        productId: pId,
        purchaseReturn: {
          returnDate: { gte: start, lte: end },
          status: { not: 'cancelled' },
          ...(bId ? { branchId: bId } : {})
        }
      },
      include: { purchaseReturn: { include: { supplier: true } } }
    });
    prItems.forEach(item => {
      movements.push({
        date: item.purchaseReturn.returnDate,
        reference: item.purchaseReturn.returnNumber,
        type: 'Purchase Return',
        party: item.purchaseReturn.supplier?.name || 'Supplier',
        inQty: 0,
        outQty: item.quantity
      });
    });

    // Challans
    const cItems = await prisma.deliveryChallanItem.findMany({
      where: {
        productId: pId,
        challan: {
          challanDate: { gte: start, lte: end },
          status: { not: 'cancelled' },
          ...(bId ? { branchId: bId } : {})
        }
      },
      include: { challan: { include: { customer: true } } }
    });
    cItems.forEach(item => {
      movements.push({
        date: item.challan.challanDate,
        reference: item.challan.challanNumber,
        type: 'Delivery Challan',
        party: item.challan.customer?.name || 'Manual Dispatch',
        inQty: 0,
        outQty: item.quantity
      });
    });

    // Sort movements by date
    movements.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate running balance
    let currentBalance = openingStock;
    const result = movements.map(m => {
      currentBalance = currentBalance + m.inQty - m.outQty;
      return { ...m, balance: currentBalance };
    });

    res.json({
      openingStock,
      movements: result,
      closingStock: currentBalance
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

exports.getCurrentStockBalance = async (req, res) => {
  const { categoryId } = req.query;
  let branchId = req.query.branchId;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
    branchId = req.user.branchId;
  }

  try {
    const where = {};
    if (branchId && branchId !== 'all') where.branchId = parseInt(branchId);
    if (categoryId && categoryId !== 'all') {
      where.product = { categoryId: parseInt(categoryId) };
    }

    const stocks = await prisma.productStock.findMany({
      where,
      include: {
        product: {
          include: { category: true }
        }
      },
      orderBy: {
        product: { name: 'asc' }
      }
    });

    const result = stocks.map(s => ({
      productId: s.productId,
      productName: s.product.name,
      category: s.product.category?.name || 'Uncategorized',
      barcode: s.product.barcode,
      currentPrice: s.product.price,
      quantity: s.quantity,
      minStock: s.product.minStockLevel
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

exports.getStockSummary = async (req, res) => {
  const { startDate, endDate, categoryId } = req.query;
  let branchId = req.query.branchId;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
    branchId = req.user.branchId;
  }

  try {
    const bId = branchId && branchId !== 'all' ? parseInt(branchId) : null;
    const catId = categoryId && categoryId !== 'all' ? parseInt(categoryId) : null;
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 1. Get all products (optionally filtered by category)
    const products = await prisma.product.findMany({
      where: catId ? { categoryId: catId } : {},
      select: {
        id: true,
        name: true,
        barcode: true,
        netWeight: true, // Fetch netWeight for calculations
        category: { select: { name: true } }
      }
    });

    const report = [];

    for (const prod of products) {
      const pId = prod.id;
      const productNetWeight = parseFloat(prod.netWeight || 0);

      // Helper to aggregate based on date range
      const getPeriodAggregation = async (sDate, eDate) => {
        const dateFilter = eDate ? { gte: sDate, lte: eDate } : { lt: sDate };

        const [purchases, sales, transIn, transOut, challans, purchaseReturns] = await Promise.all([
          prisma.purchaseItem.findMany({
            where: { productId: pId, purchase: { purchaseDate: dateFilter, ...(bId ? { branchId: bId } : {}) } },
            select: { quantity: true, netWeight: true }
          }),
          prisma.saleItem.findMany({
            where: { productId: pId, sale: { saleDate: dateFilter, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
            include: { sale: { select: { isReturn: true } } }
          }),
          prisma.stockTransferItem.aggregate({
            where: { productId: pId, transfer: { transferDate: dateFilter, status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
            _sum: { quantity: true }
          }),
          prisma.stockTransferItem.aggregate({
            where: { productId: pId, transfer: { transferDate: dateFilter, status: { not: 'CANCELLED' }, ...(bId ? { fromBranchId: bId } : {}) } },
            _sum: { quantity: true }
          }),
          prisma.deliveryChallanItem.aggregate({
            where: { productId: pId, challan: { challanDate: dateFilter, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
            _sum: { quantity: true }
          }),
          prisma.purchaseReturnItem.findMany({
            where: { productId: pId, purchaseReturn: { returnDate: dateFilter, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
            select: { quantity: true, netWeight: true }
          })
        ]);

        // Purchase Calculation
        const pIn = purchases.reduce((sum, i) => sum + i.quantity, 0);
        const pWt = purchases.reduce((sum, i) => sum + (parseFloat(i.netWeight) || (i.quantity * productNetWeight)), 0);

        // Purchase Return Calculation (Outward)
        const prOut = purchaseReturns.reduce((sum, i) => sum + i.quantity, 0);
        const prOutWt = purchaseReturns.reduce((sum, i) => sum + (parseFloat(i.netWeight) || (i.quantity * productNetWeight)), 0);

        // Sales Calculation
        const sOut = sales.reduce((sum, i) => sum + (i.sale.isReturn ? 0 : i.quantity), 0);
        const sOutWt = sales.reduce((sum, i) => sum + (i.sale.isReturn ? 0 : (parseFloat(i.netWeight) || (i.quantity * productNetWeight))), 0);

        const sReturnIn = sales.reduce((sum, i) => sum + (i.sale.isReturn ? i.quantity : 0), 0);
        const sReturnInWt = sales.reduce((sum, i) => sum + (i.sale.isReturn ? (parseFloat(i.netWeight) || (i.quantity * productNetWeight)) : 0), 0);

        // Transfer In
        const tIn = transIn._sum.quantity || 0;
        const tInWt = tIn * productNetWeight;

        // Transfer Out
        const tOut = transOut._sum.quantity || 0;
        const tOutWt = tOut * productNetWeight;

        // Challan Out
        const cOut = challans._sum.quantity || 0;
        const cOutWt = cOut * productNetWeight;

        return {
          in: pIn + tIn + sReturnIn,
          inWt: pWt + tInWt + sReturnInWt,
          out: sOut + tOut + cOut + prOut,
          outWt: sOutWt + tOutWt + cOutWt + prOutWt
        };
      };

      // Calculate Opening
      const opening = await getPeriodAggregation(start, null);
      const openingStock = opening.in - opening.out;
      const openingWeight = opening.inWt - opening.outWt;

      // Calculate Period Movement
      const period = await getPeriodAggregation(start, end);

      report.push({
        productId: pId,
        productName: prod.name,
        barcode: prod.barcode,
        category: prod.category?.name || 'Uncategorized',

        openingStock,
        openingWeight,

        periodIn: period.in,
        periodInWeight: period.inWt,

        periodOut: period.out,
        periodOutWeight: period.outWt,

        closingStock: openingStock + period.in - period.out,
        closingWeight: openingWeight + period.inWt - period.outWt
      });
    }

    // Filter out rows with zero movement AND zero balance if filtered by branch
    const finalReport = bId ? report.filter(r =>
      Math.abs(r.openingStock) > 0 ||
      Math.abs(r.periodIn) > 0 ||
      Math.abs(r.periodOut) > 0 ||
      Math.abs(r.closingStock) > 0
    ) : report;

    res.json(finalReport);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

exports.getStockValueReport = async (req, res) => {
  const { startDate, endDate, categoryId } = req.query;
  let branchId = req.query.branchId;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
    branchId = req.user.branchId;
  }

  try {
    const bId = branchId && branchId !== 'all' ? parseInt(branchId) : null;
    const catId = categoryId && categoryId !== 'all' ? parseInt(categoryId) : null;
    // Start of the day for startDate, end of the day for endDate
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 1. Get all products (optionally filtered by category)
    const productWhere = {};
    if (catId) productWhere.categoryId = catId;

    // We only want products that actually have some movement or stock, but finding that efficiently is hard.
    // So we fetch all products and filter later, or we could fetch products with stock/transactions.
    // Fetching all products is safer for completeness.
    const products = await prisma.product.findMany({
      where: productWhere,
      select: {
        id: true,
        name: true,
        barcode: true,
        costPrice: true, // Use costPrice for valuation
        netWeight: true, // Default weight for estimation
        hsnCode: true,
        taxRate: true,
        category: { select: { name: true } }
      }
    });

    const report = [];

    // Optimize: Fetch all relevant transactions in ONE go (grouped by productId) instead of per-product loop?
    // Given the previous pattern in this file, per-product loop is used.
    // However, for "Report", performance might be an issue if we have 1000s of products.
    // But let's stick to the established pattern or a slightly better one.
    // Let's loop but maybe we can optimize the queries inside.
    // Actually, `getStockMovementRegister` logic is per product.
    // Let's try to be a BIT more efficient by pre-fetching transactions if possible,
    // BUT for now, to ensure correctness and reuse logic, I will implement a loop logic similar to stockSummary but with VALUE.

    for (const prod of products) {
      const pId = prod.id;
      const costRate = Number(prod.costPrice) || 0;
      const defaultWt = parseFloat(prod.netWeight || 0);
      const taxRate = Number(prod.taxRate) || 0;

      // Helper to aggregate Weight & Qty for a date range (Exclusive of end date for Opening, Inclusive for Period)
      // Actually simpler:
      // Opening = Transactions < StartDate
      // Period In = Transactions >= StartDate AND <= EndDate (Inward types)
      // Period Out = Transactions >= StartDate AND <= EndDate (Outward types)

      const getAggregates = async (dateFilter) => {
        const whereBase = { productId: pId };

        // Purchases (In)
        const purchases = await prisma.purchaseItem.findMany({
          where: {
            productId: pId,
            purchase: {
              purchaseDate: dateFilter,
              ...(bId ? { branchId: bId } : {})
            }
          },
          select: { quantity: true, netWeight: true }
        });
        const pQty = purchases.reduce((s, i) => s + i.quantity, 0);
        const pWt = purchases.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0);

        // Sales (Out, Returns In)
        const sales = await prisma.saleItem.findMany({
          where: {
            productId: pId,
            sale: {
              saleDate: dateFilter,
              status: { not: 'cancelled' },
              ...(bId ? { branchId: bId } : {})
            }
          },
          include: { sale: { select: { isReturn: true } } }
        });

        const sOutQty = sales.reduce((s, i) => s + (i.sale.isReturn ? 0 : i.quantity), 0);
        const sOutWt = sales.reduce((s, i) => s + (i.sale.isReturn ? 0 : (parseFloat(i.netWeight) || 0)), 0);

        const sRetQty = sales.reduce((s, i) => s + (i.sale.isReturn ? i.quantity : 0), 0);
        const sRetWt = sales.reduce((s, i) => s + (i.sale.isReturn ? (parseFloat(i.netWeight) || 0) : 0), 0);

        // Transfers In
        const transIn = await prisma.stockTransferItem.findMany({
          where: {
            productId: pId,
            transfer: {
              transferDate: dateFilter,
              status: 'RECEIVED',
              ...(bId ? { toBranchId: bId } : {})
            }
          },
          select: { quantity: true }
        });
        // Estimate Weight for transfers
        const tInQty = transIn.reduce((s, i) => s + i.quantity, 0);
        const tInWt = tInQty * defaultWt;

        // Transfers Out
        const transOut = await prisma.stockTransferItem.findMany({
          where: {
            productId: pId,
            transfer: {
              transferDate: dateFilter,
              status: { not: 'CANCELLED' },
              ...(bId ? { fromBranchId: bId } : {})
            }
          },
          select: { quantity: true }
        });
        const tOutQty = transOut.reduce((s, i) => s + i.quantity, 0);
        const tOutWt = tOutQty * defaultWt;

        // Challans (Out)
        const challans = await prisma.deliveryChallanItem.findMany({
          where: {
            productId: pId,
            challan: {
              challanDate: dateFilter,
              status: { not: 'cancelled' },
              ...(bId ? { branchId: bId } : {})
            }
          },
          select: { quantity: true } // Challan items schema usually doesn't have per-item weight? Let's check. 
          // Assuming estimate for now or 0 if typically not weight impacting in this context? 
          // Use defaultWt for estimation.
        });
        const cOutQty = challans.reduce((s, i) => s + i.quantity, 0);
        const cOutWt = cOutQty * defaultWt;

        return {
          inQty: pQty + tInQty + sRetQty,
          inWt: pWt + tInWt + sRetWt,
          outQty: sOutQty + tOutQty + cOutQty,
          outWt: sOutWt + tOutWt + cOutWt
        };
      };

      // 1. Calculate Opening (All transactions BEFORE start date)
      const openingAgg = await getAggregates({ lt: start });
      const openingQty = openingAgg.inQty - openingAgg.outQty;
      const openingWt = openingAgg.inWt - openingAgg.outWt;

      // 2. Calculate Period Movement (Transactions WITHIN range)
      const periodAgg = await getAggregates({ gte: start, lte: end });

      // 3. Closing
      const closingQty = openingQty + periodAgg.inQty - periodAgg.outQty;
      const closingWt = openingWt + periodAgg.inWt - periodAgg.outWt;

      // Only add to report if there is ANY activity or stock
      if (openingQty !== 0 || periodAgg.inQty !== 0 || periodAgg.outQty !== 0 || closingQty !== 0) {
        report.push({
          productId: pId,
          productName: prod.name,
          category: prod.category?.name || 'Uncategorized',
          hsnCode: prod.hsnCode || '',
          taxRate,
          // Opening
          openingQty,
          openingWeight: openingWt,
          openingValue: openingWt * costRate, // Valuation based on Weight & Cost Rate? Or Qty? 
          // Jewellery usually valued by Weight.

          // In
          inQty: periodAgg.inQty,
          inWeight: periodAgg.inWt,
          inValue: periodAgg.inWt * costRate,

          // Out
          outQty: periodAgg.outQty,
          outWeight: periodAgg.outWt,
          outValue: periodAgg.outWt * costRate,

          // Closing
          closingQty,
          closingWeight: closingWt,
          closingValue: closingWt * costRate,

          costRate // Include rate for reference
        });
      }
    }

    res.json(report);

  } catch (err) {
    console.error('Stock Value Report Error:', err);
    res.status(500).json({ error: err.message });
  }
};
