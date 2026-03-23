const prisma = require('../utils/prismaClient');

exports.createInteraction = async (req, res) => {
    const { customerId, leadId, staffId, type, notes } = req.body;
    try {
        const interaction = await prisma.cRMInteraction.create({
            data: {
                customerId: customerId ? parseInt(customerId) : null,
                leadId: leadId ? parseInt(leadId) : null,
                staffId: staffId ? parseInt(staffId) : null,
                type,
                notes,
                branchId: req.user.branchId
            }
        });
        res.json(interaction);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getInteractions = async (req, res) => {
    const { customerId, leadId } = req.query;
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }
        if (customerId) where.customerId = parseInt(customerId);
        if (leadId) where.leadId = parseInt(leadId);

        const interactions = await prisma.cRMInteraction.findMany({
            where,
            include: {
                customer: { select: { name: true } },
                lead: { select: { name: true } },
                staff: { select: { name: true, username: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(interactions);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteInteraction = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.cRMInteraction.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Interaction deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
