const prisma = require('../utils/prismaClient');

exports.getProcessTypes = async (req, res) => {
    try {
        const processTypes = await prisma.processType.findMany({
            orderBy: { name: 'asc' },
        });
        res.json(processTypes);
    } catch (error) {
        console.error('getProcessTypes Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.createProcessType = async (req, res) => {
    const { name } = req.body;
    try {
        const processType = await prisma.processType.create({
            data: { name },
        });
        res.status(201).json(processType);
    } catch (error) {
        console.error('createProcessType Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.updateProcessType = async (req, res) => {
    const { id } = req.params;
    const { name } = req.body;
    try {
        const processType = await prisma.processType.update({
            where: { id: parseInt(id) },
            data: { name },
        });
        res.json(processType);
    } catch (error) {
        console.error('updateProcessType Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.deleteProcessType = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.processType.delete({
            where: { id: parseInt(id) },
        });
        res.json({ message: 'Process Type deleted successfully' });
    } catch (error) {
        console.error('deleteProcessType Error:', error);
        res.status(500).json({ error: error.message });
    }
};
