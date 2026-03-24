const prisma = require('../utils/prismaClient');
const notificationController = require('./notificationController');

exports.createVisit = async (req, res) => {
    const { customerId, visitorName, visitorPhone, purpose, assignedTo, staffId, categoryId, notes, counterId, visitDate } = req.body;
    try {
        // Standardize assignedTo
        const finalStaffId = assignedTo ? parseInt(assignedTo) : (staffId ? parseInt(staffId) : null);

        // Validation: Employee assignment is mandatory
        if (!finalStaffId) {
            return res.status(400).json({ error: "Please assign an employee before creating visit" });
        }

        // Validation: Identity is mandatory
        if (!customerId && !visitorPhone) {
            return res.status(400).json({ error: "Customer selection or phone number is required" });
        }

        let finalCustomerId = customerId ? parseInt(customerId) : null;
        const rawPhone = visitorPhone ? visitorPhone.toString().trim() : null;
        const normalizedPhone = rawPhone ? rawPhone.replace(/\D/g, '') : null;

        // STEP 1: RESOLVE CUSTOMER (Link or Create)
        if (!finalCustomerId && rawPhone) {
            // Check if phone exists (Check both raw and normalized)
            const existingCustomer = await prisma.customer.findFirst({
                where: {
                    OR: [
                        { phone: rawPhone },
                        { phone: normalizedPhone }
                    ]
                }
            });

            if (existingCustomer) {
                finalCustomerId = existingCustomer.id;
            } else if (visitorName) {
                // Create new customer in Sales module
                const newCustomer = await prisma.customer.create({
                    data: {
                        name: visitorName,
                        phone: rawPhone,
                        branchId: req.user.branchId
                    }
                });
                finalCustomerId = newCustomer.id;
            } else {
                return res.status(400).json({ error: "Customer name is required for new registration" });
            }
        }

        if (!finalCustomerId) {
            return res.status(400).json({ error: "Failed to resolve customer link" });
        }

        // STEP 2: CREATE VISIT (Must have customerId)
        const visit = await prisma.cRMVisit.create({
            data: {
                customerId: finalCustomerId,
                purpose,
                assignedTo: finalStaffId,
                categoryId: categoryId ? parseInt(categoryId) : null,
                notes,
                status: 'PENDING',
                branchId: req.user.branchId,
                counterId: counterId || null,
                visitDate: visitDate ? new Date(visitDate) : new Date(),
                logs: {
                    create: {
                        action: 'CREATED',
                        notes: `Visit logged. Status: PENDING`
                    }
                }
            },
            include: {
                customer: true,
                assignedUser: true,
                category: true,
                counter: true,
                logs: true
            }
        });

        // Trigger Internal Notification
        if (visit.assignedTo) {
            try {
                await notificationController.createNotification(
                    visit.assignedTo,
                    'New Visit Assigned',
                    `You have been assigned a new visit: ${visit.customer?.name} for ${visit.purpose}`,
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
    const { fromDate, toDate, employeeId, status, counterId, customerSearch, visitType } = req.query;
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        if (fromDate || toDate) {
            where.visitDate = {};
            if (fromDate) where.visitDate.gte = new Date(fromDate);
            if (toDate) {
                const end = new Date(toDate);
                end.setHours(23, 59, 59, 999);
                where.visitDate.lte = end;
            }
        }

        if (employeeId) {
            where.assignedTo = parseInt(employeeId);
        }

        if (status) {
            where.status = status;
        }

        if (counterId) {
            where.counterId = counterId;
        }

        if (customerSearch) {
            where.OR = [
                { visitorName: { contains: customerSearch, mode: 'insensitive' } },
                { visitorPhone: { contains: customerSearch } },
                { customer: { name: { contains: customerSearch, mode: 'insensitive' } } },
                { customer: { phone: { contains: customerSearch } } }
            ];
        }

        if (visitType) {
            where.purpose = { contains: visitType, mode: 'insensitive' };
        }

        const visits = await prisma.cRMVisit.findMany({
            where,
            include: {
                customer: { select: { name: true, phone: true } },
                assignedUser: { select: { id: true, name: true, username: true } },
                category: { select: { id: true, name: true } },
                counter: { select: { id: true, name: true } }
            },
            orderBy: { visitDate: 'desc' }
        });
        res.json(visits);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateVisit = async (req, res) => {
    const { id } = req.params;
    const { customerId, status, purpose, assignedTo, staffId, categoryId, notes, remarks, counterId, visitDate } = req.body;
    try {
        const visitId = parseInt(id);
        const oldVisit = await prisma.cRMVisit.findUnique({
            where: { id: visitId },
            include: { customer: true, assignedUser: true }
        });

        if (!oldVisit) return res.status(404).json({ error: 'Visit not found' });

        const finalStaffId = assignedTo ? parseInt(assignedTo) : (staffId ? parseInt(staffId) : undefined);

        // RULE: Restrict reassignment for CONVERTED, COMPLETED or LOST visits
        if (finalStaffId && oldVisit.assignedTo && parseInt(finalStaffId) !== oldVisit.assignedTo) {
            if (['CONVERTED', 'COMPLETED', 'LOST'].includes(oldVisit.status)) {
                return res.status(400).json({ error: "Cannot reassign closed visit (CONVERTED, COMPLETED or LOST)" });
            }
        }

        // RULE: Closed visits are locked for any data updates
        if (['CONVERTED', 'COMPLETED', 'LOST'].includes(oldVisit.status)) {
            // Only allow remarks/status update if it's not a reassignment
            if (finalStaffId && parseInt(finalStaffId) !== oldVisit.assignedTo) {
                return res.status(400).json({ error: "Visit is closed and locked" });
            }
        }

        // RULE: Validate Status Transitions
        if (status && status !== oldVisit.status) {
            const validTransitions = {
                'PENDING': ['ASSIGNED'],
                'ASSIGNED': ['ACCEPTED', 'PENDING'],
                'ACCEPTED': ['IN_PROGRESS', 'ASSIGNED'],
                'IN_PROGRESS': ['CONVERTED', 'LOST', 'ACCEPTED'],
                'CONVERTED': [],
                'LOST': [],
                'COMPLETED': []
            };

            if (!validTransitions[oldVisit.status]?.includes(status)) {
                return res.status(400).json({ 
                    error: `Invalid status transition from ${oldVisit.status} to ${status}` 
                });
            }
        }

        const updateData = {
            customerId: customerId ? parseInt(customerId) : undefined,
            status,
            purpose,
            assignedTo: finalStaffId,
            categoryId: categoryId ? parseInt(categoryId) : undefined,
            notes,
            remarks,
            counterId: counterId !== undefined ? counterId : undefined,
            visitDate: visitDate ? new Date(visitDate) : undefined
        };

        const visit = await prisma.cRMVisit.update({
            where: { id: visitId },
            data: updateData,
            include: { counter: true, assignedUser: true, customer: true }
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
            const newUser = await prisma.user.findUnique({ where: { id: parseInt(finalStaffId) } });
            const oldUserName = oldVisit.assignedUser?.name || `user ID ${oldVisit.assignedTo}`;
            const newUserName = newUser?.name || `user ID ${finalStaffId}`;

            await prisma.cRMVisitLog.create({
                data: {
                    visitId,
                    action: 'REASSIGNED',
                    from: oldUserName,
                    to: newUserName,
                    notes: `Reassigned from ${oldUserName} to ${newUserName}`
                }
            });

            // Notify new assignee
            try {
                await notificationController.createNotification(
                    parseInt(finalStaffId),
                    'Visit Reassigned to You',
                    `A visit has been reassigned to you: ${visit.customer?.name || visit.visitorName || 'Customer'}`,
                    'CRM_VISIT',
                    `/crm/visits`
                );
            } catch (notifyErr) { }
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
