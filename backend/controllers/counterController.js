const prisma = require('../utils/prismaClient');

exports.getCounters = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }
        const counters = await prisma.counter.findMany({
            where,
            include: { branch: { select: { name: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(counters);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createCounter = async (req, res) => {
    const { name, code, branchId } = req.body;
    try {
        const counter = await prisma.counter.create({
            data: {
                name,
                code,
                branchId: branchId ? parseInt(branchId) : (req.user.branchId || null)
            }
        });
        res.status(201).json(counter);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateCounter = async (req, res) => {
    const { id } = req.params;
    const { name, code, branchId } = req.body;
    try {
        const counter = await prisma.counter.update({
            where: { id },
            data: {
                name,
                code,
                branchId: branchId ? parseInt(branchId) : undefined
            }
        });
        res.json(counter);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteCounter = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.counter.delete({ where: { id } });
        res.json({ message: 'Counter deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
