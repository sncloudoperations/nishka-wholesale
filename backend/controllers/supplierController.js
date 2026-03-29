const prisma = require('../utils/prismaClient');

// Get all suppliers
exports.getSuppliers = async (req, res) => {
  try {
    const { kycStatus } = req.query;
    const where = {};
    if (kycStatus) {
      where.kycStatus = kycStatus;
    }

    const suppliers = await prisma.supplier.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        tds: true,
        _count: {
          select: { purchases: true }
        }
      }
    });
    res.json(suppliers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create supplier
exports.createSupplier = async (req, res) => {
  const { name, phone, email, address, gstNumber, contactPerson, state, tdsId, panNumber, kycStatus } = req.body;
  try {
    const supplier = await prisma.supplier.create({
      data: {
        name,
        phone,
        email,
        address,
        gstNumber,
        contactPerson,
        state,
        tdsId: tdsId ? parseInt(tdsId) : null,
        panNumber,
        kycStatus: kycStatus || 'Pending'
      }
    });
    res.status(201).json(supplier);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update supplier
const FinanceCorrectionService = require('../services/financeCorrectionService');

// Update supplier
exports.updateSupplier = async (req, res) => {
  const { id } = req.params;
  const { name, phone, email, address, gstNumber, contactPerson, state, tdsId, panNumber, kycStatus } = req.body;
  try {
    // 1. Get current supplier state to check for changes
    const currentSupplier = await prisma.supplier.findUnique({ where: { id: parseInt(id) } });

    // 2. Update Supplier
    const supplier = await prisma.supplier.update({
      where: { id: parseInt(id) },
      data: {
        name,
        phone,
        email,
        address,
        gstNumber,
        contactPerson,
        state,
        tdsId: tdsId ? parseInt(tdsId) : (tdsId === null ? null : undefined),
        panNumber,
        kycStatus
      }
    });

    // 3. Retroactive Correction: If state changed, update purchase taxes
    if (currentSupplier && currentSupplier.state !== state) {
      // Run asynchronously to avoid blocking the response
      FinanceCorrectionService.repostSupplierPurchases(supplier.id, state)
        .catch(err => console.error('Background Tax Repost Failed:', err));
    }

    res.json(supplier);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Delete supplier
exports.deleteSupplier = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.supplier.delete({ where: { id: parseInt(id) } });
    res.json({ message: 'Supplier deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
