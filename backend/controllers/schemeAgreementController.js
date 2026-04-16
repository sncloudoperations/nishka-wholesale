const prisma = require('../utils/prismaClient');

const parseBool = (value, fallback = false) => {
    if (value === undefined) return fallback;
    return value === true || value === 'true';
};

exports.getAllAgreements = async (req, res) => {
    try {
        const agreements = await prisma.schemeAgreement.findMany({
            include: {
                scheme: { select: { id: true, name: true, durationMonths: true, emiAmount: true, emiType: true } },
                categories: { select: { id: true, name: true } },
                rules: true,
                _count: { select: { advanceBookingRules: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(agreements);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getAgreementById = async (req, res) => {
    try {
        const agreement = await prisma.schemeAgreement.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                scheme: true,
                categories: true,
                rules: { orderBy: { installments: 'asc' } },
                advanceBookingRules: { orderBy: { bookingPercentage: 'asc' } }
            }
        });
        if (!agreement) return res.status(404).json({ error: 'Scheme agreement not found' });
        res.json(agreement);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createAgreement = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        const { name, code, description, schemeId, categoryIds, rules, notes, terms, isActive } = req.body;

        if (!schemeId) return res.status(400).json({ error: 'Scheme selection is mandatory' });
        if (!categoryIds || categoryIds.length === 0) return res.status(400).json({ error: 'At least one category must be selected' });

        const agreement = await prisma.schemeAgreement.create({
            data: {
                name,
                code: code || null,
                description: description || null,
                schemeId: parseInt(schemeId),
                notes: notes || null,
                terms: terms || null,
                isActive: isActive !== undefined ? parseBool(isActive, true) : true,
                categories: {
                    connect: categoryIds.map(id => ({ id: parseInt(id) }))
                },
                rules: {
                    create: (rules || []).map(r => ({
                        installments: parseInt(r.installments || 0),
                        days: parseInt(r.days || 0),
                        bonusType: r.bonusType || 'MC %',
                        bonusValue: parseFloat(r.bonusValue || 0),
                        note: r.note || null
                    }))
                }
            },
            include: { categories: true, rules: true }
        });
        res.status(201).json(agreement);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateAgreement = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        const { id } = req.params;
        const { name, code, description, schemeId, categoryIds, rules, notes, terms, isActive } = req.body;

        if (!schemeId) return res.status(400).json({ error: 'Scheme selection is mandatory' });
        if (!categoryIds || categoryIds.length === 0) return res.status(400).json({ error: 'At least one category must be selected' });

        const result = await prisma.$transaction(async (tx) => {
            // Delete existing rules
            await tx.schemeAgreementRule.deleteMany({ where: { agreementId: parseInt(id) } });

            // Update agreement
            return await tx.schemeAgreement.update({
                where: { id: parseInt(id) },
                data: {
                    name,
                    code: code || null,
                    description: description || null,
                    schemeId: parseInt(schemeId),
                    notes: notes || null,
                    terms: terms || null,
                    isActive: isActive !== undefined ? parseBool(isActive, true) : true,
                    categories: {
                        set: categoryIds.map(cid => ({ id: parseInt(cid) }))
                    },
                    rules: {
                        create: (rules || []).map(r => ({
                            installments: parseInt(r.installments || 0),
                            days: parseInt(r.days || 0),
                            bonusType: r.bonusType || 'MC %',
                            bonusValue: parseFloat(r.bonusValue || 0),
                            note: r.note || null
                        }))
                    }
                },
                include: { categories: true, rules: true }
            });
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteAgreement = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        // Since we don't have direct links from registrations to agreements (agreements are rule layers),
        // we can allow deletion, but ideally we should check if it was used in recent sales if we had that link.
        // For now, simple delete.
        await prisma.schemeAgreement.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ message: 'Scheme agreement deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
