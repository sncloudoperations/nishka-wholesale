const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');
const { ensureLedger } = require('../utils/accountingHelper');

// Create Purchase (Inward Stock)
exports.createPurchase = async (req, res) => {
  const { supplierId, supplierName, items, paymentMethod, branchId: bodyBranchId, roundOffAmount, otherCharges, otherChargeDetails } = req.body;
  const user = req.user;

  // 1. Branch Context
  let branchId = user?.role === 'admin'
    ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId)
    : user?.branchId;

  console.log('API: Purchase branch resolution', {
    userId: user?.id,
    role: user?.role,
    userBranch: user?.branchId,
    bodyBranchId,
    resolvedBranchId: branchId
  });

  if (!branchId || isNaN(parseInt(branchId))) {
    return res.status(403).json({ error: 'Unauthorized: No valid branch assigned or selected.' });
  }
  branchId = parseInt(branchId);

  if (!items || items.length === 0) return res.status(400).json({ error: 'Purchase must have at least one item' });

  console.log('API: Purchase Creation Started', { supplierName, paymentMethod, itemCount: items?.length });

  try {
    // 0. Pre-verification: Check if Posting Rules are configured
    const requiredRoles = ['METAL_PURCHASE', 'MAKING_CHARGE', 'STONE_PURCHASE', 'ROUND_OFF'];
    const rules = await prisma.transactionPosting.findMany({
      where: {
        transactionType: 'PURCHASE',
        role: { in: requiredRoles }
      }
    });

    const skipFinancePosting = rules.length < requiredRoles.length;
    if (skipFinancePosting) {
      const foundRoles = rules.map(r => r.role);
      const missingRoles = requiredRoles.filter(r => !foundRoles.includes(r));
      console.warn('⚠️  FINANCE POSTING will be SKIPPED - missing rules:', missingRoles.join(', '));
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Resolve Company and effective date
      const company = await tx.companyProfile.findFirst();
      console.log('TX START: Resolving company and effective date', company?.companyName);

      // Fetch Branch Settings for Bill Date
      const branch = await tx.branch.findUnique({ where: { id: branchId } });
      const effectiveDate = req.body.purchaseDate ? new Date(req.body.purchaseDate) : (branch?.billDate || new Date());


      // 2. Resolve Supplier
      console.log('TX: Resolving Supplier Ledgers');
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
        console.log('TX: Creating new supplier:', supplierName);
        supplier = await tx.supplier.create({
          data: { name: supplierName, phone: req.body.supplierContact, state: req.body.supplierState }
        });
      }

      if (!supplier && !supplierName) {
        throw new Error('Supplier is required. Please select or enter a supplier.');
      }

      // 3. Process Items with Valuation Engine
      console.log('TX: Processing Item Valuations');
      let totals = { metal: 0, making: 0, stone: 0, tax: 0, taxable: 0, pureWt: 0, itemOtherCharges: 0 };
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

        const row = JewelleryValuationEngine.calculatePurchaseRow({
          netWeight: item.netWeight,
          touch: item.purity,
          baseTouch: item.baseTouch,
          boardRate: item.boardRate,
          gstPercent: item.taxPercent,
          stoneAmount: item.stoneAmount,
          otherCharges: item.otherCharges
        });

        totals.metal += row.metalAmount;
        totals.making += row.makingAmount;
        totals.stone += row.stoneAmount;
        totals.itemOtherCharges += row.otherCharges;
        totals.tax += row.gstAmount;
        totals.taxable += row.taxableAmount;
        totals.pureWt += row.pureWeight;

        // Group by category
        categoryTotals[categoryId].metal += row.metalAmount;
        categoryTotals[categoryId].making += row.makingAmount + row.otherCharges;
        categoryTotals[categoryId].stone += row.stoneAmount;

        return {
          productId: parseInt(item.productId),
          quantity: parseInt(item.quantity) || 1,

          grossWeight: item.grossWeight,
          stoneWeight: item.stoneWeight,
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
          totalCost: row.taxableAmount,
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
      console.log('TX: Saving Purchase Header and Items', { grandTotal });

      let autoVoucherNumber = null;
      if (!req.body.invoiceNumber) {
        autoVoucherNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'PURCHASE', effectiveDate);
      }

      const invoiceNumber = req.body.invoiceNumber || autoVoucherNumber;

      const purchase = await tx.purchase.create({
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
          otherCharges: parseFloat(req.body.otherCharges) || 0,
          otherChargeDetails: req.body.otherChargeDetails || [], // Store details as JSON
          items: { create: processedItems }
        },
        include: { supplier: true }
      });

      // 5. Update Inventory & Unit Cost
      console.log('TX: Updating Inventory Levels');
      for (const item of processedItems) {
        const productId = parseInt(item.productId);
        await tx.productStock.upsert({
          where: { branchId_productId: { branchId, productId } },
          update: { quantity: { increment: item.quantity } },
          create: { branchId, productId, quantity: item.quantity }
        });

        await tx.product.update({
          where: { id: productId },
          data: { costPrice: item.unitCost }
        });
      }
      console.log('TX: Inventory Sync Success');


      // 6. FINANCIAL POSTING (only if posting rules are configured)
      if (!skipFinancePosting) {
        const entries = [];
        const ref = purchase.invoiceNumber || `PUR-${purchase.id}`;
        const gstGroups = {}; // { "3.00": { tax: 0 }, "18.00": { tax: 0 } }

        // Map item-level taxes into groups
        for (const item of processedItems) {
          const rate = parseFloat(item.taxPercent || 0).toFixed(2);
          const tax = parseFloat(item.taxAmount || 0);
          if (tax > 0) {
            if (!gstGroups[rate]) gstGroups[rate] = { tax: 0 };
            gstGroups[rate].tax += tax;
          }
        }

        // GST Split Logic
        const companyState = company?.state?.toLowerCase()?.trim();
        const supplierState = supplier?.state?.toLowerCase()?.trim() || req.body.supplierState?.toLowerCase()?.trim();

        let isInterState = false;
        if (companyState && supplierState && companyState !== supplierState) {
          isInterState = true;
        }

        // A. Debits (Purchases) Category-wise
        for (const catId in categoryTotals) {
          const catTotals = categoryTotals[catId];
          const categoryId = catId === 'null' ? null : parseInt(catId);

          const postingRoles = [
            { role: 'METAL_PURCHASE', amount: catTotals.metal },
            { role: 'MAKING_CHARGE', amount: catTotals.making },
            { role: 'STONE_PURCHASE', amount: catTotals.stone }
          ];

          for (const r of postingRoles) {
            if (r.amount > 0) {
              try {
                const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', r.role, categoryId);
                entries.push({
                  ledgerId: l.id,
                  side: 'DEBIT',
                  amount: parseFloat(r.amount.toFixed(2)) || 0,
                  description: `${r.role.replace('_', ' ')} - ${catTotals.name}`
                });
              } catch (e) {
                // Fallback for Tax rules if specific ones are missing, try generic TAX_INPUT (Legacy support)
                if (r.role.includes('TAX')) {
                  console.warn(`Missing rule for ${r.role}, trying TAX_INPUT fallback...`);
                  const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_INPUT', categoryId);
                  entries.push({
                    ledgerId: l.id,
                    side: 'DEBIT',
                    amount: parseFloat(r.amount.toFixed(2)) || 0,
                    description: `Purchase: ${r.role} (Fallback)`
                  });
                } else {
                  throw e;
                }
              }
            }
          }
        }

        // Other Charges Posting & Tax inclusion
        if (req.body.otherChargeDetails && Array.isArray(req.body.otherChargeDetails)) {
          for (const charge of req.body.otherChargeDetails) {
            const amount = parseFloat(charge.amount || 0);
            const gst = parseFloat(charge.gstAmount || charge.gst || 0);
            const rate = parseFloat(charge.gstPercent || 0).toFixed(2);

            if (gst > 0) {
              if (!gstGroups[rate]) gstGroups[rate] = { tax: 0 };
              gstGroups[rate].tax += gst;
            }

            if (amount > 0) {
              let ledgerId = charge.ledgerId ? parseInt(charge.ledgerId) : null;
              if (!ledgerId && charge.name) {
                try {
                  const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', charge.name.toUpperCase());
                  ledgerId = l.id;
                } catch (e) {
                  console.warn(`Could not resolve ledger for charge ${charge.name}`);
                }
              }
              if (ledgerId) {
                entries.push({ ledgerId, side: 'DEBIT', amount, description: `Charge: ${charge.name}` });
              } else {
                // Fallback to MAKING_CHARGE ledger if specific charge ledger not found
                const fallbackLedger = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'MAKING_CHARGE');
                entries.push({ ledgerId: fallbackLedger.id, side: 'DEBIT', amount, description: `Charge: ${charge.name} (Fallback)` });
              }
            }

          }
        }

        // Add split taxes from grouping
        for (const rateStr in gstGroups) {
          const g = gstGroups[rateStr];
          const rate = parseFloat(rateStr);
          if (g.tax > 0) {
            if (isInterState) {
              const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_IGST_INPUT');
              entries.push({ ledgerId: l.id, side: 'DEBIT', amount: g.tax, description: `IGST ${rate}% Input` });
            } else {
              const halfRate = (rate / 2).toFixed(2).replace(/\.00$/, '');
              const halfTax = parseFloat((g.tax / 2).toFixed(2));

              // Try specific split taxes, fall back to generic TAX_INPUT if missing
              const lC = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_CGST_INPUT').catch(() =>
                FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_INPUT')
              );
              const lS = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_SGST_INPUT').catch(() =>
                FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_INPUT')
              );

              entries.push({ ledgerId: lC.id, side: 'DEBIT', amount: halfTax, description: `CGST ${halfRate}% Input` });
              entries.push({ ledgerId: lS.id, side: 'DEBIT', amount: parseFloat((g.tax - halfTax).toFixed(2)), description: `SGST ${halfRate}% Input` });
            }

          }
        }

        // Round Off
        if (Math.abs(purchase.roundOffAmount) > 0) {
          const rl = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'ROUND_OFF');
          entries.push({ ledgerId: rl.id, side: purchase.roundOffAmount > 0 ? 'DEBIT' : 'CREDIT', amount: Math.abs(parseFloat(purchase.roundOffAmount)) || 0 });
        }

        // B. Credits (Supplier Account & TDS)
        const supplierLedger = await FinancePostingEngine.resolvePartyLedger(tx, supplier?.name || 'Walk-in Supplier', 'Sundry Creditors');

        if (tdsAmount > 0) {
          // Post TDS Amount to TDS Ledger
          let tdsLedgerId = supplier.tds?.ledgerId;
          if (!tdsLedgerId) {
            // Fallback: Resolve or create a 'TDS Payable' ledger
            const tdsLedger = await ensureLedger(tx, 'TDS Payable', 'Duties & Taxes');
            tdsLedgerId = tdsLedger.id;
          }

          entries.push({
            ledgerId: tdsLedgerId,
            side: 'CREDIT',
            amount: tdsAmount,
            description: `TDS @ ${payableAmount < grandTotal ? ((tdsAmount / totals.taxable) * 100).toFixed(2) : 0}% on #${ref}`
          });

          // Supplier gets the net amount
          entries.push({
            ledgerId: supplierLedger.id,
            side: 'CREDIT',
            amount: payableAmount,
            description: `Purchase Invoice #${ref} (Net of TDS)`
          });
        } else {
          entries.push({
            ledgerId: supplierLedger.id,
            side: 'CREDIT',
            amount: parseFloat(grandTotal) || 0,
            description: `Purchase Invoice #${ref}`
          });
        }

        // C. Post Main Voucher
        console.log('TX: Posting Main Purchase Voucher');
        const mainVoucher = await VoucherPostingService.postVoucher(tx, {
          type: 'PURCHASE', date: effectiveDate, reference: ref, branchId, userId: user.id,
          voucherNumber: autoVoucherNumber // Use the same number if auto-generated
        }, entries);

        // D. Handle Payment (If not credit)
        if (purchase.paidAmount > 0) {
          console.log('TX: Posting Payment Voucher for Cash/Bank Purchase');
          const payMethod = (paymentMethod || 'Cash').toLowerCase();
          const payRole = payMethod.includes('bank') ? 'BANK' : 'CASH';
          const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'PAYMENT', payRole).catch(() =>
            FinancePostingEngine.resolvePartyLedger(tx, payRole === 'CASH' ? 'Cash' : 'Bank Account', payRole === 'CASH' ? 'Cash-in-Hand' : 'Bank Accounts')
          );


          await VoucherPostingService.postVoucher(tx, {
            type: 'PAYMENT', date: effectiveDate, reference: ref, branchId, userId: user.id
          }, [
            { ledgerId: supplierLedger.id, side: 'DEBIT', amount: parseFloat(purchase.paidAmount) || 0, description: `Payment for #${ref}` },
            { ledgerId: assetLedger.id, side: 'CREDIT', amount: parseFloat(purchase.paidAmount) || 0, description: `Cash/Bank Payment` }
          ]);
        }

        console.log('TX: Finance Posted Successfully');
        return {
          ...purchase,
          voucherNumber: mainVoucher.voucherNumber
        };
      } // end if (!skipFinancePosting)

      console.log('TX COMMIT: Purchase Workflow Successful (Finance Skipped)');
      return { ...purchase, voucherNumber: null };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('API EXCEPTION: Purchase Creation Failed -> ROLLBACK', error.message);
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
            { barcodedQty: { lt: prisma.purchaseItem.fields.quantity } },
            { barcodedGrossWeight: { lt: prisma.purchaseItem.fields.grossWeight } }
          ]
        }
      };
    }

    const purchases = await prisma.purchase.findMany({
      where,
      include: {
        branch: true,
        supplier: true,
        purchaseType: true,
        transactionType: true,
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } }
          }
        },
        barcodes: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            createdBy: true
          }
        }
      },
      orderBy: [
        { purchaseDate: 'desc' },
        { id: 'desc' }
      ],
      take: 100 // Limit for performance in SKU selection
    });

    // Fetch and map Voucher Numbers
    const invoiceNumbers = purchases.map(p => p.invoiceNumber).filter(Boolean);
    const idReferences = purchases.map(p => `PUR-${p.id}`);
    const allRefs = [...invoiceNumbers, ...idReferences];

    const vouchers = await prisma.voucher.findMany({
      where: {
        voucherType: 'PURCHASE',
        reference: { in: allRefs }
      },
      select: { id: true, voucherNumber: true, reference: true }
    });

    const purchasesWithVouchers = purchases.map(p => {
      const v = vouchers.find(v => v.reference === p.invoiceNumber) ||
        vouchers.find(v => v.reference === `PUR-${p.id}`);
      return {
        ...p,
        voucherNumber: v ? v.voucherNumber : null,
        voucherId: v ? v.id : null
      };
    });

    res.json(purchasesWithVouchers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPurchaseById = async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  try {
    const purchase = await prisma.purchase.findUnique({
      where: { id: parseInt(id) },
      include: {
        branch: true,
        supplier: true,
        purchaseType: true,
        transactionType: true,
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } }
          }
        },
        barcodes: {
          include: {
            product: true,
            stones: { include: { stone: true } },
            createdBy: true
          }
        }
      }
    });

    if (!purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    // Security check: If not admin, must belong to user's branch
    if (user.role !== 'admin' && purchase.branchId !== user.branchId) {
      return res.status(403).json({ error: 'Unauthorized source branch' });
    }

    // Fetch Voucher Number
    const v = await prisma.voucher.findFirst({
      where: {
        voucherType: 'PURCHASE',
        OR: [
          { reference: purchase.invoiceNumber },
          { reference: `PUR-${purchase.id}` }
        ]
      },
      select: { id: true, voucherNumber: true }
    });

    res.json({
      ...purchase,
      voucherNumber: v ? v.voucherNumber : null,
      voucherId: v ? v.id : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Soft delete (Cancel) Purchase
exports.deletePurchase = async (req, res) => {
  const { id } = req.params;

  try {
    const purchase = await prisma.purchase.findUnique({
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
      const referencesToCheck = [purchase.invoiceNumber, `PUR-${purchase.id}`].filter(Boolean);

      if (referencesToCheck.length > 0) {
        console.log(`TX: Auto-deleting vouchers for references: ${referencesToCheck.join(', ')}`);
        await tx.voucher.deleteMany({
          where: {
            reference: { in: referencesToCheck }
          }
        });
      }

      // Update Purchase Status
      return await tx.purchase.update({
        where: { id: parseInt(id) },
        data: { status: 'CANCELLED' }
      });
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
