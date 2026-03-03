const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'controllers', 'reportsController.js');
let code = fs.readFileSync(filePath, 'utf8');

const newFunc = `exports.getStockMovementRegister = async (req, res) => {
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
        reference: item.purchase.invoiceNumber || \`Pur #\${item.purchase.id}\`,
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
        reference: \`Trf #\${item.transfer.id}\`,
        type: 'Transfer In',
        party: \`From \${item.transfer.fromBranch.name}\`,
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
        reference: \`Trf #\${item.transfer.id}\`,
        type: 'Transfer Out',
        party: \`To \${item.transfer.toBranch.name}\`,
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
};`;

// replace between line 92 (exports.getStockMovementRegister) and line 418 (};)
const startIndex = code.indexOf('exports.getStockMovementRegister = async (req, res) => {');
const endIndex = code.indexOf('exports.getCurrentStockBalance = async (req, res) => {');

if (startIndex !== -1 && endIndex !== -1) {
    const newCode = code.substring(0, startIndex) + newFunc + '\n\n' + code.substring(endIndex);
    fs.writeFileSync(filePath, newCode);
    console.log("Replaced successfully.");
} else {
    console.log("Could not find start or end index.");
}
