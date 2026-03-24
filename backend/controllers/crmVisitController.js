const prisma = require('../utils/prismaClient');
const notificationController = require('./notificationController');

exports.createVisit = async (req, res) => {
    const { customerId, visitorName, visitorPhone, purpose, assignedTo, staffId, categoryId, notes } = req.body;
    try {
        // Standardize assignedTo (handle legacy staffId if any)
        const finalStaffId = assignedTo ? parseInt(assignedTo) : (staffId ? parseInt(staffId) : null);

        // Validation: Employee assignment is mandatory
        if (!finalStaffId) {
            return res.status(400).json({ error: "Please assign an employee" });
        }

        // Validation: Identity is mandatory
        if (!customerId && !visitorPhone) {
            return res.status(400).json({ error: "Customer selection or phone number is required" });
        }

        let finalCustomerId = customerId ? parseInt(customerId) : null;
        const visitorPhoneRaw = visitorPhone ? visitorPhone.toString().trim() : null;
        const normalizedPhone = visitorPhoneRaw ? visitorPhoneRaw.replace(/\D/g, '') : null; // Remove all non-digits

        // Smart Customer Linking: If no customerId but phone is provided, check if customer exists
        if (!finalCustomerId && visitorPhoneRaw) {
            // Search for exact match or normalized match
            const existingCustomer = await prisma.customer.findFirst({
                where: {
                    OR: [
                        { phone: visitorPhoneRaw },
                        { phone: normalizedPhone },
                        // Also handle case where DB has spaces but we have none
                        { phone: { contains: normalizedPhone } } 
                    ]
                }
            });

            if (existingCustomer) {
                finalCustomerId = existingCustomer.id;
            } else if (visitorName) {
                // Create new customer if not found
                // We save it as provided by the user, but we've checked for duplicates
                const newCustomer = await prisma.customer.create({
                    data: {
                        name: visitorName,
                        phone: visitorPhoneRaw,
                        branchId: req.user.branchId
                    }
                });
                finalCustomerId = newCustomer.id;
            } else {
                return res.status(400).json({ error: "Customer name is required for new customers" });
            }
        }

        const visit = await prisma.cRMVisit.create({
            data: {
                customerId: finalCustomerId,
                visitorName: visitorName || undefined,
                visitorPhone: normalizedPhone || undefined,
                purpose,
                assignedTo: finalStaffId,
                categoryId: categoryId ? parseInt(categoryId) : null,
                notes,
                status: 'ASSIGNED',
                branchId: req.user.branchId,
                logs: {
                    create: {
                        action: 'CREATED',
                        notes: `Visit logged and assigned to staff ID: ${finalStaffId}`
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
        console.error('[CRM Create Visit Error]:', error);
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

        const finalStaffId = assignedTo ? parseInt(assignedTo) : (staffId ? parseInt(staffId) : undefined);

        const updateData = {
            customerId: customerId ? parseInt(customerId) : undefined,
            status,
            purpose,
            assignedTo: finalStaffId,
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

        if (finalStaffId && parseInt(finalStaffId) !== oldVisit.assignedTo) {
            await prisma.cRMVisitLog.create({
                data: {
                    visitId,
                    action: 'REASSIGNED',
                    notes: `Reassigned from user ID ${oldVisit.assignedTo} to ${finalStaffId}`
                }
            });

            // Notify new assignee
            try {
                await notificationController.createNotification(
                    parseInt(finalStaffId),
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
