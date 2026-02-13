const prisma = require('../utils/prismaClient');

// Get All Brands
exports.getAllBrands = async (req, res) => {
    try {
        const brands = await prisma.brand.findMany({
            include: {
                _count: { select: { products: true } }
            },
            orderBy: { name: 'asc' }
        });
        res.json(brands);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create Brand
exports.createBrand = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can create brands' });
    }
    const { name } = req.body;
    try {
        const brand = await prisma.brand.create({
            data: { name }
        });
        res.status(201).json(brand);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Brand already exists' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update Brand
exports.updateBrand = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can update brands' });
    }
    const { id } = req.params;
    const { name } = req.body;
    try {
        const brand = await prisma.brand.update({
            where: { id: parseInt(id) },
            data: { name }
        });
        res.json(brand);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ message: 'Brand name already exists' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete Brand
exports.deleteBrand = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can delete brands' });
    }
    const { id } = req.params;
    try {
        // Check if brand has products
        const brand = await prisma.brand.findUnique({
            where: { id: parseInt(id) },
            include: { _count: { select: { products: true } } }
        });

        if (brand && brand._count.products > 0) {
            return res.status(400).json({ message: 'Cannot delete brand with associated products' });
        }

        await prisma.brand.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Brand deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
