const prisma = require('../utils/prismaClient');

// Get all suppliers
exports.getSuppliers = async (req, res) => {
  try {
    const { kycStatus, approvalStatus, isActive, assignedTo } = req.query;
    const where = {};
    if (kycStatus) where.kycStatus = kycStatus;
    if (approvalStatus) where.approvalStatus = approvalStatus;
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (assignedTo) where.assignedTo = parseInt(assignedTo);

    const suppliers = await prisma.supplier.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        tds: true,
        assignedUser: {
          select: { id: true, name: true, role: true }
        },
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

// Helper to handle file paths
const getFilePath = (files, fieldName) => {
  if (files && files[fieldName] && files[fieldName][0]) {
    return `/uploads/${files[fieldName][0].filename}`;
  }
  return null;
};

// Create supplier
exports.createSupplier = async (req, res) => {
  const { 
    name, phone, email, address, city, state, pincode, 
    gstNumber, contactPerson, tdsId, panNumber, assignedTo 
  } = req.body;
  
  const files = req.files;

  try {
    const supplier = await prisma.supplier.create({
      data: {
        name,
        phone,
        email,
        address,
        city,
        state,
        pincode,
        gstNumber,
        contactPerson,
        panNumber,
        tdsId: tdsId ? parseInt(tdsId) : null,
        assignedTo: assignedTo ? parseInt(assignedTo) : null,
        // Enforce Pending status on creation
        kycStatus: 'Pending',
        approvalStatus: 'Pending',
        isActive: false,
        // File paths
        gstCertificate: getFilePath(files, 'gstCertificate'),
        panCard: getFilePath(files, 'panCard'),
        idProof: getFilePath(files, 'idProof')
      }
    });

    // TODO: Send notification to assigned user if notification system exists

    res.status(201).json(supplier);
  } catch (err) {
    console.error('Create Supplier Error:', err);
    res.status(500).json({ error: err.message });
  }
};

// Update supplier
const FinanceCorrectionService = require('../services/financeCorrectionService');

exports.updateSupplier = async (req, res) => {
  const { id } = req.params;
  const { 
    name, phone, email, address, city, state, pincode, 
    gstNumber, contactPerson, tdsId, panNumber, kycStatus, 
    approvalStatus, assignedTo, isActive 
  } = req.body;
  
  const files = req.files;

  try {
    const currentSupplier = await prisma.supplier.findUnique({ where: { id: parseInt(id) } });
    if (!currentSupplier) return res.status(404).json({ error: 'Supplier not found' });

    const updateData = {
      name,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      gstNumber,
      contactPerson,
      panNumber,
      tdsId: tdsId ? parseInt(tdsId) : (tdsId === null ? null : undefined),
      assignedTo: assignedTo ? parseInt(assignedTo) : undefined,
      kycStatus,
      approvalStatus,
      isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : undefined
    };

    // Update file paths if new ones are uploaded
    const gstCert = getFilePath(files, 'gstCertificate');
    const pan = getFilePath(files, 'panCard');
    const idPrf = getFilePath(files, 'idProof');

    if (gstCert) updateData.gstCertificate = gstCert;
    if (pan) updateData.panCard = pan;
    if (idPrf) updateData.idProof = idPrf;

    const supplier = await prisma.supplier.update({
      where: { id: parseInt(id) },
      data: updateData
    });

    // Retroactive Correction: If state changed, update purchase taxes
    if (currentSupplier && currentSupplier.state !== state) {
      FinanceCorrectionService.repostSupplierPurchases(supplier.id, state)
        .catch(err => console.error('Background Tax Repost Failed:', err));
    }

    res.json(supplier);
  } catch (err) {
    console.error('Update Supplier Error:', err);
    res.status(500).json({ error: err.message });
  }
};

// Approve/Reject Supplier
exports.approveSupplier = async (req, res) => {
  const { id } = req.params;
  const { status, note, kycStatus } = req.body; // status: 'Approved' | 'Rejected'

  try {
    const updateData = {
      approvalStatus: status,
      approvalNote: note,
      isActive: status === 'Approved'
    };

    if (kycStatus) {
      updateData.kycStatus = kycStatus;
    }

    const supplier = await prisma.supplier.update({
      where: { id: parseInt(id) },
      data: updateData
    });

    res.json({ message: `Supplier ${status.toLowerCase()} successfully`, supplier });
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
