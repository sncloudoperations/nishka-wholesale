const prisma = require('../utils/prismaClient');

// Get All SubCategories
exports.getAllSubCategories = async (req, res) => {
    const { categoryId } = req.query;
    try {
        const where = categoryId ? { categoryId: parseInt(categoryId) } : {};
        const subCategories = await prisma.subCategory.findMany({
            where,
            include: {
                category: true
            },
            orderBy: { name: 'asc' }
        });
        res.json(subCategories);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create SubCategory
exports.createSubCategory = async (req, res) => {
    const { name, categoryId } = req.body;
    try {
        const subCategory = await prisma.subCategory.create({
            data: {
                name,
                categoryId: parseInt(categoryId)
            },
            include: {
                category: true
            }
        });
        res.status(201).json(subCategory);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'SubCategory name must be unique within the category.' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update SubCategory
exports.updateSubCategory = async (req, res) => {
    const { id } = req.params;
    const { name, categoryId } = req.body;
    try {
        const subCategory = await prisma.subCategory.update({
            where: { id: parseInt(id) },
            data: {
                name,
                categoryId: parseInt(categoryId)
            },
            include: {
                category: true
            }
        });
        res.json(subCategory);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'SubCategory name must be unique within the category.' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete SubCategory
exports.deleteSubCategory = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.subCategory.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'SubCategory deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
