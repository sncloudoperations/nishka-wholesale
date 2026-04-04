const prisma = require('../utils/prismaClient');

exports.getPurchaseTypes = async (req, res) => {
    try {
        const purchaseTypes = await prisma.purchaseType.findMany({
            orderBy: { id: 'asc' }
        });
        res.json(purchaseTypes);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch purchase types' });
    }
};

exports.createPurchaseType = async (req, res) => {
    try {
        const { name, documentNumber, prefix, isActive, weightTransaction } = req.body;
        const existing = await prisma.purchaseType.findUnique({ where: { name } });
        if (existing) {
            return res.status(400).json({ error: 'Purchase type already exists' });
        }

        const purchaseType = await prisma.purchaseType.create({
            data: {
                name,
                documentNumber: parseInt(documentNumber) || 0,
                prefix,
                isActive: isActive !== undefined ? isActive : true,
                weightTransaction: weightTransaction !== undefined ? weightTransaction : false
            }
        });
        res.status(201).json(purchaseType);
    } catch (error) {
        console.error('Error creating purchase type:', error);
        res.status(500).json({ error: 'Failed to create purchase type', details: error.message });
    }
};

exports.updatePurchaseType = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, documentNumber, prefix, isActive, weightTransaction } = req.body;

        // Check if name exists for another record
        if (name) {
            const existing = await prisma.purchaseType.findFirst({
                where: { name, id: { not: parseInt(id) } }
            });
            if (existing) {
                return res.status(400).json({ error: 'Purchase type name already exists' });
            }
        }

        const purchaseType = await prisma.purchaseType.update({
            where: { id: parseInt(id) },
            data: {
                name,
                documentNumber: documentNumber !== undefined ? parseInt(documentNumber) : undefined,
                prefix,
                isActive,
                weightTransaction
            }
        });
        res.json(purchaseType);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update purchase type' });
    }
};

exports.deletePurchaseType = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.purchaseType.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Purchase type deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete purchase type' });
    }
};
