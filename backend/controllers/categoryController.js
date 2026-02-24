const prisma = require('../utils/prismaClient');

// Get All Categories
exports.getAllCategories = async (req, res) => {
    try {
        const { branchId } = req.query;
        let where = {};

        // Filter by branch visibility if branchId is provided (and not admin doing plain fetch)
        // If user is admin/HO, they might want to see all, or filtered. 
        // Typically, frontend sends branchId for current user context.
        if (branchId) {
            const branchIdInt = parseInt(branchId);
            where = {
                OR: [
                    { allowedBranches: { some: { id: branchIdInt } } },
                    { allowedBranches: { none: {} } }
                ]
            };
        }

        const include = {
            _count: { select: { products: true } },
            labelTemplate: true,
        };

        // Safety check for schema
        try { include.allowedBranches = true; } catch (e) { }

        const categories = await prisma.category.findMany({
            where,
            include,
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create Category
exports.createCategory = async (req, res) => {
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
        return res.status(403).json({ error: 'Only administrators or Head Office can create categories' });
    }
    const { name, unitType, labelTemplateId, allowedBranchIds } = req.body;
    try {
        let allowedBranchesConnect = undefined;
        if (allowedBranchIds) {
            let ids = allowedBranchIds;
            if (typeof ids === 'string') try { ids = JSON.parse(ids); } catch (e) { ids = []; }
            if (Array.isArray(ids) && ids.length > 0) {
                allowedBranchesConnect = { connect: ids.map(id => ({ id: parseInt(id) })) };
            }
        }

        const category = await prisma.category.create({
            data: {
                name,
                unitType,
                labelTemplateId: labelTemplateId ? parseInt(labelTemplateId) : null,
                allowedBranches: allowedBranchesConnect
            },
            include: { user: false, allowedBranches: true } // allowedBranches might fail if schema not ready? No, we validated it.
        });
        res.status(201).json(category);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Category already exists' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update Category
exports.updateCategory = async (req, res) => {
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
        return res.status(403).json({ error: 'Only administrators or Head Office can update categories' });
    }
    const { id } = req.params;
    const { name, unitType, labelTemplateId, allowedBranchIds } = req.body;
    try {
        let allowedBranchesUpdate = undefined;
        if (allowedBranchIds !== undefined) {
            let ids = allowedBranchIds;
            if (typeof ids === 'string') try { ids = JSON.parse(ids); } catch (e) { ids = []; }
            if (Array.isArray(ids)) {
                allowedBranchesUpdate = { set: ids.map(id => ({ id: parseInt(id) })) };
            }
        }

        const category = await prisma.category.update({
            where: { id: parseInt(id) },
            data: {
                name,
                unitType,
                labelTemplateId: labelTemplateId ? parseInt(labelTemplateId) : null,
                allowedBranches: allowedBranchesUpdate
            }
        });
        res.json(category);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ message: 'Category name already exists' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete Category
exports.deleteCategory = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can delete categories' });
    }
    const { id } = req.params;
    try {
        // Check if category has products, subcategories, or models
        const category = await prisma.category.findUnique({
            where: { id: parseInt(id) },
            include: {
                _count: {
                    select: {
                        products: true,
                        subCategories: true,
                        models: true
                    }
                }
            }
        });

        if (!category) {
            return res.status(404).json({ message: 'Category not found' });
        }

        if (category._count.products > 0) {
            return res.status(400).json({ message: 'Cannot delete category with associated products' });
        }

        if (category._count.subCategories > 0) {
            return res.status(400).json({ message: 'Cannot delete category with associated sub-categories' });
        }

        if (category._count.models > 0) {
            return res.status(400).json({ message: 'Cannot delete category with associated models' });
        }

        await prisma.category.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Category deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
