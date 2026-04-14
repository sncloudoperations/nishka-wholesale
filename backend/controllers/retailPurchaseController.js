const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');
const { ensureLedger, processPurchasePosting, processRetailPurchasePosting } = require('../utils/accountingHelper');

const RetailPurchaseService = require('../services/retailPurchaseService');

// Create Purchase (Inward Stock)
exports.createPurchase = async (req, res) => {
  const { supplierId, supplierName, items, paymentMethod, branchId: bodyBranchId, roundOffAmount, otherCharges, otherChargeDetails, purchaseTypeId } = req.body;
  const user = req.user;

  // 1. Branch Context
  let branchId = user?.role === 'admin'
    ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId)
    : user?.branchId;


  if (!branchId || isNaN(parseInt(branchId))) {
    return res.status(403).json({ error: 'Unauthorized: No valid branch assigned or selected.' });
  }
  branchId = parseInt(branchId);

  if (!items || items.length === 0) return res.status(400).json({ error: 'Purchase must have at least one item' });


  try {
    const result = await prisma.$transaction(async (tx) => {
      // 2. Resolve Supplier (Maintains current logic for manual entry)
      let finalSupplierId = supplierId;
      if (!finalSupplierId && supplierName) {
         let supplier = await tx.supplier.findFirst({
          where: { name: supplierName }
        });
        if (!supplier) {
          // Note: The service will fail if KYC is not verified, but we create it here first if name provided
          // However, based on user feedback, we should probably stop auto-creating suppliers.
          // For now, I'll keep the controller's legacy behavior but the Importer will be strict.
          supplier = await tx.supplier.create({
            data: { name: supplierName, phone: req.body.supplierContact, state: req.body.supplierState }
          });
        }
        finalSupplierId = supplier.id;
      }

      if (!finalSupplierId) {
        throw new Error('Supplier is required. Please select or enter a supplier.');
      }

      return await RetailPurchaseService.createPurchase(tx, {
          supplierId: finalSupplierId,
          items,
          paymentMethod,
          branchId,
          roundOffAmount,
          otherCharges,
          otherChargeDetails,
          purchaseTypeId,
          invoiceNumber: req.body.invoiceNumber,
          purchaseDate: req.body.purchaseDate,
          boardRate: req.body.boardRate,
          taxFree: req.body.taxFree,
          touchwise: req.body.touchwise,
          userId: user.id,
          prnId: req.body.prnId
      });
    });

    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPurchases = async (req, res) => {
  const { branchId, pendingBarcodes } = req.query;
  const user = req.user;

  try {
    const where = {};

    // If admin, allowing filtering by branch. If not, force user's branch.
    if (user.role === 'admin') {
      if (branchId) where.branchId = parseInt(branchId);
    } else {
      where.branchId = user.branchId;
    }

    // Apply pendingBarcodes filter if requested
    if (pendingBarcodes === 'true') {
      where.items = {
        some: {
          OR: [
            { barcodedQty: { lt: prisma.retailPurchaseItem.fields.quantity } },
            { barcodedGrossWeight: { lt: prisma.retailPurchaseItem.fields.grossWeight } }
          ]
        }
      };
    }

    const purchases = await prisma.retailPurchase.findMany({
      where,
      include: {
        branch: true,
        supplier: true,
        purchaseType: true,
        transactionType: true,
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            platinum: true
          }
        },
        barcodes: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            createdBy: true
          }
        },
        voucher: true
      },
      orderBy: [
        { purchaseDate: 'desc' },
        { id: 'desc' }
      ],
      take: 100 // Limit for performance in SKU selection
    });

    const purchasesWithVouchers = purchases.map(p => ({
      ...p,
      voucherNumber: p.voucher ? p.voucher.voucherNumber : null
    }));

    res.json(purchasesWithVouchers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPurchaseById = async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  try {
    const purchase = await prisma.retailPurchase.findUnique({
      where: { id: parseInt(id) },
      include: {
        branch: true,
        supplier: true,
        purchaseType: true,
        transactionType: true,
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            platinum: true
          }
        },
        barcodes: {
          include: {
            product: true,
            design: true,
            stones: { include: { stone: true } },
            createdBy: true
          }
        },
        voucher: true
      }
    });

    if (!purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    // Security check: If not admin, must belong to user's branch
    if (user.role !== 'admin' && purchase.branchId !== user.branchId) {
      return res.status(403).json({ error: 'Unauthorized source branch' });
    }

    res.json({
      ...purchase,
      voucherNumber: purchase.voucher ? purchase.voucher.voucherNumber : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Soft delete (Cancel) Purchase
exports.deletePurchase = async (req, res) => {
  const { id } = req.params;

  try {
    const purchase = await prisma.retailPurchase.findUnique({
      where: { id: parseInt(id) },
      include: { items: true }
    });

    if (!purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    if (purchase.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Purchase already cancelled' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Revert Stock
      for (const item of purchase.items) {
        await tx.productStock.update({
          where: {
            branchId_productId: {
              branchId: purchase.branchId,
              productId: item.productId
            }
          },
          data: {
            quantity: { decrement: item.quantity },
            grossWeight: { decrement: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
            netWeight: { decrement: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
          }
        });
      }

      // Delete Linked Vouchers (Purchase Journal & Payment)
      // Vouchers are linked via 'reference' which is either Invoice Number or PUR-{id}
      const referencesToCheck = [purchase.invoiceNumber, `RETP-${purchase.id}`].filter(Boolean);

      if (referencesToCheck.length > 0) {
        await tx.voucher.deleteMany({
          where: {
            reference: { in: referencesToCheck }
          }
        });
      }

      // Update Purchase Status
      return await tx.retailPurchase.update({
        where: { id: parseInt(id) },
        data: { status: 'CANCELLED' }
      });
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
