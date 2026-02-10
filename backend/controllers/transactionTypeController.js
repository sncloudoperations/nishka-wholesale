const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

exports.getTransactionTypes = async (req, res) => {
    try {
        const transactionTypes = await prisma.transactionType.findMany({
            orderBy: { id: 'asc' }
        });
        res.json(transactionTypes);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch transaction types' });
    }
};

exports.createTransactionType = async (req, res) => {
    try {
        const { name, linkedType, isActive } = req.body;
        const existing = await prisma.transactionType.findUnique({ where: { name } });
        if (existing) {
            return res.status(400).json({ error: 'Transaction type already exists' });
        }

        const transactionType = await prisma.transactionType.create({
            data: {
                name,
                linkedType,
                isActive: isActive !== undefined ? isActive : true
            }
        });
        res.status(201).json(transactionType);
    } catch (error) {
        console.error('Error creating transaction type:', error);
        res.status(500).json({ error: 'Failed to create transaction type', details: error.message });
    }
};

exports.updateTransactionType = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, linkedType, isActive } = req.body;

        // Check if name exists for another record
        if (name) {
            const existing = await prisma.transactionType.findFirst({
                where: { name, id: { not: parseInt(id) } }
            });
            if (existing) {
                return res.status(400).json({ error: 'Transaction type name already exists' });
            }
        }

        const transactionType = await prisma.transactionType.update({
            where: { id: parseInt(id) },
            data: {
                name,
                linkedType,
                isActive
            }
        });
        res.json(transactionType);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update transaction type' });
    }
};

exports.deleteTransactionType = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.transactionType.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Transaction type deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete transaction type' });
    }
};
