const prisma = require('../utils/prismaClient');

exports.getPurchaseById = async (req, res) => {
  const { id } = req.params;
  const purchaseId = parseInt(id);

  if (isNaN(purchaseId)) {
    return res.status(400).json({ error: 'Invalid purchase ID' });
  }

  try {
    // 1. Try fetching from RetailPurchase
    let purchase = await prisma.retailPurchase.findUnique({
      where: { id: purchaseId },
      include: {
        branch: true,
        supplier: true,
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            platinum: true
          }
        }
      }
    });

    if (purchase) {
      return res.json({ ...purchase, purchaseType: 'retail' });
    }

    // 2. Try fetching from WholesalePurchase (model is 'Purchase')
    purchase = await prisma.purchase.findUnique({
      where: { id: purchaseId },
      include: {
        branch: true,
        supplier: true,
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            platinum: true
          }
        }
      }
    });

    if (purchase) {
      return res.json({ ...purchase, purchaseType: 'wholesale' });
    }

    // 3. Not found in either
    res.status(404).json({ error: 'Purchase invoice not found' });
  } catch (error) {
    console.error('Error in getPurchaseById:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
exports.getPurchases = async (req, res) => {
  const { branchId, pendingBarcodes } = req.query;
  const where = {};

  if (branchId) {
    where.branchId = parseInt(branchId);
  } else if (req.user.role !== 'admin' && req.user.branchId) {
    where.branchId = req.user.branchId;
  }

  try {
    const [retailPurchases, wholesalePurchases] = await Promise.all([
      prisma.retailPurchase.findMany({
        where,
        include: { 
          supplier: true, 
          items: true,
          voucher: { select: { voucherNumber: true } }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.purchase.findMany({
        where,
        include: { 
          supplier: true, 
          items: true,
          voucher: { select: { voucherNumber: true } }
        },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    let combined = [
      ...retailPurchases.map(p => {
        const remainingWeight = p.items.reduce((sum, item) => sum + (parseFloat(item.netWeight || 0) - parseFloat(item.barcodedWeight || 0)), 0);
        const remainingQty = p.items.reduce((sum, item) => sum + (item.quantity - (item.barcodedQty || 0)), 0);
        return { 
          ...p, 
          purchaseType: 'retail',
          voucherNumber: p.voucher?.voucherNumber,
          remainingWeight,
          remainingQty
        };
      }),
      ...wholesalePurchases.map(p => {
        const remainingWeight = p.items.reduce((sum, item) => sum + (parseFloat(item.netWeight || 0) - parseFloat(item.barcodedWeight || 0)), 0);
        const remainingQty = p.items.reduce((sum, item) => sum + (item.quantity - (item.barcodedQty || 0)), 0);
        return { 
          ...p, 
          purchaseType: 'wholesale',
          voucherNumber: p.voucher?.voucherNumber,
          remainingWeight,
          remainingQty
        };
      })
    ];

    if (pendingBarcodes === 'true') {
      combined = combined.filter(p => 
        p.remainingQty > 0 || p.remainingWeight > 0.001
      );
    }

    res.json(combined);
  } catch (error) {
    console.error('Error in getPurchases:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
