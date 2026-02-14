const prisma = require('../utils/prismaClient');

exports.getOtherCharges = async (req, res) => {
    try {
        const charges = await prisma.otherCharge.findMany({
            orderBy: { name: 'asc' }
        });
        res.json(charges);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.createOtherCharge = async (req, res) => {
    try {
        const { name, hsnCode, gstPercent, defaultRate, ledgerId } = req.body;
        const charge = await prisma.otherCharge.create({
            data: {
                name,
                hsnCode,
                gstPercent: parseFloat(gstPercent || 0),
                defaultRate: parseFloat(defaultRate || 0),
                ledgerId: ledgerId ? parseInt(ledgerId) : null
            }
        });
        res.json(charge);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.updateOtherCharge = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, hsnCode, gstPercent, defaultRate, isActive, ledgerId } = req.body;
        const charge = await prisma.otherCharge.update({
            where: { id: parseInt(id) },
            data: {
                name,
                hsnCode,
                gstPercent: parseFloat(gstPercent || 0),
                defaultRate: parseFloat(defaultRate || 0),
                isActive,
                ledgerId: ledgerId ? parseInt(ledgerId) : null
            }
        });
        res.json(charge);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.deleteOtherCharge = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.otherCharge.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
