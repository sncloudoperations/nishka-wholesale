const prisma = require('../utils/prismaClient');

// Leads
exports.createLead = async (req, res) => {
    const { name, company, email, phone, source, assignedTo, notes,
        visitedDate, marriageDate, weightInGrams, religion, gender,
        customerType, dateNotFixed, sourceOfAddress, areaName,
        locationName, response, address, priority, followUpDate } = req.body;
    try {
        const lead = await prisma.lead.create({
            data: {
                name,
                company,
                email,
                phone,
                source,
                assignedTo: assignedTo ? parseInt(assignedTo) : null,
                notes,
                visitedDate: visitedDate ? new Date(visitedDate) : null,
                marriageDate: marriageDate ? new Date(marriageDate) : null,
                weightInGrams: weightInGrams ? parseFloat(weightInGrams) : null,
                religion,
                gender,
                customerType,
                dateNotFixed: !!dateNotFixed,
                sourceOfAddress,
                areaName,
                locationName,
                response,
                address,
                priority: priority || 'MEDIUM',
                followUpDate: followUpDate ? new Date(followUpDate) : null,
                status: 'NEW',
                branchId: req.user.branchId
            }
        });
        res.json(lead);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getLeads = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const leads = await prisma.lead.findMany({
            where,
            include: { assignedUser: { select: { name: true, username: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(leads);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateLead = async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
        const lead = await prisma.lead.update({
            where: { id: parseInt(id) },
            data: {
                ...data,
                assignedTo: data.assignedTo ? parseInt(data.assignedTo) : undefined,
                visitedDate: data.visitedDate ? new Date(data.visitedDate) : undefined,
                marriageDate: data.marriageDate ? new Date(data.marriageDate) : undefined,
                weightInGrams: data.weightInGrams ? parseFloat(data.weightInGrams) : undefined,
                followUpDate: data.followUpDate ? new Date(data.followUpDate) : undefined
            }
        });
        res.json(lead);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteLead = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.lead.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Lead deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Deals
exports.createDeal = async (req, res) => {
    const { title, value, leadId, assignedTo, stage } = req.body;
    try {
        const deal = await prisma.deal.create({
            data: {
                title,
                value: parseFloat(value),
                leadId: leadId ? parseInt(leadId) : null,
                assignedTo: assignedTo ? parseInt(assignedTo) : null,
                stage: stage || 'PROSPECTING',
                branchId: req.user.branchId
            }
        });
        res.json(deal);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getDeals = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const deals = await prisma.deal.findMany({
            where,
            include: {
                lead: true,
                assignedUser: { select: { name: true, username: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(deals);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateDeal = async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
        const deal = await prisma.deal.update({
            where: { id: parseInt(id) },
            data: {
                ...data,
                value: data.value ? parseFloat(data.value) : undefined,
                leadId: data.leadId ? parseInt(data.leadId) : undefined,
                assignedTo: data.assignedTo ? parseInt(data.assignedTo) : undefined,
                probability: data.probability ? parseInt(data.probability) : undefined,
                closeDate: data.closeDate ? new Date(data.closeDate) : undefined
            }
        });
        res.json(deal);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteDeal = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.deal.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Deal deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Tasks
exports.createTask = async (req, res) => {
    const { title, dueDate, priority, description, leadId, dealId, assignedTo, customerId, visitId, reminderDate } = req.body;
    try {
        const task = await prisma.cRMTask.create({
            data: {
                title,
                dueDate: dueDate ? new Date(dueDate) : null,
                priority: priority || 'MEDIUM',
                description,
                leadId: leadId ? parseInt(leadId) : null,
                dealId: dealId ? parseInt(dealId) : null,
                assignedTo: assignedTo ? parseInt(assignedTo) : null,
                customerId: customerId ? parseInt(customerId) : null,
                visitId: visitId ? parseInt(visitId) : null,
                reminderDate: reminderDate ? new Date(reminderDate) : null,
                branchId: req.user.branchId
            }
        });
        res.json(task);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getTasks = async (req, res) => {
    try {
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const tasks = await prisma.cRMTask.findMany({
            where,
            include: {
                lead: { select: { id: true, name: true } },
                deal: { select: { id: true, title: true } },
                customer: { select: { id: true, name: true } },
                visit: { select: { id: true, visitorName: true, createdAt: true } },
                assignedUser: { select: { name: true, username: true } }
            },
            orderBy: { dueDate: 'asc' }
        });
        res.json(tasks);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateTask = async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
        const task = await prisma.cRMTask.update({
            where: { id: parseInt(id) },
            data: {
                ...data,
                dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
                reminderDate: data.reminderDate ? new Date(data.reminderDate) : undefined,
                customerId: data.customerId ? parseInt(data.customerId) : undefined,
                visitId: data.visitId ? parseInt(data.visitId) : undefined
            }
        });
        res.json(task);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getDashboardStats = async (req, res) => {
    try {
        const where = {};
        const feedbackWhere = {};
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
            feedbackWhere.branchId = req.user.branchId;
        }

        const [totalLeads, newLeads, pipelines, stages, feedbackStats, recentFeedback, feedbackStatsBySalesman] = await Promise.all([
            prisma.lead.count({ where }),
            prisma.lead.count({ where: { ...where, status: 'NEW' } }),
            prisma.deal.findMany({ where }),
            prisma.cRMStage.findMany({ orderBy: { order: 'asc' } }),
            prisma.customerFeedback.groupBy({
                by: ['experience'],
                where: feedbackWhere,
                _count: true,
                _avg: { rating: true }
            }),
            prisma.customerFeedback.findMany({
                where: feedbackWhere,
                take: 5,
                orderBy: { collectedAt: 'desc' },
                include: {
                    customer: { select: { name: true } }
                }
            }),
            prisma.customerFeedback.groupBy({
                by: ['salesmanId'],
                where: {
                    ...feedbackWhere,
                    salesmanId: { not: null }
                },
                _count: true,
                _avg: { rating: true }
            })
        ]);

        const totalPipelineValue = pipelines.reduce((sum, deal) => sum + Number(deal.value), 0);

        // Group deals by stage
        const dealStages = stages.reduce((acc, s) => {
            acc[s.name] = 0;
            return acc;
        }, {});

        pipelines.forEach(deal => {
            const stageName = deal.stage;
            dealStages[stageName] = (dealStages[stageName] || 0) + 1;
        });

        // Format feedback stats
        const experienceStats = {
            HAPPY: 0,
            GOOD: 0,
            NEUTRAL: 0,
            UNHAPPY: 0
        };

        let totalRatingSum = 0;
        let totalFeedbackCount = 0;

        feedbackStats.forEach(stat => {
            if (experienceStats.hasOwnProperty(stat.experience)) {
                experienceStats[stat.experience] = stat._count;
            }
            totalRatingSum += (stat._avg.rating || 0) * stat._count;
            totalFeedbackCount += stat._count;
        });

        const avgRating = totalFeedbackCount > 0 ? (totalRatingSum / totalFeedbackCount).toFixed(1) : 0;

        // Fetch salesman names for the stats
        const salesmanIds = feedbackStatsBySalesman.map(s => s.salesmanId);
        const salesmen = await prisma.user.findMany({
            where: { id: { in: salesmanIds } },
            select: { id: true, name: true, username: true }
        });

        const salesmanData = feedbackStatsBySalesman.map(stat => {
            const salesman = salesmen.find(s => s.id === stat.salesmanId);
            return {
                id: stat.salesmanId,
                name: salesman?.name || salesman?.username || 'Unknown',
                avgRating: (stat._avg.rating || 0).toFixed(1),
                count: stat._count
            };
        }).sort((a, b) => b.avgRating - a.avgRating);

        res.json({
            totalLeads,
            newLeads,
            totalPipelineValue,
            dealStages,
            stages,
            feedbackStats: {
                avgRating,
                totalCount: totalFeedbackCount,
                experienceDistribution: experienceStats,
                recent: recentFeedback.map(f => ({
                    id: f.id,
                    customerName: f.customer.name,
                    rating: f.rating,
                    experience: f.experience,
                    date: f.collectedAt
                })),
                salesmanStats: salesmanData
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getCustomer360Data = async (req, res) => {
    let { id } = req.params;
    let customerId = parseInt(id);

    try {
        let customer = await prisma.customer.findUnique({
            where: { id: customerId },
            include: { 
                branch: { select: { name: true } },
                accountManager: { select: { name: true, username: true } }
            }
        });

        // FALLBACK: If customer not found by ID, try resolving via Visit or Phone
        if (!customer) {
            // Check if 'id' might be a phone number or if we can find a visit with this 'id' as a fallback search
            const visitFallback = await prisma.cRMVisit.findFirst({
                where: { 
                    OR: [
                        { id: customerId || -1 }, 
                        { visitorPhone: id }, 
                        { customerId: customerId || -1 }
                    ] 
                },
                orderBy: { createdAt: 'desc' }
            });

            if (visitFallback) {
                const phone = visitFallback.visitorPhone;
                // Try finding customer by phone if we have one
                if (phone) {
                    customer = await prisma.customer.findFirst({
                        where: { phone: phone },
                        include: { 
                            branch: { select: { name: true } },
                            accountManager: { select: { name: true, username: true } }
                        }
                    });
                }

                // If still not found, AUTO-CREATE from Visit Data
                if (!customer) {
                    customer = await prisma.customer.create({
                        data: {
                            name: visitFallback.visitorName || 'Unknown Customer',
                            phone: phone || '0000000000',
                            category: visitFallback.categoryId ? { connect: { id: visitFallback.categoryId } } : undefined,
                            branch: visitFallback.branchId ? { connect: { id: visitFallback.branchId } } : undefined,
                            accountManager: visitFallback.assignedTo ? { connect: { id: visitFallback.assignedTo } } : undefined,
                            notes: visitFallback.purpose,
                            status: 'Active'
                        },
                        include: { 
                            branch: { select: { name: true } },
                            accountManager: { select: { name: true, username: true } }
                        }
                    });

                    // Link the visit (and any other visits with same phone) to the new customer
                    await prisma.cRMVisit.updateMany({
                        where: { OR: [{ id: visitFallback.id }, { visitorPhone: phone }] },
                        data: { customerId: customer.id }
                    });
                }
            }
        }

        if (!customer) {
            // Last resort: If still no customer, and no visit, but we have a phone-like ID, create a placeholder
            if (id.length >= 10 && !isNaN(id)) {
                customer = await prisma.customer.create({
                    data: {
                        name: 'New Customer',
                        phone: id,
                        status: 'Active',
                        branch: req.user.branchId ? { connect: { id: req.user.branchId } } : undefined
                    },
                    include: { 
                        branch: { select: { name: true } },
                        accountManager: { select: { name: true, username: true } }
                    }
                });
            } else {
                return res.status(404).json({ error: "Customer profile not found and could not be resolved." });
            }
        }

        const actualId = customer.id;

        const [deals, visits, interactions, tasks, feedback, reminders, campaigns, segments] = await Promise.all([
            prisma.deal.findMany({
                where: { OR: [{ lead: { customerId: actualId } }, { customerId: actualId }] },
                include: { assignedUser: { select: { name: true } } }
            }),
            prisma.cRMVisit.findMany({
                where: { customerId: actualId },
                include: { 
                    assignedUser: { select: { name: true } },
                    logs: {
                        orderBy: { timestamp: 'desc' },
                        include: { performer: { select: { name: true } } }
                    }
                },
                orderBy: { visitDate: 'desc' }
            }),
            prisma.cRMInteraction.findMany({
                where: { customerId: actualId },
                include: { staff: { select: { name: true } } }
            }),
            prisma.cRMTask.findMany({
                where: { customerId: actualId },
                include: { assignedUser: { select: { name: true } } }
            }),
            prisma.customerFeedback.findMany({
                where: { customerId: actualId },
                orderBy: { collectedAt: 'desc' }
            }),
            prisma.cRMReminder.findMany({
                where: { customerId: actualId },
                include: { staff: { select: { name: true } } }
            }),
            prisma.cRMCampaign.findMany({
                where: { segment: { customers: { some: { id: actualId } } } }
            }),
            prisma.cRMSegment.findMany({
                where: { customers: { some: { id: actualId } } }
            })
        ]);

        res.json({
            customer,
            leads: [], // leads are often converted to deals, keeping it for backward compatibility
            deals,
            visits,
            interactions,
            tasks,
            feedback,
            reminders,
            campaigns,
            segments
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.searchCustomers = async (req, res) => {
    const { q } = req.query;
    try {
        const where = {};
        
        if (q) {
            where.OR = [
                { name: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q, mode: 'insensitive' } }
            ];
        }

        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        const customers = await prisma.customer.findMany({
            where,
            select: {
                id: true,
                name: true,
                phone: true
            },
            take: 20
        });

        const formattedCustomers = customers.map(c => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
            label: `${c.name} - ${c.phone}`
        }));

        res.json(formattedCustomers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
