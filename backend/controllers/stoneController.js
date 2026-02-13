const prisma = require('../utils/prismaClient');

// Get all stones
exports.getStones = async (req, res) => {
    try {
        const stones = await prisma.stoneMaster.findMany({
            where: { isActive: true },
            include: {
                type: true,
                cut: true,
                color: true,
                clarity: true
            },
            orderBy: { name: 'asc' }
        });
        res.json(stones);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create new stone
exports.createStone = async (req, res) => {
    const { name, typeId, defaultRate, description, cutId, colorId, clarityId, caratRange } = req.body;
    try {
        const existing = await prisma.stoneMaster.findUnique({
            where: { name }
        });

        if (existing) return res.status(400).json({ error: 'Stone name already exists' });

        const stone = await prisma.stoneMaster.create({
            data: {
                name,
                typeId: parseInt(typeId),
                defaultRate: parseFloat(defaultRate) || 0,
                description,
                cutId: cutId ? parseInt(cutId) : null,
                colorId: colorId ? parseInt(colorId) : null,
                clarityId: clarityId ? parseInt(clarityId) : null,
                caratRange
            }
        });
        res.status(201).json(stone);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Update stone
exports.updateStone = async (req, res) => {
    const { id } = req.params;
    const { name, typeId, defaultRate, description, isActive, cutId, colorId, clarityId, caratRange } = req.body;

    try {
        const stone = await prisma.stoneMaster.update({
            where: { id: parseInt(id) },
            data: {
                name,
                typeId: parseInt(typeId),
                defaultRate: parseFloat(defaultRate) || 0,
                description,
                isActive,
                cutId: cutId ? parseInt(cutId) : null,
                colorId: colorId ? parseInt(colorId) : null,
                clarityId: clarityId ? parseInt(clarityId) : null,
                caratRange
            }
        });
        res.json(stone);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Delete stone (soft delete)
exports.deleteStone = async (req, res) => {
    const { id } = req.params;
    try {
        // Check if used
        const usage = await prisma.purchaseItemStone.findFirst({ where: { stoneId: parseInt(id) } });
        if (usage) return res.status(400).json({ error: 'Cannot delete stone used in transactions' });

        await prisma.stoneMaster.update({
            where: { id: parseInt(id) },
            data: { isActive: false }
        });
        res.json({ message: 'Stone deactivated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
