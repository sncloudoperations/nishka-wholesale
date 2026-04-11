const prisma = require('../utils/prismaClient');

// Get All Branches
exports.getBranches = async (req, res) => {
  try {
    const isGlobal = req.user.role === 'admin' || req.user.branchType === 'HEAD_OFFICE';
    const where = isGlobal ? {} : { id: req.user.branchId };

    const branches = await prisma.branch.findMany({
      where,
      include: {
        calculationProfile: true,
        _count: {
          select: { users: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(branches);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getBranchById = async (req, res) => {
  const { id } = req.params;
  const branchId = parseInt(id);
  if (isNaN(branchId)) {
    return res.status(400).json({ message: 'Invalid Branch ID' });
  }

  try {
    // Non-global users can only see their own branch details
    const isGlobal = req.user.role === 'admin' || req.user.branchType === 'HEAD_OFFICE';
    if (!isGlobal && req.user.branchId !== branchId) {
      return res.status(403).json({ message: 'Access denied. You can only view your own branch.' });
    }

    const branch = await prisma.branch.findUnique({
      where: { id: branchId },
      include: {
        calculationProfile: {
          include: { formulas: true }
        }
      }
    });
    if (!branch) return res.status(404).json({ message: 'Branch not found' });
    res.json(branch);
  } catch (error) {
    console.error('API ERROR: getBranchById failed', error);
    res.status(500).json({ error: error.message });
  }
};

// Create Branch
exports.createBranch = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can create branches' });
  }
  try {
    const { 
      name, address, phone, email, type, storeNumber, cashLimit, refundLimit, 
      state, country, currencySymbol, defaultBankId, gstin, billDate,
      ownGoldCashPercent, otherGoldCashPercent, finessDeductPercent,
      insuranceLimit, barcodePrinter, invoiceTemplate, planetTaxEnabled, oldAutoCalculation, settlementApproval
    } = req.body;
    
    // Handle file upload
    const insuranceLogoUrl = req.file ? `/uploads/${req.file.filename}` : null;
    
    const branch = await prisma.branch.create({
      data: {
        name,
        address,
        phone,
        email,
        type: type || 'BRANCH',
        storeNumber,
        cashLimit: cashLimit ? parseFloat(cashLimit) : 0,
        refundLimit: refundLimit ? parseFloat(refundLimit) : 0,
        state,
        country,
        currencySymbol,
        defaultBankId: defaultBankId ? parseInt(defaultBankId) : null,
        gstin,
        billDate: billDate ? new Date(billDate) : new Date(),
        currentFinancialYearId: req.body.currentFinancialYearId ? parseInt(req.body.currentFinancialYearId) : null,
        calculationProfileId: req.body.calculationProfileId ? parseInt(req.body.calculationProfileId) : null,
        ownGoldCashPercent: ownGoldCashPercent ? parseFloat(ownGoldCashPercent) : 0,
        otherGoldCashPercent: otherGoldCashPercent ? parseFloat(otherGoldCashPercent) : 0,
        finessDeductPercent: finessDeductPercent ? parseFloat(finessDeductPercent) : 0,
        insuranceLimit: insuranceLimit ? parseFloat(insuranceLimit) : 0,
        barcodePrinter: barcodePrinter || null,
        invoiceTemplate: invoiceTemplate || 'sales_invoice',
        insuranceLogoUrl: insuranceLogoUrl,
        planetTaxEnabled: planetTaxEnabled === 'true' || planetTaxEnabled === true,
        oldAutoCalculation: oldAutoCalculation === 'true' || oldAutoCalculation === true,
        settlementApproval: settlementApproval === 'true' || settlementApproval === true
      }
    });
    res.status(201).json(branch);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update Branch
exports.updateBranch = async (req, res) => {
  const { id } = req.params;
  const branchId = parseInt(id);
  if (isNaN(branchId)) return res.status(400).json({ message: 'Invalid Branch ID' });

  const { 
    name, address, phone, email, isActive, type, storeNumber, cashLimit, refundLimit, 
    state, country, currencySymbol, defaultBankId, gstin, billDate,
    ownGoldCashPercent, otherGoldCashPercent, finessDeductPercent,
    insuranceLimit, barcodePrinter, invoiceTemplate, planetTaxEnabled, oldAutoCalculation, settlementApproval
  } = req.body;

  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can update branches' });
  }

  try {
    const updateData = {
      name,
      address,
      phone,
      email,
      isActive: isActive === 'true' || isActive === true,
      type,
      storeNumber,
      cashLimit: cashLimit ? parseFloat(cashLimit) : 0,
      refundLimit: refundLimit ? parseFloat(refundLimit) : 0,
      state,
      country,
      currencySymbol,
      defaultBankId: defaultBankId ? parseInt(defaultBankId) : null,
      gstin,
      billDate: billDate ? new Date(billDate) : new Date(),
      currentFinancialYearId: req.body.currentFinancialYearId ? parseInt(req.body.currentFinancialYearId) : null,
      calculationProfileId: req.body.calculationProfileId ? parseInt(req.body.calculationProfileId) : null,
      ownGoldCashPercent: ownGoldCashPercent ? parseFloat(ownGoldCashPercent) : 0,
      otherGoldCashPercent: otherGoldCashPercent ? parseFloat(otherGoldCashPercent) : 0,
      finessDeductPercent: finessDeductPercent ? parseFloat(finessDeductPercent) : 0,
      insuranceLimit: insuranceLimit ? parseFloat(insuranceLimit) : 0,
      barcodePrinter: barcodePrinter || null,
      invoiceTemplate: invoiceTemplate || 'sales_invoice',
      planetTaxEnabled: planetTaxEnabled === 'true' || planetTaxEnabled === true,
      oldAutoCalculation: oldAutoCalculation === 'true' || oldAutoCalculation === true,
      settlementApproval: settlementApproval === 'true' || settlementApproval === true
    };

    if (req.file) {
      updateData.insuranceLogoUrl = `/uploads/${req.file.filename}`;
    }

    const branch = await prisma.branch.update({
      where: { id: branchId },
      data: updateData
    });
    res.json(branch);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete Branch
exports.deleteBranch = async (req, res) => {
  const { id } = req.params;
  const branchId = parseInt(id);
  if (isNaN(branchId)) return res.status(400).json({ message: 'Invalid Branch ID' });

  try {
    // Check if branch has associated data
    const usersCount = await prisma.user.count({ where: { branchId: branchId } });
    if (usersCount > 0) {
      return res.status(400).json({ message: 'Cannot delete branch with assigned users' });
    }

    await prisma.branch.delete({ where: { id: branchId } });
    res.json({ message: 'Branch deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update Invoice Settings for a Branch
exports.updateInvoiceSettings = async (req, res) => {
  const { id } = req.params;
  const branchId = parseInt(id);
  if (isNaN(branchId)) return res.status(400).json({ message: 'Invalid Branch ID' });

  const { invoiceSettings } = req.body;

  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can update invoice settings' });
  }

  try {
    const branch = await prisma.branch.update({
      where: { id: branchId },
      data: { invoiceSettings }
    });
    res.json(branch);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
// Perform Day Closing for a Specific Branch
exports.performBranchDayClosing = async (req, res) => {
  const { id } = req.params;
  const branchId = parseInt(id);
  if (isNaN(branchId)) return res.status(400).json({ message: 'Invalid Branch ID' });

  // Access control
  const isGlobal = req.user.role === 'admin' || req.user.branchType === 'HEAD_OFFICE';
  if (!isGlobal && req.user.branchId !== branchId) {
    return res.status(403).json({ message: 'Access denied. You can only perform day closing for your own branch.' });
  }

  try {
    const branch = await prisma.branch.findUnique({
      where: { id: branchId }
    });
    if (!branch) {
      return res.status(404).json({ error: 'Branch not found' });
    }

    const currentBillDate = new Date(branch.billDate);
    // Normalize to start of day for comparison
    const startOfDay = new Date(currentBillDate);
    startOfDay.setHours(0, 0, 0, 0);

    // Normalize to end of day
    const endOfDay = new Date(currentBillDate);
    endOfDay.setHours(23, 59, 59, 999);


    // 1. Check for Pending Sales
    const pendingSales = await prisma.sale.count({
      where: {
        branchId: branchId,
        saleDate: {
          gte: startOfDay,
          lte: endOfDay
        },
        status: { not: 'completed' }
      }
    });

    if (pendingSales > 0) {
      return res.status(400).json({
        error: 'Day Closing Failed',
        reason: `There are ${pendingSales} pending sales for ${currentBillDate.toDateString()} in this branch. Please complete or cancel them.`
      });
    }

    // 2. Check for Pending Purchases
    const pendingPurchases = await prisma.purchase.count({
      where: {
        branchId: branchId,
        purchaseDate: {
          gte: startOfDay,
          lte: endOfDay
        },
        status: { not: 'completed' }
      }
    });

    if (pendingPurchases > 0) {
      return res.status(400).json({
        error: 'Day Closing Failed',
        reason: `There are ${pendingPurchases} pending purchases in this branch. Please complete them.`
      });
    }

    // 3. Check for Pending Stock Transfers
    const pendingTransfers = await prisma.stockTransfer.count({
      where: {
        fromBranchId: branchId,
        transferDate: {
          gte: startOfDay,
          lte: endOfDay
        },
        status: 'PENDING'
      }
    });

    if (pendingTransfers > 0) {
      return res.status(400).json({
        error: 'Day Closing Failed',
        reason: `There are ${pendingTransfers} pending stock transfers given today from this branch.`
      });
    }

    // Advance the date
    const nextDate = new Date(currentBillDate);
    nextDate.setDate(nextDate.getDate() + 1);

    await prisma.branch.update({
      where: { id: branchId },
      data: { billDate: nextDate }
    });

    res.json({
      success: true,
      message: `Day Closed Successfully for ${branch.name}`,
      newDate: nextDate,
      previousDate: currentBillDate
    });

  } catch (error) {
    console.error("Branch Day closing error:", error);
    res.status(500).json({ error: error.message });
  }
};
