const prisma = require('../utils/prismaClient');

// Get All Advance Plans
exports.getAllAdvancePlans = async (req, res) => {
    try {
        const { branchId } = req.query;
        const where = {};

        // Branch Filtering Logic:
        // Non-admins see global plans (branchId: null) AND their own branch plans.
        // Admins/HEAD_OFFICE see all or filter by branchId query.
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            const userBranchId = parseInt(req.user.branchId);
            where.OR = [
                { branchId: null },
                { branchId: userBranchId },
                { allowedBranches: { some: { id: userBranchId } } }
            ];
        } else if (branchId) {
            const bId = parseInt(branchId);
            where.OR = [
                { branchId: bId },
                { allowedBranches: { some: { id: bId } } }
            ];
        }

        const plans = await prisma.advancePlanMaster.findMany({
            where,
            include: {
                branch: { select: { name: true } },
                allowedBranches: { select: { id: true, name: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(plans);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get Advance Plan by ID
exports.getAdvancePlanById = async (req, res) => {
    const { id } = req.params;
    try {
        const plan = await prisma.advancePlanMaster.findUnique({
            where: { id: parseInt(id) }
        });
        if (!plan) {
            return res.status(404).json({ error: 'Advance Plan not found' });
        }
        res.json(plan);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create Advance Plan
exports.createAdvancePlan = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can create plans' });
    }
    const { planName, advanceFrom, advanceTo, days, isActive, branchId } = req.body;
    try {
        const plan = await prisma.advancePlanMaster.create({
            data: {
                planName,
                advanceFrom: parseFloat(advanceFrom),
                advanceTo: parseFloat(advanceTo),
                days: parseInt(days),
                isActive: isActive !== undefined ? isActive : true,
                branchId: branchId ? parseInt(branchId) : null,
                allowedBranches: {
                    connect: Array.isArray(req.body.branchIds) ? req.body.branchIds.map(id => ({ id: parseInt(id) })) : []
                }
            },
            include: {
                branch: { select: { name: true } },
                allowedBranches: { select: { id: true, name: true } }
            }
        });
        res.status(201).json(plan);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Plan name already exists' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update Advance Plan
exports.updateAdvancePlan = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can update plans' });
    }
    const { id } = req.params;
    const { planName, advanceFrom, advanceTo, days, isActive, branchId } = req.body;
    try {
        const plan = await prisma.advancePlanMaster.update({
            where: { id: parseInt(id) },
            data: {
                planName,
                advanceFrom: parseFloat(advanceFrom),
                advanceTo: parseFloat(advanceTo),
                days: parseInt(days),
                isActive,
                branchId: branchId ? parseInt(branchId) : null,
                allowedBranches: {
                    set: Array.isArray(req.body.branchIds) ? req.body.branchIds.map(id => ({ id: parseInt(id) })) : []
                }
            },
            include: {
                branch: { select: { name: true } },
                allowedBranches: { select: { id: true, name: true } }
            }
        });
        res.json(plan);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Plan name already exists' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete Advance Plan
exports.deleteAdvancePlan = async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can delete plans' });
    }
    const { id } = req.params;
    try {
        await prisma.advancePlanMaster.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Advance Plan deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
