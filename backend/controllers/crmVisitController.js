const prisma = require('../utils/prismaClient');

exports.createVisit = async (req, res) => {
    const { customerId, visitorName, visitorPhone, purpose, staffId, status } = req.body;
    try {
        const visit = await prisma.cRMVisit.create({
            data: {
                customerId: customerId ? parseInt(customerId) : null,
                visitorName,
                visitorPhone,
                purpose,
                assignedTo: staffId ? parseInt(staffId) : null,
                status: status || 'PENDING',
                branchId: req.user.branchId
            }
        });
        res.json(visit);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getVisits = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const visits = await prisma.cRMVisit.findMany({
            where,
            include: {
                customer: { select: { name: true, phone: true } },
                assignedUser: { select: { name: true, username: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(visits);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateVisit = async (req, res) => {
    const { id } = req.params;
    const { customerId, status, purpose, staffId } = req.body;
    try {
        const visit = await prisma.cRMVisit.update({
            where: { id: parseInt(id) },
            data: {
                customerId: customerId ? parseInt(customerId) : undefined,
                status,
                purpose,
                assignedTo: staffId ? parseInt(staffId) : undefined
            }
        });
        res.json(visit);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteVisit = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.cRMVisit.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Visit deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
