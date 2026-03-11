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
  const { startDate, endDate } = req.query;
  const pId = parseInt(req.query.productId);
  let branchIdQuery = req.query.branchId;

  if (!pId) {
    return res.status(400).json({ error: 'Product ID is required' });
  }

  try {
    // Enforce branch filter for non-admin users
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchIdQuery = req.user.branchId;
    }

    const bId = branchIdQuery && branchIdQuery !== 'all' ? parseInt(branchIdQuery) : null;
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const product = await prisma.product.findUnique({ where: { id: pId }, select: { netWeight: true } });
    const productNetWeight = parseFloat(product?.netWeight || 0);

    // 1. Calculate Opening Balance (Transactions BEFORE start date)
    const getAggregates = async (beforeDate) => {
      // Purchases
      const purchases = await prisma.purchaseItem.findMany({
        where: { productId: pId, purchase: { purchaseDate: { lt: beforeDate }, ...(bId ? { branchId: bId } : {}) } },
        select: { quantity: true, netWeight: true }
      });
      const purchaseIn = purchases.reduce((sum, item) => sum + item.quantity, 0);
      const purchaseInWt = purchases.reduce((sum, item) => sum + (parseFloat(item.netWeight) || (item.quantity * productNetWeight)), 0);

      // Sales
      const sales = await prisma.saleItem.findMany({
        where: { productId: pId, sale: { saleDate: { lt: beforeDate }, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
        include: { sale: { select: { isReturn: true } } }
      });
      const saleOut = sales.reduce((sum, item) => sum + (item.sale.isReturn ? 0 : item.quantity), 0);
      const saleOutWt = sales.reduce((sum, item) => sum + (item.sale.isReturn ? 0 : (parseFloat(item.netWeight) || (item.quantity * productNetWeight))), 0);
      const saleReturnIn = sales.reduce((sum, item) => sum + (item.sale.isReturn ? item.quantity : 0), 0);
      const saleReturnInWt = sales.reduce((sum, item) => sum + (item.sale.isReturn ? (parseFloat(item.netWeight) || (item.quantity * productNetWeight)) : 0), 0);

      // Transfers In
      const transfersIn = await prisma.stockTransferItem.findMany({
        where: { productId: pId, transfer: { transferDate: { lt: beforeDate }, status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
        select: { quantity: true }
      });
      const transferIn = transfersIn.reduce((sum, item) => sum + item.quantity, 0);
      const transferInWt = transferIn * productNetWeight;

      // Transfers Out
      const transfersOut = await prisma.stockTransferItem.findMany({
        where: { productId: pId, transfer: { transferDate: { lt: beforeDate }, status: { not: 'CANCELLED' }, ...(bId ? { fromBranchId: bId } : {}) } },
        select: { quantity: true }
      });
      const transferOut = transfersOut.reduce((sum, item) => sum + item.quantity, 0);
      const transferOutWt = transferOut * productNetWeight;

      // Challans Out
      const challansOut = await prisma.deliveryChallanItem.findMany({
        where: { productId: pId, challan: { challanDate: { lt: beforeDate }, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
        select: { quantity: true }
      });
      const challanOut = challansOut.reduce((sum, item) => sum + item.quantity, 0);
      const challanOutWt = challanOut * productNetWeight;

      // Purchase Returns
      const purchaseReturns = await prisma.purchaseReturnItem.findMany({
        where: { productId: pId, purchaseReturn: { returnDate: { lt: beforeDate }, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
        select: { quantity: true, netWeight: true }
      });
      const purchaseReturnOut = purchaseReturns.reduce((sum, item) => sum + item.quantity, 0);
      const purchaseReturnOutWt = purchaseReturns.reduce((sum, item) => sum + (parseFloat(item.netWeight) || (item.quantity * productNetWeight)), 0);

      // Production Outflows & Inflows
      const issues = await prisma.productionIssueItem.aggregate({
        where: { productId: pId, issue: { date: { lt: beforeDate }, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
        _sum: { quantity: true, weight: true }
      });
      const receipts = await prisma.productionReceiptItem.aggregate({
        where: { productId: pId, receipt: { date: { lt: beforeDate }, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
        _sum: { quantity: true, weight: true }
      });
      const meltings = await prisma.meltingVoucherItem.aggregate({
        where: { productId: pId, melting: { date: { lt: beforeDate }, ...(bId ? { branchId: bId } : {}) } },
        _sum: { weight: true }
      });

      const issueOut = issues._sum.quantity || 0;
      const issueOutWt = Number(issues._sum.weight) || (issueOut * productNetWeight);

      const receiptIn = receipts._sum.quantity || 0;
      const receiptInWt = Number(receipts._sum.weight) || (receiptIn * productNetWeight);

      const meltingOutWt = Number(meltings._sum.weight) || 0;

      return {
        stock: (purchaseIn + transferIn + saleReturnIn + receiptIn) - (saleOut + transferOut + challanOut + purchaseReturnOut + issueOut),
        weight: (purchaseInWt + transferInWt + saleReturnInWt + receiptInWt) - (saleOutWt + transferOutWt + challanOutWt + purchaseReturnOutWt + issueOutWt + meltingOutWt)
      };
    };

    const opening = await getAggregates(start);
    let currentBalance = opening.stock;
    let currentWeight = opening.weight;

    // 2. Fetch Movements (Transactions WITHIN date range)
    const movements = [];

    // Purchases
    const pItems = await prisma.purchaseItem.findMany({
      where: { productId: pId, purchase: { purchaseDate: { gte: start, lte: end }, ...(bId ? { branchId: bId } : {}) } },
      include: { purchase: { include: { supplier: true } } }
    });
    pItems.forEach(item => {
      movements.push({
        date: item.purchase.purchaseDate,
        reference: item.purchase.invoiceNumber || `Pur #${item.purchase.id}`,
        type: 'Purchase',
        party: item.purchase.supplier?.name || 'Cash Supplier',
        inQty: item.quantity,
        inWt: parseFloat(item.netWeight) || (item.quantity * productNetWeight),
        outQty: 0,
        outWt: 0
      });
    });

    // Sales
    const sItems = await prisma.saleItem.findMany({
      where: { productId: pId, sale: { saleDate: { gte: start, lte: end }, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
      include: { sale: { include: { customer: true } } }
    });
    sItems.forEach(item => {
      const isReturn = item.sale.isReturn;
      const wt = parseFloat(item.netWeight) || (item.quantity * productNetWeight);
      movements.push({
        date: item.sale.saleDate,
        reference: item.sale.invoiceNumber,
        type: isReturn ? 'Sales Return' : 'Sale',
        party: item.sale.customer?.name || 'Walk-in Customer',
        inQty: isReturn ? item.quantity : 0,
        inWt: isReturn ? wt : 0,
        outQty: isReturn ? 0 : item.quantity,
        outWt: isReturn ? 0 : wt
      });
    });

    // Transfers In
    const transIn = await prisma.stockTransferItem.findMany({
      where: { productId: pId, transfer: { transferDate: { gte: start, lte: end }, status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
      include: { transfer: { include: { fromBranch: true } } }
    });
    transIn.forEach(item => {
      movements.push({
        date: item.transfer.transferDate,
        reference: `Trf #${item.transfer.id}`,
        type: 'Transfer In',
        party: `From ${item.transfer.fromBranch.name}`,
        inQty: item.quantity,
        inWt: item.quantity * productNetWeight,
        outQty: 0,
        outWt: 0
      });
    });

    // Transfers Out
    const transOut = await prisma.stockTransferItem.findMany({
      where: { productId: pId, transfer: { transferDate: { gte: start, lte: end }, status: { not: 'CANCELLED' }, ...(bId ? { fromBranchId: bId } : {}) } },
      include: { transfer: { include: { toBranch: true } } }
    });
    transOut.forEach(item => {
      movements.push({
        date: item.transfer.transferDate,
        reference: `Trf #${item.transfer.id}`,
        type: 'Transfer Out',
        party: `To ${item.transfer.toBranch.name}`,
        inQty: 0,
        inWt: 0,
        outQty: item.quantity,
        outWt: item.quantity * productNetWeight
      });
    });

    // Purchase Returns
    const prItems = await prisma.purchaseReturnItem.findMany({
      where: { productId: pId, purchaseReturn: { returnDate: { gte: start, lte: end }, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
      include: { purchaseReturn: { include: { supplier: true } } }
    });
    prItems.forEach(item => {
      movements.push({
        date: item.purchaseReturn.returnDate,
        reference: item.purchaseReturn.returnNumber,
        type: 'Purchase Return',
        party: item.purchaseReturn.supplier?.name || 'Supplier',
        inQty: 0,
        inWt: 0,
        outQty: item.quantity,
        outWt: parseFloat(item.netWeight) || (item.quantity * productNetWeight)
      });
    });

    // Challans
    const cItems = await prisma.deliveryChallanItem.findMany({
      where: { productId: pId, challan: { challanDate: { gte: start, lte: end }, status: { not: 'cancelled' }, ...(bId ? { branchId: bId } : {}) } },
      include: { challan: { include: { customer: true } } }
    });
    cItems.forEach(item => {
      movements.push({
        date: item.challan.challanDate,
        reference: item.challan.challanNumber,
        type: 'Delivery Challan',
        party: item.challan.customer?.name || 'Manual Dispatch',
        inQty: 0,
        inWt: 0,
        outQty: item.quantity,
        outWt: item.quantity * productNetWeight
      });
    });

    // Production Issues
    const issueItems = await prisma.productionIssueItem.findMany({
      where: { productId: pId, issue: { date: { gte: start, lte: end }, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
      include: { issue: { include: { worker: true } } }
    });
    issueItems.forEach(item => {
      movements.push({
        date: item.issue.date,
        reference: item.issue.issueNumber,
        type: 'Material Issue',
        party: item.issue.worker?.name || 'Worker',
        inQty: 0,
        inWt: 0,
        outQty: item.quantity || 0,
        outWt: parseFloat(item.weight) || ((item.quantity || 0) * productNetWeight)
      });
    });

    // Production Receipts
    const receiptItems = await prisma.productionReceiptItem.findMany({
      where: { productId: pId, receipt: { date: { gte: start, lte: end }, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
      include: { receipt: { include: { worker: true } } }
    });
    receiptItems.forEach(item => {
      movements.push({
        date: item.receipt.date,
        reference: item.receipt.receiptNumber,
        type: 'Material Receipt',
        party: item.receipt.worker?.name || 'Worker',
        inQty: item.quantity || 0,
        inWt: parseFloat(item.weight) || ((item.quantity || 0) * productNetWeight),
        outQty: 0,
        outWt: 0
      });
    });

    // Melting Vouchers
    const meltingItems = await prisma.meltingVoucherItem.findMany({
      where: { productId: pId, melting: { date: { gte: start, lte: end }, ...(bId ? { branchId: bId } : {}) } },
      include: { melting: { include: { worker: true } } }
    });
    meltingItems.forEach(item => {
      movements.push({
        date: item.melting.date,
        reference: item.melting.voucherNumber,
        type: 'Melting Out',
        party: item.melting.worker?.name || 'Melting Process',
        inQty: 0,
        inWt: 0,
        outQty: 0,
        outWt: parseFloat(item.weight) || 0
      });
    });

    // Sort movements by date
    movements.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate running balances
    const result = movements.map(m => {
      currentBalance = currentBalance + m.inQty - m.outQty;
      currentWeight = currentWeight + m.inWt - m.outWt;
      return { ...m, balance: currentBalance, balanceWt: currentWeight };
    });

    res.json({
      openingStock: opening.stock,
      openingWeight: opening.weight,
      movements: result,
      closingStock: currentBalance,
      closingWeight: currentWeight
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

        const [purchases, sales, transIn, transOut, challans, purchaseReturns, issues, receipts, melting] = await Promise.all([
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
          }),
          prisma.productionIssueItem.aggregate({
            where: { productId: pId, issue: { date: dateFilter, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
            _sum: { quantity: true, weight: true }
          }),
          prisma.productionReceiptItem.aggregate({
            where: { productId: pId, receipt: { date: dateFilter, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
            _sum: { quantity: true, weight: true }
          }),
          prisma.meltingVoucherItem.aggregate({
            where: { productId: pId, melting: { date: dateFilter, ...(bId ? { branchId: bId } : {}) } },
            _sum: { weight: true }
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

        // Production Tracking
        const issOut = issues._sum.quantity || 0;
        const issOutWt = Number(issues._sum.weight) || (issOut * productNetWeight);

        const recIn = receipts._sum.quantity || 0;
        const recInWt = Number(receipts._sum.weight) || (recIn * productNetWeight);

        const meltOutWt = Number(meltingAgg._sum.weight) || 0;
        // Melting typically doesn't track piece count out, just weight

        return {
          in: pIn + tIn + sReturnIn + recIn,
          inWt: pWt + tInWt + sReturnInWt + recInWt,
          out: sOut + tOut + cOut + prOut + issOut, // Melting doesn't decrement piece count
          outWt: sOutWt + tOutWt + cOutWt + prOutWt + issOutWt + meltOutWt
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

        // Production Actions (Issues, Receipts, Melting)
        const issues = await prisma.productionIssueItem.aggregate({
          where: { productId: pId, issue: { date: dateFilter, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
          _sum: { quantity: true, weight: true }
        });
        const receipts = await prisma.productionReceiptItem.aggregate({
          where: { productId: pId, receipt: { date: dateFilter, status: { not: 'CANCELLED' }, ...(bId ? { branchId: bId } : {}) } },
          _sum: { quantity: true, weight: true }
        });
        const meltingAgg = await prisma.meltingVoucherItem.aggregate({
          where: {
            productId: pId,
            melting: {
              date: dateFilter,
              ...(bId ? { branchId: bId } : {})
            }
          },
          _sum: { weight: true }
        });

        const issOutQty = issues._sum.quantity || 0;
        const issOutWt = Number(issues._sum.weight) || (issOutQty * defaultWt);

        const recInQty = receipts._sum.quantity || 0;
        const recInWt = Number(receipts._sum.weight) || (recInQty * defaultWt);

        const meltOutWt = Number(meltingAgg._sum.weight) || 0;

        return {
          inQty: pQty + tInQty + sRetQty + recInQty,
          inWt: pWt + tInWt + sRetWt + recInWt,
          outQty: sOutQty + tOutQty + cOutQty + issOutQty,
          outWt: sOutWt + tOutWt + cOutWt + issOutWt + meltOutWt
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

// Category-wise Stock Register
exports.getCategoryStockRegister = async (req, res) => {
  try {
    const { startDate, endDate, branchId } = req.query;
    let queryBranchId = branchId;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      queryBranchId = req.user.branchId;
    }

    const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;

    // Convert inputs exactly to 'YYYY-MM-DD' ignoring local JVM timezones
    const formatStrDate = (dString) => {
      if (!dString) return null;
      return new Date(dString).toISOString().split('T')[0];
    };

    const startIso = formatStrDate(startDate) || '1970-01-01';
    const endIso = formatStrDate(endDate) || new Date().toISOString().split('T')[0];

    const bWhere = bId ? { branchId: bId } : {};

    // 1. Fetch Categories & Products to map ProductId -> CategoryId
    const categories = await prisma.category.findMany({ select: { id: true, name: true } });
    const products = await prisma.product.findMany({ select: { id: true, categoryId: true, netWeight: true } });

    const catMap = {}; // Maps CategoryId -> Data
    categories.forEach(c => {
      catMap[c.id] = {
        categoryId: c.id,
        categoryName: c.name,
        opening: { qty: 0, gw: 0, sw: 0, nw: 0 },
        inward: {
          purchase: { qty: 0, gw: 0, sw: 0, nw: 0 },
          receipt: { qty: 0, gw: 0, sw: 0, nw: 0 },
          transferIn: { qty: 0, gw: 0, sw: 0, nw: 0 },
          saleReturn: { qty: 0, gw: 0, sw: 0, nw: 0 }
        },
        outward: {
          sale: { qty: 0, gw: 0, sw: 0, nw: 0 },
          issue: { qty: 0, gw: 0, sw: 0, nw: 0 },
          transferOut: { qty: 0, gw: 0, sw: 0, nw: 0 },
          purchaseReturn: { qty: 0, gw: 0, sw: 0, nw: 0 },
          melting: { qty: 0, gw: 0, sw: 0, nw: 0 } // usually weight only
        },
        closing: { qty: 0, gw: 0, sw: 0, nw: 0 }
      };
    });

    const prodToCat = {};
    const prodNetWts = {};
    products.forEach(p => {
      prodToCat[p.id] = p.categoryId;
      prodNetWts[p.id] = parseFloat(p.netWeight) || 0;
    });

    // Helper to add data to category
    const addData = (catId, phase, type, qty, gw, sw, nw) => {
      if (!catMap[catId]) return;
      const target = type ? catMap[catId][phase][type] : catMap[catId][phase];
      target.qty += (qty || 0);
      target.gw += (gw || 0);
      target.sw += (sw || 0);
      target.nw += (nw || 0);
    };

    // --- AGGREGATION ENGINE ---

    // Purchases
    const purchases = await prisma.purchaseItem.findMany({
      where: { purchase: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchase: { select: { purchaseDate: true } } }
    });
    purchases.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      const gw = parseFloat(i.grossWeight) || nw;
      const sw = parseFloat(i.stoneWeight) || 0;
      const dbIso = new Date(i.purchase.purchaseDate).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, i.quantity, gw, sw, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'purchase', i.quantity, gw, sw, nw);
    });

    // Sales
    const sales = await prisma.saleItem.findMany({
      where: { sale: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, sale: { select: { saleDate: true, isReturn: true } } }
    });
    sales.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      const gw = parseFloat(i.grossWeight) || nw;
      const sw = parseFloat(i.stoneWeight) || 0;
      const isRet = i.sale.isReturn;
      const dbIso = new Date(i.sale.saleDate).toISOString().split('T')[0];

      if (dbIso < startIso) {
        if (isRet) addData(cId, 'opening', null, i.quantity, gw, sw, nw);
        else addData(cId, 'opening', null, -i.quantity, -gw, -sw, -nw);
      } else if (dbIso <= endIso) {
        if (isRet) addData(cId, 'inward', 'saleReturn', i.quantity, gw, sw, nw);
        else addData(cId, 'outward', 'sale', i.quantity, gw, sw, nw);
      }
    });

    // Purchase Returns
    const pReturns = await prisma.purchaseReturnItem.findMany({
      where: { purchaseReturn: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchaseReturn: { select: { returnDate: true } } }
    });
    pReturns.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      const gw = parseFloat(i.grossWeight) || nw;
      const sw = parseFloat(i.stoneWeight) || 0;
      const dbIso = new Date(i.purchaseReturn.returnDate).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, -i.quantity, -gw, -sw, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'purchaseReturn', i.quantity, gw, sw, nw);
    });

    // Transfers In
    const transfersIn = await prisma.stockTransferItem.findMany({
      where: { transfer: { status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
      select: { productId: true, quantity: true, transfer: { select: { transferDate: true } } }
    });
    transfersIn.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = (i.quantity * prodNetWts[i.productId]);
      const dbIso = new Date(i.transfer.transferDate).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, i.quantity, nw, 0, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'transferIn', i.quantity, nw, 0, nw);
    });

    // Transfers Out
    const transfersOut = await prisma.stockTransferItem.findMany({
      where: { transfer: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...(bId ? { fromBranchId: bId } : {}) } },
      select: { productId: true, quantity: true, transfer: { select: { transferDate: true } } }
    });
    transfersOut.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = (i.quantity * prodNetWts[i.productId]);
      const dbIso = new Date(i.transfer.transferDate).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, -i.quantity, -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'transferOut', i.quantity, nw, 0, nw);
    });

    // Delivery Challans (Outward)
    const challans = await prisma.deliveryChallanItem.findMany({
      where: { challan: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, challan: { select: { challanDate: true } } }
    });
    challans.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = (i.quantity * prodNetWts[i.productId]);
      const dbIso = new Date(i.challan.challanDate).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, -i.quantity, -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'sale', i.quantity, nw, 0, nw); // Treated as Sale equivalent outward
    });

    // Issues
    const issues = await prisma.productionIssueItem.findMany({
      where: { issue: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, weight: true, issue: { select: { date: true } } }
    });
    issues.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.weight) || (i.quantity * prodNetWts[i.productId]);
      const dbIso = new Date(i.issue.date).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, -(i.quantity || 0), -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'issue', (i.quantity || 0), nw, 0, nw);
    });

    // Receipts
    const receipts = await prisma.productionReceiptItem.findMany({
      where: { receipt: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, weight: true, receipt: { select: { date: true } } }
    });
    receipts.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.weight) || (i.quantity * prodNetWts[i.productId]);
      const dbIso = new Date(i.receipt.date).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, (i.quantity || 0), nw, 0, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'receipt', (i.quantity || 0), nw, 0, nw);
    });

    // Meltings (Outward Weight)
    const meltings = await prisma.meltingVoucherItem.findMany({
      where: { melting: { ...bWhere } },
      select: { productId: true, weight: true, melting: { select: { date: true } } }
    });
    meltings.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.weight) || 0;
      const dbIso = new Date(i.melting.date).toISOString().split('T')[0];
      if (dbIso < startIso) addData(cId, 'opening', null, 0, -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'melting', 0, nw, 0, nw);
    });

    // Calculate Closings
    const result = Object.values(catMap).map(cat => {
      const In = cat.inward;
      const Out = cat.outward;

      const totInQty = In.purchase.qty + In.receipt.qty + In.transferIn.qty + In.saleReturn.qty;
      const totInGw = In.purchase.gw + In.receipt.gw + In.transferIn.gw + In.saleReturn.gw;
      const totInSw = In.purchase.sw + In.receipt.sw + In.transferIn.sw + In.saleReturn.sw;
      const totInNw = In.purchase.nw + In.receipt.nw + In.transferIn.nw + In.saleReturn.nw;

      const totOutQty = Out.sale.qty + Out.issue.qty + Out.transferOut.qty + Out.purchaseReturn.qty + Out.melting.qty;
      const totOutGw = Out.sale.gw + Out.issue.gw + Out.transferOut.gw + Out.purchaseReturn.gw + Out.melting.gw;
      const totOutSw = Out.sale.sw + Out.issue.sw + Out.transferOut.sw + Out.purchaseReturn.sw + Out.melting.sw;
      const totOutNw = Out.sale.nw + Out.issue.nw + Out.transferOut.nw + Out.purchaseReturn.nw + Out.melting.nw;

      cat.closing = {
        qty: cat.opening.qty + totInQty - totOutQty,
        gw: cat.opening.gw + totInGw - totOutGw,
        sw: cat.opening.sw + totInSw - totOutSw,
        nw: cat.opening.nw + totInNw - totOutNw
      };

      return cat;
    });

    res.json(result);
  } catch (err) {
    console.error("CATEGORY STOCK REGISTER ERROR:", err);
    res.status(500).json({ error: err.message });
  }
};

// Category Wise Salesman Performance Report
exports.getSalesmanCategoryPerformance = async (req, res) => {
  try {
    const { startDate, endDate, empCode, branchId } = req.query;

    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    let queryBranchId = branchId;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      queryBranchId = req.user.branchId;
    }

    const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;
    const branchFilter = bId ? { branchId: bId } : {};

    // Build user filter
    const userFilter = {};
    if (empCode && empCode.trim() !== '') {
      userFilter.OR = [
        { name: { contains: empCode.trim(), mode: 'insensitive' } },
        { employeeProfile: { employeeCode: { contains: empCode.trim(), mode: 'insensitive' } } }
      ];
    }

    // Get all matching salesmen
    const users = await prisma.user.findMany({
      where: userFilter,
      select: { id: true, name: true, employeeProfile: { select: { employeeCode: true } } }
    });

    const categories = await prisma.category.findMany({
      select: { id: true, name: true },
      orderBy: { id: 'asc' }
    });

    const userIds = users.map(u => u.id);

    // Get all sales within date range and matching users
    const sales = await prisma.sale.findMany({
      where: {
        saleDate: { gte: start, lte: end },
        status: { not: 'cancelled' },
        salesmanId: { in: userIds },
        ...branchFilter
      },
      select: {
        id: true,
        invoiceNumber: true,
        isReturn: true,
        salesmanId: true,
        items: {
          select: {
            productId: true,
            total: true,
            netWeight: true,
            product: { select: { categoryId: true } }
          }
        }
      }
    });

    const reportMap = {};

    users.forEach(u => {
      reportMap[u.id] = {
        salesmanId: u.id,
        salesmanName: u.name,
        empCode: u.employeeProfile?.employeeCode || '',
        categories: {}
      };
      categories.forEach(c => {
        reportMap[u.id].categories[c.id] = {
          name: c.name,
          salesWt: 0, returnWt: 0, netSaleWt: 0,
          salesAmt: 0, returnAmt: 0, netSaleAmt: 0,
          billSet: new Set()
        };
      });
    });

    sales.forEach(sale => {
      const sId = sale.salesmanId;
      const isReturn = sale.isReturn;

      sale.items.forEach(item => {
        const cId = item.product?.categoryId;
        if (cId && reportMap[sId] && reportMap[sId].categories[cId]) {
          const catData = reportMap[sId].categories[cId];

          const wt = parseFloat(item.netWeight) || 0;
          const amt = parseFloat(item.total) || 0;

          if (!isReturn) {
            catData.salesWt += wt;
            catData.salesAmt += amt;
            catData.billSet.add(`S-${sale.id}`);
          } else {
            catData.returnWt += wt;
            catData.returnAmt += amt;
            catData.billSet.add(`R-${sale.id}`);
          }
        }
      });
    });

    // Format output
    const finalReport = Object.values(reportMap).map(rm => {
      const catsMap = {};
      Object.keys(rm.categories).forEach(cId => {
        const cd = rm.categories[cId];
        catsMap[cId] = {
          name: cd.name,
          salesWt: cd.salesWt,
          returnWt: cd.returnWt,
          netSaleWt: cd.salesWt - cd.returnWt,
          salesAmt: cd.salesAmt,
          returnAmt: cd.returnAmt,
          netSaleAmt: cd.salesAmt - cd.returnAmt,
          bills: cd.billSet.size
        };
      });
      return {
        salesmanId: rm.salesmanId,
        salesmanName: rm.salesmanName,
        empCode: rm.empCode,
        categories: catsMap
      };
    });

    // Sort by name
    finalReport.sort((a, b) => a.salesmanName.localeCompare(b.salesmanName));

    res.json({
      categories,
      data: finalReport
    });

  } catch (error) {
    console.error('API EXCEPTION: Salesman Category Performance Report', error.message);
    res.status(500).json({ error: error.message });
  }
};
