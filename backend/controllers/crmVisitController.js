const prisma = require('../utils/prismaClient');
const notificationController = require('./notificationController');
const visitService = require('../services/visitService');

exports.createVisit = async (req, res) => {
    const { customerId, visitorName, visitorPhone, purpose, assignedTo, staffId, categoryId, notes, counterId, visitDate, location } = req.body;
    try {
        const finalStaffId = assignedTo ? parseInt(assignedTo) : (staffId ? parseInt(staffId) : null);

        if (!finalStaffId) {
            return res.status(400).json({ error: "Please assign an employee before creating visit" });
        }

        if (!customerId && !visitorPhone) {
            return res.status(400).json({ error: "Customer selection or phone number is required" });
        }

        let finalCustomerId = customerId ? parseInt(customerId) : null;
        const rawPhone = visitorPhone ? visitorPhone.toString().trim() : null;
        const normalizedPhone = rawPhone ? rawPhone.replace(/\D/g, '') : null;

        if (!finalCustomerId && rawPhone) {
            // 1. Try finding in Customer first
            let existingCustomer = await prisma.customer.findFirst({
                where: { OR: [{ phone: rawPhone }, { phone: normalizedPhone }] }
            });

            if (!existingCustomer) {
                // 2. Try finding in Lead table
                const existingLead = await prisma.lead.findFirst({
                    where: { OR: [{ phone: rawPhone }, { phone: normalizedPhone }] },
                    include: { customer: true }
                });

                if (existingLead) {
                    if (existingLead.customerId) {
                        existingCustomer = await prisma.customer.findUnique({ where: { id: existingLead.customerId } });
                    } else {
                        // Create customer from Lead data (legacy lead without linked customer)
                        existingCustomer = await prisma.customer.create({
                            data: {
                                name: existingLead.name,
                                phone: existingLead.phone,
                                email: existingLead.email,
                                address: existingLead.address,
                                area: existingLead.areaName,
                                branchId: req.user.branchId,
                                accountManagerId: finalStaffId,
                                customerType: 'Lead'
                            }
                        });
                        // Link the lead now
                        await prisma.lead.update({
                            where: { id: existingLead.id },
                            data: { customerId: existingCustomer.id }
                        });
                    }
                }
            }

            if (existingCustomer) {
                finalCustomerId = existingCustomer.id;
            } else if (visitorName) {
                // Determine initial customer type based on visit purpose or defaults
                const newCustomer = await prisma.customer.create({
                    data: { 
                        name: visitorName, 
                        phone: rawPhone, 
                        branchId: req.user.branchId,
                        customerType: 'Lead', // Default for new visit
                        notes: purpose || null,
                        preferredCategory: categoryId ? (await prisma.category.findUnique({ where: { id: parseInt(categoryId) } }))?.name : null,
                        accountManagerId: finalStaffId,
                        lastInteraction: new Date()
                    }
                });
                finalCustomerId = newCustomer.id;
            } else {
                return res.status(400).json({ error: "Customer name is required for new registration" });
            }
        }
 else if (finalCustomerId) {
            // Update existing customer interaction data
            await prisma.customer.update({
                where: { id: finalCustomerId },
                data: {
                    lastInteraction: new Date(),
                    accountManagerId: finalStaffId,
                    // Only update notes if empty or append? The prompt says "mapped and stored consistently".
                    // For now, let's update if purpose is provided.
                    ...(purpose ? { notes: purpose } : {}),
                    ...(categoryId ? { preferredCategory: (await prisma.category.findUnique({ where: { id: parseInt(categoryId) } }))?.name } : {})
                }
            });
        }

        const performer = await prisma.user.findUnique({ where: { id: req.user.id } });
        const assignedStaff = await prisma.user.findUnique({ where: { id: finalStaffId } });

        // Check if staff is busy
        const isBusy = await prisma.cRMVisit.findFirst({
            where: { assignedTo: finalStaffId, status: { in: ['IN_PROGRESS', 'ATTENDING'] } }
        });
        if (isBusy) {
            return res.status(400).json({ error: "Selected staff is already attending another customer" });
        }

        const visit = await prisma.cRMVisit.create({
            data: {
                customerId: finalCustomerId,
                purpose,
                assignedTo: finalStaffId,
                categoryId: categoryId ? parseInt(categoryId) : null,
                notes,
                counterId: counterId || null,
                visitDate: visitDate ? new Date(visitDate) : new Date(),
                location: location || null,
                branchId: req.user.branchId,
                status: 'PENDING', // Start as PENDING
                createdBy: req.user.id,
                logs: {
                    create: {
                        action: `Visit created by ${performer.name} and assigned to ${assignedStaff.name}`,
                        actionType: 'CREATED',
                        performedBy: req.user.id,
                        toStatus: 'PENDING'
                    }
                }
            },
            include: { customer: true, assignedUser: true, category: true, counter: true, logs: true }
        });

        if (visit.assignedTo) {
            try {
                await notificationController.createNotification(
                    visit.assignedTo,
                    'New Visit Assigned',
                    `You have been assigned a new visit: ${visit.customer?.name} for ${visit.purpose}`,
                    'CRM_VISIT',
                    `/crm/visits`
                );
            } catch (notifyErr) { }
        }

        res.status(201).json(visit);
    } catch (error) {
        console.error('Create Visit Error:', error);
        res.status(500).json({ error: error.message?.includes('Prisma') ? "Internal server error during visit creation" : error.message });
    }
};

exports.getVisits = async (req, res) => {
    const { fromDate, toDate, employeeId, status, counterId, customerSearch, visitType } = req.query;
    try {
        const where = {};
        if (req.user.branchId) where.branchId = req.user.branchId;

        // ROLE-BASED VISIBILITY: Only show assigned visits to non-admins
        if (req.user.role !== 'admin') {
            where.assignedTo = req.user.id;
        } else if (employeeId) {
            where.assignedTo = parseInt(employeeId);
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

        if (status) where.status = status;
        if (counterId) where.counterId = counterId;

        if (customerSearch) {
            where.OR = [
                { visitorName: { contains: customerSearch, mode: 'insensitive' } },
                { visitorPhone: { contains: customerSearch } },
                { customer: { name: { contains: customerSearch, mode: 'insensitive' } } },
                { customer: { phone: { contains: customerSearch } } }
            ];
        }

        const visits = await prisma.cRMVisit.findMany({
            where,
            include: {
                customer: { select: { name: true, phone: true } },
                assignedUser: { select: { id: true, name: true, username: true, profileImage: true } },
                category: { select: { id: true, name: true } },
                counter: { select: { id: true, name: true } }
            },
            orderBy: { visitDate: 'desc' }
        });
        res.json(visits);
    } catch (error) {
        console.error('Get Visits Error:', error);
        res.status(500).json({ error: "Failed to fetch visits" });
    }
};

exports.updateVisit = async (req, res) => {
    const { id } = req.params;
    const { status, assignedTo, staffId, remarks, notes, visitorName, visitorPhone, purpose, categoryId, counterId, visitDate, location, reassignNote } = req.body;
    try {
        const visitId = parseInt(id);
        const oldVisit = await prisma.cRMVisit.findUnique({
            where: { id: visitId },
            include: { assignedUser: true }
        });

        if (!oldVisit) return res.status(404).json({ error: 'Visit not found' });

        const finalStaffId = assignedTo ? parseInt(assignedTo) : (staffId ? parseInt(staffId) : undefined);
        const performer = await prisma.user.findUnique({ where: { id: req.user.id } });

        // 0. BLOCK UPDATES IF CONVERTED OR LOST
        if (['CONVERTED', 'LOST'].includes(oldVisit.status)) {
            return res.status(400).json({ error: "Cannot modify a visit that is already Converted or Lost" });
        }

        // 1. REASSIGNMENT RESTRICTION & LOGGING
        let updatedStatus = status;
        if (finalStaffId && oldVisit.assignedTo && parseInt(finalStaffId) !== oldVisit.assignedTo) {
            if (['CONVERTED', 'COMPLETED', 'LOST'].includes(oldVisit.status)) {
                return res.status(400).json({ error: "Cannot reassign closed visit" });
            }

            // Check if new staff is already ATTENDING
            const isBusy = await prisma.cRMVisit.findFirst({
                where: { assignedTo: parseInt(finalStaffId), status: { in: ['IN_PROGRESS', 'ATTENDING'] } }
            });
            if (isBusy) {
                return res.status(400).json({ error: "Selected staff is already attending another customer" });
            }

            const newUser = await prisma.user.findUnique({ where: { id: parseInt(finalStaffId) } });
            updatedStatus = 'PENDING'; // Force status to PENDING on reassignment

            if (!reassignNote) {
                return res.status(400).json({ error: "Reason for reassignment is mandatory" });
            }

            await prisma.cRMVisitLog.create({
                data: {
                    visitId,
                    actionType: 'REASSIGNED',
                    performedBy: req.user.id,
                    from: oldVisit.assignedUser?.name || 'Unassigned',
                    to: newUser?.name || 'Unknown',
                    action: `Reassigned from ${oldVisit.assignedUser?.name || 'Unassigned'} to ${newUser?.name || 'Unknown'} by ${performer.name}`,
                    notes: reassignNote
                }
            });

            // SYNC: Update Customer Account Manager
            if (oldVisit.customerId) {
                await prisma.customer.update({
                    where: { id: oldVisit.customerId },
                    data: { accountManagerId: parseInt(finalStaffId) }
                });
            }
        }

        // 2. STATUS TRANSITION VALIDATION & LOGGING
        if (status && status !== oldVisit.status) {
            const validTransitions = {
                'PENDING': ['IN_PROGRESS', 'REASSIGNED'],
                'IN_PROGRESS': ['CONVERTED', 'LOST', 'REASSIGNED'],
                'REASSIGNED': ['PENDING'], // Transition is handled internally during reassignment
                'CONVERTED': [],
                'LOST': [],
                'ASSIGNED': ['PENDING', 'IN_PROGRESS', 'REASSIGNED'], // For legacy compatibility
                'ACCEPTED': ['IN_PROGRESS', 'REASSIGNED'], // For legacy compatibility
                'ATTENDING': ['IN_PROGRESS', 'COMPLETED', 'LOST', 'REASSIGNED'], // For legacy compatibility
                'COMPLETED': []
            };

            // Handle Acceptance
            if (status === 'ACCEPTED' && oldVisit.status === 'PENDING') {
                updatedStatus = 'IN_PROGRESS';
            }

            if (updatedStatus && !validTransitions[oldVisit.status]?.includes(updatedStatus)) {
                return res.status(400).json({ error: `Invalid status transition from ${oldVisit.status} to ${updatedStatus}` });
            }

            const actionVerb = status === 'IN_PROGRESS' ? 'Accepted' : (status === 'CONVERTED' ? 'Won' : status);
            await prisma.cRMVisitLog.create({
                data: {
                    visitId,
                    actionType: 'STATUS_CHANGE',
                    performedBy: req.user.id,
                    fromStatus: oldVisit.status,
                    toStatus: status,
                    action: `${actionVerb} by ${performer.name}`,
                    notes: remarks || `Status updated from ${oldVisit.status} to ${status}`
                }
            });

            // SYNC: Update Customer Status & Last Interaction
            if (oldVisit.customerId) {
                const customerUpdate = { lastInteraction: new Date() };
                if (status === 'CONVERTED') customerUpdate.customerType = 'Converted';
                if (status === 'LOST') customerUpdate.customerType = 'Dropped Lead';
                if (status === 'IN_PROGRESS') customerUpdate.customerType = 'Active Lead';

                await prisma.customer.update({
                    where: { id: oldVisit.customerId },
                    data: customerUpdate
                });
            }
        }

        const visit = await prisma.cRMVisit.update({
            where: { id: visitId },
            data: { 
                status: updatedStatus, 
                assignedTo: finalStaffId, 
                remarks, 
                notes,
                visitorName,
                visitorPhone,
                purpose,
                categoryId: categoryId ? parseInt(categoryId) : undefined,
                counterId,
                visitDate: visitDate ? new Date(visitDate) : undefined,
                location: location !== undefined ? location : undefined,
                reassignReason: (finalStaffId && oldVisit.assignedTo && parseInt(finalStaffId) !== oldVisit.assignedTo) ? reassignNote : undefined,
                acceptedAt: (status === 'ACCEPTED' && oldVisit.status === 'PENDING') ? new Date() : undefined,
                lossReason: status === 'LOST' ? (remarks || req.body.lossReason) : undefined
            },
            include: { counter: true, assignedUser: true, customer: true }
        });

        // 3. UPDATE EMPLOYEE BUSY STATUS
        if (visit.assignedTo) {
            await visitService.updateEmployeeBusyStatus(visit.assignedTo);
        }
        if (oldVisit.assignedTo && oldVisit.assignedTo !== visit.assignedTo) {
            await visitService.updateEmployeeBusyStatus(oldVisit.assignedTo);
        }

        res.json(visit);
    } catch (error) {
        console.error('Update Visit Error:', error);
        res.status(500).json({ error: error.message?.includes('Prisma') ? "Internal server error during visit update" : error.message });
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
        const visit = await prisma.cRMVisit.findUnique({ where: { id: parseInt(id) } });
        await prisma.cRMVisit.delete({ where: { id: parseInt(id) } });
        
        if (visit && visit.assignedTo) {
            await visitService.updateEmployeeBusyStatus(visit.assignedTo);
        }
        
        res.json({ message: 'Visit deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getGroupedStaff = async (req, res) => {
    try {
        const branchId = req.user.branchId;
        if (!branchId) return res.status(400).json({ error: "Branch ID required" });

        const groups = await visitService.getGroupedStaffForAssignment(branchId);
        res.json(groups);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
