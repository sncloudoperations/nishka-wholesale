const prisma = require('../utils/prismaClient');

// Leads
exports.createLead = async (req, res) => {
    const { name, company, email, phone, source, assignedTo, notes,
        visitedDate, marriageDate, weightInGrams, religion, gender, brideGroom,
        customerType, dateNotFixed, sourceOfAddress, areaName,
        locationName, response, address, priority, followUpDate } = req.body;
    try {
        if (!phone) {
            return res.status(400).json({ error: 'Phone number is required' });
        }

        // 1. Check if Lead already exists with this phone
        const existingLead = await prisma.lead.findFirst({
            where: { phone }
        });
        if (existingLead) {
            return res.status(400).json({ error: 'A lead with this phone number already exists' });
        }

        // 2. Check if Customer exists or needs to be created
        let targetCustomerId = null;
        const existingCustomer = await prisma.customer.findUnique({
            where: { phone }
        });

        if (existingCustomer) {
            targetCustomerId = existingCustomer.id;
        } else {
            // Create new customer
            const newCustomer = await prisma.customer.create({
                data: {
                    name,
                    phone,
                    email,
                    address,
                    area: areaName,
                    branchId: req.user.branchId,
                    accountManagerId: assignedTo ? parseInt(assignedTo) : null,
                    customerType: customerType || 'regular'
                }
            });
            targetCustomerId = newCustomer.id;
        }

        // 3. Fetch the first stage from CRMStage Master
        const firstStage = await prisma.cRMStage.findFirst({
            where: { isActive: true },
            orderBy: { order: 'asc' }
        });
        if (!firstStage) {
            return res.status(400).json({ error: 'No active stages found in Stage Master. Please configure CRM stages first.' });
        }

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
                brideGroom,
                customerType,
                dateNotFixed: !!dateNotFixed,
                sourceOfAddress,
                areaName,
                locationName,
                response,
                address,
                priority: priority || 'MEDIUM',
                followUpDate: followUpDate ? new Date(followUpDate) : null,
                status: 'PENDING',
                stageId: firstStage ? firstStage.id : null,
                branchId: req.user.branchId,
                customerId: targetCustomerId
            }
        });

        // Audit Trail: Log creation
        await prisma.leadHistory.create({
            data: {
                leadId: lead.id,
                action: 'CREATED',
                toStageId: lead.stageId,
                toStatus: 'PENDING',
                performedBy: req.user.id,
                notes: existingCustomer ? `Lead linked to existing customer (ID: ${targetCustomerId})` : `Lead created with new customer (ID: ${targetCustomerId})`
            }
        });

        res.json(lead);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.validateLeadPhone = async (req, res) => {
    const { phone } = req.query;
    if (!phone) return res.json({ available: true });

    try {
        const existingLead = await prisma.lead.findFirst({
            where: { phone },
            select: { id: true, name: true }
        });

        if (existingLead) {
            return res.json({ 
                available: false, 
                type: 'LEAD', 
                message: `Lead already exists: ${existingLead.name}`,
                data: existingLead
            });
        }

        const existingCustomer = await prisma.customer.findUnique({
            where: { phone },
            select: { id: true, name: true }
        });

        if (existingCustomer) {
            return res.json({ 
                available: false, 
                type: 'CUSTOMER', 
                message: `Existing customer found: ${existingCustomer.name}. Lead will be linked to this customer.`,
                data: existingCustomer
            });
        }

        res.json({ available: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getLeads = async (req, res) => {
    try {
        const { startDate, endDate, stageId, status, staffId, priority, dueDateType, page = 1, limit = 10 } = req.query;
        const where = {};
        
        // Date Range Filter
        // Default to Today if not specified
        let start = startDate ? new Date(startDate) : new Date();
        start.setHours(0, 0, 0, 0);
        
        let end = endDate ? new Date(endDate) : new Date();
        end.setHours(23, 59, 59, 999);

        where.createdAt = {
            gte: start,
            lte: end
        };
        if (req.user.role !== 'admin' && req.user.branchId) {
            where.branchId = req.user.branchId;
        }

        // Removed old date filter logic as it's handled above with defaults

        if (stageId) where.stageId = parseInt(stageId);
        if (status) where.status = status;
        if (staffId) where.assignedTo = parseInt(staffId);
        if (priority) where.priority = priority;

        // Due Date Tracking Filters
        if (dueDateType) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);

            switch (dueDateType) {
                case 'TODAY':
                    where.dueDate = {
                        gte: today,
                        lt: tomorrow
                    };
                    break;
                case 'OVERDUE':
                    where.dueDate = {
                        lt: today
                    };
                    where.status = 'PENDING'; // Usually only tracking pending for overdue
                    break;
                case 'UPCOMING':
                    where.dueDate = {
                        gte: tomorrow
                    };
                    break;
            }
        }
        const total = await prisma.lead.count({ where });
        const leads = await prisma.lead.findMany({
            where,
            include: {
                assignedUser: true,
                branch: true,
                stage: true,
                customer: true,
                history: {
                    select: {
                        id: true,
                        toStageId: true,
                        notes: true,
                        action: true
                    }
                }
            },
            orderBy: { updatedAt: 'desc' },
            skip: (parseInt(page) - 1) * parseInt(limit),
            take: parseInt(limit)
        });

        // Add hasCurrentStageNote flag
        const enhancedLeads = leads.map(lead => {
            const hasNote = lead.history.some(h => 
                h.toStageId === lead.stageId && 
                h.notes && 
                h.notes.trim() !== '' &&
                (h.action === 'NOTE_ADDED' || h.action === 'CREATED' || h.action === 'STAGE_CHANGE')
            );
            return { ...lead, hasCurrentStageNote: hasNote };
        });

        res.json({
            leads: enhancedLeads,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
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
                brideGroom: data.brideGroom,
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

exports.addLeadNote = async (req, res) => {
    const { id } = req.params;
    const { notes } = req.body;

    if (!notes || !notes.trim()) {
        return res.status(400).json({ error: 'Note content is required' });
    }

    try {
        const leadId = parseInt(id);
        const lead = await prisma.lead.findUnique({ where: { id: leadId } });
        if (!lead) return res.status(404).json({ error: 'Lead not found' });

        // ONE NOTE PER STAGE CHECK
        const existingNote = await prisma.leadHistory.findFirst({
            where: {
                leadId,
                toStageId: lead.stageId,
                action: 'NOTE_ADDED',
                notes: { not: null, not: '' }
            }
        });

        if (existingNote) {
            return res.status(400).json({ error: 'Note already added for this stage' });
        }

        const history = await prisma.leadHistory.create({
            data: {
                leadId,
                action: 'NOTE_ADDED',
                toStageId: lead.stageId,
                notes,
                performedBy: req.user.id
            }
        });

        res.json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateLeadStage = async (req, res) => {
    const { id } = req.params;
    const { stageId, dueDate } = req.body;

    if (!stageId) return res.status(400).json({ error: 'Stage is required' });
    if (!dueDate) return res.status(400).json({ error: 'Due Date is mandatory for stage change' });

    try {
        const leadId = parseInt(id);
        const oldLead = await prisma.lead.findUnique({ where: { id: leadId } });
        if (!oldLead) return res.status(404).json({ error: 'Lead not found' });

        // 1. Mandatory Notes Check: Must have at least one note in current stage
        const existingNotes = await prisma.leadHistory.findFirst({
            where: {
                leadId,
                toStageId: oldLead.stageId,
                notes: { not: null, not: '' }
            }
        });

        if (!existingNotes) {
            return res.status(400).json({ error: 'Please add notes for the current stage before moving to the next stage' });
        }

        // 2. Sequential Flow Check
        const allStages = await prisma.cRMStage.findMany({
            where: { isActive: true },
            orderBy: { order: 'asc' }
        });

        const currentIndex = allStages.findIndex(s => s.id === oldLead.stageId);
        const nextStage = allStages[currentIndex + 1];

        if (!nextStage || parseInt(stageId) !== nextStage.id) {
            return res.status(400).json({ error: `Sequential flow enforced: Must move to ${nextStage?.name || 'the next stage'}` });
        }

        const nextStageId = parseInt(stageId);
        const updatedLead = await prisma.lead.update({
            where: { id: leadId },
            data: {
                stageId: nextStageId,
                dueDate: new Date(dueDate)
            }
        });

        // Audit Trail: Log stage change
        await prisma.leadHistory.create({
            data: {
                leadId,
                action: 'STAGE_CHANGE',
                fromStageId: oldLead.stageId,
                toStageId: nextStageId,
                fromStatus: oldLead.status,
                toStatus: oldLead.status,
                dueDate: new Date(dueDate),
                performedBy: req.user.id
            }
        });

        res.json(updatedLead);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateLeadStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !['COMPLETED', 'LOST'].includes(status)) {
        return res.status(400).json({ error: 'Status must be COMPLETED or LOST' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only administrators can update lead status' });
    }
    try {
        const leadId = parseInt(id);
        const oldLead = await prisma.lead.findUnique({ where: { id: leadId } });
        if (!oldLead) return res.status(404).json({ error: 'Lead not found' });
        if (oldLead.status !== 'PENDING') {
            return res.status(400).json({ error: `Lead is already ${oldLead.status}` });
        }

        const updatedLead = await prisma.lead.update({
            where: { id: leadId },
            data: { status }
        });

        await prisma.leadHistory.create({
            data: {
                leadId,
                action: status === 'COMPLETED' ? 'COMPLETED' : 'LOST',
                fromStatus: oldLead.status,
                toStatus: status,
                fromStageId: oldLead.stageId,
                toStageId: oldLead.stageId,
                performedBy: req.user.id,
                notes: `Status marked as ${status} by admin`
            }
        });

        res.json(updatedLead);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getLeadHistory = async (req, res) => {
    const { id } = req.params;
    try {
        const history = await prisma.leadHistory.findMany({
            where: { leadId: parseInt(id) },
            include: {
                fromStage: { select: { name: true, color: true } },
                toStage: { select: { name: true, color: true } },
                performer: { select: { name: true, username: true } }
            },
            orderBy: { timestamp: 'desc' }
        });
        res.json(history);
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
        const { startDate, endDate, staffId, status } = req.query;
        
        const branchId = req.user.branchId;
        const baseWhere = branchId && req.user.role !== 'admin' ? { branchId } : {};

        // 1. Construct Filters
        const dateFilter = {};
        if (startDate || endDate) {
            dateFilter.createdAt = {};
            if (startDate) dateFilter.createdAt.gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                dateFilter.createdAt.lte = end;
            }
        }

        const visitDateFilter = {};
        if (startDate || endDate) {
            visitDateFilter.visitDate = {};
            if (startDate) visitDateFilter.visitDate.gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                visitDateFilter.visitDate.lte = end;
            }
        }

        const mainWhere = { ...baseWhere, ...dateFilter };
        if (staffId) mainWhere.assignedTo = parseInt(staffId);
        if (status) mainWhere.status = status;

        const visitWhere = { ...baseWhere, ...visitDateFilter };
        if (staffId) visitWhere.assignedTo = parseInt(staffId);
        if (status) visitWhere.status = status;

        const feedbackWhere = { ...baseWhere };
        if (startDate || endDate) {
            feedbackWhere.collectedAt = {};
            if (startDate) feedbackWhere.collectedAt.gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                feedbackWhere.collectedAt.lte = end;
            }
        }
        if (staffId) feedbackWhere.salesmanId = parseInt(staffId);

        // 2. Fetch Data with Filters
        const [
            totalLeads, 
            leadsByStatusRaw,
            pipelines, 
            stages, 
            feedbackStats, 
            recentFeedback, 
            feedbackStatsBySalesman, 
            visitsByStatusRaw
        ] = await Promise.all([
            prisma.lead.count({ where: mainWhere }),
            prisma.lead.groupBy({ by: ['status'], where: mainWhere, _count: true }),
            prisma.deal.findMany({ where: mainWhere, orderBy: { createdAt: 'desc' } }),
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
                include: { customer: { select: { name: true } } }
            }),
            prisma.customerFeedback.groupBy({
                by: ['salesmanId'],
                where: { ...feedbackWhere, salesmanId: { not: null } },
                _count: true,
                _avg: { rating: true }
            }),
            prisma.cRMVisit.groupBy({ by: ['status'], where: visitWhere, _count: true })
        ]);

        // 3. Process Data
        const totalPipelineValue = pipelines.reduce((sum, deal) => sum + Number(deal.value), 0);
        const wonDealsValue = pipelines.filter(d => d.stage === 'WON').reduce((sum, deal) => sum + Number(deal.value), 0);
        const lostDealsValue = pipelines.filter(d => d.stage === 'LOST').reduce((sum, deal) => sum + Number(deal.value), 0);

        const dealStages = stages.reduce((acc, s) => { acc[s.name] = 0; return acc; }, {});
        pipelines.forEach(deal => {
            const stageName = deal.stage;
            dealStages[stageName] = (dealStages[stageName] || 0) + 1;
        });

        // Pipeline Trend (Filtered)
        const monthlyPipeline = {};
        const now = new Date();
        const startMonth = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth() - 5, 1);
        const endMonth = endDate ? new Date(endDate) : now;
        
        let current = new Date(startMonth.getFullYear(), startMonth.getMonth(), 1);
        while (current <= endMonth) {
            const mName = current.toLocaleString('default', { month: 'short' });
            monthlyPipeline[mName] = 0;
            current.setMonth(current.getMonth() + 1);
        }

        pipelines.forEach(deal => {
            const date = new Date(deal.createdAt);
            const mName = date.toLocaleString('default', { month: 'short' });
            if (monthlyPipeline.hasOwnProperty(mName)) {
                monthlyPipeline[mName] += Number(deal.value || 0);
            }
        });

        const leadsByStatus = { NEW: 0, QUALIFIED: 0, CONTACTED: 0, WON: 0, LOST: 0 };
        leadsByStatusRaw.forEach(s => { if (leadsByStatus.hasOwnProperty(s.status)) leadsByStatus[s.status] = s._count; });

        const visitsByStatus = { PENDING: 0, IN_PROGRESS: 0, CONVERTED: 0, LOST: 0, COMPLETED: 0 };
        visitsByStatusRaw.forEach(s => { if (visitsByStatus.hasOwnProperty(s.status)) visitsByStatus[s.status] = s._count; });

        let totalRatingSum = 0;
        let totalFeedbackCount = 0;
        const experienceStats = { HAPPY: 0, GOOD: 0, NEUTRAL: 0, UNHAPPY: 0 };

        feedbackStats.forEach(stat => {
            if (experienceStats.hasOwnProperty(stat.experience)) experienceStats[stat.experience] = stat._count;
            totalRatingSum += (stat._avg.rating || 0) * stat._count;
            totalFeedbackCount += stat._count;
        });

        const avgRating = totalFeedbackCount > 0 ? (totalRatingSum / totalFeedbackCount).toFixed(1) : 0;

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
            leadsByStatus,
            totalPipelineValue,
            wonDealsValue,
            lostDealsValue,
            dealStages,
            stages,
            totalVisits: Object.values(visitsByStatus).reduce((a, b) => a + b, 0),
            visitsByStatus,
            monthlyPipeline: Object.entries(monthlyPipeline).map(([month, value]) => ({ month, value })),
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
        let customer = null;
        if (customerId && !isNaN(customerId)) {
            customer = await prisma.customer.findUnique({
                where: { id: customerId },
                include: { 
                    branch: { select: { name: true } },
                    accountManager: { select: { name: true, username: true } }
                }
            });
        }

        // FALLBACK: If customer not found by ID, try resolving via Phone, Lead, or Visit
        if (!customer) {
            let phoneToUse = null;
            let nameToUse = 'New Customer';
            let sourceData = null;

            // 1. Is 'id' itself a phone number?
            if (id.length >= 7 && !isNaN(id.replace(/\+/g, ''))) {
                phoneToUse = id;
            }

            // 2. Try finding by phone in Customer table directly
            if (phoneToUse) {
                customer = await prisma.customer.findFirst({
                    where: { OR: [{ phone: phoneToUse }, { phone: phoneToUse.replace(/\D/g, '') }] },
                    include: { 
                        branch: { select: { name: true } },
                        accountManager: { select: { name: true, username: true } }
                    }
                });
            }

            // 3. Try finding in Lead table
            if (!customer) {
                    const leadFallback = await prisma.lead.findFirst({
                        where: { OR: [
                            ...((customerId && !isNaN(customerId)) ? [{ id: customerId }] : []), 
                            { phone: id }
                        ] },
                        include: { customer: true }
                    });
                if (leadFallback) {
                    if (leadFallback.customer) {
                        customer = leadFallback.customer;
                    } else {
                        phoneToUse = leadFallback.phone;
                        nameToUse = leadFallback.name;
                        sourceData = {
                            area: leadFallback.areaName,
                            address: leadFallback.address,
                            email: leadFallback.email,
                            branchId: leadFallback.branchId,
                            accountManagerId: leadFallback.assignedTo
                        };
                    }
                }
            }

            // 4. Try finding in Visit table
            if (!customer) {
                    const visitFallback = await prisma.cRMVisit.findFirst({
                        where: { OR: [
                            ...((customerId && !isNaN(customerId)) ? [{ id: customerId }] : []), 
                            { visitorPhone: id }
                        ] },
                        include: { customer: true }
                    });
                if (visitFallback) {
                    if (visitFallback.customer) {
                        customer = visitFallback.customer;
                    } else {
                        phoneToUse = visitFallback.visitorPhone;
                        nameToUse = visitFallback.visitorName || 'New Customer';
                        sourceData = {
                            branchId: visitFallback.branchId,
                            accountManagerId: visitFallback.assignedTo,
                            notes: visitFallback.purpose
                        };
                    }
                }
            }

            // 5. MANDATORY AUTO-CREATION if still not found but we have a phone
            if (!customer && phoneToUse) {
                customer = await prisma.customer.create({
                    data: {
                        name: nameToUse,
                        phone: phoneToUse,
                        branchId: sourceData?.branchId || req.user.branchId,
                        accountManagerId: sourceData?.accountManagerId,
                        area: sourceData?.area,
                        address: sourceData?.address,
                        email: sourceData?.email,
                        notes: sourceData?.notes,
                        customerType: 'Lead',
                        status: 'Active'
                    },
                    include: { 
                        branch: { select: { name: true } },
                        accountManager: { select: { name: true, username: true } }
                    }
                });

                // Link back any orphan records
                if (phoneToUse) {
                    await Promise.all([
                        prisma.lead.updateMany({
                            where: { phone: phoneToUse, customerId: null },
                            data: { customerId: customer.id }
                        }),
                        prisma.cRMVisit.updateMany({
                            where: { visitorPhone: phoneToUse, customerId: null },
                            data: { customerId: customer.id }
                        })
                    ]);
                }
            }
        }

        if (!customer) {
            return res.status(404).json({ error: "Customer profile not found and could not be resolved." });
        }

        const actualId = customer.id;

        const results = await Promise.allSettled([
            prisma.lead.findMany({ where: { customerId: actualId } }),
            prisma.deal.findMany({
                where: { lead: { customerId: actualId } },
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
            }),
            prisma.sale.findMany({
                where: { customerId: actualId },
                include: { branch: { select: { name: true } }, items: { select: { id: true, product: { select: { name: true } } } } },
                orderBy: { saleDate: 'desc' }
            }),
            prisma.payment.findMany({
                where: { customerId: actualId },
                include: { branch: { select: { name: true } } },
                orderBy: { paymentDate: 'desc' }
            }),
            prisma.schemeRegistration.findMany({
                where: { customerId: actualId },
                include: { scheme: { select: { name: true } }, branch: { select: { name: true } } },
                orderBy: { createdAt: 'desc' }
            }),
            prisma.customerRepair.findMany({
                where: { customerId: actualId },
                include: { branch: { select: { name: true } }, items: true },
                orderBy: { receivedDate: 'desc' }
            }),
            prisma.oldGoldPurchase.findMany({
                where: { customerId: actualId },
                include: { branch: { select: { name: true } } },
                orderBy: { purchaseDate: 'desc' }
            }),
            prisma.approvalVoucher.findMany({
                where: { customerId: actualId },
                include: { branch: { select: { name: true } } },
                orderBy: { date: 'desc' }
            })
        ]);

        const [leads, deals, visits, interactions, tasks, feedback, reminders, campaigns, segments, sales, payments, schemes, repairs, oldGold, approvals] = results.map((r, i) => {
            if (r.status === 'rejected') {
                console.error(`Query ${i} failed:`, r.reason);
                return []; // Return empty array on failure to prevent 500
            }
            return r.value;
        });

        // Calculate Financial Stats
        const financialStats = {
            totalPurchases: sales.reduce((acc, s) => acc + (s.status === 'completed' ? parseFloat(s.totalAmount) : 0), 0),
            totalPaid: payments.reduce((acc, p) => acc + parseFloat(p.amount), 0),
            totalOldGold: oldGold.reduce((acc, og) => acc + parseFloat(og.totalAmount), 0),
            totalRepairs: repairs.reduce((acc, r) => acc + parseFloat(r.totalFinalCost || 0), 0)
        };
        financialStats.balance = financialStats.totalPurchases - financialStats.totalPaid - financialStats.totalOldGold;

        res.json({
            customer,
            leads,
            deals,
            visits,
            interactions,
            tasks,
            feedback,
            reminders,
            campaigns,
            segments,
            sales,
            payments,
            schemes,
            repairs,
            oldGold,
            approvals,
            financialStats
        });
    } catch (error) {
        console.error('Customer 360 Error:', error);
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
