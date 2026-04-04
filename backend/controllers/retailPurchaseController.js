const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');
const { ensureLedger, processPurchasePosting, processRetailPurchasePosting } = require('../utils/accountingHelper');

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
    // Finance posting is now enforced in the accounting helper

    const result = await prisma.$transaction(async (tx) => {
      // 1. Resolve Company and effective date
      const company = await tx.companyProfile.findFirst();

      // Fetch Branch Settings for Bill Date
      const branch = await tx.branch.findUnique({ where: { id: branchId } });
      const effectiveDate = req.body.purchaseDate ? new Date(req.body.purchaseDate) : (branch?.billDate || new Date());


      // 2. Resolve Supplier
      let supplier = null;
      if (supplierId) {
        supplier = await tx.supplier.findUnique({
          where: { id: parseInt(supplierId) },
          include: { tds: true }
        });
      } else if (supplierName) {
        supplier = await tx.supplier.findFirst({
          where: { name: supplierName },
          include: { tds: true }
        });
      }

      if (!supplier && supplierName) {
        supplier = await tx.supplier.create({
          data: { name: supplierName, phone: req.body.supplierContact, state: req.body.supplierState }
        });
      }

      if (!supplier && !supplierName) {
        throw new Error('Supplier is required. Please select or enter a supplier.');
      }

      // 2.1 Vendor Compliance & Approval Validation
      if (supplier) {
        if (supplier.kycStatus !== 'Verified') {
          throw new Error(`Supplier "${supplier.name}" KYC is ${supplier.kycStatus}. Retail purchase is only allowed for Verified suppliers.`);
        }
        if (supplier.approvalStatus !== 'Approved') {
          throw new Error(`Supplier "${supplier.name}" onboarding is ${supplier.approvalStatus}. Retail purchase is only allowed for Approved suppliers.`);
        }
        if (!supplier.isActive) {
          throw new Error(`Supplier "${supplier.name}" is currently Inactive. Please contact the administrator.`);
        }
      }

      // 3. Process Items with Valuation Engine
      let totals = { metal: 0, making: 0, stone: 0, tax: 0, taxable: 0, pureWt: 0, itemOtherCharges: 0, grossWt: 0, netWt: 0, stoneWt: 0 };
      const categoryTotals = {}; // { categoryId: { metal: 0, making: 0, stone: 0 } }

      // Fetch products to get categories and category names
      const productIds = items.map(i => parseInt(i.productId));
      const productsFromDb = await tx.product.findMany({
        where: { id: { in: productIds } },
        select: {
          id: true,
          categoryId: true,
          category: { select: { name: true } }
        }
      });
      const productCategoryMap = productsFromDb.reduce((acc, p) => {
        acc[p.id] = { id: p.categoryId, name: p.category?.name || 'Uncategorized' };
        return acc;
      }, {});

      const processedItems = items.map(item => {
        const productId = parseInt(item.productId);
        const catInfo = productCategoryMap[productId] || { id: null, name: 'Uncategorized' };
        const categoryId = catInfo.id;


        if (!categoryTotals[categoryId]) {
          categoryTotals[categoryId] = {
            metal: 0,
            making: 0,
            stone: 0,
            name: catInfo.name
          };
        }

        // 3. Process Items: Trust frontend calculations if provided (Strict Freeze)
        const row = item.metalValue !== undefined ? {
          metalAmount: parseFloat(item.metalValue) || 0,
          makingAmount: parseFloat(item.makingCharges) || 0,
          stoneAmount: parseFloat(item.stoneAmount) || 0,
          otherCharges: parseFloat(item.otherCharges) || 0,
          gstAmount: parseFloat(item.taxAmount) || 0,
          taxableAmount: parseFloat(item.totalCost) || 0,
          pureWeight: parseFloat(item.pureWeight) || 0,
          finalRate: parseFloat(item.metalRate) || 0,
          itemPureWeight: parseFloat(item.itemPureWeight) || 0,
          pureDifference: parseFloat(item.pureDifference) || 0,
          metalValue: parseFloat(item.metalValue) || 0
        } : JewelleryValuationEngine.calculatePurchaseRow({
          netWeight: item.netWeight,
          touch: item.purity,
          baseTouch: item.baseTouch,
          boardRate: item.boardRate,
          gstPercent: item.taxPercent,
          stoneAmount: item.stoneAmount,
          otherCharges: item.otherCharges,
          taxFree: req.body.taxFree,
          makingPercentage: item.makingPercentage,
          makingGram: item.makingGram,
          pieceRate: item.pieceRate,
          touchwise: req.body.touchwise,
          conversionFactor: item.conversionFactor
        });

        totals.metal += row.metalAmount;
        totals.making += row.makingAmount;
        totals.stone += row.stoneAmount;
        totals.itemOtherCharges += row.otherCharges;
        totals.tax += row.gstAmount;
        totals.taxable += row.taxableAmount;
        totals.pureWt += row.pureWeight;
        totals.grossWt += parseFloat(item.grossWeight || 0);
        totals.netWt += parseFloat(item.netWeight || 0);
        totals.stoneWt += parseFloat(item.stoneWeight || 0);

        // Group by category
        categoryTotals[categoryId].metal += row.metalAmount;
        categoryTotals[categoryId].making += row.makingAmount + row.otherCharges;
        categoryTotals[categoryId].stone += row.stoneAmount;

        return {
          productId: parseInt(item.productId),
          quantity: parseInt(item.quantity) || 1,

          grossWeight: item.grossWeight,
          stoneWeight: item.stoneWeight,
          platinumWeight: item.platinumWeight || 0,
          netWeight: item.netWeight,
          purity: item.purity,
          pureWeight: row.pureWeight,
          makingCharges: row.makingAmount,
          stoneValue: row.stoneAmount,
          otherCharges: row.otherCharges,
          taxPercent: item.taxPercent,
          taxAmount: row.gstAmount,
          unitCost: row.finalRate,
          boardRate: parseFloat(item.boardRate) || 0,
          hsn: item.hsn || null,
          totalCost: row.taxableAmount,
          metalValue: row.metalValue,
          itemPureWeight: row.itemPureWeight,
          pureDifference: row.pureDifference,
          makingPercentage: item.makingPercentage ? parseFloat(item.makingPercentage) : null,
          makingGram: item.makingGram ? parseFloat(item.makingGram) : null,
          pieceRate: item.pieceRate ? parseFloat(item.pieceRate) : null,
          mrpRateType: item.mrpRateType || null,
          baseTouch: item.baseTouch || 0,
          stones: {
            create: (item.stones || []).map(s => ({
              stoneId: parseInt(s.stoneId),
              pieces: parseInt(s.pieces) || 0,
              weight: parseFloat(s.weight) || 0,
              unit: s.unit || 'ct',
              rate: parseFloat(s.rate) || 0,
              amount: parseFloat(s.amount) || 0,
              description: s.description
            }))
          },
          platinum: {
            create: (item.platinum || []).map(p => ({
              pieces: parseInt(p.pieces) || 0,
              weight: parseFloat(p.weight) || 0,
              purity: p.purity || 'PT950',
              rate: parseFloat(p.rate) || 0,
              amount: parseFloat(p.amount) || 0,
              description: p.description
            }))
          }
        };
      });

      const otherChargesAmount = parseFloat(req.body.otherCharges) || 0;

      // Calculate TDS
      let tdsAmount = 0;
      if (supplier?.tds) {
        const panAvailable = !!supplier.panNumber;
        const tdsRate = panAvailable ? parseFloat(supplier.tds.rateWithPan) : parseFloat(supplier.tds.rateWithoutPan);
        if (tdsRate > 0) {
          tdsAmount = parseFloat((totals.taxable * (tdsRate / 100)).toFixed(2));
        }
      }

      const grandTotal = parseFloat((totals.taxable + totals.tax + otherChargesAmount + (parseFloat(roundOffAmount) || 0)).toFixed(2));
      const payableAmount = parseFloat((grandTotal - tdsAmount).toFixed(2));

      // 4. Create Purchase Record

      let autoVoucherNumber = null;
      if (!req.body.invoiceNumber) {
        autoVoucherNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'RETAIL_PURCHASE', effectiveDate);
      }

      const invoiceNumber = req.body.invoiceNumber || autoVoucherNumber;

      const purchase = await tx.retailPurchase.create({
        data: {
          supplierId: supplier?.id,
          invoiceNumber,
          purchaseDate: effectiveDate,
          subTotal: totals.taxable,
          taxAmount: totals.tax,
          totalAmount: grandTotal,
          tdsAmount: tdsAmount,
          roundOffAmount: parseFloat(roundOffAmount) || 0,
          paidAmount: paymentMethod === 'Credit' ? 0 : payableAmount,
          balanceAmount: paymentMethod === 'Credit' ? payableAmount : 0,
          paymentMethod: paymentMethod || 'Cash',
          boardRate: parseFloat(req.body.boardRate) || 0,
          branchId,
          purchaseTypeId: purchaseTypeId ? parseInt(purchaseTypeId) : null,
          otherCharges: parseFloat(req.body.otherCharges) || 0,
          otherChargeDetails: req.body.otherChargeDetails || [], // Store details as JSON
          touchwise: req.body.touchwise === true,
          taxFree: req.body.taxFree === true,
          items: { create: processedItems }
        },
        include: { 
          supplier: { include: { tds: true } },
          items: { include: { product: true } }
        }
      });

      // 5. Update Inventory & Unit Cost (Optimized)
      const stockUpdates = {};
      const productCostUpdates = {};

      for (const item of processedItems) {
        const productId = parseInt(item.productId);
        stockUpdates[productId] = (stockUpdates[productId] || 0) + item.quantity;
        productCostUpdates[productId] = item.unitCost;
      }

      // Grouped Stock Upserts
      for (const [productId, quantity] of Object.entries(stockUpdates)) {
        const pid = parseInt(productId);
        await tx.productStock.upsert({
          where: { branchId_productId: { branchId, productId: pid } },
          update: { quantity: { increment: quantity } },
          create: { branchId, productId: pid, quantity: quantity }
        });
      }

      // Grouped Product Cost Updates
      for (const [productId, unitCost] of Object.entries(productCostUpdates)) {
        await tx.product.update({
          where: { id: parseInt(productId) },
          data: { costPrice: unitCost }
        });
      }


      // 6. FINANCIAL POSTING
      const postingCache = {}; // Local cache for ledger lookups
      const voucher = await processRetailPurchasePosting(tx, { 
        ...purchase, 
        metalAmt: totals.metal, 
        makingAmt: totals.making, 
        stoneAmt: totals.stone,
        taxAmt: totals.tax,
        grossWeight: totals.grossWt,
        netWeight: totals.netWt,
        pureWeight: totals.pureWt,
        stoneWeight: totals.stoneWt
      }, user.id, postingCache);

      // Link voucher to purchase
      if (voucher && voucher.id) {
        await tx.retailPurchase.update({
          where: { id: purchase.id },
          data: { voucherId: voucher.id }
        });
      }

      return {
        ...purchase,
        voucherId: voucher ? voucher.id : null,
        voucherNumber: voucher ? voucher.voucherNumber : null
      };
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
            quantity: { decrement: item.quantity }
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
