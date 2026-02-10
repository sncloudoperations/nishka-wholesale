const prisma = require('../utils/prismaClient');

// Get latest rate for each unique metalType + purity combination
exports.getAllMetalPrices = async (req, res) => {
    try {
        // Group by metalType and purity, and find the latest record for each
        const latestPrices = await prisma.$queryRaw`
            SELECT DISTINCT ON ("metalType", "purity") *
            FROM "MetalPrice"
            ORDER BY "metalType", "purity", "updatedAt" DESC
        `;
        res.json(latestPrices);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get full history of metal price changes with filters
exports.getMetalPriceHistory = async (req, res) => {
    const { metalType, purity, startDate, endDate } = req.query;
    try {
        const where = {};
        if (metalType && metalType !== 'ALL') where.metalType = metalType;
        if (purity && purity !== 'ALL') where.purity = purity;

        if (startDate || endDate) {
            where.updatedAt = {};
            if (startDate) where.updatedAt.gte = new Date(startDate);
            if (endDate) where.updatedAt.lte = new Date(new Date(endDate).setHours(23, 59, 59));
        }

        const history = await prisma.metalPrice.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
            take: 200 // Limit for performance
        });
        res.json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Always create a NEW record for history instead of updating
exports.updateMetalPrice = async (req, res) => {
    const { metalType, purity, rate } = req.body;
    try {
        const price = await prisma.metalPrice.create({
            data: {
                metalType,
                purity,
                rate: parseFloat(rate)
            }
        });
        res.json(price);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
