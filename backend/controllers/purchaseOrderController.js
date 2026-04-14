const prisma = require('../utils/prismaClient');
const SequenceUtils = require('../utils/sequenceUtils');

exports.createPO = async (req, res) => {
  const { supplierId, branchId: bodyBranchId, orderDate, expectedDate, remarks, items } = req.body;
  const user = req.user;

  let branchId = user?.role === 'admin' 
    ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId)
    : user?.branchId;

  if (!branchId) return res.status(403).json({ error: 'Branch ID is required' });
  if (!items || items.length === 0) return res.status(400).json({ error: 'PO must have at least one item' });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const poNumber = await SequenceUtils.getNextVoucherNumber(tx, branchId, 'PO', orderDate || new Date());

      const totalAmount = items.reduce((acc, item) => acc + (parseFloat(item.totalCost) || 0), 0);

      const po = await tx.purchaseOrder.create({
        data: {
          poNumber,
          supplierId: parseInt(supplierId),
          branchId: parseInt(branchId),
          orderDate: orderDate ? new Date(orderDate) : new Date(),
          expectedDate: expectedDate ? new Date(expectedDate) : null,
          remarks,
          totalAmount,
          createdById: user.id,
          status: 'DRAFT',
          items: {
            create: items.map(item => ({
              productId: parseInt(item.productId),
              description: item.description,
              quantity: parseInt(item.quantity) || 1,
              grossWeight: item.grossWeight ? parseFloat(item.grossWeight) : null,
              netWeight: item.netWeight ? parseFloat(item.netWeight) : null,
              unitCost: parseFloat(item.unitCost) || 0,
              totalCost: parseFloat(item.totalCost) || 0,
              purity: item.purity
            }))
          }
        },
        include: {
          items: true,
          supplier: true,
          branch: true
        }
      });

      return po;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Create PO Error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getPOs = async (req, res) => {
  const { branchId, status, supplierId } = req.query;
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

    const pos = await prisma.purchaseOrder.findMany({
      where,
      include: {
        supplier: true,
        branch: true,
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(pos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPOById = async (req, res) => {
  const { id } = req.params;
  try {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: parseInt(id) },
      include: {
        supplier: true,
        branch: true,
        items: {
          include: {
            product: true
          }
        },
        prns: {
          include: {
            items: true
          }
        }
      }
    });

    if (!po) return res.status(404).json({ error: 'Purchase Order not found' });
    res.json(po);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updatePOStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const po = await prisma.purchaseOrder.update({
      where: { id: parseInt(id) },
      data: { status }
    });
    res.json(po);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deletePO = async (req, res) => {
  const { id } = req.params;
  try {
    const po = await prisma.purchaseOrder.findUnique({ where: { id: parseInt(id) } });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'DRAFT') return res.status(400).json({ error: 'Only DRAFT POs can be deleted' });

    await prisma.purchaseOrder.delete({ where: { id: parseInt(id) } });
    res.json({ message: 'PO deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
