const prisma = require('../utils/prismaClient');

// Get All Branches
exports.getBranches = async (req, res) => {
  try {
    const isGlobal = req.user.role === 'admin' || req.user.branchType === 'HEAD_OFFICE';
    const where = isGlobal ? {} : { id: req.user.branchId };

    const branches = await prisma.branch.findMany({
      where,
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
  console.log('API: getBranchById hit', { id, branchId });
  if (isNaN(branchId)) {
    console.warn('API: Invalid Branch ID received:', id);
    return res.status(400).json({ message: 'Invalid Branch ID' });
  }

  try {
    // Non-global users can only see their own branch details
    const isGlobal = req.user.role === 'admin' || req.user.branchType === 'HEAD_OFFICE';
    if (!isGlobal && req.user.branchId !== branchId) {
      return res.status(403).json({ message: 'Access denied. You can only view your own branch.' });
    }

    console.log('API: Fetching branch from DB...', branchId);
    const branch = await prisma.branch.findUnique({
      where: { id: branchId }
    });
    console.log('API: Branch found:', branch ? branch.name : 'NOT FOUND');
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
    const { name, address, phone, email, type, storeNumber, cashLimit, refundLimit, state, defaultBankId, gstin } = req.body;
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
        defaultBankId: defaultBankId ? parseInt(defaultBankId) : null,
        gstin,
        currentFinancialYearId: req.body.currentFinancialYearId ? parseInt(req.body.currentFinancialYearId) : null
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

  const { name, address, phone, email, isActive, type, storeNumber, cashLimit, refundLimit, state, defaultBankId, gstin } = req.body;

  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can update branches' });
  }

  try {
    const branch = await prisma.branch.update({
      where: { id: branchId },
      data: {
        name,
        address,
        phone,
        email,
        isActive,
        type,
        storeNumber,
        cashLimit: cashLimit ? parseFloat(cashLimit) : 0,
        refundLimit: refundLimit ? parseFloat(refundLimit) : 0,
        state,
        defaultBankId: defaultBankId ? parseInt(defaultBankId) : null,
        gstin,
        currentFinancialYearId: req.body.currentFinancialYearId ? parseInt(req.body.currentFinancialYearId) : null
      }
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
