const prisma = require('../utils/prismaClient');
const { processSalePosting, processPurchasePosting, ensureLedger } = require('../utils/accountingHelper');
const FinancePostingEngine = require('../utils/financePostingEngine');
const AMLService = require('../utils/amlService');

// ==================== ACCOUNT GROUPS ====================

exports.getAccountGroups = async (req, res) => {
  try {
    const groups = await prisma.accountGroup.findMany({
      include: {
        parent: true,
        subGroups: true,
        ledgers: true
      },
      orderBy: { name: 'asc' }
    });
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createAccountGroup = async (req, res) => {
  try {
    const { name, groupType, parentId } = req.body;

    const group = await prisma.accountGroup.create({
      data: {
        name,
        groupType,
        parentId: parentId ? parseInt(parentId) : null
      }
    });

    res.json(group);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== LEDGERS ====================

exports.getLedgers = async (req, res) => {
  try {
    const ledgers = await prisma.ledger.findMany({
      include: {
        group: {
          include: {
            parent: true
          }
        }
      },
      orderBy: { name: 'asc' }
    });

    // Calculate current balance for each ledger
    const ledgersWithBalance = await Promise.all(
      ledgers.map(async (ledger) => {
        const balance = await calculateLedgerBalance(ledger.id);
        return {
          ...ledger,
          currentBalance: balance
        };
      })
    );

    res.json(ledgersWithBalance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createLedger = async (req, res) => {
  try {
    const { name, groupId, openingBalance, balanceType, description, branchBalances } = req.body;

    const ledger = await prisma.ledger.create({
      data: {
        name,
        groupId: parseInt(groupId),
        openingBalance: parseFloat(openingBalance || 0),
        balanceType: balanceType || 'DEBIT',
        description,
        isSystem: false,
        branchBalances: {
          create: (branchBalances || []).map(bb => ({
            branchId: parseInt(bb.branchId),
            openingBalance: parseFloat(bb.openingBalance || 0),
            balanceType: bb.balanceType || balanceType || 'DEBIT'
          }))
        }
      },
      include: {
        group: true,
        branchBalances: true
      }
    });

    res.json(ledger);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateLedger = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, groupId, openingBalance, balanceType, description, isActive, branchBalances } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      // 1. Update main ledger details
      const ledger = await tx.ledger.update({
        where: { id: parseInt(id) },
        data: {
          name,
          groupId: groupId ? parseInt(groupId) : undefined,
          openingBalance: openingBalance !== undefined ? parseFloat(openingBalance) : undefined,
          balanceType,
          description,
          isActive
        }
      });

      // 2. Update branch-specific balances if provided
      if (branchBalances) {
        // Clear existing branch balances for this ledger
        await tx.branchLedgerBalance.deleteMany({
          where: { ledgerId: parseInt(id) }
        });

        // Create new ones
        if (branchBalances.length > 0) {
          await tx.branchLedgerBalance.createMany({
            data: branchBalances.map(bb => ({
              ledgerId: parseInt(id),
              branchId: parseInt(bb.branchId),
              openingBalance: parseFloat(bb.openingBalance || 0),
              balanceType: bb.balanceType || balanceType || 'DEBIT'
            }))
          });
        }
      }

      return await tx.ledger.findUnique({
        where: { id: parseInt(id) },
        include: { group: true, branchBalances: true }
      });
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deleteLedger = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if ledger has transactions
    const debitCount = await prisma.journalEntry.count({
      where: { debitLedgerId: parseInt(id) }
    });

    const creditCount = await prisma.journalEntry.count({
      where: { creditLedgerId: parseInt(id) }
    });

    const ledger = await prisma.ledger.findUnique({
      where: { id: parseInt(id) }
    });

    if (ledger.isSystem) {
      return res.status(403).json({ error: 'Cannot delete system-defined ledger.' });
    }

    if (debitCount > 0 || creditCount > 0) {
      return res.status(400).json({
        error: 'Cannot delete ledger with existing transactions. Deactivate it instead.'
      });
    }

    await prisma.ledger.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Ledger deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.importLedgers = async (req, res) => {
  try {
    const { ledgers } = req.body;

    if (!Array.isArray(ledgers)) {
      return res.status(400).json({ error: 'Ledgers must be an array' });
    }

    const results = await prisma.$transaction(async (tx) => {
      const imported = [];
      const errors = [];

      for (const item of ledgers) {
        try {
          const { name, groupName, groupType, openingBalance, balanceType, description } = item;

          if (!name || !groupName) {
            errors.push({ name: name || 'Unknown', error: 'Name and Group Name are required' });
            continue;
          }

          // Find or create account group
          let group = await tx.accountGroup.findUnique({
            where: { name: groupName }
          });

          if (!group) {
            group = await tx.accountGroup.create({
              data: {
                name: groupName,
                groupType: groupType || 'EXPENSES', // Default if not specified
                isSystem: false
              }
            });
          }

          const ledger = await tx.ledger.upsert({
            where: { name },
            update: {
              groupId: group.id,
              openingBalance: parseFloat(openingBalance || 0),
              balanceType: balanceType || 'DEBIT',
              description: description || undefined
            },
            create: {
              name,
              groupId: group.id,
              openingBalance: parseFloat(openingBalance || 0),
              balanceType: balanceType || 'DEBIT',
              description: description || undefined,
              isSystem: false
            }
          });

          imported.push(ledger);
        } catch (itemErr) {
          errors.push({ name: item.name, error: itemErr.message });
        }
      }
      return { imported, errors };
    });

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== VOUCHERS ====================

// Generate voucher number
async function generateVoucherNumber(voucherType) {
  const prefix = {
    'PAYMENT': 'PAY',
    'RECEIPT': 'REC',
    'JOURNAL': 'JV',
    'CONTRA': 'CON',
    'SALES': 'SAL',
    'PURCHASE': 'PUR',
    'DEBIT_NOTE': 'DN',
    'CREDIT_NOTE': 'CN',
    'VENDOR_INVOICE': 'VIN'
  }[voucherType] || 'VOU';

  const year = new Date().getFullYear().toString().slice(-2);
  const month = (new Date().getMonth() + 1).toString().padStart(2, '0');

  const lastVoucher = await prisma.voucher.findFirst({
    where: {
      voucherNumber: {
        startsWith: `${prefix}${year}${month}`
      }
    },
    orderBy: { voucherNumber: 'desc' }
  });

  let sequence = 1;
  if (lastVoucher) {
    const lastSequence = parseInt(lastVoucher.voucherNumber.slice(-4));
    sequence = lastSequence + 1;
  }

  return `${prefix}${year}${month}${sequence.toString().padStart(4, '0')}`;
}

// Create Payment Voucher
exports.createPaymentVoucher = async (req, res) => {
  try {
    const { date, paymentAccount, expenseAccount, amount, narration, reference, branchId } = req.body; // Added branchId support
    const user = req.user;

    if (!paymentAccount || !expenseAccount || !amount) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const voucherNumber = await generateVoucherNumber('PAYMENT');

    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType: 'PAYMENT',
        date: new Date(date),
        narration,
        reference,
        totalAmount: parseFloat(amount),
        createdBy: user.id,
        branchId: branchId ? parseInt(branchId) : user.branchId, // Save Branch ID
        entries: {
          create: [
            {
              debitLedgerId: parseInt(expenseAccount),
              amount: parseFloat(amount),
              description: narration
            },
            {
              creditLedgerId: parseInt(paymentAccount),
              amount: parseFloat(amount),
              description: narration
            }
          ]
        }
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      }
    });

    // --- AML COMPLIANCE CHECK ---
    const amlCheck = await AMLService.runCheck({
      transactionId: voucher.id,
      transactionType: 'Accounting_Voucher',
      amount: voucher.totalAmount,
      branchId: voucher.branchId,
      userId: user.id
    });

    res.json({ ...voucher, amlFlagged: amlCheck.flagged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create Receipt Voucher
exports.createReceiptVoucher = async (req, res) => {
  try {
    const { date, receiptAccount, incomeAccount, amount, narration, reference, branchId } = req.body;
    const user = req.user;

    if (!receiptAccount || !incomeAccount || !amount) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const voucherNumber = await generateVoucherNumber('RECEIPT');

    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType: 'RECEIPT',
        date: new Date(date),
        narration,
        reference,
        totalAmount: parseFloat(amount),
        createdBy: user.id,
        branchId: branchId ? parseInt(branchId) : user.branchId,
        entries: {
          create: [
            {
              debitLedgerId: parseInt(receiptAccount),
              amount: parseFloat(amount),
              description: narration
            },
            {
              creditLedgerId: parseInt(incomeAccount),
              amount: parseFloat(amount),
              description: narration
            }
          ]
        }
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      }
    });

    // --- AML COMPLIANCE CHECK ---
    const amlCheck = await AMLService.runCheck({
      transactionId: voucher.id,
      transactionType: 'Accounting_Voucher',
      amount: voucher.totalAmount,
      branchId: voucher.branchId,
      userId: user.id
    });

    res.json({ ...voucher, amlFlagged: amlCheck.flagged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create Journal Entry
exports.createJournalEntry = async (req, res) => {
  try {
    const { date, entries, narration, reference, branchId } = req.body;
    const user = req.user;

    if (!entries || entries.length < 2) {
      return res.status(400).json({ error: 'Journal entry must have at least 2 entries' });
    }

    // Validate that total debits = total credits
    const totalDebit = entries
      .filter(e => e.type === 'DEBIT')
      .reduce((sum, e) => sum + parseFloat(e.amount), 0);

    const totalCredit = entries
      .filter(e => e.type === 'CREDIT')
      .reduce((sum, e) => sum + parseFloat(e.amount), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return res.status(400).json({
        error: `Total debits (${totalDebit}) must equal total credits (${totalCredit})`
      });
    }

    const voucherNumber = await generateVoucherNumber('JOURNAL');

    const journalEntries = entries.map(entry => ({
      debitLedgerId: entry.type === 'DEBIT' ? parseInt(entry.ledgerId) : null,
      creditLedgerId: entry.type === 'CREDIT' ? parseInt(entry.ledgerId) : null,
      amount: parseFloat(entry.amount),
      description: entry.description || narration
    }));

    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType: 'JOURNAL',
        date: new Date(date),
        narration,
        reference,
        totalAmount: totalDebit,
        createdBy: user.id,
        branchId: branchId ? parseInt(branchId) : user.branchId,
        entries: {
          create: journalEntries
        }
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      }
    });

    // --- AML COMPLIANCE CHECK ---
    const amlCheck = await AMLService.runCheck({
      transactionId: voucher.id,
      transactionType: 'Journal_Entry',
      amount: totalDebit,
      branchId: voucher.branchId,
      userId: user.id
    });

    res.json({ ...voucher, amlFlagged: amlCheck.flagged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create Contra Entry
exports.createContraEntry = async (req, res) => {
  try {
    const { date, fromAccount, toAccount, amount, narration, reference, branchId } = req.body;
    const user = req.user;

    if (!fromAccount || !toAccount || !amount) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const voucherNumber = await generateVoucherNumber('CONTRA');

    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType: 'CONTRA',
        date: new Date(date),
        narration,
        reference,
        totalAmount: parseFloat(amount),
        createdBy: user.id,
        branchId: branchId ? parseInt(branchId) : user.branchId,
        entries: {
          create: [
            {
              debitLedgerId: parseInt(toAccount),
              amount: parseFloat(amount),
              description: narration
            },
            {
              creditLedgerId: parseInt(fromAccount),
              amount: parseFloat(amount),
              description: narration
            }
          ]
        }
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      }
    });

    // --- AML COMPLIANCE CHECK ---
    const amlCheck = await AMLService.runCheck({
      transactionId: voucher.id,
      transactionType: 'Contra_Entry',
      amount: voucher.totalAmount,
      branchId: voucher.branchId,
      userId: user.id
    });

    res.json({ ...voucher, amlFlagged: amlCheck.flagged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create Debit Note
exports.createDebitNote = async (req, res) => {
  try {
    const { date, entries, narration, reference, branchId } = req.body;
    const user = req.user;

    if (!entries || entries.length < 2) {
      return res.status(400).json({ error: 'Debit note must have at least 2 entries' });
    }

    // Validate balance
    const totalDebit = entries
      .filter(e => e.type === 'DEBIT')
      .reduce((sum, e) => sum + parseFloat(e.amount), 0);
    const totalCredit = entries
      .filter(e => e.type === 'CREDIT')
      .reduce((sum, e) => sum + parseFloat(e.amount), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return res.status(400).json({ error: 'Debits and Credits must balance' });
    }

    const voucherNumber = await generateVoucherNumber('DEBIT_NOTE');

    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType: 'DEBIT_NOTE',
        date: new Date(date),
        narration,
        reference,
        totalAmount: totalDebit,
        createdBy: user.id,
        branchId: branchId ? parseInt(branchId) : user.branchId,
        entries: {
          create: entries.map(entry => ({
            debitLedgerId: entry.type === 'DEBIT' ? parseInt(entry.ledgerId) : null,
            creditLedgerId: entry.type === 'CREDIT' ? parseInt(entry.ledgerId) : null,
            amount: parseFloat(entry.amount),
            description: entry.description || narration
          }))
        }
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      }
    });

    // --- AML COMPLIANCE CHECK ---
    const amlCheck = await AMLService.runCheck({
      transactionId: voucher.id,
      transactionType: 'Debit_Note',
      amount: totalDebit,
      branchId: voucher.branchId,
      userId: user.id
    });

    res.json({ ...voucher, amlFlagged: amlCheck.flagged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create Advanced Debit/Credit Note with Other Charges
exports.createAdvancedNote = async (req, res) => {
  try {
    const {
      voucherType, // DEBIT_NOTE or CREDIT_NOTE
      entryType,   // SALES, PURCHASE, SALES_RETURN, PURCHASE_RETURN
      date,
      narration,
      partyId,     // Ledger ID of Customer/Supplier
      orgInvoiceNo,
      orgInvoiceDate,
      placeOfSupply,
      isReverseCharge,
      pinCode,
      partyAddress,
      partyGstin,
      items,       // [{ otherChargeId, description, hsnCode, quantity, rate, amount, gstPercent, gstAmount, totalAmount }]
      branchId
    } = req.body;
    const user = req.user;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'At least one charge item is required' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Get Company Info for GST determination
      const company = await tx.companyProfile.findFirst();
      const companyState = company?.state || 'KERALA'; // Default or from profile

      // 2. Get Party Info (Ledger & potentially linked customer/supplier)
      const partyLedger = await tx.ledger.findUnique({
        where: { id: parseInt(partyId) },
        include: { group: true }
      });

      if (!partyLedger) throw new Error('Party ledger not found');

      // Attempt to find state from associated customer/supplier if applicable
      // This part might need refinement based on how ledgers are linked to parties
      const isInterstate = placeOfSupply ? (placeOfSupply.toUpperCase() !== companyState.toUpperCase()) : false;

      // 3. Calculate Totals
      let totalTaxable = 0;
      let totalGst = 0;
      let totalNoteAmount = 0;

      items.forEach(item => {
        totalTaxable += parseFloat(item.amount);
        totalGst += parseFloat(item.gstAmount);
        totalNoteAmount += parseFloat(item.totalAmount);
      });

      // 4. Generate Voucher Number
      const voucherNumber = await generateVoucherNumber(voucherType);

      // 5. Create Voucher
      const voucher = await tx.voucher.create({
        data: {
          voucherNumber,
          voucherType,
          date: new Date(date),
          narration,
          totalAmount: totalNoteAmount,
          reference: orgInvoiceNo,
          createdBy: user.id,
          branchId: branchId ? parseInt(branchId) : user.branchId,
          entryType,
          partyId: parseInt(partyId),
          orgInvoiceNo,
          orgInvoiceDate: orgInvoiceDate ? new Date(orgInvoiceDate) : null,
          placeOfSupply,
          isReverseCharge: !!isReverseCharge,
          pinCode,
          partyAddress,
          partyGstin,
          taxableAmount: totalTaxable,
          taxAmount: totalGst,
          noteItems: {
            create: items.map(item => ({
              description: item.description,
              hsnCode: item.hsnCode,
              quantity: parseFloat(item.quantity),
              rate: parseFloat(item.rate),
              amount: parseFloat(item.amount),
              gstPercent: parseFloat(item.gstPercent),
              gstAmount: parseFloat(item.gstAmount),
              totalAmount: parseFloat(item.totalAmount),
              otherChargeId: item.otherChargeId ? parseInt(item.otherChargeId) : null
            }))
          }
        }
      });

      // 6. Generate Journal Entries (Posting Logic)
      const journalEntries = [];
      const baseTransactionType = entryType.includes('PURCHASE') ? 'PURCHASE' : 'SALES';

      // A. Main Party Entry
      journalEntries.push({
        voucherId: voucher.id,
        [voucherType === 'DEBIT_NOTE' ? 'debitLedgerId' : 'creditLedgerId']: parseInt(partyId),
        amount: totalNoteAmount,
        description: `Note: ${voucherNumber} ref ${orgInvoiceNo || ''}`
      });

      // B. Income/Expense Entry for each item
      for (const item of items) {
        let targetLedgerId = item.ledgerId ? parseInt(item.ledgerId) : null;

        if (!targetLedgerId && item.otherChargeId) {
          const chargeMaster = await tx.otherCharge.findUnique({ where: { id: parseInt(item.otherChargeId) } });
          targetLedgerId = chargeMaster?.ledgerId;

          // If still no ledger, attempt to resolve/create by name as per user expectation
          if (!targetLedgerId && chargeMaster?.name) {
            // Group: Credit side (DEBIT_NOTE) usually Income-like, Debit side (CREDIT_NOTE) usually Expense-like
            const defaultGroup = voucherType === 'DEBIT_NOTE' ? 'Indirect Incomes' : 'Indirect Expenses';
            const autoLedger = await ensureLedger(tx, chargeMaster.name, defaultGroup);
            targetLedgerId = autoLedger.id;
          }
        }

        if (targetLedgerId) {
          journalEntries.push({
            voucherId: voucher.id,
            [voucherType === 'DEBIT_NOTE' ? 'creditLedgerId' : 'debitLedgerId']: targetLedgerId,
            amount: parseFloat(item.amount),
            description: item.description
          });
        } else {
          throw new Error(`Please select a posting ledger for charge: '${item.description}'`);
        }
      }

      // C. Tax Entries using FinancePostingEngine
      if (totalGst > 0) {
        const gstLedgers = await FinancePostingEngine.resolveGSTLedgers(tx, baseTransactionType, isInterstate);

        for (const gstLedger of gstLedgers) {
          // If IGST, full amount. If CGST/SGST, half amount (based on standard rules)
          // Note: FinancePostingEngine's customFormula could be used here, but for notes we follow standard split
          const isIgst = gstLedger.name.includes('IGST');
          const shareAmount = isIgst ? totalGst : totalGst / 2;

          journalEntries.push({
            voucherId: voucher.id,
            [voucherType === 'DEBIT_NOTE' ? 'creditLedgerId' : 'debitLedgerId']: gstLedger.id,
            amount: shareAmount,
            description: `${gstLedger.name} on Note ${voucherNumber}`
          });
        }
      }

      // Create all journal entries
      await tx.journalEntry.createMany({ data: journalEntries });

      // Re-fetch the complete voucher with all relations for the response
      return await tx.voucher.findUnique({
        where: { id: voucher.id },
        include: {
          entries: {
            include: {
              debitLedger: true,
              creditLedger: true
            }
          },
          noteItems: true
        }
      });
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

// Create Vendor Invoice (Expense/Service Billing)
exports.createVendorInvoice = async (req, res) => {
  try {
    const {
      date,
      narration,
      partyId,     // Supplier ID (to record payable)
      orgInvoiceNo,
      orgInvoiceDate,
      placeOfSupply,
      pinCode,
      partyAddress,
      partyGstin,
      paymentMode,
      paymentRef,
      isInterstate: manualIsInterstate,
      items,       // [{ description, hsnCode, quantity, rate, amount, gstPercent, gstAmount, totalAmount, ledgerId, tdsId, tdsRate, tdsAmount }]
      branchId
    } = req.body;
    const user = req.user;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'At least one line item is required' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Get Company Info for GST determination
      const company = await tx.companyProfile.findFirst();
      const companyState = (company?.state || 'KERALA').trim().toUpperCase();
      const posState = (placeOfSupply || '').trim().toUpperCase();

      // 2. Determine Interstate
      const isInterstate = posState && companyState ? (posState !== companyState) : (manualIsInterstate || false);

      // 3. Calculate Totals
      let totalTaxable = 0;
      let totalGst = 0;
      let totalBillAmount = 0;
      let totalTdsAmount = 0;

      items.forEach(item => {
        totalTaxable += parseFloat(item.amount || 0);
        totalGst += parseFloat(item.gstAmount || 0);
        totalBillAmount += parseFloat(item.totalAmount || 0);
        totalTdsAmount += parseFloat(item.tdsAmount || 0);
      });

      const netPayable = totalBillAmount - totalTdsAmount;

      // 4. Generate Voucher Number
      const voucherNumber = await generateVoucherNumber('VENDOR_INVOICE');

      // 5. Create Voucher
      const voucher = await tx.voucher.create({
        data: {
          voucherNumber,
          voucherType: 'VENDOR_INVOICE',
          date: new Date(date),
          narration,
          totalAmount: totalBillAmount,
          reference: orgInvoiceNo,
          createdBy: user.id,
          branchId: branchId ? parseInt(branchId) : user.branchId,
          entryType: 'PURCHASE',
          partyId: parseInt(partyId),
          orgInvoiceNo,
          orgInvoiceDate: orgInvoiceDate ? new Date(orgInvoiceDate) : null,
          placeOfSupply,
          pinCode,
          partyAddress,
          partyGstin,
          paymentMode,
          paymentRef,
          isInterstate: isInterstate || false,
          taxableAmount: totalTaxable,
          taxAmount: totalGst,
          tdsAmount: totalTdsAmount,
          noteItems: {
            create: items.map(item => ({
              description: item.description,
              hsnCode: item.hsnCode,
              quantity: parseFloat(item.quantity || 1),
              rate: parseFloat(item.rate),
              amount: parseFloat(item.amount),
              gstPercent: parseFloat(item.gstPercent),
              gstAmount: parseFloat(item.gstAmount),
              totalAmount: parseFloat(item.totalAmount),
              ledgerId: item.ledgerId ? parseInt(item.ledgerId) : null,
              otherChargeId: item.otherChargeId ? parseInt(item.otherChargeId) : null,
              tdsId: item.tdsId ? parseInt(item.tdsId) : null,
              tdsRate: item.tdsRate ? parseFloat(item.tdsRate) : null,
              tdsAmount: item.tdsAmount ? parseFloat(item.tdsAmount) : null
            }))
          }
        }
      });

      // 6. Generate Journal Entries (Manual Posting Logic)
      const journalEntries = [];

      // A. Main Party Entry (Supplier - Credit) - Total Bill Amount minus TDS
      journalEntries.push({
        voucherId: voucher.id,
        creditLedgerId: parseInt(partyId),
        amount: netPayable,
        description: `Vendor Bill: ${voucherNumber} ref ${orgInvoiceNo || ''}`
      });

      // B. TDS Payable Entry (Credit) - If applicable
      if (totalTdsAmount > 0) {
        try {
          const { resolveLedger } = require('../utils/financePostingEngine');
          const tdsLedger = await resolveLedger(tx, 'VENDOR_INVOICE', 'TDS_PAYABLE');
          journalEntries.push({
            voucherId: voucher.id,
            creditLedgerId: tdsLedger.id,
            amount: totalTdsAmount,
            description: `TDS on Bill ${voucherNumber}`
          });
        } catch (e) {
          throw new Error("TDS Payable ledger not found in Posting Setup. Please configure 'TDS_PAYABLE' for 'VENDOR_INVOICE'.");
        }
      }

      // C. Expense Entries (Debit) - For each item
      for (const item of items) {
        let targetLedgerId = item.ledgerId ? parseInt(item.ledgerId) : null;

        if (!targetLedgerId && item.otherChargeId) {
          const chargeMaster = await tx.otherCharge.findUnique({ where: { id: parseInt(item.otherChargeId) } });
          targetLedgerId = chargeMaster?.ledgerId;

          if (!targetLedgerId && chargeMaster?.name) {
            const { ensureLedger } = require('../utils/accountingHelper');
            const autoLedger = await ensureLedger(tx, chargeMaster.name, 'Indirect Expenses');
            targetLedgerId = autoLedger.id;
          }
        }

        if (targetLedgerId) {
          journalEntries.push({
            voucherId: voucher.id,
            debitLedgerId: targetLedgerId,
            amount: parseFloat(item.amount),
            description: item.description
          });
        } else {
          throw new Error(`Please select a posting ledger for item: '${item.description}'`);
        }
      }

      // D. Tax Entries (Debit)
      if (totalGst > 0) {
        const { resolveGSTLedgers } = require('../utils/financePostingEngine');
        const gstLedgers = await resolveGSTLedgers(tx, 'PURCHASE', isInterstate);

        for (const gstLedger of gstLedgers) {
          const isIgst = gstLedger.name.includes('IGST');
          const shareAmount = isIgst ? totalGst : totalGst / 2;

          journalEntries.push({
            voucherId: voucher.id,
            debitLedgerId: gstLedger.id,
            amount: shareAmount,
            description: `${gstLedger.name} on Bill ${voucherNumber}`
          });
        }
      }

      await tx.journalEntry.createMany({ data: journalEntries });

      return await tx.voucher.findUnique({
        where: { id: voucher.id },
        include: {
          entries: { include: { debitLedger: true, creditLedger: true } },
          noteItems: { include: { ledger: true } }
        }
      });
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

// Create Credit Note
exports.createCreditNote = async (req, res) => {
  try {
    const { date, entries, narration, reference } = req.body;
    const user = req.user;

    if (!entries || entries.length < 2) {
      return res.status(400).json({ error: 'Credit note must have at least 2 entries' });
    }

    // Validate balance
    const totalDebit = entries
      .filter(e => e.type === 'DEBIT')
      .reduce((sum, e) => sum + parseFloat(e.amount), 0);
    const totalCredit = entries
      .filter(e => e.type === 'CREDIT')
      .reduce((sum, e) => sum + parseFloat(e.amount), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return res.status(400).json({ error: 'Debits and Credits must balance' });
    }

    const voucherNumber = await generateVoucherNumber('CREDIT_NOTE');

    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType: 'CREDIT_NOTE',
        date: new Date(date),
        narration,
        reference,
        totalAmount: totalDebit,
        createdBy: user.id,
        entries: {
          create: entries.map(entry => ({
            debitLedgerId: entry.type === 'DEBIT' ? parseInt(entry.ledgerId) : null,
            creditLedgerId: entry.type === 'CREDIT' ? parseInt(entry.ledgerId) : null,
            amount: parseFloat(entry.amount),
            description: entry.description || narration
          }))
        }
      },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        }
      }
    });

    res.json(voucher);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all vouchers
exports.getVouchers = async (req, res) => {
  try {
    const { voucherType, startDate, endDate, status } = req.query;

    const where = {};
    if (voucherType) where.voucherType = voucherType;
    if (status) where.status = status;

    // Enforce branch filter for non-admins
    if (req.user.role !== 'admin') {
      // Support for both new (branchId) and legacy (creator based) vouchers
      where.OR = [
        { branchId: req.user.branchId },
        {
          AND: [
            { branchId: null },
            { creator: { branchId: req.user.branchId } }
          ]
        }
      ];
    } else if (req.query.branchId) {
      // Optional filter for admins
      where.branchId = parseInt(req.query.branchId);
    }

    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    }

    const vouchers = await prisma.voucher.findMany({
      where,
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        },
        creator: {
          select: {
            id: true,
            name: true,
            username: true
          }
        },
        noteItems: {
          include: {
            ledger: true
          }
        },
        branch: true
      },
      orderBy: { date: 'desc' }
    });

    res.json(vouchers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get single voucher
exports.getVoucher = async (req, res) => {
  try {
    const { id } = req.params;

    const voucher = await prisma.voucher.findUnique({
      where: { id: parseInt(id) },
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        },
        creator: {
          select: {
            id: true,
            name: true,
            username: true
          }
        },
        noteItems: {
          include: {
            ledger: true
          }
        },
        branch: true
      }
    });

    if (!voucher) {
      return res.status(404).json({ error: 'Voucher not found' });
    }

    res.json(voucher);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Cancel voucher
exports.cancelVoucher = async (req, res) => {
  try {
    const { id } = req.params;

    const voucher = await prisma.voucher.update({
      where: { id: parseInt(id) },
      data: { status: 'CANCELLED' }
    });

    res.json(voucher);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update Voucher
exports.updateVoucher = async (req, res) => {
  const { id } = req.params;
  const { 
    date, narration, reference, totalAmount, 
    entries,
    receiptAccount, incomeAccount, // Receipt
    paymentAccount, expenseAccount, // Payment
    fromAccount, toAccount          // Contra
  } = req.body;

  // Robustly determine finalAmount from body or totalAmount, ensuring it is a valid number.
  let finalAmount = undefined;
  const rawAmt = totalAmount !== undefined ? totalAmount : req.body.amount;
  if (rawAmt !== undefined && rawAmt !== null && rawAmt !== '') {
    finalAmount = parseFloat(rawAmt);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Delete existing entries (Explicitly delete journal entries for this voucher)
      await tx.journalEntry.deleteMany({
        where: { voucherId: parseInt(id) }
      });

      // 2. Construct entries to create
      let entriesToCreate = [];

      if (entries && Array.isArray(entries) && entries.length > 0) {
        entriesToCreate = entries.map(e => {
          const amt = parseFloat(e.amount);
          if (isNaN(amt)) throw new Error(`Invalid amount in entry for ledger: ${e.ledgerId || 'unknown'}`);
          
          return {
            debitLedgerId: e.debitLedgerId ? parseInt(e.debitLedgerId) : (e.type === 'DEBIT' ? parseInt(e.ledgerId) : null),
            creditLedgerId: e.creditLedgerId ? parseInt(e.creditLedgerId) : (e.type === 'CREDIT' ? parseInt(e.ledgerId) : null),
            amount: amt,
            description: e.description || narration
          };
        });
      } else if (receiptAccount && incomeAccount) {
        if (isNaN(parseFloat(finalAmount))) throw new Error('Receipt amount is required and must be a number');
        entriesToCreate = [
          { debitLedgerId: parseInt(receiptAccount), amount: finalAmount, description: narration },
          { creditLedgerId: parseInt(incomeAccount), amount: finalAmount, description: narration }
        ];
      } else if (paymentAccount && expenseAccount) {
        if (isNaN(parseFloat(finalAmount))) throw new Error('Payment amount is required and must be a number');
        entriesToCreate = [
          { debitLedgerId: parseInt(expenseAccount), amount: finalAmount, description: narration },
          { creditLedgerId: parseInt(paymentAccount), amount: finalAmount, description: narration }
        ];
      } else if (fromAccount && toAccount) {
        if (isNaN(parseFloat(finalAmount))) throw new Error('Contra amount is required and must be a number');
        entriesToCreate = [
          { debitLedgerId: parseInt(toAccount), amount: finalAmount, description: narration },
          { creditLedgerId: parseInt(fromAccount), amount: finalAmount, description: narration }
        ];
      }

      if (entriesToCreate.length === 0) {
        throw new Error('No valid entries or account mapping found for update. Please ensure all required accounts are selected.');
      }

      // Validating IDs to prevent NaN in DB
      for (const entry of entriesToCreate) {
        if (entry.debitLedgerId && isNaN(entry.debitLedgerId)) throw new Error('Invalid Debit Ledger ID');
        if (entry.creditLedgerId && isNaN(entry.creditLedgerId)) throw new Error('Invalid Credit Ledger ID');
      }

      // 3. Update voucher record and create new entries
      const voucherUpdateData = {
        date: date ? new Date(date) : undefined,
        narration,
        reference,
        totalAmount: isNaN(parseFloat(finalAmount)) ? undefined : parseFloat(finalAmount),
        entries: {
          create: entriesToCreate
        }
      };

      if (req.body.branchId) {
        const bId = parseInt(req.body.branchId);
        if (!isNaN(bId)) voucherUpdateData.branchId = bId;
      }

      const voucher = await tx.voucher.update({
        where: { id: parseInt(id) },
        data: voucherUpdateData,
        include: {
          entries: true
        }
      });

      return voucher;
    });

    res.json(result);
  } catch (err) {
    console.error('Voucher update failed:', err.message);
    res.status(400).json({ error: err.message }); // Changed to 400 for validation errors
  }
};

// Delete Voucher
exports.deleteVoucher = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.voucher.delete({
      where: { id: parseInt(id) }
    });
    res.json({ message: 'Voucher deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== HELPER FUNCTIONS ====================

async function calculateLedgerBalance(ledgerId) {
  const ledger = await prisma.ledger.findUnique({
    where: { id: ledgerId }
  });

  if (!ledger) return 0;

  // Get all debit entries
  const debitEntries = await prisma.journalEntry.findMany({
    where: {
      debitLedgerId: ledgerId,
      voucher: { status: 'POSTED' }
    }
  });

  // Get all credit entries
  const creditEntries = await prisma.journalEntry.findMany({
    where: {
      creditLedgerId: ledgerId,
      voucher: { status: 'POSTED' }
    }
  });

  const totalDebit = debitEntries.reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const totalCredit = creditEntries.reduce((sum, e) => sum + parseFloat(e.amount), 0);

  // Calculate balance based on ledger type
  let balance = parseFloat(ledger.openingBalance);

  if (ledger.balanceType === 'DEBIT') {
    balance = balance + totalDebit - totalCredit;
  } else {
    balance = balance + totalCredit - totalDebit;
  }

  return balance;
}

exports.calculateLedgerBalance = calculateLedgerBalance;

// ==================== BULK POSTING ====================

/**
 * Bulk Post Transactions for a given date range.
 */
exports.bulkPostTransactions = async (req, res) => {
  try {
    const { fromDate, toDate, transactionTypes } = req.body;
    const userId = req.user ? req.user.id : 1;

    if (!fromDate || !toDate) {
      return res.status(400).json({ error: 'Please provide fromDate and toDate' });
    }

    const start = new Date(fromDate);
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);

    const results = {
      sales: { total: 0, processed: 0, errors: [] },
      purchases: { total: 0, processed: 0, errors: [] },
      expenses: { total: 0, processed: 0, errors: [] },
      payments: { total: 0, processed: 0, errors: [] }
    };

    // 1. Process Sales
    if (!transactionTypes || transactionTypes.includes('SALES')) {
      const sales = await prisma.sale.findMany({
        where: { saleDate: { gte: start, lte: end } },
        include: { customer: true }
      });
      results.sales.total = sales.length;

      for (const sale of sales) {
        try {
          await prisma.$transaction(async (tx) => {
            await tx.journalEntry.deleteMany({ where: { voucher: { reference: sale.invoiceNumber } } });
            await tx.voucher.deleteMany({ where: { reference: sale.invoiceNumber } });
            await processSalePosting(tx, sale, userId);
          });
          results.sales.processed++;
        } catch (err) {
          results.sales.errors.push({ id: sale.id, error: err.message });
        }
      }
    }

    // 2. Process Purchases
    if (!transactionTypes || transactionTypes.includes('PURCHASE')) {
      const purchases = await prisma.purchase.findMany({
        where: { purchaseDate: { gte: start, lte: end } },
        include: { supplier: true }
      });
      results.purchases.total = purchases.length;

      for (const purchase of purchases) {
        try {
          await prisma.$transaction(async (tx) => {
            const billRef = purchase.invoiceNumber || purchase.id.toString();
            await tx.journalEntry.deleteMany({ where: { voucher: { reference: billRef } } });
            await tx.voucher.deleteMany({ where: { reference: billRef } });
            await processPurchasePosting(tx, purchase, userId);
          });
          results.purchases.processed++;
        } catch (err) {
          results.purchases.errors.push({ id: purchase.id, error: err.message });
        }
      }
    }

    // 3. Process Expenses
    if (!transactionTypes || transactionTypes.includes('EXPENSE')) {
      const expenses = await prisma.expense.findMany({
        where: { date: { gte: start, lte: end } }
      });
      results.expenses.total = expenses.length;

      for (const expense of expenses) {
        try {
          await prisma.$transaction(async (tx) => {
            const expRef = `EXP-${expense.id}`;
            await tx.journalEntry.deleteMany({ where: { voucher: { reference: expRef } } });
            await tx.voucher.deleteMany({ where: { reference: expRef } });
            await postTransaction(tx, 'EXPENSE', expense, userId, expRef, expense.title);
          });
          results.expenses.processed++;
        } catch (err) {
          results.expenses.errors.push({ id: expense.id, error: err.message });
        }
      }
    }

    // 4. Process Payments/Receipts
    if (!transactionTypes || transactionTypes.includes('PAYMENT') || transactionTypes.includes('RECEIPT')) {
      const payments = await prisma.payment.findMany({
        where: { paymentDate: { gte: start, lte: end } },
        include: { customer: true, supplier: true }
      });
      results.payments.total = payments.length;

      for (const payment of payments) {
        try {
          await prisma.$transaction(async (tx) => {
            const payRef = payment.reference || `PAY-${payment.id}`;
            await tx.journalEntry.deleteMany({ where: { voucher: { reference: payRef } } });
            await tx.voucher.deleteMany({ where: { reference: payRef } });
            await postTransaction(tx, payment.type.toUpperCase(), payment, userId, payRef, payment.description);
          });
          results.payments.processed++;
        } catch (err) {
          results.payments.errors.push({ id: payment.id, error: err.message });
        }
      }
    }

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Repost a single transaction to finance (Admin Only)
 * Supports SALE, PURCHASE, EXPENSE, PAYMENT, RECEIPT
 */
exports.repostSingleTransaction = async (req, res) => {
  try {
    const { type, id } = req.params;
    const userId = req.user ? req.user.id : 1;

    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can perform manual posting.' });
    }

    const { processSalePosting, processPurchasePosting } = require('../utils/accountingHelper');

    const result = await prisma.$transaction(async (tx) => {
      let reference = '';

      if (type.toUpperCase() === 'SALE') {
        const sale = await tx.sale.findUnique({ where: { id: parseInt(id) }, include: { customer: true } });
        if (!sale) throw new Error('Sale not found');
        reference = sale.invoiceNumber;

        await tx.journalEntry.deleteMany({ where: { voucher: { reference } } });
        await tx.voucher.deleteMany({ where: { reference } });
        await processSalePosting(tx, sale, userId);
      }
      else if (type.toUpperCase() === 'PURCHASE') {
        const purchase = await tx.purchase.findUnique({ where: { id: parseInt(id) }, include: { supplier: true } });
        if (!purchase) throw new Error('Purchase not found');
        reference = purchase.invoiceNumber || purchase.id.toString();

        await tx.journalEntry.deleteMany({ where: { voucher: { reference } } });
        await tx.voucher.deleteMany({ where: { reference } });
        await processPurchasePosting(tx, purchase, userId);
      }
      else if (['EXPENSE', 'PAYMENT', 'RECEIPT'].includes(type.toUpperCase())) {
        const modelName = type.toLowerCase();
        const transaction = await tx[modelName].findUnique({
          where: { id: parseInt(id) },
          include: {
            customer: true,
            supplier: true
          }
        });
        if (!transaction) throw new Error(`${type} not found`);

        reference = transaction.reference || (type.toUpperCase() === 'EXPENSE' ? `EXP-${transaction.id}` : `PAY-${transaction.id}`);

        await tx.journalEntry.deleteMany({ where: { voucher: { reference } } });
        await tx.voucher.deleteMany({ where: { reference } });

        const description = transaction.title || transaction.description || `${type} #${id}`;
        await postTransaction(tx, type.toUpperCase(), transaction, userId, reference, description);
      }
      // Add more types as needed...

      return { message: `${type} #${id} posted successfully to finance.`, reference };
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};
