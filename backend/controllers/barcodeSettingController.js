const prisma = require('../utils/prismaClient');

// Get settings for a specific branch
exports.getSettings = async (req, res) => {
  const { branchId } = req.params;

  if (!branchId || isNaN(parseInt(branchId))) {
      return res.status(400).json({ error: "Invalid branch ID" });
  }

  try {
    let settings = await prisma.barcodeSetting.findUnique({
      where: { branchId: parseInt(branchId) }
    });


    // Create default settings if not found
    if (!settings) {
      try {
        settings = await prisma.barcodeSetting.create({
            data: { branchId: parseInt(branchId) }
        });
      } catch (createError) {
        // Potentially a race condition or constraint violation?
        throw createError;
      }
    }

    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message, stack: error.stack });
  }
};

// Update or create settings for a branch
exports.updateSettings = async (req, res) => {
  const { branchId } = req.params;
  const updateData = req.body;

  if (!branchId || isNaN(parseInt(branchId))) {
      return res.status(400).json({ error: "Invalid branch ID" });
  }
  
  // Remove sensitive or read-only fields
  delete updateData.id;
  delete updateData.branchId;
  delete updateData.createdAt;
  delete updateData.updatedAt;

  try {
    const settings = await prisma.barcodeSetting.upsert({
      where: { branchId: parseInt(branchId) },
      update: updateData,
      create: { 
        ...updateData,
        branchId: parseInt(branchId) 
      }
    });
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message, stack: error.stack });
  }
};
