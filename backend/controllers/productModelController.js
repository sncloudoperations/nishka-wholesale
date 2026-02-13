const prisma = require('../utils/prismaClient');
const path = require('path');
const fs = require('fs');

// Get All Product Models
exports.getAllProductModels = async (req, res) => {
    const { branchId } = req.query;
    try {
        const models = await prisma.productModel.findMany({
            where: branchId ? {
                OR: [{ branchId: parseInt(branchId) }, { branchId: null }]
            } : {},
            include: {
                category: true,
                subCategory: true,
                brand: true
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(models);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create Product Model
exports.createProductModel = async (req, res) => {
    try {
        const { name, touchPercent, touchCode, categoryId, subCategoryId, branchId, brandId, designCode, minTagWeight, maxTagWeight, size } = req.body;

        let imageUrl = null;
        if (req.file) {
            imageUrl = `/uploads/models/${req.file.filename}`;
        }

        const model = await prisma.productModel.create({
            data: {
                name,
                designCode,
                touchPercent: parseFloat(touchPercent),
                touchCode,
                imageUrl,
                size,
                size,
                categoryId: parseInt(categoryId),
                subCategoryId: subCategoryId ? parseInt(subCategoryId) : null,
                branchId: branchId ? parseInt(branchId) : null,
                brandId: brandId ? parseInt(brandId) : null,
                minTagWeight: minTagWeight ? parseFloat(minTagWeight) : 0,
                maxTagWeight: maxTagWeight ? parseFloat(maxTagWeight) : 0
            },
            include: {
                category: true
            }
        });

        res.status(201).json(model);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Design Code must be unique.' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update Product Model
exports.updateProductModel = async (req, res) => {
    const { id } = req.params;
    const { name, touchPercent, touchCode, categoryId, subCategoryId, branchId, brandId, isActive, designCode, minTagWeight, maxTagWeight, size } = req.body;

    try {
        const existingModel = await prisma.productModel.findUnique({ where: { id: parseInt(id) } });
        if (!existingModel) return res.status(404).json({ error: 'Model not found' });

        let imageUrl = existingModel.imageUrl;
        if (req.file) {
            // Delete old image if exists
            if (existingModel.imageUrl) {
                const oldPath = path.join(__dirname, '../../frontend/public', existingModel.imageUrl);
                if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            }
            imageUrl = `/uploads/models/${req.file.filename}`;
        }

        const updatedModel = await prisma.productModel.update({
            where: { id: parseInt(id) },
            data: {
                name,
                designCode,
                touchPercent: touchPercent ? parseFloat(touchPercent) : undefined,
                touchCode,
                imageUrl,
                categoryId: categoryId ? parseInt(categoryId) : undefined,
                subCategoryId: subCategoryId ? parseInt(subCategoryId) : undefined,
                branchId: branchId ? parseInt(branchId) : undefined,
                brandId: brandId ? parseInt(brandId) : undefined,
                isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : undefined,
                minTagWeight: minTagWeight ? parseFloat(minTagWeight) : undefined,
                maxTagWeight: maxTagWeight ? parseFloat(maxTagWeight) : undefined,
                size: size !== undefined ? size : undefined
            },
            include: {
                category: true
            }
        });

        res.json(updatedModel);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Design Code must be unique.' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete Product Model
exports.deleteProductModel = async (req, res) => {
    const { id } = req.params;
    try {
        const model = await prisma.productModel.findUnique({ where: { id: parseInt(id) } });
        if (model && model.imageUrl) {
            const imgPath = path.join(__dirname, '../../frontend/public', model.imageUrl);
            if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
        }

        await prisma.productModel.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Model deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
