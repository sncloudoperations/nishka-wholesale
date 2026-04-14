const prisma = require('../utils/prismaClient');
const SequenceUtils = require('../utils/sequenceUtils');

exports.createPRN = async (req, res) => {
  const { purchaseOrderId, supplierId, branchId: bodyBranchId, receiptDate, remarks, items } = req.body;
  const user = req.user;

  let branchId = user?.role === 'admin'
    ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId)
    : user?.branchId;

  if (!branchId) return res.status(403).json({ error: 'Branch ID is required' });
  if (!supplierId) return res.status(400).json({ error: 'Supplier is required' });
  if (!items || items.length === 0) return res.status(400).json({ error: 'PRN must have at least one item' });

  try {
    // Check if models exist on prisma client
    if (!prisma.pRN) {
        console.error('Critical Error: Prisma model "pRN" is not initialized.');
        return res.status(500).json({ error: 'System configuration error: PRN service not initialized.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (!tx.pRN) throw new Error('Internal Error: pRN service unavailable in transaction');

      const prnNumber = await SequenceUtils.getNextVoucherNumber(tx, branchId, 'PRN', receiptDate || new Date());

      const prn = await tx.pRN.create({
        data: {
          prnNumber,
          purchaseOrderId: purchaseOrderId ? parseInt(purchaseOrderId) : null,
          supplierId: parseInt(supplierId),
          branchId: parseInt(branchId),
          receiptDate: receiptDate ? new Date(receiptDate) : new Date(),
          remarks,
          totalAmount: items.reduce((acc, it) => acc + (parseFloat(it.totalCost) || 0), 0),
          createdById: user.id,
          status: 'PENDING',
          items: {
            create: items.map(item => ({
              purchaseOrderItemId: item.purchaseOrderItemId ? parseInt(item.purchaseOrderItemId) : null,
              productId: parseInt(item.productId),
              description: item.description,
              quantity: parseInt(item.quantity) || 1,
              grossWeight: item.grossWeight ? parseFloat(item.grossWeight) : null,
              stoneWeight: item.stoneWeight ? parseFloat(item.stoneWeight) : 0,
              netWeight: item.netWeight ? parseFloat(item.netWeight) : null,
              unitCost: parseFloat(item.unitCost) || 0,
              totalCost: parseFloat(item.totalCost) || 0,
              purity: item.purity
            }))
          }
        },
        include: {
          items: true
        }
      });

      // If tied to a PO, update PO item received quantities and PO status
      if (purchaseOrderId) {
        let allCompleted = true;
        
        // 1. Update each PO item's receivedQty
        for (const item of items) {
          if (item.purchaseOrderItemId) {
            await tx.purchaseOrderItem.update({
              where: { id: parseInt(item.purchaseOrderItemId) },
              data: {
                receivedQty: { increment: parseInt(item.quantity) || 0 }
              }
            });
          }
        }

        // 2. Re-fetch PO items to check if all are received
        const poItems = await tx.purchaseOrderItem.findMany({
          where: { purchaseOrderId: parseInt(purchaseOrderId) }
        });

        let anyReceived = false;
        for (const pi of poItems) {
          if (pi.receivedQty < pi.quantity) {
            allCompleted = false;
          }
          if (pi.receivedQty > 0) {
            anyReceived = true;
          }
        }

        const newStatus = allCompleted ? 'COMPLETED' : (anyReceived ? 'PARTIAL' : 'ORDERED');
        
        await tx.purchaseOrder.update({
          where: { id: parseInt(purchaseOrderId) },
          data: { status: newStatus }
        });
      }

      return prn;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Create PRN Error:', error);
    // User-friendly error message
    const message = error.message.includes('Foreign key constraint') 
        ? 'Invalid Reference: Linked PO or Supplier not found.'
        : 'Unable to generate PRN. Please check required data.';
    res.status(500).json({ error: message, details: error.message });
  }
};

exports.getPRNs = async (req, res) => {
  const { branchId, status, supplierId, purchaseOrderId } = req.query;
  const user = req.user;

  try {
    const where = {};
    if (user.role !== 'admin') {
      where.branchId = user.branchId;
    } else if (branchId) {
      where.branchId = parseInt(branchId);
    }

    if (status) where.status = status;
    if (supplierId) where.supplierId = parseInt(supplierId);
    if (purchaseOrderId) where.purchaseOrderId = parseInt(purchaseOrderId);

    const prns = await prisma.pRN.findMany({
      where,
      include: {
        supplier: true,
        branch: true,
        purchaseOrder: {
           select: { poNumber: true }
        },
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(prns);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPRNById = async (req, res) => {
  const { id } = req.params;
  try {
    const prn = await prisma.pRN.findUnique({
      where: { id: parseInt(id) },
      include: {
        supplier: true,
        branch: true,
        purchaseOrder: true,
        items: {
          include: {
            product: true
          }
        }
      }
    });

    if (!prn) return res.status(404).json({ error: 'PRN not found' });
    res.json(prn);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updatePRNStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const prn = await prisma.pRN.update({
      where: { id: parseInt(id) },
      data: { status }
    });
    res.json(prn);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
