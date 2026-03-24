const prisma = require('../utils/prismaClient');

exports.getCampaigns = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const campaigns = await prisma.cRMCampaign.findMany({
            where,
            include: {
                segment: { select: { name: true, _count: { select: { customers: true } } } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(campaigns);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createCampaign = async (req, res) => {
    const { name, description, type, status, scheduledAt, segmentId } = req.body;
    try {
        const campaign = await prisma.cRMCampaign.create({
            data: {
                name,
                description,
                type,
                status: status || 'DRAFT',
                scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
                segmentId: segmentId ? parseInt(segmentId) : null,
                branchId: req.user.branchId
            }
        });
        res.json(campaign);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateCampaign = async (req, res) => {
    const { id } = req.params;
    const { name, description, type, status, scheduledAt, segmentId } = req.body;
    try {
        const campaign = await prisma.cRMCampaign.update({
            where: { id: parseInt(id) },
            data: {
                name,
                description,
                type,
                status,
                scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
                segmentId: segmentId ? parseInt(segmentId) : undefined
            }
        });
        res.json(campaign);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteCampaign = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.cRMCampaign.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Campaign deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
