const prisma = require('../utils/prismaClient');

// Get All Calculation Profiles
exports.getCalculationProfiles = async (req, res) => {
  try {
    const profiles = await prisma.calculationProfile.findMany({
      include: {
        formulas: true,
        branches: {
          select: { id: true, name: true }
        }
      },
      orderBy: { name: 'asc' }
    });
    res.json(profiles);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get Single Calculation Profile
exports.getCalculationProfileById = async (req, res) => {
  const { id } = req.params;
  try {
    const profile = await prisma.calculationProfile.findUnique({
      where: { id: parseInt(id) },
      include: { formulas: true, branches: true }
    });
    if (!profile) return res.status(404).json({ error: 'Profile not found' });
    res.json(profile);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Create Profile
exports.createCalculationProfile = async (req, res) => {
  const { name, description, formulas } = req.body;
  try {
    const profile = await prisma.calculationProfile.create({
      data: {
        name,
        description,
        formulas: {
          create: formulas // Assuming formulas is an array of { module, formula, priority }
        }
      },
      include: { formulas: true }
    });
    res.status(201).json(profile);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update Profile
exports.updateCalculationProfile = async (req, res) => {
  const { id } = req.params;
  const { name, description, formulas, isActive } = req.body;
  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Delete old formulas if providing new ones
      if (formulas) {
        await tx.moduleFormula.deleteMany({ where: { calculationProfileId: parseInt(id) } });
      }

      // 2. Update profile
      return await tx.calculationProfile.update({
        where: { id: parseInt(id) },
        data: {
          name,
          description,
          isActive,
          formulas: formulas ? {
            create: formulas
          } : undefined
        },
        include: { formulas: true }
      });
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete Profile
exports.deleteCalculationProfile = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.calculationProfile.delete({ where: { id: parseInt(id) } });
    res.json({ message: 'Calculation Profile deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
