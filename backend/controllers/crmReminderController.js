const prisma = require('../utils/prismaClient');

exports.getReminders = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const reminders = await prisma.cRMReminder.findMany({
            where,
            include: {
                customer: { select: { name: true, phone: true } },
                staff: { select: { name: true, username: true } }
            },
            orderBy: { dueDate: 'asc' }
        });
        res.json(reminders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createReminder = async (req, res) => {
    const { title, description, dueDate, customerId, staffId, status } = req.body;
    try {
        const reminder = await prisma.cRMReminder.create({
            data: {
                title,
                description,
                dueDate: new Date(dueDate),
                status: status || 'PENDING',
                customerId: customerId ? parseInt(customerId) : null,
                staffId: staffId ? parseInt(staffId) : null,
                branchId: req.user.branchId
            }
        });
        res.json(reminder);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateReminder = async (req, res) => {
    const { id } = req.params;
    const { title, description, dueDate, status, customerId, staffId } = req.body;
    try {
        const reminder = await prisma.cRMReminder.update({
            where: { id: parseInt(id) },
            data: {
                title,
                description,
                dueDate: dueDate ? new Date(dueDate) : undefined,
                status,
                customerId: customerId ? parseInt(customerId) : undefined,
                staffId: staffId ? parseInt(staffId) : undefined
            }
        });
        res.json(reminder);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteReminder = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.cRMReminder.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Reminder deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
