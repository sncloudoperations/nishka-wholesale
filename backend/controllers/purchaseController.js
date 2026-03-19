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
