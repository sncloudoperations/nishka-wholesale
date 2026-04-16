const prisma = require('../utils/prismaClient');

const parseBool = (value, fallback = false) => {
    if (value === undefined) return fallback;
    return value === true || value === 'true';
};

const buildRuleData = (body) => ({
    agreementId: body.agreementId ? parseInt(body.agreementId) : null,
    name: body.name,
    bookingPercentage: parseFloat(body.bookingPercentage || 0),
    validityDays: parseInt(body.validityDays || 0) || 1,
    minAdvanceAmount: parseFloat(body.minAdvanceAmount || 0),
    maxAdvanceAmount: body.maxAdvanceAmount !== undefined && body.maxAdvanceAmount !== '' ? parseFloat(body.maxAdvanceAmount) : null,
    postExpiryBehavior: body.postExpiryBehavior || 'NORMAL_RATE',
    remarks: body.remarks || null,
    isActive: body.isActive !== undefined ? parseBool(body.isActive, true) : true
});

exports.getAllRules = async (req, res) => {
    try {
        const { agreementId, activeOnly } = req.query;
        const where = {};
        if (agreementId) where.agreementId = parseInt(agreementId);
        if (activeOnly === 'true') where.isActive = true;

        const rules = await prisma.schemeAdvanceBookingRule.findMany({
            where,
            include: { agreement: { select: { id: true, name: true, weightBookingApplicable: true } } },
            orderBy: [{ agreementId: 'asc' }, { bookingPercentage: 'asc' }]
        });
        res.json(rules);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createRule = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        const rule = await prisma.schemeAdvanceBookingRule.create({ data: buildRuleData(req.body) });
        res.status(201).json(rule);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateRule = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        const rule = await prisma.schemeAdvanceBookingRule.update({
            where: { id: parseInt(req.params.id) },
            data: buildRuleData(req.body)
        });
        res.json(rule);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteRule = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        await prisma.schemeAdvanceBookingRule.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ message: 'Advance booking rule deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.calculateBooking = async (req, res) => {
    try {
        const { ruleId, advanceAmount, currentRate, bookingDate } = req.body;
        if (!ruleId || !advanceAmount || !currentRate) {
            return res.status(400).json({ error: 'Rule, advance amount, and current rate are required' });
        }

        const rule = await prisma.schemeAdvanceBookingRule.findUnique({
            where: { id: parseInt(ruleId) },
            include: { agreement: true }
        });
        if (!rule) return res.status(404).json({ error: 'Advance booking rule not found' });
        if (rule.agreement && !rule.agreement.weightBookingApplicable) {
            return res.status(400).json({ error: 'Weight booking is disabled for the selected agreement' });
        }

        const amount = parseFloat(advanceAmount);
        const rate = parseFloat(currentRate);
        const baseDate = bookingDate ? new Date(bookingDate) : new Date();
        const expiryDate = new Date(baseDate);
        expiryDate.setDate(expiryDate.getDate() + rule.validityDays);

        const bookingWeight = rate > 0 ? amount / rate : 0;
        const bookingValue = amount * (parseFloat(rule.bookingPercentage) / 100);

        res.json({
            rule,
            bookingAmount: amount,
            bookingPercentage: parseFloat(rule.bookingPercentage),
            bookingValue,
            bookingWeight: Number(bookingWeight.toFixed(3)),
            currentRate: rate,
            bookingDate: baseDate,
            expiryDate,
            isExpired: new Date() > expiryDate,
            postExpiryBehavior: rule.postExpiryBehavior
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
