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
          netWeight: item.netWeight,
          purity: item.purity || item.touch,
          metalRate: item.metalRate,
          makingCharge: item.makingCharge,
          makingChargeType: item.makingChargeType,
          stoneCharges: item.stoneCharges,
          gstPercent: item.taxRate || 3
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
          unitPrice: parseFloat(item.unitPrice),
          discountAmount: parseFloat(item.discountAmount || 0),
          total: row.grandTotal,
          taxAmount: row.gstAmount,
          taxRate: parseFloat(item.taxRate || 3),
          grossWeight: item.grossWeight,
          netWeight: item.netWeight,
          stoneWeight: item.stoneWeight,
          purity: item.purity,
          makingCharge: item.makingCharge,
          makingChargeType: item.makingChargeType,
          stoneCharges: item.stoneCharges,
          metalRate: item.metalRate,
          pureWeight: row.pureWeight
        });

        // Update Stock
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
          items: { create: saleItemsData }
        },
        include: { customer: true }
      });

      // 5. FINANCIAL POSTING
      const entries = [];
      const ref = sale.invoiceNumber;

      // A. Credits (Sales, Making, Stone, Tax)
      const postingRoles = [
        { role: 'METAL_SALES', amount: totals.metal },
        { role: 'MAKING_COLLECTED', amount: totals.making },
        { role: 'STONE_SALES', amount: totals.stone }, // Optional if stone included in sales
        { role: 'TAX_OUTPUT', amount: totals.tax }
      ];

      for (const r of postingRoles) {
        if (r.amount > 0) {
          try {
            const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', r.role);
            entries.push({ ledgerId: l.id, side: 'CREDIT', amount: r.amount, description: `Sales: ${r.role}` });
          } catch (e) {
            // If stone sales not mapped, combine with metal sales
            if (r.role === 'STONE_SALES') {
              const sl = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'METAL_SALES');
              const existing = entries.find(e => e.ledgerId === sl.id && e.side === 'CREDIT');
              if (existing) existing.amount += r.amount;
              else entries.push({ ledgerId: sl.id, side: 'CREDIT', amount: r.amount, description: 'Sales: Metal + Stone' });
            } else throw e;
          }
        }
      }

      // Round Off
      if (Math.abs(sale.roundOffAmount) > 0) {
        const rl = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'ROUND_OFF');
        entries.push({ ledgerId: rl.id, side: sale.roundOffAmount > 0 ? 'CREDIT' : 'DEBIT', amount: Math.abs(sale.roundOffAmount) });
      }

      // B. Debits (Customer Account)
      const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer?.name || 'Walk-in Customer', 'Sundry Debtors');
      entries.push({ ledgerId: customerLedger.id, side: 'DEBIT', amount: grandTotal, description: `Sales Invoice #${ref}` });

      // C. Post Main Voucher
      await VoucherPostingService.postVoucher(tx, {
        type: 'SALES', date: effectiveDate, reference: ref, branchId, userId: user.id
      }, entries);

      // D. Handle Receipt (If paid)
      if (finalPaid > 0) {
        const payRole = paymentMethod.toLowerCase().includes('bank') ? 'BANK' : 'CASH';
        const assetLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', payRole).catch(() =>
          FinancePostingEngine.resolvePartyLedger(tx, payRole === 'CASH' ? 'Cash' : 'Bank Account', payRole === 'CASH' ? 'Cash-in-Hand' : 'Bank Accounts')
        );

        await VoucherPostingService.postVoucher(tx, {
          type: 'RECEIPT', date: effectiveDate, reference: ref, branchId, userId: user.id
        }, [
          { ledgerId: assetLedger.id, side: 'DEBIT', amount: finalPaid, description: `Receipt for #${ref}` },
          { ledgerId: customerLedger.id, side: 'CREDIT', amount: finalPaid, description: `Payment from Customer` }
        ]);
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
    if (branchId) where.branchId = parseInt(branchId);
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
        salesman: { select: { name: true } } // Include salesman name
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(sales);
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
