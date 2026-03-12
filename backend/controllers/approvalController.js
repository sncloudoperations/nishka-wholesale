const prisma = require('../utils/prismaClient');
const sequenceUtils = require('../utils/sequenceUtils');

// Create Approval Voucher (Issue or Receipt)
exports.createApproval = async (req, res) => {
  const { 
    type, 
    customerId, 
    supplierId, 
    items, 
    branchId: bodyBranchId, 
    roundOffAmount, 
    otherCharges, 
    boardRate, 
    remarks,
    date
  } = req.body;
  const user = req.user;

  // 1. Branch Context
  let branchId = user?.role === 'admin'
    ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId)
    : user?.branchId;

  if (!branchId || isNaN(parseInt(branchId))) {
    return res.status(403).json({ error: 'Unauthorized: No valid branch assigned or selected.' });
  }
  branchId = parseInt(branchId);

  if (!items || items.length === 0) return res.status(400).json({ error: 'Approval must have at least one item' });
  if (!['ISSUE', 'RECEIPT'].includes(type)) return res.status(400).json({ error: 'Invalid approval type' });

  console.log('Creating Approval:', { type, supplierId, customerId, branchId, date, itemCount: items?.length });

  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Resolve effective date
      const branch = await tx.branch.findUnique({ where: { id: branchId } });
      if (!branch) throw new Error('Branch not found');
      
      const effectiveDate = date ? new Date(date) : (branch?.billDate || new Date());
      console.log('Effective Date:', effectiveDate);

      // 2. Generate Voucher Number
      const voucherType = type === 'ISSUE' ? 'APPROVAL_ISSUE' : 'APPROVAL_RECEIPT';
      const voucherNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, voucherType, effectiveDate);
      console.log('Generated Voucher Number:', voucherNumber);

      // 3. Process Items
      let subTotal = 0;
      let taxAmount = 0;

      const processedItems = items.map((item, idx) => {
        const metalValue = parseFloat(item.metalValue) || 0;
        const itemTaxAmount = parseFloat(item.taxAmount) || 0;
        const totalAmount = parseFloat(item.totalAmount) || 0;

        subTotal += metalValue + (parseFloat(item.otherCharges) || 0);
        taxAmount += itemTaxAmount;

        const processed = {
          categoryId: item.categoryId ? parseInt(item.categoryId) : null,
          productName: item.productName,
          quantity: parseInt(item.quantity) || 1,
          grossWeight: parseFloat(item.grossWeight) || 0,
          stoneWeight: parseFloat(item.stoneWeight) || 0,
          netWeight: parseFloat(item.netWeight) || 0,
          purity: item.purity,
          metalRate: parseFloat(item.metalRate) || 0,
          metalValue: metalValue,
          taxPercent: parseFloat(item.taxPercent) || 0,
          taxAmount: itemTaxAmount,
          otherCharges: parseFloat(item.otherCharges) || 0,
          totalAmount: totalAmount
        };
        
        console.log(`Processed Item ${idx + 1}:`, processed.productName, processed.totalAmount);
        return processed;
      });

      const otherChargesHeader = parseFloat(otherCharges) || 0;
      const roundOff = parseFloat(roundOffAmount) || 0;
      const grandTotal = subTotal + taxAmount + otherChargesHeader + roundOff;

      console.log('Header Calculations:', { subTotal, taxAmount, grandTotal });

      // 4. Create Approval Record
      const approval = await tx.approvalVoucher.create({
        data: {
          voucherNumber,
          date: effectiveDate,
          type,
          branchId,
          customerId: customerId ? parseInt(customerId) : null,
          supplierId: supplierId ? parseInt(supplierId) : null,
          subTotal,
          taxAmount,
          grandTotal,
          otherCharges: otherChargesHeader,
          roundOffAmount: roundOff,
          boardRate: parseFloat(boardRate) || 0,
          remarks,
          status: 'COMPLETED',
          items: { create: processedItems }
        },
        include: { 
          items: { include: { category: true } },
          customer: true,
          supplier: true,
          branch: true
        }
      });

      return approval;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Approval Create Error Details:', {
      message: error.message,
      stack: error.stack,
      requestBody: req.body
    });
    res.status(500).json({ error: error.message, details: error.stack });
  }
};

// Get Approval Vouchers
exports.getApprovals = async (req, res) => {
  const { branchId, type, startDate, endDate } = req.query;
  const user = req.user;

  try {
    const where = {};
    if (user.role === 'admin') {
      if (branchId) where.branchId = parseInt(branchId);
    } else {
      where.branchId = user.branchId;
    }

    if (type) where.type = type;
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }

    const approvals = await prisma.approvalVoucher.findMany({
      where,
      include: {
        customer: true,
        supplier: true,
        branch: true,
        items: { include: { category: true } }
      },
      orderBy: { date: 'desc' }
    });

    res.json(approvals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get Single Approval
exports.getApprovalById = async (req, res) => {
  const { id } = req.params;
  try {
    const approval = await prisma.approvalVoucher.findUnique({
      where: { id: parseInt(id) },
      include: {
        customer: true,
        supplier: true,
        branch: true,
        items: { include: { category: true } }
      }
    });

    if (!approval) return res.status(404).json({ error: 'Approval not found' });
    res.json(approval);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete Approval
exports.deleteApproval = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.approvalVoucher.delete({
      where: { id: parseInt(id) }
    });
    res.json({ message: 'Approval deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
