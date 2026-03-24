const prisma = require('../utils/prismaClient');
const notificationController = require('./notificationController');

exports.createVisit = async (req, res) => {
    const { customerId, visitorName, visitorPhone, purpose, staffId, categoryId, notes } = req.body;
    try {
        let finalCustomerId = customerId ? parseInt(customerId) : null;

        // Smart Customer Linking: If no customerId but phone is provided, check if customer exists
        if (!finalCustomerId && visitorPhone) {
            const existingCustomer = await prisma.customer.findFirst({
                where: { phone: visitorPhone }
            });

            if (existingCustomer) {
                finalCustomerId = existingCustomer.id;
            } else if (visitorName) {
                // Create new customer if not found
                const newCustomer = await prisma.customer.create({
                    data: {
                        name: visitorName,
                        phone: visitorPhone,
                        branchId: req.user.branchId
                    }
                });
                finalCustomerId = newCustomer.id;
            }
        }

        const visit = await prisma.cRMVisit.create({
            data: {
                customerId: finalCustomerId,
                visitorName,
                visitorPhone,
                purpose,
                assignedTo: staffId ? parseInt(staffId) : null,
                categoryId: categoryId ? parseInt(categoryId) : null,
                notes,
                status: 'ASSIGNED',
                branchId: req.user.branchId,
                logs: {
                    create: {
                        action: 'CREATED',
                        notes: `Visit logged and assigned to staff ID: ${staffId || 'None'}`
                    }
                }
            },
            include: {
                customer: true,
                assignedUser: true,
                category: true,
                logs: true
            }
        });

        // Trigger Internal Notification
        if (visit.assignedTo) {
            try {
                await notificationController.createNotification(
                    visit.assignedTo,
                    'New Visit Assigned',
                    `You have been assigned a new visit: ${visit.visitorName || visit.customer?.name} for ${visit.purpose}`,
                    'CRM_VISIT',
                    `/crm/visits`
                );
            } catch (notifyErr) {
                console.error('Failed to send visit notification:', notifyErr);
            }
        }

        res.status(201).json(visit);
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
                assignedUser: { select: { id: true, name: true, username: true } },
                category: { select: { id: true, name: true } }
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
    const { customerId, status, purpose, staffId, categoryId, notes, remarks } = req.body;
    try {
        const visitId = parseInt(id);
        const oldVisit = await prisma.cRMVisit.findUnique({ where: { id: visitId } });

        if (!oldVisit) return res.status(404).json({ error: 'Visit not found' });

        const updateData = {
            customerId: customerId ? parseInt(customerId) : undefined,
            status,
            purpose,
            assignedTo: staffId ? parseInt(staffId) : undefined,
            categoryId: categoryId ? parseInt(categoryId) : undefined,
            notes,
            remarks
        };

        const visit = await prisma.cRMVisit.update({
            where: { id: visitId },
            data: updateData
        });

        // Log significant changes
        if (status && status !== oldVisit.status) {
            await prisma.cRMVisitLog.create({
                data: {
                    visitId,
                    action: 'STATUS_CHANGE',
                    from: oldVisit.status,
                    to: status,
                    notes: remarks || `Status updated from ${oldVisit.status} to ${status}`
                }
            });
        }

        if (staffId && parseInt(staffId) !== oldVisit.assignedTo) {
            await prisma.cRMVisitLog.create({
                data: {
                    visitId,
                    action: 'REASSIGNED',
                    notes: `Reassigned from user ID ${oldVisit.assignedTo} to ${staffId}`
                }
            });

            // Notify new assignee
            try {
                await notificationController.createNotification(
                    parseInt(staffId),
                    'Visit Reassigned to You',
                    `A visit has been reassigned to you: ${visit.visitorName || 'Customer'}`,
                    'CRM_VISIT',
                    `/crm/visits`
                );
            } catch (notifyErr) {}
        }

        res.json(visit);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getVisitLogs = async (req, res) => {
    const { id } = req.params;
    try {
        const logs = await prisma.cRMVisitLog.findMany({
            where: { visitId: parseInt(id) },
            orderBy: { timestamp: 'desc' }
        });
        res.json(logs);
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
