const prisma = require('../utils/prismaClient');

exports.getStages = async (req, res) => {
    try {
        const stages = await prisma.cRMStage.findMany({
            orderBy: { order: 'asc' }
        });
        res.json(stages);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createStage = async (req, res) => {
    const { name, color, order } = req.body;
    try {
        const stage = await prisma.cRMStage.create({
            data: {
                name,
                color: color || 'bg-blue-500',
                order: order ? parseInt(order) : 0,
                isActive: true
            }
        });
        res.json(stage);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateStage = async (req, res) => {
    const { id } = req.params;
    const { name, color, order, isActive } = req.body;
    try {
        const stage = await prisma.cRMStage.update({
            where: { id: parseInt(id) },
            data: {
                name,
                color,
                order: order ? parseInt(order) : undefined,
                isActive: isActive !== undefined ? isActive : undefined
            }
        });
        res.json(stage);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteStage = async (req, res) => {
    const { id } = req.params;
    try {
        // Check if there are deals assigned to this stage
        const dealCount = await prisma.deal.count({
            where: { stageId: parseInt(id) }
        });

        if (dealCount > 0) {
            return res.status(400).json({ error: 'Cannot delete stage with active deals. Move deals to another stage first.' });
        }

        await prisma.cRMStage.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Stage deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
