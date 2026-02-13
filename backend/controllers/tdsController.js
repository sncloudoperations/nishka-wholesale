const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

exports.getTDS = async (req, res) => {
    try {
        const tds = await prisma.tDS.findMany({
            orderBy: { sectionCode: 'asc' }
        });
        res.json(tds);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch TDS rules' });
    }
};

exports.getTDSById = async (req, res) => {
    try {
        const { id } = req.params;
        const tds = await prisma.tDS.findUnique({
            where: { id: parseInt(id) }
        });
        if (!tds) return res.status(404).json({ error: 'TDS rule not found' });
        res.json(tds);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch TDS rule' });
    }
};

exports.createTDS = async (req, res) => {
    try {
        const { sectionCode, description, thresholdSingle, thresholdAggregate, rateWithPan, rateWithoutPan, isActive } = req.body;

        // Check for duplicate section code
        const existing = await prisma.tDS.findUnique({ where: { sectionCode } });
        if (existing) return res.status(400).json({ error: 'Section Code already exists' });

        const tds = await prisma.tDS.create({
            data: {
                sectionCode,
                description,
                thresholdSingle: thresholdSingle || 0,
                thresholdAggregate: thresholdAggregate || 0,
                rateWithPan: rateWithPan || 0,
                rateWithoutPan: rateWithoutPan || 0,
                isActive: isActive !== undefined ? isActive : true
            }
        });
        res.status(201).json(tds);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create TDS rule' });
    }
};

exports.updateTDS = async (req, res) => {
    try {
        const { id } = req.params;
        const { sectionCode, description, thresholdSingle, thresholdAggregate, rateWithPan, rateWithoutPan, isActive } = req.body;

        const tds = await prisma.tDS.update({
            where: { id: parseInt(id) },
            data: {
                sectionCode,
                description,
                thresholdSingle: thresholdSingle !== undefined ? thresholdSingle : undefined,
                thresholdAggregate: thresholdAggregate !== undefined ? thresholdAggregate : undefined,
                rateWithPan: rateWithPan !== undefined ? rateWithPan : undefined,
                rateWithoutPan: rateWithoutPan !== undefined ? rateWithoutPan : undefined,
                isActive: isActive !== undefined ? isActive : undefined
            }
        });
        res.json(tds);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to update TDS rule' });
    }
};

exports.deleteTDS = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.tDS.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'TDS rule deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete TDS rule' });
    }
};
