const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'controllers', 'reportsController.js');
let code = fs.readFileSync(filePath, 'utf8');

const newFunc = `// Category-wise Stock Register
exports.getCategoryStockRegister = async (req, res) => {
  try {
    const { startDate, endDate, branchId } = req.query;
    let queryBranchId = branchId;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      queryBranchId = req.user.branchId;
    }

    const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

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
      where: { purchase: { status: { not: 'cancelled' }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchase: { select: { purchaseDate: true } } }
    });
    purchases.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      const gw = parseFloat(i.grossWeight) || nw;
      const sw = parseFloat(i.stoneWeight) || 0;
      if (new Date(i.purchase.purchaseDate) < start) addData(cId, 'opening', null, i.quantity, gw, sw, nw);
      else if (new Date(i.purchase.purchaseDate) <= end) addData(cId, 'inward', 'purchase', i.quantity, gw, sw, nw);
    });

    // Sales
    const sales = await prisma.saleItem.findMany({
      where: { sale: { status: { not: 'cancelled' }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, sale: { select: { saleDate: true, isReturn: true } } }
    });
    sales.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      const gw = parseFloat(i.grossWeight) || nw;
      const sw = parseFloat(i.stoneWeight) || 0;
      const isRet = i.sale.isReturn;
      const d = new Date(i.sale.saleDate);
      
      if (d < start) {
        if (isRet) addData(cId, 'opening', null, i.quantity, gw, sw, nw);
        else addData(cId, 'opening', null, -i.quantity, -gw, -sw, -nw);
      } else if (d <= end) {
        if (isRet) addData(cId, 'inward', 'saleReturn', i.quantity, gw, sw, nw);
        else addData(cId, 'outward', 'sale', i.quantity, gw, sw, nw);
      }
    });

    // Purchase Returns
    const pReturns = await prisma.purchaseReturnItem.findMany({
      where: { purchaseReturn: { status: { not: 'cancelled' }, ...bWhere } },
      select: { productId: true, quantity: true, grossWeight: true, stoneWeight: true, netWeight: true, purchaseReturn: { select: { returnDate: true } } }
    });
    pReturns.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.netWeight) || (i.quantity * prodNetWts[i.productId]);
      const gw = parseFloat(i.grossWeight) || nw;
      const sw = parseFloat(i.stoneWeight) || 0;
      if (new Date(i.purchaseReturn.returnDate) < start) addData(cId, 'opening', null, -i.quantity, -gw, -sw, -nw);
      else if (new Date(i.purchaseReturn.returnDate) <= end) addData(cId, 'outward', 'purchaseReturn', i.quantity, gw, sw, nw);
    });

    // Transfers In
    const transfersIn = await prisma.stockTransferItem.findMany({
      where: { transfer: { status: 'RECEIVED', ...(bId ? { toBranchId: bId } : {}) } },
      select: { productId: true, quantity: true, transfer: { select: { transferDate: true } } }
    });
    transfersIn.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = (i.quantity * prodNetWts[i.productId]);
      if (new Date(i.transfer.transferDate) < start) addData(cId, 'opening', null, i.quantity, nw, 0, nw);
      else if (new Date(i.transfer.transferDate) <= end) addData(cId, 'inward', 'transferIn', i.quantity, nw, 0, nw);
    });

    // Transfers Out
    const transfersOut = await prisma.stockTransferItem.findMany({
      where: { transfer: { status: { not: 'CANCELLED' }, ...(bId ? { fromBranchId: bId } : {}) } },
      select: { productId: true, quantity: true, transfer: { select: { transferDate: true } } }
    });
    transfersOut.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = (i.quantity * prodNetWts[i.productId]);
      if (new Date(i.transfer.transferDate) < start) addData(cId, 'opening', null, -i.quantity, -nw, 0, -nw);
      else if (new Date(i.transfer.transferDate) <= end) addData(cId, 'outward', 'transferOut', i.quantity, nw, 0, nw);
    });

    // Delivery Challans (Outward)
    const challans = await prisma.deliveryChallanItem.findMany({
      where: { challan: { status: { not: 'cancelled' }, ...bWhere } },
      select: { productId: true, quantity: true, challan: { select: { challanDate: true } } }
    });
    challans.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = (i.quantity * prodNetWts[i.productId]);
      if (new Date(i.challan.challanDate) < start) addData(cId, 'opening', null, -i.quantity, -nw, 0, -nw);
      else if (new Date(i.challan.challanDate) <= end) addData(cId, 'outward', 'sale', i.quantity, nw, 0, nw); // Treated as Sale equivalent outward
    });

    // Issues
    const issues = await prisma.productionIssueItem.findMany({
      where: { issue: { status: { not: 'CANCELLED' }, ...bWhere } },
      select: { productId: true, quantity: true, weight: true, issue: { select: { date: true } } }
    });
    issues.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.weight) || (i.quantity * prodNetWts[i.productId]);
      if (new Date(i.issue.date) < start) addData(cId, 'opening', null, -(i.quantity || 0), -nw, 0, -nw);
      else if (new Date(i.issue.date) <= end) addData(cId, 'outward', 'issue', (i.quantity || 0), nw, 0, nw);
    });

    // Receipts
    const receipts = await prisma.productionReceiptItem.findMany({
      where: { receipt: { status: { not: 'CANCELLED' }, ...bWhere } },
      select: { productId: true, quantity: true, weight: true, receipt: { select: { date: true } } }
    });
    receipts.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.weight) || (i.quantity * prodNetWts[i.productId]);
      if (new Date(i.receipt.date) < start) addData(cId, 'opening', null, (i.quantity || 0), nw, 0, nw);
      else if (new Date(i.receipt.date) <= end) addData(cId, 'inward', 'receipt', (i.quantity || 0), nw, 0, nw);
    });

    // Meltings (Outward Weight)
    const meltings = await prisma.meltingVoucherItem.findMany({
      where: { melting: { ...bWhere } },
      select: { productId: true, weight: true, melting: { select: { date: true } } }
    });
    meltings.forEach(i => {
      const cId = prodToCat[i.productId];
      const nw = parseFloat(i.weight) || 0;
      if (new Date(i.melting.date) < start) addData(cId, 'opening', null, 0, -nw, 0, -nw);
      else if (new Date(i.melting.date) <= end) addData(cId, 'outward', 'melting', 0, nw, 0, nw);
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
`;

code = code + '\n' + newFunc;
fs.writeFileSync(filePath, code);
console.log('Category Stock Register API added');
