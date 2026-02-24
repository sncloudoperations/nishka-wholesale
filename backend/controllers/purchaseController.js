const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');

// Create Purchase (Inward Stock)
exports.createPurchase = async (req, res) => {
  const { supplierName, items, paymentMethod, branchId: bodyBranchId, roundOffAmount } = req.body;
  const user = req.user;

  // 1. Branch Context
  let branchId = user?.role === 'admin' ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId) : user?.branchId;
  if (!branchId) return res.status(403).json({ error: 'Unauthorized: No branch assigned.' });

  if (!items || items.length === 0) return res.status(400).json({ error: 'Purchase must have at least one item' });

  console.log('API: Purchase Creation Started', { supplierName, paymentMethod, itemCount: items?.length });

  try {
    // 0. Pre-verification: Check if Posting Rules are configured
    // We check for base roles. Taxes are checked dynamically with fallbacks.
    const requiredRoles = ['METAL_PURCHASE', 'MAKING_CHARGE', 'STONE_PURCHASE', 'ROUND_OFF'];
    const rules = await prisma.transactionPosting.findMany({
      where: {
        transactionType: 'PURCHASE',
        role: { in: requiredRoles }
      }
    });

    if (rules.length < requiredRoles.length) {
      const foundRoles = rules.map(r => r.role);
      const missingRoles = requiredRoles.filter(r => !foundRoles.includes(r));
      console.warn('PRE-VERIFICATION FAILED: Missing Posting Rules', missingRoles);
      return res.status(400).json({
        error: `Missing Finance Posting Setup for Purchase: ${missingRoles.join(', ')}. Please configure these in Ledger Posting Setup.`
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      console.log('TX START: Resolving company and effective date');
      const company = await tx.companyProfile.findFirst();
      const effectiveDate = req.body.purchaseDate ? new Date(req.body.purchaseDate) : (company?.billDate || new Date());

      // 2. Resolve Supplier
      console.log('TX: Resolving Supplier Ledgers');
      let supplier = await tx.supplier.findFirst({ where: { name: supplierName } });
      if (!supplier && supplierName) {
        console.log('TX: Creating new supplier:', supplierName);
        supplier = await tx.supplier.create({
          data: { name: supplierName, phone: req.body.supplierContact, state: req.body.supplierState }
        });
      }

      // 3. Process Items with Valuation Engine
      console.log('TX: Processing Item Valuations');
      let totals = { metal: 0, making: 0, stone: 0, tax: 0, taxable: 0, pureWt: 0 };

      const processedItems = items.map(item => {
        const row = JewelleryValuationEngine.calculatePurchaseRow({
          netWeight: item.netWeight,
          touch: item.purity,
          baseTouch: item.baseTouch,
          boardRate: item.boardRate,
          gstPercent: item.taxPercent,
          stoneAmount: item.stoneAmount
        });

        totals.metal += row.metalAmount;
        totals.making += row.makingAmount;
        totals.stone += row.stoneAmount;
        totals.tax += row.gstAmount;
        totals.taxable += row.taxableAmount;
        totals.pureWt += row.pureWeight;

        return {
          productId: item.productId,
          quantity: parseInt(item.quantity) || 1,
          grossWeight: item.grossWeight,
          stoneWeight: item.stoneWeight,
          netWeight: item.netWeight,
          purity: item.purity,
          pureWeight: row.pureWeight,
          makingCharges: row.makingAmount,
          stoneValue: row.stoneAmount,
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

      const grandTotal = parseFloat((totals.taxable + totals.tax + (parseFloat(roundOffAmount) || 0)).toFixed(2));

      // 4. Create Purchase Record
      console.log('TX: Saving Purchase Header and Items', { grandTotal });
      const purchase = await tx.purchase.create({
        data: {
          supplierId: supplier?.id,
          invoiceNumber: req.body.invoiceNumber,
          purchaseDate: effectiveDate,
          subTotal: totals.taxable,
          taxAmount: totals.tax,
          totalAmount: grandTotal,
          roundOffAmount: parseFloat(roundOffAmount) || 0,
          paidAmount: paymentMethod === 'Credit' ? 0 : grandTotal,
          balanceAmount: paymentMethod === 'Credit' ? grandTotal : 0,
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
        await tx.productStock.upsert({
          where: { branchId_productId: { branchId, productId: item.productId } },
          update: { quantity: { increment: item.quantity } },
          create: { branchId, productId: item.productId, quantity: item.quantity }
        });

        await tx.product.update({
          where: { id: item.productId },
          data: { costPrice: item.unitCost }
        });
      }
      console.log('TX: Inventory Sync Success');

      // 6. FINANCIAL POSTING
      console.log('TX: Resolving Standard Posting Rules');
      const entries = [];
      const ref = purchase.invoiceNumber || `PUR-${purchase.id}`;

      // GST Split Logic
      const companyState = company?.state?.toLowerCase()?.trim();
      const supplierState = supplier?.state?.toLowerCase()?.trim() || req.body.supplierState?.toLowerCase()?.trim();

      let isInterState = false;
      if (companyState && supplierState && companyState !== supplierState) {
        isInterState = true;
      }

      console.log(`TX: GST Logic - Company: ${companyState}, Supplier: ${supplierState}, Type: ${isInterState ? 'INTER-STATE (IGST)' : 'INTRA-STATE (CGST+SGST)'}`);

      // A. Debits (Purchases & Taxes)
      const postingRoles = [
        { role: 'METAL_PURCHASE', amount: totals.metal },
        { role: 'MAKING_CHARGE', amount: totals.making },
        { role: 'STONE_PURCHASE', amount: totals.stone }
      ];

      // Add split taxes
      if (totals.tax > 0) {
        if (isInterState) {
          postingRoles.push({ role: 'TAX_IGST_INPUT', amount: totals.tax });
        } else {
          const halfTax = parseFloat((totals.tax / 2).toFixed(2));
          postingRoles.push({ role: 'TAX_CGST_INPUT', amount: halfTax });
          postingRoles.push({ role: 'TAX_SGST_INPUT', amount: parseFloat((totals.tax - halfTax).toFixed(2)) }); // Handle odd cent by subtraction
        }
      }

      for (const r of postingRoles) {
        if (r.amount > 0) {
          try {
            const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', r.role);
            entries.push({ ledgerId: l.id, side: 'DEBIT', amount: parseFloat(r.amount) || 0, description: `Purchase: ${r.role}` });
          } catch (e) {
            // Fallback for Tax rules if specific ones are missing, try generic TAX_INPUT (Legacy support)
            if (r.role.includes('TAX')) {
              console.warn(`Missing rule for ${r.role}, trying TAX_INPUT fallback...`);
              const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_INPUT');
              entries.push({ ledgerId: l.id, side: 'DEBIT', amount: parseFloat(r.amount) || 0, description: `Purchase: ${r.role} (Fallback)` });
            } else {
              throw e;
            }
          }
        }
      }

      // Other Charges Posting
      if (req.body.otherChargeDetails && Array.isArray(req.body.otherChargeDetails)) {
        for (const charge of req.body.otherChargeDetails) {
          const amount = parseFloat(charge.amount || 0);
          const gst = parseFloat(charge.gstAmount || 0);

          if (amount > 0) {
            // Resolve Ledger: Use provided ledgerId or fallback to lookup
            let ledgerId = charge.ledgerId;
            if (!ledgerId) {
              // Try to find by name if not provided
              try {
                const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', charge.name.toUpperCase()); // Might fail, relies on Master
                ledgerId = l.id;
              } catch (e) {
                // Fallback to General Expense? Or log warning
                console.warn(`Could not resolve ledger for charge ${charge.name}`);
              }
            }

            if (ledgerId) {
              entries.push({ ledgerId, side: 'DEBIT', amount, description: `Charge: ${charge.name}` });
            }

            // GST on Charges (Input)
            if (gst > 0) {
              if (isInterState) {
                const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_IGST_INPUT');
                entries.push({ ledgerId: l.id, side: 'DEBIT', amount: gst, description: `IGST on ${charge.name}` });
              } else {
                const half = gst / 2;
                const lC = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_CGST_INPUT');
                const lS = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_SGST_INPUT');
                entries.push({ ledgerId: lC.id, side: 'DEBIT', amount: half, description: `CGST on ${charge.name}` });
                entries.push({ ledgerId: lS.id, side: 'DEBIT', amount: half, description: `SGST on ${charge.name}` });
              }
            }
          }
        }
      }

      // Round Off
      if (Math.abs(purchase.roundOffAmount) > 0) {
        const rl = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'ROUND_OFF');
        entries.push({ ledgerId: rl.id, side: purchase.roundOffAmount > 0 ? 'DEBIT' : 'CREDIT', amount: Math.abs(parseFloat(purchase.roundOffAmount)) || 0 });
      }

      // B. Credits (Supplier Account)
      const supplierLedger = await FinancePostingEngine.resolvePartyLedger(tx, supplier?.name || 'Walk-in Supplier', 'Sundry Creditors');
      entries.push({ ledgerId: supplierLedger.id, side: 'CREDIT', amount: parseFloat(grandTotal) || 0, description: `Purchase Invoice #${ref}` });

      // C. Post Main Voucher
      console.log('TX: Posting Main Purchase Voucher');
      const mainVoucher = await VoucherPostingService.postVoucher(tx, {
        type: 'PURCHASE', date: effectiveDate, reference: ref, branchId, userId: user.id
      }, entries);

      // D. Handle Payment (If not credit)
      if (purchase.paidAmount > 0) {
        console.log('TX: Posting Payment Voucher for Cash/Bank Purchase');
        const payRole = paymentMethod.toLowerCase().includes('bank') ? 'BANK' : 'CASH';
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

      console.log('TX COMMIT: Full Purchase Workflow Successful');
      return {
        ...purchase,
        voucherNumber: mainVoucher.voucherNumber
      };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('API EXCEPTION: Purchase Creation Failed -> ROLLBACK', error.message);
    res.status(500).json({ error: error.message });
  }
};

exports.getPurchases = async (req, res) => {
  const { branchId } = req.query;
  const user = req.user;

  try {
    const where = {};

    // If admin, allowing filtering by branch. If not, force user's branch.
    if (user.role === 'admin') {
      if (branchId) where.branchId = parseInt(branchId);
    } else {
      where.branchId = user.branchId;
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
      orderBy: { purchaseDate: 'desc' },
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
