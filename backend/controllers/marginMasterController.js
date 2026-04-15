const prisma = require('../utils/prismaClient');

// Get All Margin Configurations
exports.getAllMargins = async (req, res) => {
    try {
        const { branchId, fromBranchId, toBranchId, categoryId, isActive } = req.query;
        let where = {};

        if (branchId) {
            where.toBranchId = parseInt(branchId);
        }
        if (fromBranchId) {
            where.fromBranchId = parseInt(fromBranchId);
        }
        if (toBranchId) {
            where.toBranchId = parseInt(toBranchId);
        }
        if (categoryId) {
            where.categoryId = parseInt(categoryId);
        }

        if (isActive !== undefined) {
            where.isActive = isActive === 'true';
        }

        const margins = await prisma.marginMaster.findMany({
            where,
            include: {
                fromBranch: { select: { id: true, name: true } },
                toBranch: { select: { id: true, name: true } },
                category: { select: { id: true, name: true } }
            },
            orderBy: [
                { fromBranch: { name: 'asc' } },
                { toBranch: { name: 'asc' } },
                { category: { name: 'asc' } }
            ]
        });
        res.json(margins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create Margin Configuration
exports.createMargin = async (req, res) => {
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
        return res.status(403).json({ error: 'Only administrators or Head Office can configure margins' });
    }
    const { fromBranchId, toBranchId, categoryId, marginPercentage, isActive } = req.body;
    try {
        const margin = await prisma.marginMaster.create({
            data: {
                fromBranchId: parseInt(fromBranchId),
                toBranchId: parseInt(toBranchId),
                categoryId: parseInt(categoryId),
                marginPercentage: parseFloat(marginPercentage),
                isActive: isActive !== undefined ? isActive : true
            },
            include: {
                fromBranch: { select: { id: true, name: true } },
                toBranch: { select: { id: true, name: true } },
                category: { select: { id: true, name: true } }
            }
        });
        res.status(201).json(margin);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Margin configuration already exists for this from branch, to branch, and category' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update Margin Configuration
exports.updateMargin = async (req, res) => {
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
        return res.status(403).json({ error: 'Only administrators or Head Office can update margins' });
    }
    const { id } = req.params;
    const { fromBranchId, toBranchId, categoryId, marginPercentage, isActive } = req.body;
    try {
        const data = {};
        if (fromBranchId !== undefined) data.fromBranchId = parseInt(fromBranchId);
        if (toBranchId !== undefined) data.toBranchId = parseInt(toBranchId);
        if (categoryId !== undefined) data.categoryId = parseInt(categoryId);
        if (marginPercentage !== undefined) data.marginPercentage = parseFloat(marginPercentage);
        if (isActive !== undefined) {
            data.isActive = typeof isActive === 'string' ? isActive === 'true' : !!isActive;
        }

        const margin = await prisma.marginMaster.update({
            where: { id: parseInt(id) },
            data,
            include: {
                fromBranch: { select: { id: true, name: true } },
                toBranch: { select: { id: true, name: true } },
                category: { select: { id: true, name: true } }
            }
        });
        res.json(margin);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Margin configuration already exists for this from branch, to branch, and category' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete Margin Configuration
exports.deleteMargin = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can delete margin configurations' });
    }
    const { id } = req.params;
    try {
        await prisma.marginMaster.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Margin configuration deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
