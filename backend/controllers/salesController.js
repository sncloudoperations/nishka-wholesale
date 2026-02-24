const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');

// Create new sale
exports.createSale = async (req, res) => {
  const { customerId, items, paymentMethod, paidAmount, discount = 0, saleDate, salesmanId, terminalId, roundOffAmount } = req.body;
  const user = req.user;

  // 1. Branch Context
  let branchId = user?.role === 'admin' ? (req.body.branchId ? parseInt(req.body.branchId) : user?.branchId) : user?.branchId;
  if (!branchId) return res.status(403).json({ error: 'Unauthorized: No branch assigned.' });

  if (!items || items.length === 0) return res.status(400).json({ error: 'Sale must have at least one item' });

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Fetch System Settings
      const company = await tx.companyProfile.findFirst();
      const effectiveDate = saleDate ? new Date(saleDate) : (company?.billDate || new Date());

      // 2. Resolve Customer
      let customer = null;
      if (customerId) {
        customer = await tx.customer.findUnique({ where: { id: parseInt(customerId) } });
      }

      // 3. Process Items with Valuation Engine
      let totals = { metal: 0, making: 0, stone: 0, tax: 0, taxable: 0, pureWt: 0 };

      const saleItemsData = [];
      for (const item of items) {
        const row = JewelleryValuationEngine.calculateSaleRow({
          netWeight: item.netWeight || 0,
          purity: item.purity || item.touch || 0,
          metalRate: item.metalRate || 0,
          makingCharge: item.makingCharge || 0,
          makingChargeType: item.makingChargeType,
          stoneCharges: item.stoneCharges || 0,
          gstPercent: item.taxRate || item.taxPercent || 3
        });

        totals.metal += row.metalAmount;
        totals.making += row.makingAmount;
        totals.stone += parseFloat(item.stoneCharges || 0);
        totals.tax += row.gstAmount;
        totals.taxable += row.taxableAmount;
        totals.pureWt += row.pureWeight;

        saleItemsData.push({
          productId: parseInt(item.productId),
          quantity: parseInt(item.quantity) || 1,
          unitPrice: parseFloat(item.unitPrice) || 0,
          discountAmount: parseFloat(item.discountAmount || 0),
          total: row.grandTotal,
          taxAmount: row.gstAmount,
          taxRate: parseFloat(item.taxRate || 3) || 0,
          grossWeight: item.grossWeight || 0,
          netWeight: item.netWeight || 0,
          stoneWeight: item.stoneWeight || 0,
          purity: item.purity,
          makingCharge: item.makingCharge || 0,
          makingChargeType: item.makingChargeType,
          stoneCharges: item.stoneCharges || 0,
          metalRate: item.metalRate || 0,
          pureWeight: row.pureWeight
        });


        // Update Stock & Barcode Status
        if (item.product?.barcode) {
          // It's a barcoded item
          await tx.barcodeMaster.updateMany({
            where: {
              barcodeNo: item.product.barcode,
              // We might want to ensure it was locked by this user? 
              // user.id check might be too strict if admin overrides. 
              // Let's just assume if it's in the cart, it's valid to sell.
            },
            data: {
              isLocked: false,
              lockedById: null,
              lockedAt: null
            }
          });

          // Also decrease stock (already doing it below)
        }

        await tx.productStock.update({
          where: { branchId_productId: { branchId, productId: parseInt(item.productId) } },
          data: { quantity: { decrement: parseInt(item.quantity) } }
        });
      }

      const grandTotal = parseFloat((totals.taxable + totals.tax - parseFloat(discount) + (parseFloat(roundOffAmount) || 0)).toFixed(2));
      const finalPaid = parseFloat(paidAmount || 0);

      // 4. Create Sale Record
      const sale = await tx.sale.create({
        data: {
          invoiceNumber: `INV-${Date.now()}`,
          customerId: customer?.id,
          saleDate: effectiveDate,
          subTotal: totals.taxable,
          taxAmount: totals.tax,
          totalAmount: grandTotal,
          paidAmount: finalPaid,
          balanceAmount: grandTotal - finalPaid,
          roundOffAmount: parseFloat(roundOffAmount) || 0,
          paymentMethod: paymentMethod || 'Cash',
          branchId,
          salesmanId: salesmanId ? parseInt(salesmanId) : null,
          terminalId: terminalId ? parseInt(terminalId) : null,
          transactionTypeId: req.body.transactionTypeId ? parseInt(req.body.transactionTypeId) : null,
          otherChargeDetails: req.body.otherChargeDetails || [], // Store details
          items: { create: saleItemsData }
        },
        include: { customer: true, items: { include: { product: true } }, transactionType: true }
      });

      // 5. FINANCIAL POSTING
      try {
        const entries = [];
        const ref = sale.invoiceNumber;

        // Determine Transaction Type (Default 'SALES')
        const finType = sale.transactionType ? sale.transactionType.name.toUpperCase() : 'SALES';
        console.log(`Finance Posting for Type: ${finType}`);

        // A. Credits (Grouped by Category for Granular Posting)
        const categoryGroups = {};

        for (const item of sale.items) {
          const catId = item.product?.categoryId || null;
          if (!categoryGroups[catId]) {
            categoryGroups[catId] = { metal: 0, making: 0, stone: 0, tax: 0, categoryId: catId };
          }

          const row = JewelleryValuationEngine.calculateSaleRow({
            netWeight: Number(item.netWeight || 0),
            purity: Number(item.purity || item.product?.purity || 0),
            metalRate: Number(item.metalRate || 0),
            makingCharge: Number(item.makingCharge || 0),
            makingChargeType: item.makingChargeType,
            stoneCharges: Number(item.stoneCharges || 0),
            gstPercent: Number(item.taxRate || 3)
          });

          categoryGroups[catId].metal += parseFloat(row.metalAmount);
          categoryGroups[catId].making += parseFloat(row.makingAmount);
          categoryGroups[catId].stone += parseFloat(item.stoneCharges || 0);
          categoryGroups[catId].tax += parseFloat(row.gstAmount);
        }

        for (const catId in categoryGroups) {
          const catTotals = categoryGroups[catId];
          const postingRoles = [
            { role: 'METAL_SALES', amount: catTotals.metal },
            { role: 'MAKING_COLLECTED', amount: catTotals.making },
            { role: 'STONE_SALES', amount: catTotals.stone },
            { role: 'TAX_OUTPUT', amount: catTotals.tax }
          ];

          for (const r of postingRoles) {
            if (r.amount > 0) {
              try {
                // Try specific mapping for this category
                const l = await FinancePostingEngine.resolveLedger(tx, finType, r.role, catTotals.categoryId);
                entries.push({
                  ledgerId: l.id,
                  side: 'CREDIT',
                  amount: r.amount,
                  description: `Sales: ${r.role}${catTotals.categoryId ? ` (Cat: ${catTotals.categoryId})` : ''}`
                });
              } catch (e) {
                // Fallback logic if category-specific or role-specific fails
                try {
                  const fallbackRole = (r.role === 'STONE_SALES') ? 'METAL_SALES' : r.role;
                  const lFallback = await FinancePostingEngine.resolveLedger(tx, 'SALES', fallbackRole);
                  entries.push({
                    ledgerId: lFallback.id,
                    side: 'CREDIT',
                    amount: r.amount,
                    description: `Sales: ${r.role} (Fallback)`
                  });
                } catch (fallbackErr) {
                  console.warn(`[Finance Warning] Posting failed for ${r.role} in category ${catId}: ${fallbackErr.message}`);
                  throw fallbackErr;
                }
              }
            }
          }
        }

        // Other Charges Posting (Credit Component)
        if (req.body.otherChargeDetails && Array.isArray(req.body.otherChargeDetails)) {
          for (const charge of req.body.otherChargeDetails) {
            const amount = parseFloat(charge.amount || 0);
            const gst = parseFloat(charge.gstAmount || 0);

            if (amount > 0) {
              let ledgerId = charge.ledgerId;
              if (!ledgerId) {
                try {
                  // Logic to find ledger if not passed directly? 
                  // Note: Frontend should pass ledgerId from master ideally.
                  // If not, we might need a lookup or fallback.
                } catch (e) {
                  console.warn(`No ledger for charge ${charge.name}`);
                }
              }

              if (ledgerId) {
                entries.push({ ledgerId, side: 'CREDIT', amount, description: `Charge: ${charge.name}` });
              }

              // GST Output on Charges
              if (gst > 0) {
                // We rely on standard TAX_OUTPUT logic? 
                // Actually, total tax from frontend usually includes tax on charges.
                // But here we are breaking it down? 
                // Wait - if 'totals.tax' ALREADY includes tax on items, 
                // does it include tax on other charges? 
                // Valid Point: In Sale, 'totals.tax' comes from items.
                // Other charges tax is EXTRA.
                // So we MUST post this Output Tax.

                // Check if transaction type implies Inter-state
                const isInterState = finType.includes('INTERSTATE');

                if (isInterState) {
                  const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'TAX_IGST_OUTPUT');
                  entries.push({ ledgerId: l.id, side: 'CREDIT', amount: gst, description: `IGST on ${charge.name}` });
                } else {
                  const half = gst / 2;
                  const lC = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'TAX_CGST_OUTPUT');
                  const lS = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'TAX_SGST_OUTPUT');
                  entries.push({ ledgerId: lC.id, side: 'CREDIT', amount: half, description: `CGST on ${charge.name}` });
                  entries.push({ ledgerId: lS.id, side: 'CREDIT', amount: half, description: `SGST on ${charge.name}` });
                }
              }
            }
          }
        }

        // Round Off
        if (Math.abs(sale.roundOffAmount) > 0) {
          try {
            const rl = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'ROUND_OFF');
            entries.push({ ledgerId: rl.id, side: sale.roundOffAmount > 0 ? 'CREDIT' : 'DEBIT', amount: Math.abs(sale.roundOffAmount) });
          } catch (err) {
            console.warn("Skipping Round Off posting: " + err.message);
          }
        }

        // B. Debits (Customer Account)
        console.log("Resolving Customer Ledger...");
        const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer?.name || 'Walk-in Customer', 'Sundry Debtors');
        entries.push({ ledgerId: customerLedger.id, side: 'DEBIT', amount: grandTotal, description: `Sales Invoice #${ref}` });

        // C. Post Main Voucher
        console.log("Posting Main Voucher...");
        await VoucherPostingService.postVoucher(tx, {
          type: 'SALES', date: effectiveDate, reference: ref, branchId, userId: user.id
        }, entries);

        // D. Handle Receipt (If paid)
        if (finalPaid > 0) {
          console.log("Handling Receipt...");
          // Improve Payment Method Mapping
          const pMethod = (paymentMethod || 'Cash').toLowerCase();
          let payRole = 'CASH';
          if (pMethod.includes('bank') || pMethod.includes('card') || pMethod.includes('upi') || pMethod.includes('transfer')) {
            payRole = 'BANK';
          }

          console.log(`Payment Method: ${paymentMethod}, Role: ${payRole}`);

          let assetLedger;
          try {
            assetLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', payRole);
          } catch (err) {
            // Fallback to ensuring a ledger exists
            const ledgerName = payRole === 'CASH' ? 'Cash' : (paymentMethod + ' Account');
            const groupName = payRole === 'CASH' ? 'Cash-in-Hand' : 'Bank Accounts';
            console.log(`Fallback: Creating/Finding Ledger ${ledgerName} in ${groupName}`);
            assetLedger = await FinancePostingEngine.resolvePartyLedger(tx, ledgerName, groupName);
          }

          await VoucherPostingService.postVoucher(tx, {
            type: 'RECEIPT', date: effectiveDate, reference: ref, branchId, userId: user.id
          }, [
            { ledgerId: assetLedger.id, side: 'DEBIT', amount: finalPaid, description: `Receipt for #${ref}` },
            { ledgerId: customerLedger.id, side: 'CREDIT', amount: finalPaid, description: `Payment from Customer` }
          ]);
        }
      } catch (finError) {
        console.error("Finance Posting Failed:", finError);
        // throw finError; // Don't throw to allow sale creation? No, strictly ensure finance.
        throw new Error(`Finance Error: ${finError.message}`);
      }

      return sale;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Sales Creation Failed:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getAllSales = async (req, res) => {
  const { startDate, endDate, terminalId } = req.query;
  let branchId = req.query.branchId;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin') {
    branchId = req.user.branchId;
  }

  try {
    const where = {};
    if (branchId && branchId !== 'undefined' && branchId !== 'null') {
      where.branchId = parseInt(branchId);
    }
    if (terminalId) where.terminalId = parseInt(terminalId);
    if (startDate && endDate) {
      where.saleDate = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    }

    const sales = await prisma.sale.findMany({
      where,
      include: {
        customer: true,
        items: { include: { product: true } },
        salesman: { select: { name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Fetch and map Voucher Numbers if those sales are posted
    const invoiceNumbers = sales.map(s => s.invoiceNumber).filter(Boolean);
    const vouchers = await prisma.voucher.findMany({
      where: {
        voucherType: 'SALES',
        reference: { in: invoiceNumbers }
      },
      select: { id: true, voucherNumber: true, reference: true }
    });

    const salesWithVouchers = sales.map(s => {
      const v = vouchers.find(v => v.reference === s.invoiceNumber);
      return {
        ...s,
        voucherNumber: v ? v.voucherNumber : null,
        voucherId: v ? v.id : null
      };
    });

    res.json(salesWithVouchers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Cancel Sale (Invoice)
exports.cancelSale = async (req, res) => {
  const { id } = req.params;
  const { cancelledBy, cancelReason } = req.body;

  try {
    const sale = await prisma.sale.findUnique({
      where: { id: parseInt(id) },
      include: { items: true }
    });

    if (!sale) return res.status(404).json({ message: 'Sale not found' });
    if (sale.status === 'cancelled') return res.status(400).json({ message: 'Sale is already cancelled' });

    await prisma.$transaction(async (tx) => {
      // 1. Update Sale Status and metadata
      await tx.sale.update({
        where: { id: parseInt(id) },
        data: {
          status: 'cancelled',
          balanceAmount: 0,
          cancelledAt: new Date(),
          cancelledBy: cancelledBy || 'Unknown Admin',
          cancelReason: cancelReason || 'No reason provided'
        }
      });

      // 2. Restock Items in Branch
      for (const item of sale.items) {
        await tx.productStock.update({
          where: {
            branchId_productId: {
              branchId: sale.branchId,
              productId: item.productId
            }
          },
          data: { quantity: { increment: item.quantity } }
        });
      }

      // 3. Remove associated Receipts from Accounts
      await tx.payment.deleteMany({
        where: { saleId: parseInt(id) }
      });

      // --- ACCOUNTING INTEGRATION ---
      // Cancel associated Vouchers (Sales & Receipts)
      await tx.voucher.updateMany({
        where: { reference: sale.invoiceNumber },
        data: { status: 'CANCELLED' }
      });
    });

    res.json({ message: 'Invoice cancelled and stock restored successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
