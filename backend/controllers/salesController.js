const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');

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
      // Fetch Branch Settings for Bill Date
      const branch = await tx.branch.findUnique({ where: { id: branchId } });
      const effectiveDate = saleDate ? new Date(saleDate) : (branch?.billDate || new Date());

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
          data: { 
            quantity: { decrement: parseInt(item.quantity) },
            grossWeight: { decrement: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
            netWeight: { decrement: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
          }
        });
      }

      const grandTotal = parseFloat((totals.taxable + totals.tax - parseFloat(discount) + (parseFloat(roundOffAmount) || 0)).toFixed(2));
      const finalPaid = parseFloat(paidAmount || 0);

      const invoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'SALES', effectiveDate);
      const sale = await tx.sale.create({
        data: {
          invoiceNumber,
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
        const { processSalePosting } = require('../utils/accountingHelper');
        // We pass the full sale object (including items and customer) to the helper
        await processSalePosting(tx, sale, user.id);
      } catch (finError) {
        console.error("Finance Posting Failed:", finError);
        throw new Error(`Finance Error: ${finError.message}`);
      }

      // 6. AML COMPLIANCE CHECK
      const AMLService = require('../utils/amlService');
      const amlCheck = await AMLService.runCheck({
        transactionId: sale.id,
        transactionType: 'Sale',
        customerId: sale.customerId,
        amount: sale.totalAmount,
        branchId: branchId,
        userId: user.id
      });

      if (amlCheck.flagged) {
        // According to UAE compliance, high risk transactions may need blocking
        // However, in a real ERP, we might allow save but block delivery/dispatch 
        // For this task, we'll mark it flagged for the dashboard
        console.log(`[AML] Transaction ${sale.invoiceNumber} flagged for follow-up.`);
      }

      return { ...sale, amlFlagged: amlCheck.flagged, amlCheckId: amlCheck.id };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Sales Creation Failed:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getAllSales = async (req, res) => {
  const { startDate, endDate, terminalId, invoiceNumber, customerId } = req.query;
  let branchId = req.query.branchId;

  // Enforce branch filter for non-admin users
  if (req.user.role !== 'admin') {
    branchId = req.user.branchId;
  }

  try {
    const where = {
      status: 'COMPLETED' // Show only completed sales as requested
    };
    if (branchId && branchId !== 'undefined' && branchId !== 'null') {
      where.branchId = parseInt(branchId);
    }
    if (terminalId) where.terminalId = parseInt(terminalId);
    if (invoiceNumber) where.invoiceNumber = invoiceNumber;
    if (customerId) where.customerId = parseInt(customerId);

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
        items: {
          include: {
            product: true,
            stones: { include: { stone: true } }
          }
        },
        salesman: { select: { name: true } }
      },
      orderBy: [
        { saleDate: 'desc' },
        { createdAt: 'desc' }
      ]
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
          data: { 
            quantity: { increment: item.quantity },
            grossWeight: { increment: parseFloat(item.grossWeight || 0) },
            netWeight: { increment: parseFloat(item.netWeight || 0) }
          }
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
