const prisma = require('../utils/prismaClient');

const canManageMargins = (user) => user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE';

exports.getAllStoneMargins = async (req, res) => {
    try {
        const { fromBranchId, toBranchId, stoneId, isActive } = req.query;
        const where = {};

        if (fromBranchId) where.fromBranchId = parseInt(fromBranchId);
        if (toBranchId) where.toBranchId = parseInt(toBranchId);
        if (stoneId) where.stoneId = parseInt(stoneId);
        if (isActive !== undefined) where.isActive = isActive === 'true';

        const margins = await prisma.stoneMarginMaster.findMany({
            where,
            include: {
                fromBranch: { select: { id: true, name: true } },
                toBranch: { select: { id: true, name: true } },
                stone: { select: { id: true, name: true } }
            },
            orderBy: [
                { fromBranch: { name: 'asc' } },
                { toBranch: { name: 'asc' } },
                { stone: { name: 'asc' } }
            ]
        });

        res.json(margins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createStoneMargin = async (req, res) => {
    if (!canManageMargins(req.user)) {
        return res.status(403).json({ error: 'Only administrators or Head Office can configure stone margins' });
    }

    const { fromBranchId, toBranchId, stoneId, marginPercentage, isActive } = req.body;

    try {
        const margin = await prisma.stoneMarginMaster.create({
            data: {
                fromBranchId: parseInt(fromBranchId),
                toBranchId: parseInt(toBranchId),
                stoneId: parseInt(stoneId),
                marginPercentage: parseFloat(marginPercentage),
                isActive: isActive !== undefined ? isActive : true
            },
            include: {
                fromBranch: { select: { id: true, name: true } },
                toBranch: { select: { id: true, name: true } },
                stone: { select: { id: true, name: true } }
            }
        });

        res.status(201).json(margin);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Stone margin configuration already exists for this from branch, to branch, and stone' });
        }
        res.status(500).json({ error: error.message });
    }
};

exports.updateStoneMargin = async (req, res) => {
    if (!canManageMargins(req.user)) {
        return res.status(403).json({ error: 'Only administrators or Head Office can update stone margins' });
    }

    const { id } = req.params;
    const { fromBranchId, toBranchId, stoneId, marginPercentage, isActive } = req.body;

    try {
        const data = {};
        if (fromBranchId !== undefined) data.fromBranchId = parseInt(fromBranchId);
        if (toBranchId !== undefined) data.toBranchId = parseInt(toBranchId);
        if (stoneId !== undefined) data.stoneId = parseInt(stoneId);
        if (marginPercentage !== undefined) data.marginPercentage = parseFloat(marginPercentage);
        if (isActive !== undefined) {
            data.isActive = typeof isActive === 'string' ? isActive === 'true' : !!isActive;
        }

        const margin = await prisma.stoneMarginMaster.update({
            where: { id: parseInt(id) },
            data,
            include: {
                fromBranch: { select: { id: true, name: true } },
                toBranch: { select: { id: true, name: true } },
                stone: { select: { id: true, name: true } }
            }
        });

        res.json(margin);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Stone margin configuration already exists for this from branch, to branch, and stone' });
        }
        res.status(500).json({ error: error.message });
    }
};

exports.deleteStoneMargin = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can delete stone margin configurations' });
    }

    const { id } = req.params;

    try {
        await prisma.stoneMarginMaster.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Stone margin configuration deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
