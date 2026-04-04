const prisma = require('./prismaClient');
const { evaluateFormula } = require('./accountingUtils');

/**
 * Ensure a ledger exists for a given name and group.
 * @param {Object} tx - Prisma transaction client (optional) or prisma instance
 * @param {string} name - Ledger name (e.g., "Customer Name")
 * @param {string} groupName - Account Group name (e.g., "Sundry Debtors")
 * @returns {Promise<Object>} - The Ledger object
 */
async function ensureLedger(tx, name, groupName, cache = null) {
  const client = tx || prisma;
  
  if (cache && cache[name]) return cache[name];
  const group = await client.accountGroup.findFirst({
    where: { name: groupName }
  });

  if (!group) {
    throw new Error(`Accounting Group '${groupName}' not found. Please run seed script.`);
  }

  // 2. Find or Create Ledger
  // Note: Ledger names must be unique.
  const ledger = await client.ledger.upsert({
    where: { name: name },
    update: {}, // No update if exists
    create: {
      name: name,
      groupId: group.id,
      balanceType: group.groupType === 'ASSETS' || group.groupType === 'EXPENSES' ? 'DEBIT' : 'CREDIT',
      openingBalance: 0,
      description: `Auto-created for ${name}`
    }
  });

  if (cache) cache[name] = ledger;

  return ledger;
}

/**
 * Create a specialized Voucher (Sales, Receipt, etc.) with Journal Entries
 * @param {Object} tx - Prisma Transaction Client
 * @param {Object} params - { type: 'SALES'|'RECEIPT', date: Date, amount: Float, narration: string, reference: string, createdBy: Int }
 * @param {Array} entries - Array of { ledgerId: Int, type: 'DEBIT'|'CREDIT', amount: Float }
 */
async function postVoucher(tx, params, entries) {
  const { type, date, amount, narration, reference, createdBy } = params;

  // Generate Voucher Number (Simple timestamp/random based for now to avoid concurrency issues in helper, 
  // or re-use the logic from accountingController if extracted. 
  // Let's use a simpler unique string here or copying logic.)

  // Quick Voucher Number Logic
  const prefix = type.substring(0, 3).toUpperCase();
  const timestamp = Date.now().toString().slice(-8); // Short timestamp
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  const voucherNumber = `${prefix}-${timestamp}-${random}`;

  // Validate Totals
  const totalDebit = entries
    .filter(e => e.type === 'DEBIT')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalCredit = entries
    .filter(e => e.type === 'CREDIT')
    .reduce((sum, e) => sum + e.amount, 0);

  // Allow small floating point diff
  if (Math.abs(totalDebit - totalCredit) > 0.1) {
    throw new Error(`Accounting Error: Dr (${totalDebit}) != Cr (${totalCredit}) in ${type}`);
  }

  const voucher = await tx.voucher.create({
    data: {
      voucherNumber,
      voucherType: type,
      date: date || new Date(),
      totalAmount: parseFloat(amount),
      narration,
      reference,
      status: 'POSTED',
      createdBy: createdBy || 1, // Default admin if null
      entries: {
        create: entries.map(e => ({
          debitLedgerId: e.type === 'DEBIT' ? e.ledgerId : null,
          creditLedgerId: e.type === 'CREDIT' ? e.ledgerId : null,
          amount: parseFloat(e.amount),
          description: narration
        }))
      }
    }
  });

  return voucher;
}

/**
 * Get configured ledger ID for a specific transaction role.
 * Falls back to hardcoded defaults if not configured in TransactionPosting.
 * @param {Object} tx - Prisma Transaction Client
 * @param {string} transactionType - e.g. 'SALES'
 * @param {string} role - e.g. 'MAIN_ACCOUNT'
 * @param {string} defaultLedgerName - Fallback name
 * @param {string} defaultGroupName - Fallback group
 * @returns {Promise<Object>} - Ledger object
 */
async function getLedgerByRole(tx, transactionType, role, defaultLedgerName, defaultGroupName, cache = null) {
  const client = tx || prisma;
  const cacheKey = `${transactionType}_${role}`;
  if (cache && cache[cacheKey]) return cache[cacheKey];
  const setup = await client.transactionPosting.findFirst({
    where: {
      transactionType,
      role,
      categoryId: null
    },
    include: { ledger: true }
  });

  if (setup && setup.ledger) {
    // Return setup with ledger attached
    return {
      id: setup.ledger.id,
      name: setup.ledger.name,
      ledger: setup.ledger,
      targetTable: setup.targetTable,
      postingMethod: setup.postingMethod,
      amountField: setup.amountField,
      customFormula: setup.customFormula
    };
  }

  // Fallback to ensuring the default ledger exists
  const ledger = await ensureLedger(tx, defaultLedgerName, defaultGroupName, cache);
  const result = {
    id: ledger.id,
    name: ledger.name,
    ledger: ledger,
    postingMethod: 'SUM',
    amountField: null,
    customFormula: null
  };
  
  if (cache) {
    cache[cacheKey] = result;
    if (setup && setup.ledger) cache[`${transactionType}_${role}`] = result; // Just for consistency
  }
  
  return result;
}

// evaluateFormula moved to accountingUtils.js to break circular dependency

const { postTransaction } = require('../services/dynamicPostingService');

/**
 * Centralized logic for Sale posting with Category splits and GST breakdown.
 */
/**
 * Centralized logic for Sale posting with Category splits and GST breakdown.
 */
async function processSalePosting(tx, sale, userId, payments = null) {
  const FinancePostingEngine = require('./financePostingEngine');
  const VoucherPostingService = require('../services/voucherPostingService');

  const { invoiceNumber, saleDate, branchId, customer, items, totalAmount, roundOffAmount, paymentMethod, paidAmount } = sale;
  const effectiveDate = saleDate ? new Date(saleDate) : new Date();

  console.log(`[Finance] Refining Posting for Sale: ${invoiceNumber}`);

  try {
    const entries = [];

    // 1. Group items by Category and calculate granular totals
    const categoryGroups = {};
    const gstGroups = {}; // { "3.00": { tax: 0 }, "18.00": { tax: 0 } }
    let advanceRedemptions = 0;

    console.log(`[Finance] Processing ${items.length} items for #${invoiceNumber}`);

    for (const item of items) {
      const prodName = (item.product?.name || item.name || '').toUpperCase();
      const productTouch = (item.productTouch || '').toString().toUpperCase();

      // Detect Advance Redemption Line Item
      if (prodName === 'ADVANCE' || productTouch === 'ADVANCE' || prodName.includes('ADVANCE REDEMPTION')) {
        const val = Math.abs(parseFloat(item.total || item.grandTotal || 0));
        console.log(`[Finance] Detected Advance Item: ${prodName}, Amount: ${val}`);
        advanceRedemptions += val;
        continue;
      }

      const catId = item.product?.categoryId || 1;
      if (!categoryGroups[catId]) {
        categoryGroups[catId] = { metal: 0, making: 0, stone: 0, tax: 0, taxable: 0, categoryId: catId, grossWeight: 0, netWeight: 0, pureWeight: 0, stoneWeight: 0 };
      }

      // USE PRE-CALCULATED TOTALS to ensure accounting balances exactly
      const total = parseFloat(item.total || 0);
      let making = parseFloat(item.makingCharge || item.makingCharges || 0);
      let stone = parseFloat(item.stoneCharges || item.stoneValue || 0);
      const tax = parseFloat(item.taxAmount || 0);

      const grossWeight = parseFloat(item.grossWeight || 0);
      const netWeight = parseFloat(item.netWeight || 0);
      const pureWeight = parseFloat(item.pureWeight || 0);
      const stoneWeight = parseFloat(item.stoneWeight || 0);

      console.log(`[Finance] Item: ${prodName}, Total: ${total}, Tax: ${tax}, Wt: ${pureWeight}`);

      // CRITICAL: For MRP items, making charge can be negative if (Rate * Wt) > MRP.
      // We must cap Making and Stone at [0, Total] and let Metal be the remainder.
      // This ensures (Metal + Making + Stone) ALWAYS equals Total (before tax).

      // Ensure Stone and Making are not negative and don't exceed total
      stone = Math.max(0, Math.min(stone, total));
      making = Math.max(0, Math.min(making, total - stone));

      // Metal is the remainder to ensure (Metal + Making + Stone) === Total
      const metal = parseFloat((total - making - stone).toFixed(2));
      const rate = (parseFloat(item.taxRate || 0) || 0).toFixed(2);

      categoryGroups[catId].metal += metal;
      categoryGroups[catId].making += making;
      categoryGroups[catId].stone += stone;
      categoryGroups[catId].tax += tax;
      categoryGroups[catId].grossWeight += grossWeight;
      categoryGroups[catId].netWeight += netWeight;
      categoryGroups[catId].pureWeight += pureWeight;
      categoryGroups[catId].stoneWeight += stoneWeight;

      if (!gstGroups[rate]) gstGroups[rate] = { tax: 0 };
      gstGroups[rate].tax += tax;
    }

    // 1.1 Calculate Transaction Totals for Weights
    const totalWeights = Object.values(categoryGroups).reduce((acc, g) => {
        acc.gross += g.grossWeight;
        acc.net += g.netWeight;
        acc.pure += g.pureWeight;
        acc.stone += g.stoneWeight;
        return acc;
    }, { gross: 0, net: 0, pure: 0, stone: 0 });

    // 2. Identify Hallmarking in Other Charges
    if (sale.otherChargeDetails && Array.isArray(sale.otherChargeDetails)) {
      for (const charge of sale.otherChargeDetails) {
        const amtRaw = parseFloat(charge.amount || charge.total || 0);
        const amt = Math.abs(amtRaw);
        const tax = parseFloat(charge.gstAmount || charge.gst || 0);
        const rate = (parseFloat(charge.gstPercent || 0) || 0).toFixed(2);

        // Detect Redemption in Other Charges
        const chargeName = (charge.name || '').toUpperCase();
        if (charge.isRedemption || charge.voucherType === 'ADVANCE' || chargeName.includes('REDEMPTION') || chargeName.includes('ADVANCE')) {
           console.log(`[Finance] Detected Redemption in Other Charges: ${charge.name}, Amount: ${amt}`);
           advanceRedemptions += amt;
           continue;
        }

        if (tax > 0) {
          if (!gstGroups[rate]) gstGroups[rate] = { tax: 0 };
          gstGroups[rate].tax += tax;
        }

        if (amtRaw > 0) {
          // Detect Hallmarking
          const isHallmarking = chargeName.includes('HALLMARK') || chargeName.includes('HUID');
          const role = isHallmarking ? 'HALLMARKING_INCOME' : (charge.role || 'OTHER_CHARGES');

          const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', role, charge.categoryId).catch(() =>
            FinancePostingEngine.resolveLedger(tx, 'SALES', 'OTHER_CHARGES')
          ).catch(() => charge.ledgerId ? { id: charge.ledgerId } : null);

          if (l && l.id) {
            entries.push({ ledgerId: l.id, side: 'CREDIT', amount: amtRaw, description: `Charge: ${charge.name}` });
          }
        }
      }
    }

    // 3. Determine Interstate Logic
    const company = await tx.companyProfile.findFirst();
    const isInterState = await FinancePostingEngine.isInterState(tx, company?.state, customer?.state);

    // 4. Credits (Sales Revenue Split by Roles & Categories)
    for (const catId in categoryGroups) {
      const g = categoryGroups[catId];
      const roles = [
        { role: 'METAL_SALES', amount: g.metal },
        { role: 'MAKING_COLLECTED', amount: g.making },
        { role: 'STONE_SALES', amount: g.stone }
      ];

      for (const r of roles) {
        if (parseFloat(r.amount.toFixed(2)) > 0) {
          const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', r.role, parseInt(catId));
          const weightData = (r.role === 'METAL_SALES') ? {
            grossWeight: g.grossWeight,
            netWeight: g.netWeight,
            pureWeight: g.pureWeight,
            stoneWeight: g.stoneWeight
          } : {};

          entries.push({ 
            ledgerId: l.id, 
            side: 'CREDIT', 
            amount: parseFloat(r.amount.toFixed(2)), 
            description: `${r.role} - Cat ${catId}`,
            ...weightData
          });
        }
      }
    }

    // 4.1 Credits (GST Split-up by specific components)
    for (const rateStr in gstGroups) {
      const g = gstGroups[rateStr];
      const rate = parseFloat(rateStr);
      if (parseFloat(g.tax.toFixed(2)) > 0) {
        if (isInterState) {
          const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'TAX_IGST_OUTPUT');
          entries.push({ ledgerId: l.id, side: 'CREDIT', amount: parseFloat(g.tax.toFixed(2)), description: `IGST ${rate}% Output` });
        } else {
          const halfRate = (rate / 2).toFixed(2).replace(/\.00$/, '');
          const halfTax = parseFloat((g.tax / 2).toFixed(2));
          const otherHalfTax = parseFloat((g.tax - halfTax).toFixed(2));

          const lC = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'TAX_CGST_OUTPUT');
          const lS = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'TAX_SGST_OUTPUT');

          entries.push({ ledgerId: lC.id, side: 'CREDIT', amount: halfTax, description: `CGST ${halfRate}% Output` });
          entries.push({ ledgerId: lS.id, side: 'CREDIT', amount: otherHalfTax, description: `SGST ${halfRate}% Output` });
        }
      }
    }

    // 4.2 Debits (Advance Redemptions from Line Items)
    if (advanceRedemptions > 0) {
      console.log(`[Finance] Total Advance Redemptions to Debit: ${advanceRedemptions}`);
      const l = await FinancePostingEngine.resolveLedger(tx, 'CUSTOMER_ADVANCE', 'ADVANCE_LIABILITY').catch(() =>
        FinancePostingEngine.resolvePartyLedger(tx, 'Customer Advances', 'Current Liabilities')
      );
      entries.push({ 
        ledgerId: l.id, 
        side: 'DEBIT', 
        amount: parseFloat(advanceRedemptions.toFixed(2)), 
        description: `Advance Settled in Sale (#${invoiceNumber})` 
      });
    }

    const totalDr = parseFloat(entries.filter(e => e.side === 'DEBIT').reduce((s, e) => s + e.amount, 0).toFixed(2));
    const totalCr = parseFloat(entries.filter(e => e.side === 'CREDIT').reduce((s, e) => s + e.amount, 0).toFixed(2));
    
    console.log(`[Finance] VOUCHER BREAKDOWN for #${invoiceNumber}:`);
    console.log(`[Finance]   Debits : ₹${totalDr}`);
    console.log(`[Finance]   Credits: ₹${totalCr}`);
    console.log(`[Finance]   Diff   : ₹${(totalDr - totalCr).toFixed(2)}`);
    
    if (Math.abs(totalDr - totalCr) > 0.02) {
      console.error(`[Finance] ALERT: Unbalanced Voucher generated for #${invoiceNumber}! Diff: ${totalDr - totalCr}`);
    }

    // 5. Round Off (Credit/Debit)
    if (Math.abs(parseFloat(roundOffAmount)) > 0.001) {
      const rl = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'ROUND_OFF');
      entries.push({
        ledgerId: rl.id,
        side: roundOffAmount > 0 ? 'CREDIT' : 'DEBIT',
        amount: Math.abs(parseFloat(roundOffAmount)),
        description: 'Round Off'
      });
    }

    // 5.1 Discount Allowed (Debit)
    if (Math.abs(parseFloat(sale.discountAmount || 0)) > 0.001) {
      try {
        const dl = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'DISCOUNT_ALLOWED');
        entries.push({
          ledgerId: dl.id,
          side: 'DEBIT',
          amount: Math.abs(parseFloat(sale.discountAmount)),
          description: `Discount Allowed (#${invoiceNumber})`
        });
      } catch (err) {
        console.warn("[Finance] Discount Allowed ledger not mapped, skipping separate entry. Posting may fail if unbalanced.");
        // If not mapped, we might need a fallback or it will fail at postVoucher due to balance
      }
    }

    // 6. Debit (Asset or Customer Ledger) - Balances the entire invoice
    const isCreditSale = (paymentMethod || '').toUpperCase() === 'CREDIT';
    const totalToDebit = parseFloat(parseFloat(totalAmount).toFixed(2));

    if (!isCreditSale) {
      // NON-CREDIT: Debit the asset accounts directly in the Sales voucher
      if (payments && Array.isArray(payments) && payments.length > 0) {
        let paymentTotal = 0;
        for (const p of payments) {
          const amt = parseFloat(p.amount || 0);
          if (amt <= 0 && p.mode !== 'CONVERT_TO_ADVANCE') continue;
          paymentTotal += amt;

          const modeRaw = (p.mode || 'CASH').toUpperCase();
          const mode = modeRaw.toLowerCase();

          if (modeRaw === 'ADVANCE') {
            const l = await FinancePostingEngine.resolveLedger(tx, 'CUSTOMER_ADVANCE', 'ADVANCE_LIABILITY').catch(() =>
                FinancePostingEngine.resolvePartyLedger(tx, 'Customer Advances', 'Current Liabilities')
            );
            entries.push({ ledgerId: l.id, side: 'DEBIT', amount: amt, description: `Advance Redeemed (#${invoiceNumber})` });
            continue;
          }

          if (modeRaw === 'SCHEME') {
            const l = await FinancePostingEngine.resolveLedger(tx, 'SCHEME_REGISTRATION', 'SCHEME_LIABILITY').catch(() =>
                FinancePostingEngine.resolvePartyLedger(tx, 'Scheme Deposits', 'Current Liabilities')
            );
            entries.push({ ledgerId: l.id, side: 'DEBIT', amount: amt, description: `Scheme Redeemed (#${invoiceNumber})` });
            continue;
          }

          let role = 'CASH';
          let defaultLedger = 'Cash';
          let defaultGroup = 'Cash-in-Hand';

          if (mode.includes('bank') || mode.includes('card') || mode.includes('upi') || mode.includes('online')) {
            role = 'BANK';
            defaultLedger = p.bankName || 'Bank Account';
            defaultGroup = 'Bank Accounts';
          }

          const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', role).catch(() =>
            FinancePostingEngine.resolvePartyLedger(tx, defaultLedger, defaultGroup)
          );

          if (p.mode === 'CONVERT_TO_ADVANCE') {
            // Negative payment means we are taking change and converting to advance
            // This acts as a Credit to Advance Liability, balancing the excess Cash Debit
            const advanceLedger = await FinancePostingEngine.resolveLedger(tx, 'CUSTOMER_ADVANCE', 'ADVANCE_LIABILITY').catch(() =>
              FinancePostingEngine.resolvePartyLedger(tx, 'Customer Advances', 'Current Liabilities')
            );
            entries.push({ ledgerId: advanceLedger.id, side: 'CREDIT', amount: Math.abs(amt), description: `Balance converted to Advance (#${invoiceNumber})` });
          } else {
            // Attach weights to the primary payment entry if it equals the total, or handle proportionally?
            // Usually, attaching to the first asset entry is a safe bet for weight accountability in reports if needed.
            // Or only attach weights if it's the master Customer entry (handled below for remaining balance).
            entries.push({ 
                ledgerId: assetLedger.id, 
                side: 'DEBIT', 
                amount: amt, 
                description: `Payment via ${p.mode}`,
                // If this is the only payment, attach all weights
                ...(payments.length === 1 ? {
                    grossWeight: totalWeights.gross,
                    netWeight: totalWeights.net,
                    pureWeight: totalWeights.pure,
                    stoneWeight: totalWeights.stone
                } : {})
            });
          }
        }

        // If payments don't cover the full amount, the rest goes to customer? 
        // Given the requirement "If Credit Payment then only post to Customer", 
        // we'll post any remaining balance to Customer ledger if it exists.
        if (parseFloat((totalToDebit - paymentTotal).toFixed(2)) > 0) {
          const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer?.name || 'Walk-in Customer', 'Sundry Debtors');
          entries.push({
            ledgerId: customerLedger.id,
            side: 'DEBIT',
            amount: parseFloat((totalToDebit - paymentTotal).toFixed(2)),
            description: `Balance on Credit (#${invoiceNumber})`,
            // If we have a remaining balance, we attach the weights here too (or a copy of them) 
            // so they appear in the customer's weight-aware ledger.
            grossWeight: totalWeights.gross,
            netWeight: totalWeights.net,
            pureWeight: totalWeights.pure,
            stoneWeight: totalWeights.stone
          });
        }
      } else {
        // Single payment mode fallback
        const mode = (paymentMethod || 'Cash').toLowerCase();
        let role = mode.includes('bank') || mode.includes('card') || mode.includes('upi') ? 'BANK' : 'CASH';

        const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', role).catch(() =>
          FinancePostingEngine.resolvePartyLedger(tx, role === 'BANK' ? 'Bank Account' : 'Cash', role === 'BANK' ? 'Bank Accounts' : 'Cash-in-Hand')
        );

        entries.push({ 
            ledgerId: assetLedger.id, 
            side: 'DEBIT', 
            amount: totalToDebit, 
            description: `Payment via ${paymentMethod}`,
            grossWeight: totalWeights.gross,
            netWeight: totalWeights.net,
            pureWeight: totalWeights.pure,
            stoneWeight: totalWeights.stone
        });
      }
    } else {
      // CREDIT SALE: Debit the Customer Ledger directly
      const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer?.name || 'Walk-in Customer', 'Sundry Debtors');
      entries.push({ 
        ledgerId: customerLedger.id, 
        side: 'DEBIT', 
        amount: totalToDebit, 
        description: `Sales Invoice #${invoiceNumber}`,
        grossWeight: totalWeights.gross,
        netWeight: totalWeights.net,
        pureWeight: totalWeights.pure,
        stoneWeight: totalWeights.stone
      });
    }

    // 7. Post Main Sale Voucher
    await VoucherPostingService.postVoucher(tx, {
      type: 'SALES', date: effectiveDate, reference: invoiceNumber, branchId, userId,
      narration: `Sales Invoice #${invoiceNumber} to ${customer?.name || 'Walk-in'}`
    }, entries);

    // 8. Handle Payment Split-up (Receipts) - ONLY for CREDIT sales with partial payments
    // (For non-credit sales, we already debited the assets in the primary SALES voucher above)
    if (isCreditSale) {
      const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer?.name || 'Walk-in Customer', 'Sundry Debtors');

      if (payments && Array.isArray(payments) && payments.length > 0) {
        for (const p of payments) {
          const amt = parseFloat(p.amount || 0);
          if ((amt <= 0 && p.mode !== 'CONVERT_TO_ADVANCE') || (p.mode || '').toUpperCase() === 'CREDIT') continue;

          let role = 'CASH';
          let defaultLedger = 'Cash';
          let defaultGroup = 'Cash-in-Hand';

          const mode = (p.mode || 'CASH').toLowerCase();
          if (mode.includes('bank') || mode.includes('card') || mode.includes('upi') || mode.includes('online')) {
            role = 'BANK';
            defaultLedger = p.bankName || 'Bank Account';
            defaultGroup = 'Bank Accounts';
          }

          const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', role).catch(() =>
            FinancePostingEngine.resolvePartyLedger(tx, defaultLedger, defaultGroup)
          );

          await VoucherPostingService.postVoucher(tx, {
            type: 'RECEIPT', date: effectiveDate, reference: invoiceNumber, branchId, userId,
            narration: `Receipt via ${p.mode} for #${invoiceNumber}`
          }, [
            { ledgerId: assetLedger.id, side: 'DEBIT', amount: amt, description: `Payment via ${p.mode}` },
            { ledgerId: customerLedger.id, side: 'CREDIT', amount: amt, description: `Settlement of INV #${invoiceNumber}` }
          ]);
        }
      } else if (parseFloat(paidAmount) > 0) {
        const pAmt = parseFloat(paidAmount);
        const mode = (paymentMethod || 'Cash').toLowerCase();
        let role = mode.includes('bank') || mode.includes('card') || mode.includes('upi') ? 'BANK' : 'CASH';

        const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', role).catch(() =>
          FinancePostingEngine.resolvePartyLedger(tx, role === 'BANK' ? 'Bank Account' : 'Cash', role === 'BANK' ? 'Bank Accounts' : 'Cash-in-Hand')
        );

        await VoucherPostingService.postVoucher(tx, {
          type: 'RECEIPT', date: effectiveDate, reference: invoiceNumber, branchId, userId,
          narration: `Receipt for #${invoiceNumber}`
        }, [
          { ledgerId: assetLedger.id, side: 'DEBIT', amount: pAmt, description: `Payment via ${paymentMethod}` },
          { ledgerId: customerLedger.id, side: 'CREDIT', amount: pAmt, description: `Settlement of INV #${invoiceNumber}` }
        ]);
      }
    }

  } catch (error) {
    console.error(`[Finance Error] Sales Posting Failed for ${invoiceNumber}:`, error.message);
    throw error;
  }
}

/**
 * Centralized logic for Purchase posting.
 */
async function processPurchasePosting(tx, purchase, userId, cache = null) {
  const localCache = cache || {};
  const reference = purchase.invoiceNumber || `PUR-${purchase.id}`;
  
  // 1. Dynamic Posting based on setup (Purchase, Taxes, Round Off, Supplier)
  const voucher = await postTransaction(tx, 'PURCHASE', purchase, userId, reference, `Purchase Bill #${reference}`, localCache);

  if (!voucher) {
    throw new Error(`Accounting Posting failed for Purchase #${reference}. Please verify Transaction Posting Rules for 'PURCHASE'.`);
  }

  // 2. Handle Payment if paid (immediate cash/bank purchase)
  if (parseFloat(purchase.paidAmount) > 0) {
    const payMethod = purchase.paymentMethod || 'Cash';
    let role = 'CASH';
    let defaultLedger = 'Cash';
    let defaultGroup = 'Cash-in-Hand';

    if (payMethod.toLowerCase().includes('online') || payMethod.toLowerCase().includes('bank') || payMethod.toLowerCase().includes('card')) {
      role = 'BANK';
      defaultLedger = 'Bank Account';
      defaultGroup = 'Bank Accounts';
    }

    const assetLedger = await getLedgerByRole(tx, 'PAYMENT', role, defaultLedger, defaultGroup, localCache);

    // The credit goes out of the asset (Cash/Bank), and the debit goes to the Supplier (balancing the purchase credit)
    const supplierLedger = await ensureLedger(tx, purchase.supplier ? purchase.supplier.name : 'Unknown Supplier', 'Sundry Creditors', localCache);

    await postVoucher(tx, {
      type: 'PAYMENT',
      date: purchase.purchaseDate ? new Date(purchase.purchaseDate) : new Date(),
      amount: parseFloat(purchase.paidAmount),
      narration: `Payment for Purchase #${reference}`,
      reference: reference,
      createdBy: userId
    }, [
      { ledgerId: supplierLedger.id, type: 'DEBIT', amount: parseFloat(purchase.paidAmount) },
      { ledgerId: assetLedger.id, type: 'CREDIT', amount: parseFloat(purchase.paidAmount) }
    ]);
  }

  return voucher;
}

/**
 * Centralized logic for Retail Purchase posting.
 */
async function processRetailPurchasePosting(tx, purchase, userId, cache = null) {
  const FinancePostingEngine = require('./financePostingEngine');
  const VoucherPostingService = require('../services/voucherPostingService');

  const reference = purchase.invoiceNumber || `RETP-${purchase.id}`;
  const effectiveDate = purchase.purchaseDate ? new Date(purchase.purchaseDate) : new Date();
  const { branchId, supplier, items, totalAmount, roundOffAmount, paymentMethod, paidAmount } = purchase;

  console.log(`[Finance] Refining Posting for Retail Purchase: ${reference}`);

  try {
    const entries = [];

    // Fetch Purchase Type to check weight ledger toggle
    const purchaseType = purchase.purchaseTypeId ? await tx.purchaseType.findUnique({
        where: { id: purchase.purchaseTypeId }
    }) : null;
    const isWeightTx = purchaseType?.weightTransaction || false;
    
    console.log(`[Finance Debug] Purchase Type: ${purchaseType?.name || 'None'}, Weight Transaction Enabled: ${isWeightTx}`);
    console.log(`[Finance Debug] Weights to Post:`, {
        gross: purchase.grossWeight,
        net: purchase.netWeight,
        pure: purchase.pureWeight,
        stone: purchase.stoneWeight
    });

    // 1. Group items by Category and Tax Percentage
    const categoryGroups = {};
    const gstGroups = {}; // { "3.00": { tax: 0 }, "18.00": { tax: 0 } }

    for (const item of items) {
      const catId = item.product?.categoryId || 1;
      if (!categoryGroups[catId]) {
        categoryGroups[catId] = { metal: 0, making: 0, stone: 0, taxable: 0, categoryId: catId, grossWeight: 0, netWeight: 0, pureWeight: 0, stoneWeight: 0 };
      }

      const metal = parseFloat(item.metalValue || (parseFloat(item.unitCost) * parseFloat(item.netWeight)) || 0);
      const making = parseFloat(item.makingCharges || 0);
      const stone = parseFloat(item.stoneValue || 0);
      const other = parseFloat(item.otherCharges || 0);
      const tax = parseFloat(item.taxAmount || 0);
      const rateStr = (parseFloat(item.taxPercent || 0) || 0).toFixed(2);

      const grossWeight = parseFloat(item.grossWeight || 0);
      const netWeight = parseFloat(item.netWeight || 0);
      const pureWeight = parseFloat(item.pureWeight || 0);
      const stoneWeight = parseFloat(item.stoneWeight || 0);

      categoryGroups[catId].metal += metal;
      categoryGroups[catId].making += making + other;
      categoryGroups[catId].stone += stone;
      categoryGroups[catId].taxable += (metal + making + other + stone);
      categoryGroups[catId].grossWeight += grossWeight;
      categoryGroups[catId].netWeight += netWeight;
      categoryGroups[catId].pureWeight += pureWeight;
      categoryGroups[catId].stoneWeight += stoneWeight;

      if (!gstGroups[rateStr]) gstGroups[rateStr] = { tax: 0 };
      gstGroups[rateStr].tax += tax;
    }

    // 1.1 Calculate Transaction Totals for Weights
    const totalWeights = Object.values(categoryGroups).reduce((acc, g) => {
        acc.gross += g.grossWeight;
        acc.net += g.netWeight;
        acc.pure += g.pureWeight;
        acc.stone += g.stoneWeight;
        return acc;
    }, { gross: 0, net: 0, pure: 0, stone: 0 });

    // 2. Identify Interstate Logic
    const company = await tx.companyProfile.findFirst();
    const isInterState = await FinancePostingEngine.isInterState(tx, company?.state, supplier?.state);

    /**
     * Helper to resolve ledger with multi-level fallback
     */
    const resolveSmart = async (role, catId = null) => {
      // Try RETAIL_PURCHASE mapping first (most specific)
      try {
        return await FinancePostingEngine.resolveLedger(tx, 'RETAIL_PURCHASE', role, catId);
      } catch (e) {
        try {
          // Try general PURCHASE mapping
          return await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', role, catId);
        } catch (e2) {
          // Try standard role names if custom ones fail
          const fallbacks = {
            'METAL_PURCHASE': 'Gold Purchase',
            'MAKING_CHARGE': 'Making Charges Paid',
            'STONE_PURCHASE': 'Stone Stock A/c',
            'ROUND_OFF': 'Round Off Expense',
            'TAX_CGST_INPUT': 'Input CGST',
            'TAX_SGST_INPUT': 'Input SGST',
            'TAX_IGST_INPUT': 'Input IGST'
          };
          
          console.warn(`[Finance] No mapping found for ${role}. Using direct ledger lookup for: ${fallbacks[role] || role}`);
          return await FinancePostingEngine.resolvePartyLedger(tx, fallbacks[role] || role, 'Purchase Accounts');
        }
      }
    };

    for (const catId in categoryGroups) {
      const g = categoryGroups[catId];
      const roles = [
        { role: 'METAL_PURCHASE', amount: g.metal },
        { role: 'MAKING_CHARGE', amount: g.making },
        { role: 'STONE_PURCHASE', amount: g.stone }
      ];

      for (const r of roles) {
        if (parseFloat(r.amount.toFixed(2)) > 0) {
          const l = await resolveSmart(r.role, parseInt(catId));
          const weightData = (r.role === 'METAL_PURCHASE' && isWeightTx) ? {
            grossWeight: g.grossWeight,
            netWeight: g.netWeight,
            pureWeight: g.pureWeight,
            stoneWeight: g.stoneWeight
          } : {};

          entries.push({ 
            ledgerId: l.id, 
            side: 'DEBIT', 
            amount: parseFloat(r.amount.toFixed(2)), 
            description: `${r.role} - Cat ${catId}`,
            ...weightData
          });
        }
      }
    }

    // 4. DEBITS (Input GST Split-up)
    for (const rateStr in gstGroups) {
      const g = gstGroups[rateStr];
      const rate = parseFloat(rateStr);
      if (parseFloat(g.tax.toFixed(2)) > 0) {
        if (isInterState) {
          const l = await resolveSmart('TAX_IGST_INPUT');
          entries.push({ ledgerId: l.id, side: 'DEBIT', amount: parseFloat(g.tax.toFixed(2)), description: `Input IGST ${rate}%` });
        } else {
          const halfRate = (rate / 2).toFixed(2).replace(/\.00$/, '');
          const halfTax = parseFloat((g.tax / 2).toFixed(2));
          const otherHalfTax = parseFloat((g.tax - halfTax).toFixed(2));

          const lC = await resolveSmart('TAX_CGST_INPUT');
          const lS = await resolveSmart('TAX_SGST_INPUT');

          entries.push({ ledgerId: lC.id, side: 'DEBIT', amount: halfTax, description: `Input CGST ${halfRate}%` });
          entries.push({ ledgerId: lS.id, side: 'DEBIT', amount: otherHalfTax, description: `Input SGST ${halfRate}%` });
        }
      }
    }

    // 5. Round Off (Debit/Credit)
    if (Math.abs(parseFloat(roundOffAmount)) > 0.001) {
      const rl = await resolveSmart('ROUND_OFF');
      entries.push({
        ledgerId: rl.id,
        side: roundOffAmount > 0 ? 'DEBIT' : 'CREDIT',
        amount: Math.abs(parseFloat(roundOffAmount)),
        description: 'Round Off'
      });
    }

    // 6. CREDIT (Supplier Ledger)
    const supplierLedger = await FinancePostingEngine.resolvePartyLedger(tx, supplier?.name || 'Unknown Supplier', 'Sundry Creditors');
    entries.push({ 
      ledgerId: supplierLedger.id, 
      side: 'CREDIT', 
      amount: parseFloat(totalAmount.toFixed(2)), 
      description: `Purchase Invoice #${reference}`,
      ...(isWeightTx ? {
        grossWeight: totalWeights.gross,
        netWeight: totalWeights.net,
        pureWeight: totalWeights.pure,
        stoneWeight: totalWeights.stone
      } : {})
    });

    // 7. Post Main Purchase Voucher
    const voucher = await VoucherPostingService.postVoucher(tx, {
      type: 'PURCHASE', 
      date: effectiveDate, 
      reference: reference, 
      branchId, 
      userId,
      narration: `Retail Purchase Bill #${reference} from ${supplier?.name || 'Unknown'}`
    }, entries);

    // 8. Handle Payment if immediate (Cash/Bank Purchase)
    const payableAmount = parseFloat(purchase.payableAmount || purchase.totalAmount || 0); // Correct for TDS
    if (parseFloat(purchase.paidAmount) > 0) {
      const payMethod = purchase.paymentMethod || 'Cash';
      let role = 'CASH';
      let defaultLedger = 'Cash';
      let defaultGroup = 'Cash-in-Hand';

      if (payMethod.toLowerCase().includes('online') || payMethod.toLowerCase().includes('bank') || payMethod.toLowerCase().includes('card')) {
        role = 'BANK';
        defaultLedger = 'Bank Account';
        defaultGroup = 'Bank Accounts';
      }

      const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'PAYMENT', role).catch(() =>
        FinancePostingEngine.resolvePartyLedger(tx, defaultLedger, defaultGroup)
      );

      await VoucherPostingService.postVoucher(tx, {
        type: 'PAYMENT',
        date: effectiveDate,
        amount: parseFloat(purchase.paidAmount),
        narration: `Payment for Retail Purchase #${reference}`,
        reference: reference,
        branchId,
        userId
      }, [
        { ledgerId: supplierLedger.id, side: 'DEBIT', amount: parseFloat(purchase.paidAmount), description: `Payment settlement for #${reference}` },
        { ledgerId: assetLedger.id, side: 'CREDIT', amount: parseFloat(purchase.paidAmount), description: `Payment via ${payMethod}` }
      ]);
    }

    return voucher;

  } catch (error) {
    console.error(`[Finance Error] Retail Purchase Posting Failed for ${reference}:`, error.message);
    throw error;
  }
}

/**
 * Handle Sales Return Posting (Approved Returns)
 */
async function processReturnPosting(tx, salesReturn, userId) {
  const FinancePostingEngine = require('./financePostingEngine');
  const VoucherPostingService = require('../services/voucherPostingService');

  const reference = salesReturn.returnNo || `SR-${salesReturn.id}`;
  const effectiveDate = new Date();
  const { customerId, items, totalAmount, discountAmount } = salesReturn;

  try {
    const entries = [];
    const customer = await tx.customer.findUnique({ where: { id: customerId } });

    // Fetch Purchase Type from original invoice (if available) for weight logic
    const originalInvoice = salesReturn.invoiceId ? await tx.sale.findUnique({
        where: { id: salesReturn.invoiceId }
    }) : null;
    // Sales usually don't have purchase types, but the user asked for weight mapping in Sales too.
    // For now, for Returns, we follow standard weight reversal unless told otherwise.
    // However, if the user wants Sales also to be conditional, we would need a Sale Type Master.
    // For now, I'll keep Returns as is unless a specific "weight" toggle exists globally or per sale.
    // Wait, the user specifically mentioned "Retail Purchase" in the requirement.
    const isWeightTx = true; // Sales Returns usually always impact stock/weight.

    // 1. Group items/categories for reversing Sales Revenue
    // Since Returns are based on original Invoice items, we need to find their categories
    const categoryGroups = {};
    const totalWeights = { gross: 0, net: 0, pure: 0, stone: 0 };

    for (const item of items) {
      const originalItem = await tx.saleItem.findFirst({
        where: { productId: item.productId, sale: { id: salesReturn.invoiceId } },
        include: { product: true }
      });

      const catId = originalItem?.product?.categoryId || 1;
      if (!categoryGroups[catId]) {
        categoryGroups[catId] = { amount: 0, gross: 0, net: 0, pure: 0, stone: 0 };
      }

      // Re-calculate weights based on returned Qty Proportionally
      const qtyRatio = item.qty / (originalItem?.quantity || 1);
      const gross = parseFloat((originalItem?.grossWeight || 0) * qtyRatio);
      const net = parseFloat((originalItem?.netWeight || 0) * qtyRatio);
      const pure = parseFloat((originalItem?.pureWeight || 0) * qtyRatio);
      const stone = parseFloat((originalItem?.stoneWeight || 0) * qtyRatio);

      categoryGroups[catId].amount += parseFloat(item.total);
      categoryGroups[catId].gross += gross;
      categoryGroups[catId].net += net;
      categoryGroups[catId].pure += pure;
      categoryGroups[catId].stone += stone;

      totalWeights.gross += gross;
      totalWeights.net += net;
      totalWeights.pure += pure;
      totalWeights.stone += stone;
    }

    // 2. Resolve Ledgers and create Entries
    // Debit Sales Return (or Sales Revenue)
    for (const catId in categoryGroups) {
      const g = categoryGroups[catId];
      const l = await FinancePostingEngine.resolveLedger(tx, 'SALES_RETURN', 'MAIN_ACCOUNT', parseInt(catId)).catch(() =>
        FinancePostingEngine.resolveLedger(tx, 'SALES', 'METAL_SALES', parseInt(catId))
      );

      entries.push({
        ledgerId: l.id,
        side: 'DEBIT',
        amount: parseFloat(g.amount.toFixed(2)),
        description: `Sales Return Cat ${catId} (INV #${salesReturn.invoiceId})`,
        grossWeight: g.gross,
        netWeight: g.net,
        pureWeight: g.pure,
        stoneWeight: g.stone
      });
    }

    // 3. CREDIT Customer (Reversing their debt)
    const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer?.name || 'Walk-in Customer', 'Sundry Debtors');
    entries.push({
      ledgerId: customerLedger.id,
      side: 'CREDIT',
      amount: parseFloat(totalAmount.toFixed(2)),
      description: `Sales Return Approved #${reference}`,
      // Reversing weights in Customer Ledger
      grossWeight: totalWeights.gross,
      netWeight: totalWeights.net,
      pureWeight: totalWeights.pure,
      stoneWeight: totalWeights.stone
    });

    // 4. Post Voucher
    await VoucherPostingService.postVoucher(tx, {
      type: 'SALES_RETURN',
      date: effectiveDate,
      reference: reference,
      branchId: salesReturn.branchId,
      userId,
      narration: `Sales Return #${reference} for INV #${salesReturn.invoiceId}`
    }, entries);

  } catch (error) {
    console.error(`[Finance Error] Sales Return Posting Failed:`, error.message);
    throw error;
  }
}

module.exports = {
  ensureLedger,
  postVoucher,
  getLedgerByRole,
  evaluateFormula,
  processSalePosting,
  processPurchasePosting,
  processRetailPurchasePosting,
  processReturnPosting
};
