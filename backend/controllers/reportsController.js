const prisma = require('../utils/prismaClient');

exports.getSalesReports = async (req, res) => {
  let { branchId, startDate, endDate } = req.query;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
    branchId = req.user.branchId;
  }

  try {
    const where = { status: 'COMPLETED' };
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
        where: { productId: pId, sale: { saleDate: { lt: beforeDate }, status: 'COMPLETED', ...(bId ? { branchId: bId } : {}) } },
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
      where: { productId: pId, sale: { saleDate: { gte: start, lte: end }, status: 'COMPLETED', ...(bId ? { branchId: bId } : {}) } },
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
    const productIds = products.map(p => p.id);
    const prodNetWts = products.reduce((acc, p) => {
      acc[p.id] = parseFloat(p.netWeight || 0);
      return acc;
    }, {});

    const commonWhere = bId ? { branchId: bId } : {};

    // 2. Fetch Movements (Transactions WITHIN and BEFORE date range) in Batch
    const [pItems, sItems, transIn, transOut, prItems, challans, issueItems, recItems, meltItems] = await Promise.all([
      prisma.purchaseItem.findMany({
        where: { productId: { in: productIds }, purchase: { purchaseDate: { lte: end }, ...commonWhere } },
        include: { purchase: { select: { purchaseDate: true } } }
      }),
      prisma.saleItem.findMany({
        where: { productId: { in: productIds }, sale: { saleDate: { lte: end }, status: 'COMPLETED', ...commonWhere } },
        include: { sale: { select: { saleDate: true, isReturn: true } } }
      }),
      prisma.stockTransferItem.findMany({
        where: { productId: { in: productIds }, transfer: { transferDate: { lte: end }, status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
        include: { transfer: { select: { transferDate: true } } }
      }),
      prisma.stockTransferItem.findMany({
        where: { productId: { in: productIds }, transfer: { transferDate: { lte: end }, status: { not: 'CANCELLED' }, ...(bId ? { fromBranchId: bId } : {}) } },
        include: { transfer: { select: { transferDate: true } } }
      }),
      prisma.purchaseReturnItem.findMany({
        where: { productId: { in: productIds }, purchaseReturn: { returnDate: { lte: end }, status: 'COMPLETED', ...commonWhere } },
        include: { purchaseReturn: { select: { returnDate: true } } }
      }),
      prisma.deliveryChallanItem.findMany({
        where: { productId: { in: productIds }, challan: { challanDate: { lte: end }, status: 'COMPLETED', ...commonWhere } },
        include: { challan: { select: { challanDate: true } } }
      }),
      prisma.productionIssueItem.findMany({
        where: { productId: { in: productIds }, issue: { date: { lte: end }, status: { not: 'CANCELLED' }, ...commonWhere } },
        include: { issue: { select: { date: true } } }
      }),
      prisma.productionReceiptItem.findMany({
        where: { productId: { in: productIds }, receipt: { date: { lte: end }, status: { not: 'CANCELLED' }, ...commonWhere } },
        include: { receipt: { select: { date: true } } }
      }),
      prisma.meltingVoucherItem.findMany({
        where: { productId: { in: productIds }, melting: { date: { lte: end }, ...commonWhere } },
        include: { melting: { select: { date: true } } }
      })
    ]);

    // 3. Initialize Aggregate Map
    const aggregates = productIds.reduce((acc, id) => {
      acc[id] = { opening: { in: 0, inWt: 0, out: 0, outWt: 0 }, period: { in: 0, inWt: 0, out: 0, outWt: 0 } };
      return acc;
    }, {});

    const processMovement = (pId, date, qty, wt, isInward) => {
      const agg = aggregates[pId];
      if (!agg) return;
      const bucket = date < start ? agg.opening : agg.period;
      if (isInward) {
        bucket.in += qty;
        bucket.inWt += wt;
      } else {
        bucket.out += qty;
        bucket.outWt += wt;
      }
    };

    pItems.forEach(i => processMovement(i.productId, i.purchase.purchaseDate, i.quantity, parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]), true));
    sItems.forEach(i => {
      const isRet = i.sale.isReturn;
      const wt = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      processMovement(i.productId, i.sale.saleDate, i.quantity, wt, isRet);
    });
    transIn.forEach(i => processMovement(i.productId, i.transfer.transferDate, i.quantity, i.quantity * prodNetWts[i.productId], true));
    transOut.forEach(i => processMovement(i.productId, i.transfer.transferDate, i.quantity, i.quantity * prodNetWts[i.productId], false));
    prItems.forEach(i => processMovement(i.productId, i.purchaseReturn.returnDate, i.quantity, parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]), false));
    challans.forEach(i => processMovement(i.productId, i.challan.challanDate, i.quantity, i.quantity * prodNetWts[i.productId], false));
    issueItems.forEach(i => processMovement(i.productId, i.issue.date, i.quantity || 0, parseFloat(i.weight) || ((i.quantity || 0) * prodNetWts[i.productId]), false));
    recItems.forEach(i => processMovement(i.productId, i.receipt.date, i.quantity || 0, parseFloat(i.weight) || ((i.quantity || 0) * prodNetWts[i.productId]), true));
    meltItems.forEach(i => processMovement(i.productId, i.melting.date, 0, parseFloat(i.weight) || 0, false));

    // 4. Build Final Report
    for (const prod of products) {
      const agg = aggregates[prod.id];
      const openingStock = agg.opening.in - agg.opening.out;
      const openingWeight = agg.opening.inWt - agg.opening.outWt;

      report.push({
        productId: prod.id,
        productName: prod.name,
        barcode: prod.barcode,
        category: prod.category?.name || 'Uncategorized',
        openingStock,
        openingWeight,
        periodIn: agg.period.in,
        periodInWeight: agg.period.inWt,
        periodOut: agg.period.out,
        periodOutWeight: agg.period.outWt,
        closingStock: openingStock + agg.period.in - agg.period.out,
        closingWeight: openingWeight + agg.period.inWt - agg.period.outWt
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
    const productIds = products.map(p => p.id);
    const prodNetWts = products.reduce((acc, p) => {
      acc[p.id] = parseFloat(p.netWeight || 0);
      return acc;
    }, {});

    const commonWhere = bId ? { branchId: bId } : {};

    // 2. Fetch Movements in Batch
    const [pItems, sItems, transIn, transOut, prItems, challans, issueItems, recItems, meltItems] = await Promise.all([
      prisma.purchaseItem.findMany({
        where: { productId: { in: productIds }, purchase: { purchaseDate: { lte: end }, ...commonWhere } },
        include: { purchase: { select: { purchaseDate: true } } }
      }),
      prisma.saleItem.findMany({
        where: { productId: { in: productIds }, sale: { saleDate: { lte: end }, status: 'COMPLETED', ...commonWhere } },
        include: { sale: { select: { saleDate: true, isReturn: true } } }
      }),
      prisma.stockTransferItem.findMany({
        where: { productId: { in: productIds }, transfer: { transferDate: { lte: end }, status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
        include: { transfer: { select: { transferDate: true } } }
      }),
      prisma.stockTransferItem.findMany({
        where: { productId: { in: productIds }, transfer: { transferDate: { lte: end }, status: { not: 'CANCELLED' }, ...(bId ? { fromBranchId: bId } : {}) } },
        include: { transfer: { select: { transferDate: true } } }
      }),
      prisma.purchaseReturnItem.findMany({
        where: { productId: { in: productIds }, purchaseReturn: { returnDate: { lte: end }, status: 'COMPLETED', ...commonWhere } },
        include: { purchaseReturn: { select: { returnDate: true } } }
      }),
      prisma.deliveryChallanItem.findMany({
        where: { productId: { in: productIds }, challan: { challanDate: { lte: end }, status: 'COMPLETED', ...commonWhere } },
        include: { challan: { select: { challanDate: true } } }
      }),
      prisma.productionIssueItem.findMany({
        where: { productId: { in: productIds }, issue: { date: { lte: end }, status: { not: 'CANCELLED' }, ...commonWhere } },
        include: { issue: { select: { date: true } } }
      }),
      prisma.productionReceiptItem.findMany({
        where: { productId: { in: productIds }, receipt: { date: { lte: end }, status: { not: 'CANCELLED' }, ...commonWhere } },
        include: { receipt: { select: { date: true } } }
      }),
      prisma.meltingVoucherItem.findMany({
        where: { productId: { in: productIds }, melting: { date: { lte: end }, ...commonWhere } },
        include: { melting: { select: { date: true } } }
      })
    ]);

    // 3. Initialize Aggregate Map
    const aggregates = productIds.reduce((acc, id) => {
      acc[id] = { opening: { in: 0, inWt: 0, out: 0, outWt: 0 }, period: { in: 0, inWt: 0, out: 0, outWt: 0 } };
      return acc;
    }, {});

    const processMovement = (pId, date, qty, wt, isInward) => {
      const agg = aggregates[pId];
      if (!agg) return;
      const bucket = date < start ? agg.opening : agg.period;
      if (isInward) {
        bucket.in += qty;
        bucket.inWt += wt;
      } else {
        bucket.out += qty;
        bucket.outWt += wt;
      }
    };

    pItems.forEach(i => processMovement(i.productId, i.purchase.purchaseDate, i.quantity, parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]), true));
    sItems.forEach(i => {
      const isRet = i.sale.isReturn;
      const wt = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      processMovement(i.productId, i.sale.saleDate, i.quantity, wt, isRet);
    });
    transIn.forEach(i => processMovement(i.productId, i.transfer.transferDate, i.quantity, i.quantity * prodNetWts[i.productId], true));
    transOut.forEach(i => processMovement(i.productId, i.transfer.transferDate, i.quantity, i.quantity * prodNetWts[i.productId], false));
    prItems.forEach(i => processMovement(i.productId, i.purchaseReturn.returnDate, i.quantity, parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]), false));
    challans.forEach(i => processMovement(i.productId, i.challan.challanDate, i.quantity, i.quantity * prodNetWts[i.productId], false));
    issueItems.forEach(i => processMovement(i.productId, i.issue.date, i.quantity || 0, parseFloat(i.weight) || ((i.quantity || 0) * prodNetWts[i.productId]), false));
    recItems.forEach(i => processMovement(i.productId, i.receipt.date, i.quantity || 0, parseFloat(i.weight) || ((i.quantity || 0) * prodNetWts[i.productId]), true));
    meltItems.forEach(i => processMovement(i.productId, i.melting.date, 0, parseFloat(i.weight) || 0, false));

    // 4. Build Final Report
    for (const prod of products) {
      const agg = aggregates[prod.id];
      const openingStock = agg.opening.in - agg.opening.out;
      const openingWeight = agg.opening.inWt - agg.opening.outWt;
      const closingQty = openingStock + agg.period.in - agg.period.out;
      const closingWt = openingWeight + agg.period.inWt - agg.period.outWt;
      const costRate = Number(prod.costPrice) || 0;

      if (openingStock !== 0 || agg.period.in !== 0 || agg.period.out !== 0 || closingQty !== 0) {
        report.push({
          productId: prod.id,
          productName: prod.name,
          category: prod.category?.name || 'Uncategorized',
          hsnCode: prod.hsnCode || '',
          taxRate: Number(prod.taxRate) || 0,
          openingQty: openingStock,
          openingWeight: openingWeight,
          openingValue: openingWeight * costRate,
          inQty: agg.period.in,
          inWeight: agg.period.inWt,
          inValue: agg.period.inWt * costRate,
          outQty: agg.period.out,
          outWeight: agg.period.outWt,
          outValue: agg.period.outWt * costRate,
          closingQty,
          closingWeight: closingWt,
          closingValue: closingWt * costRate,
          costRate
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
          retailPurchase: { qty: 0, gw: 0, sw: 0, nw: 0 },
          receipt: { qty: 0, gw: 0, sw: 0, nw: 0 },
          transferIn: { qty: 0, gw: 0, sw: 0, nw: 0 },
          saleReturn: { qty: 0, gw: 0, sw: 0, nw: 0 },
          oldGold: { qty: 0, gw: 0, sw: 0, nw: 0 }
        },
        outward: {
          sale: { qty: 0, gw: 0, sw: 0, nw: 0 },
          wholesaleSale: { qty: 0, gw: 0, sw: 0, nw: 0 },
          issue: { qty: 0, gw: 0, sw: 0, nw: 0 },
          transferOut: { qty: 0, gw: 0, sw: 0, nw: 0 },
          purchaseReturn: { qty: 0, gw: 0, sw: 0, nw: 0 },
          retailReturn: { qty: 0, gw: 0, sw: 0, nw: 0 },
          melting: { qty: 0, gw: 0, sw: 0, nw: 0 },
          oldGoldSale: { qty: 0, gw: 0, sw: 0, nw: 0 }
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

    // Helper to safely parse numbers
    const parseNum = (val) => {
      if (val === null || val === undefined || val === '') return null;
      const parsed = parseFloat(val);
      return isNaN(parsed) ? null : parsed;
    };

    // Helper to extract local YYYY-MM-DD
    const getLocalIso = (dateObj) => {
      if (!dateObj) return '1970-01-01';
      const d = new Date(dateObj);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      return d.toISOString().split('T')[0];
    };

    // --- AGGREGATION ENGINE ---

    // Purchases
    const purchases = await prisma.purchaseItem.findMany({
      where: { purchase: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchase: { select: { purchaseDate: true } } }
    });
    purchases.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.purchase.purchaseDate);
      if (dbIso < startIso) addData(cId, 'opening', null, qty, gw, sw, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'purchase', qty, gw, sw, nw);
    });

    // Sales
    const sales = await prisma.saleItem.findMany({
      where: { sale: { status: 'COMPLETED', ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, sale: { select: { saleDate: true, isReturn: true } } }
    });
    sales.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const isRet = i.sale.isReturn;
      const dbIso = getLocalIso(i.sale.saleDate);

      if (dbIso < startIso) {
        if (isRet) addData(cId, 'opening', null, qty, gw, sw, nw);
        else addData(cId, 'opening', null, -qty, -gw, -sw, -nw);
      } else if (dbIso <= endIso) {
        if (isRet) addData(cId, 'inward', 'saleReturn', qty, gw, sw, nw);
        else addData(cId, 'outward', 'sale', qty, gw, sw, nw);
      }
    });

    // Purchase Returns
    const pReturns = await prisma.purchaseReturnItem.findMany({
      where: { purchaseReturn: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchaseReturn: { select: { returnDate: true } } }
    });
    pReturns.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.purchaseReturn.returnDate);
      if (dbIso < startIso) addData(cId, 'opening', null, -qty, -gw, -sw, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'purchaseReturn', qty, gw, sw, nw);
    });

    // Transfers In
    const transfersIn = await prisma.stockTransferItem.findMany({
      where: { transfer: { status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, transfer: { select: { transferDate: true } } }
    });
    transfersIn.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.transfer.transferDate);
      if (dbIso < startIso) addData(cId, 'opening', null, qty, gw, sw, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'transferIn', qty, gw, sw, nw);
    });

    // Transfers Out
    const transfersOut = await prisma.stockTransferItem.findMany({
      where: { transfer: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...(bId ? { fromBranchId: bId } : {}) } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, transfer: { select: { transferDate: true } } }
    });
    transfersOut.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.transfer.transferDate);
      if (dbIso < startIso) addData(cId, 'opening', null, -qty, -gw, -sw, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'transferOut', qty, gw, sw, nw);
    });

    // Delivery Challans (Outward)
    const challans = await prisma.deliveryChallanItem.findMany({
      where: { challan: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, challan: { select: { challanDate: true } } }
    });
    challans.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = qty * prodWt;
      const dbIso = getLocalIso(i.challan.challanDate);
      if (dbIso < startIso) addData(cId, 'opening', null, -qty, -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'sale', qty, nw, 0, nw); // Treated as Sale equivalent outward
    });

    // Issues
    const issues = await prisma.productionIssueItem.findMany({
      where: { issue: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, weight: true, issue: { select: { date: true } } }
    });
    issues.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.weight) ?? (qty * prodWt);
      const dbIso = getLocalIso(i.issue.date);
      if (dbIso < startIso) addData(cId, 'opening', null, -qty, -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'issue', qty, nw, 0, nw);
    });

    // Receipts
    const receipts = await prisma.productionReceiptItem.findMany({
      where: { receipt: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, weight: true, receipt: { select: { date: true } } }
    });
    receipts.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.weight) ?? (qty * prodWt);
      const dbIso = getLocalIso(i.receipt.date);
      if (dbIso < startIso) addData(cId, 'opening', null, qty, nw, 0, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'receipt', qty, nw, 0, nw);
    });

    // Meltings (Outward Weight)
    const meltings = await prisma.meltingVoucherItem.findMany({
      where: { melting: { ...bWhere } },
      select: { productId: true, weight: true, melting: { select: { date: true } } }
    });
    meltings.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseNum(i.weight) ?? 0;
      const dbIso = getLocalIso(i.melting.date);
      if (dbIso < startIso) addData(cId, 'opening', null, 0, -nw, 0, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'melting', 0, nw, 0, nw);
    });

    // Approvals (Inward/Outward)
    const approvals = await prisma.approvalVoucherItem.findMany({
      where: { voucher: { status: 'COMPLETED', ...bWhere } },
      select: { categoryId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, voucher: { select: { date: true, type: true } } }
    });
    approvals.forEach(i => {
      const cId = i.categoryId;
      const qty = parseNum(i.quantity) || 0;
      const nw = parseNum(i.netWeight) ?? 0;
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const type = i.voucher.type; // "ISSUE" or "RECEIPT"
      const dbIso = getLocalIso(i.voucher.date);

      if (dbIso < startIso) {
        if (type === 'RECEIPT') addData(cId, 'opening', null, qty, gw, sw, nw);
        else addData(cId, 'opening', null, -qty, -gw, -sw, -nw);
      } else if (dbIso <= endIso) {
        if (type === 'RECEIPT') addData(cId, 'inward', 'receipt', qty, gw, sw, nw);
        else addData(cId, 'outward', 'issue', qty, gw, sw, nw);
      }
    });
    
    // Old Gold Purchases (Inward)
    const ogPurchases = await prisma.oldGoldItem.findMany({
      where: { oldGoldPurchase: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { categoryId: true, grossWeight: true, stoneWeight: true, netWeight: true, oldGoldPurchase: { select: { purchaseDate: true } } }
    });
    ogPurchases.forEach(i => {
      const cId = i.categoryId;
      if (!cId) return;
      const nw = parseNum(i.netWeight) ?? 0;
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.oldGoldPurchase.purchaseDate);
      if (dbIso < startIso) addData(cId, 'opening', null, 1, gw, sw, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'oldGold', 1, gw, sw, nw);
    });

    // Old Gold Sales (Outward)
    const ogSales = await prisma.oldGoldSaleItem.findMany({
      where: { oldGoldSale: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { categoryId: true, grossWeight: true, stoneWeight: true, netWeight: true, oldGoldSale: { select: { saleDate: true } } }
    });
    ogSales.forEach(i => {
      const cId = i.categoryId;
      if (!cId) return;
      const nw = parseNum(i.netWeight) ?? 0;
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.oldGoldSale.saleDate);
      if (dbIso < startIso) addData(cId, 'opening', null, -1, -gw, -sw, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'oldGoldSale', 1, gw, sw, nw);
    });

    // Retail Purchases (Inward)
    const retailPurchases = await prisma.retailPurchaseItem.findMany({
      where: { purchase: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchase: { select: { purchaseDate: true } } }
    });
    retailPurchases.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.purchase.purchaseDate);
      if (dbIso < startIso) addData(cId, 'opening', null, qty, gw, sw, nw);
      else if (dbIso <= endIso) addData(cId, 'inward', 'retailPurchase', qty, gw, sw, nw);
    });

    // Retail Purchase Returns (Outward)
    const retailPReturns = await prisma.retailPurchaseReturnItem.findMany({
      where: { purchaseReturn: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchaseReturn: { select: { returnDate: true } } }
    });
    retailPReturns.forEach(i => {
      const cId = prodToCat[i.productId];
      const qty = parseNum(i.quantity) || 0;
      const prodWt = prodNetWts[i.productId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = parseNum(i.stoneWeight) ?? 0;
      const dbIso = getLocalIso(i.purchaseReturn.returnDate);
      if (dbIso < startIso) addData(cId, 'opening', null, -qty, -gw, -sw, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'retailReturn', qty, gw, sw, nw);
    });

    // Wholesale Invoice Sales (Outward)
    const wholesaleItems = await prisma.wholesaleInvoiceItem.findMany({
      where: { invoice: { status: { notIn: ['cancelled', 'CANCELLED'] }, ...bWhere } },
      select: { itemId: true, qty: true, grossWeight: true, stoneWeightPS: true, stoneWeightCS: true, netWeight: true, invoice: { select: { invoiceDate: true } } }
    });
    wholesaleItems.forEach(i => {
      const cId = prodToCat[i.itemId];
      const qty = parseNum(i.qty) || 0;
      const prodWt = prodNetWts[i.itemId] || 0;
      const nw = parseNum(i.netWeight) ?? (qty * prodWt);
      const gw = parseNum(i.grossWeight) ?? nw;
      const sw = (parseNum(i.stoneWeightPS) ?? 0) + (parseNum(i.stoneWeightCS) ?? 0);
      const dbIso = getLocalIso(i.invoice.invoiceDate);
      if (dbIso < startIso) addData(cId, 'opening', null, -qty, -gw, -sw, -nw);
      else if (dbIso <= endIso) addData(cId, 'outward', 'wholesaleSale', qty, gw, sw, nw);
    });

    // Calculate Closings
    const result = Object.values(catMap).map(cat => {
      const In = cat.inward;
      const Out = cat.outward;

      const totInQty = In.purchase.qty + In.retailPurchase.qty + In.receipt.qty + In.transferIn.qty + In.saleReturn.qty + In.oldGold.qty;
      const totInGw = In.purchase.gw + In.retailPurchase.gw + In.receipt.gw + In.transferIn.gw + In.saleReturn.gw + In.oldGold.gw;
      const totInSw = In.purchase.sw + In.retailPurchase.sw + In.receipt.sw + In.transferIn.sw + In.saleReturn.sw + In.oldGold.sw;
      const totInNw = In.purchase.nw + In.retailPurchase.nw + In.receipt.nw + In.transferIn.nw + In.saleReturn.nw + In.oldGold.nw;

      const totOutQty = Out.sale.qty + Out.wholesaleSale.qty + Out.issue.qty + Out.transferOut.qty + Out.purchaseReturn.qty + Out.retailReturn.qty + Out.melting.qty + Out.oldGoldSale.qty;
      const totOutGw = Out.sale.gw + Out.wholesaleSale.gw + Out.issue.gw + Out.transferOut.gw + Out.purchaseReturn.gw + Out.retailReturn.gw + Out.melting.gw + Out.oldGoldSale.gw;
      const totOutSw = Out.sale.sw + Out.wholesaleSale.sw + Out.issue.sw + Out.transferOut.sw + Out.purchaseReturn.sw + Out.retailReturn.sw + Out.melting.sw + Out.oldGoldSale.sw;
      const totOutNw = Out.sale.nw + Out.wholesaleSale.nw + Out.issue.nw + Out.transferOut.nw + Out.purchaseReturn.nw + Out.retailReturn.nw + Out.melting.nw + Out.oldGoldSale.nw;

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
    const { startDate, endDate, empCode, branchId, categoryId } = req.query;

    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    let queryBranchId = branchId;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      queryBranchId = req.user.branchId;
    }

    const bFilter = (queryBranchId && queryBranchId !== 'all') 
      ? (queryBranchId.toString().includes(',') 
          ? { branchId: { in: queryBranchId.toString().split(',').map(id => parseInt(id.trim())) } } 
          : { branchId: parseInt(queryBranchId) })
      : {};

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

    const cFilter = (categoryId && categoryId.trim() !== '')
      ? (categoryId.toString().includes(',')
          ? { id: { in: categoryId.toString().split(',').map(id => parseInt(id.trim())) } }
          : { id: parseInt(categoryId) })
      : {};

    const categories = await prisma.category.findMany({
      where: cFilter,
      select: { id: true, name: true },
      orderBy: { id: 'asc' }
    });

    const userIds = users.map(u => u.id);

    // Get all sales within date range and matching users
    const sales = await prisma.sale.findMany({
      where: {
        saleDate: { gte: start, lte: end },
        status: 'COMPLETED',
        salesmanId: { in: userIds },
        ...bFilter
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

    // Sort by Total Net Sale Amount (Descending)
    finalReport.sort((a, b) => {
      const totalA = Object.values(a.categories).reduce((sum, c) => sum + (c.netSaleAmt || 0), 0);
      const totalB = Object.values(b.categories).reduce((sum, c) => sum + (c.netSaleAmt || 0), 0);
      return totalB - totalA;
    });

    res.json({
      categories,
      data: finalReport
    });

  } catch (error) {
    console.error('API EXCEPTION: Salesman Category Performance Report', error.message);
    res.status(500).json({ error: error.message });
  }
};
