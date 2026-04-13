const prisma = require('../utils/prismaClient');
const { postTransaction } = require('../services/dynamicPostingService');

// ─── Helpers ──────────────────────────────────────────────────
const generateTransferNo = () => {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ST-${datePart}-${rand}`;
};

// ─── GET: SKU Details ──────────────────────────────────────────
exports.getSkuDetails = async (req, res) => {
  const { code } = req.params;
  const { branchId } = req.query;

  try {
    const barcode = await prisma.barcodeMaster.findFirst({
      where: {
        barcodeNo: code,
        ...(branchId ? { branchId: parseInt(branchId) } : {}),
        status: { not: 'SOLD' }
      },
      include: {
        product: { include: { category: true } },
        design: true,
        stones: {
          include: { stone: true }
        },
        branch: { select: { id: true, name: true } }
      }
    });

    if (!barcode) {
      return res.status(404).json({ error: 'SKU not found or not available in this branch' });
    }

    if (barcode.status === 'IN_TRANSIT') {
      return res.status(400).json({ error: 'This SKU is already in transit' });
    }

    res.json({
      barcodeId: barcode.id,
      barcodeNo: barcode.barcodeNo,
      productId: barcode.productId,
      modelName: barcode.design?.name || barcode.product?.name || 'N/A',
      categoryName: barcode.product?.category?.name || 'N/A',
      designCode: barcode.designCode || barcode.design?.designCode || '',
      purity: barcode.purity || '',
      grossWeight: parseFloat(barcode.grossWeight || 0),
      stoneWeight: parseFloat(barcode.stoneWeight || 0),
      netWeight: parseFloat(barcode.netWeight || 0),
      purchaseCost: parseFloat(barcode.purchaseCost || 0),
      stoneCharge: parseFloat(barcode.stoneCharge || 0),
      status: barcode.status,
      stones: (barcode.stones || []).map(s => ({
        stoneName: s.stone?.name || 'Stone',
        pieces: s.pieces || 0,
        weight: parseFloat(s.weight || 0),
        rate: parseFloat(s.rate || 0),
        amount: parseFloat(s.amount || 0)
      }))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── GET: Bulk Stock (for Branch) ──────────────────────────────
exports.getBulkStock = async (req, res) => {
  const { branchId, category, purity, search, page = 1, limit = 50 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  try {
    const where = {
      status: 'Available',
      ...(branchId ? { branchId: parseInt(branchId) } : {}),
      ...(purity ? { purity } : {}),
      ...(search ? {
        OR: [
          { barcodeNo: { contains: search, mode: 'insensitive' } },
          { designCode: { contains: search, mode: 'insensitive' } },
          { design: { name: { contains: search, mode: 'insensitive' } } }
        ]
      } : {}),
      ...(category ? { product: { category: { name: { contains: category, mode: 'insensitive' } } } } : {})
    };

    const [items, total] = await Promise.all([
      prisma.barcodeMaster.findMany({
        where,
        include: {
          product: { include: { category: true } },
          design: true,
          stones: { include: { stone: true } }
        },
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' }
      }),
      prisma.barcodeMaster.count({ where })
    ]);

    res.json({
      items: items.map(b => ({
        barcodeId: b.id,
        barcodeNo: b.barcodeNo,
        productId: b.productId,
        modelName: b.design?.name || b.product?.name || 'N/A',
        categoryName: b.product?.category?.name || 'N/A',
        designCode: b.designCode || b.design?.designCode || '',
        purity: b.purity || '',
        grossWeight: parseFloat(b.grossWeight || 0),
        stoneWeight: parseFloat(b.stoneWeight || 0),
        netWeight: parseFloat(b.netWeight || 0),
        purchaseCost: parseFloat(b.purchaseCost || 0),
        stoneCharge: parseFloat(b.stoneCharge || 0),
        stones: (b.stones || []).map(s => ({
          stoneName: s.stone?.name || 'Stone',
          pieces: s.pieces || 0,
          weight: parseFloat(s.weight || 0),
          amount: parseFloat(s.amount || 0)
        }))
      })),
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── POST: Create Transfer ─────────────────────────────────────
exports.createTransfer = async (req, res) => {
  const { toBranchId, items, remarks, transferType, status = 'DRAFT' } = req.body;
  let fromBranchId = req.body.fromBranchId;
  const user = req.user || { id: 1 };

  if (user.role !== 'admin') {
    if (!user.branchId) return res.status(403).json({ error: 'User not assigned to branch' });
    fromBranchId = user.branchId;
  }

  // Validation
  if (!fromBranchId || isNaN(parseInt(fromBranchId))) {
    return res.status(400).json({ error: 'Valid source branch is required' });
  }
  if (!toBranchId || isNaN(parseInt(toBranchId))) {
    return res.status(400).json({ error: 'Valid destination branch is required' });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.findUnique({ where: { id: parseInt(fromBranchId) } });
      const billDate = branch?.billDate || new Date();
      const now = new Date();
      const effectiveDate = new Date(billDate);
      effectiveDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds());

      let totalGrossWt = 0, totalNetWt = 0, totalStoneWt = 0, totalValue = 0;
      const transferItems = [];

      for (const item of items) {
        const qty = parseInt(item.quantity) || 1;
        const metalCost = parseFloat(item.metalCost || item.unitCost || 0);
        const stoneCost = parseFloat(item.stoneCost || item.stoneCharge || 0);
        const makingCost = parseFloat(item.makingCost || 0);
        const totalCost = metalCost + stoneCost + makingCost;
        const grossWt = parseFloat(item.grossWeight || 0);
        const netWt = parseFloat(item.netWeight || 0);
        const stoneWt = parseFloat(item.stoneWeight || 0);

        totalGrossWt += grossWt * qty;
        totalNetWt += netWt * qty;
        totalStoneWt += stoneWt * qty;
        totalValue += totalCost * qty;

        transferItems.push({
          productId: item.productId ? parseInt(item.productId) : null,
          barcodeId: item.barcodeId ? parseInt(item.barcodeId) : null,
          barcodeNo: item.barcodeNo || null,
          quantity: qty,
          unitCost: metalCost,
          taxPercent: parseFloat(item.taxPercent || 0),
          taxAmount: 0,
          totalCost,
          grossWeight: grossWt,
          netWeight: netWt,
          stoneWeight: stoneWt,
          metalCost,
          stoneCost,
          makingCost,
          salePrice: parseFloat(item.salePrice || 0),
          purity: item.purity || null,
          designCode: item.designCode || null,
          modelName: item.modelName || null,
          categoryName: item.categoryName || null,
        });
      }

      // Ensure unique transfer number
      let transferNo;
      let tries = 0;
      do {
        transferNo = generateTransferNo();
        tries++;
        const existing = await tx.stockTransfer.findUnique({ where: { transferNo } });
        if (!existing) break;
      } while (tries < 5);

      const transfer = await tx.stockTransfer.create({
        data: {
          transferNo,
          fromBranchId: parseInt(fromBranchId),
          toBranchId: parseInt(toBranchId),
          transferType: transferType || 'NORMAL',
          remarks,
          transferDate: effectiveDate,
          status: status === 'SUBMITTED' ? 'PENDING' : 'DRAFT',
          createdById: user.id,
          totalGrossWt,
          totalNetWt,
          totalStoneWt,
          totalValue,
          items: { create: transferItems }
        }
      });

      // If status is PENDING (submitted), lock the barcodes as IN_TRANSIT
      if (status === 'SUBMITTED') {
        for (const item of items) {
          if (item.barcodeId) {
            await tx.barcodeMaster.update({
              where: { id: parseInt(item.barcodeId) },
              data: { status: 'IN_TRANSIT' }
            });
          }
        }

        try {
          await postTransaction(tx, 'STOCK_TRANSFER', { ...transfer, items: transferItems, totalAmount: totalValue }, user.id, `${transferNo}`, `Stock Transfer ${transferNo}`);
        } catch (e) { console.error('Accounting error:', e); }
      }

      return transfer;
    });

    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── PUT: Approve Transfer ─────────────────────────────────────
exports.approveTransfer = async (req, res) => {
  const { id } = req.params;
  const user = req.user || { id: 1 };
  try {
    const transfer = await prisma.stockTransfer.findUnique({ where: { id: parseInt(id) } });
    if (!transfer) return res.status(404).json({ error: 'Transfer not found' });
    if (transfer.status !== 'PENDING') return res.status(400).json({ error: 'Only PENDING transfers can be approved' });

    const updated = await prisma.stockTransfer.update({
      where: { id: parseInt(id) },
      data: { status: 'APPROVED', approvedById: user.id, approvedAt: new Date() }
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── PUT: Dispatch Transfer ─────────────────────────────────────
exports.dispatchTransfer = async (req, res) => {
  const { id } = req.params;
  try {
    const transfer = await prisma.stockTransfer.findUnique({ where: { id: parseInt(id) }, include: { items: true } });
    if (!transfer) return res.status(404).json({ error: 'Transfer not found' });
    if (!['APPROVED', 'PENDING'].includes(transfer.status)) return res.status(400).json({ error: 'Transfer cannot be dispatched in current state' });

    await prisma.$transaction(async (tx) => {
      // Lock barcodes as IN_TRANSIT if not already done
      for (const item of transfer.items) {
        if (item.barcodeId) {
          await tx.barcodeMaster.updateMany({
            where: { id: item.barcodeId, status: { notIn: ['IN_TRANSIT', 'SOLD'] } },
            data: { status: 'IN_TRANSIT' }
          });
        }
      }
      await tx.stockTransfer.update({
        where: { id: parseInt(id) },
        data: { status: 'DISPATCHED', dispatchedAt: new Date() }
      });
    });

    res.json({ message: 'Transfer dispatched successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── PUT: Receive Transfer ─────────────────────────────────────
exports.receiveTransfer = async (req, res) => {
  const { id } = req.params;
  const user = req.user || { id: 1 };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({
        where: { id: parseInt(id) },
        include: { items: true }
      });

      if (!transfer) throw new Error('Transfer not found');
      if (!['PENDING', 'APPROVED', 'DISPATCHED'].includes(transfer.status)) {
        throw new Error('Transfer already processed');
      }

      // 1. Update transfer status
      await tx.stockTransfer.update({
        where: { id: parseInt(id) },
        data: { status: 'RECEIVED', receivedById: user.id, receivedAt: new Date() }
      });

      // 2. Move barcodes to destination branch & update Stock Balance
      for (const item of transfer.items) {
        if (item.barcodeId) {
          await tx.barcodeMaster.update({
            where: { id: item.barcodeId },
            data: { branchId: transfer.toBranchId, status: 'Available' }
          });
        }
        
        if (item.productId) {
          await tx.productStock.upsert({
            where: { branchId_productId: { branchId: transfer.toBranchId, productId: item.productId } },
            update: { 
              quantity: { increment: item.quantity },
              grossWeight: { increment: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
              netWeight: { increment: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
            },
            create: { 
              branchId: transfer.toBranchId, 
              productId: item.productId, 
              quantity: item.quantity,
              grossWeight: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1),
              netWeight: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1)
            }
          });
        }
      }

      // 3. Accounting
      const totalAmount = transfer.totalValue || transfer.items.reduce((s, i) => s + parseFloat(i.totalCost || 0), 0);
      try {
        await postTransaction(tx, 'STOCK_RECEIPT', { ...transfer, totalAmount }, user.id, `SR-${transfer.id}`, `Stock Receipt #${transfer.id}`);
      } catch (e) { console.error('Accounting error:', e); }

      return { message: 'Stock received successfully' };
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── GET: Transfers List ───────────────────────────────────────
exports.getTransfers = async (req, res) => {
  const { type, branchId: queryBranchId, status, search, page = 1, limit = 50 } = req.query;
  let branchId = queryBranchId;

  if (req.user.role !== 'admin') {
    branchId = req.user.branchId;
  }

  const parsedBranchId = branchId ? parseInt(branchId) : null;

  const where = {
    ...(type === 'outgoing' && parsedBranchId ? { fromBranchId: parsedBranchId } : {}),
    ...(type === 'incoming' && parsedBranchId ? { toBranchId: parsedBranchId } : {}),
    ...(status ? { status } : {}),
    ...(search ? {
      OR: [
        { transferNo: { contains: search, mode: 'insensitive' } },
        { items: { some: { barcodeNo: { contains: search, mode: 'insensitive' } } } }
      ]
    } : {})
  };

  const skip = (parseInt(page) - 1) * parseInt(limit);

  try {
    const [transfers, total] = await Promise.all([
      prisma.stockTransfer.findMany({
        where,
        include: {
          fromBranch: true,
          toBranch: true,
          createdBy: { select: { name: true, username: true } },
          approvedBy: { select: { name: true } },
          receivedBy: { select: { name: true, username: true } },
          items: {
            include: {
              product: { include: { category: true } }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.stockTransfer.count({ where })
    ]);

    res.json({ transfers, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ─── PUT: Cancel Transfer ──────────────────────────────────────
exports.cancelTransfer = async (req, res) => {
  const { id } = req.params;
  const user = req.user || { id: 1 };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({
        where: { id: parseInt(id) },
        include: { items: true }
      });

      if (!transfer || transfer.status === 'RECEIVED') {
        throw new Error('Cannot cancel this transfer');
      }

      // Release locked barcodes back to Available
      for (const item of transfer.items) {
        if (item.barcodeId) {
          await tx.barcodeMaster.update({
            where: { id: item.barcodeId },
            data: { status: 'Available' }
          });
        }
        
        if (item.productId && transfer.status !== 'DRAFT') {
          await tx.productStock.update({
            where: { branchId_productId: { branchId: transfer.fromBranchId, productId: item.productId } },
            data: { 
              quantity: { increment: item.quantity },
              grossWeight: { increment: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
              netWeight: { increment: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
            }
          });
        }
      }

      await tx.stockTransfer.update({
        where: { id: parseInt(id) },
        data: { status: 'CANCELLED' }
      });

      return { message: 'Transfer cancelled and stock restored' };
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
