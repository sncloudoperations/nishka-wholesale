const prisma = require('../utils/prismaClient');

exports.getAllSchemes = async (req, res) => {
    try {
        const { branchId } = req.query;
        const where = {};
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            where.OR = [{ branchId: null }, { branchId: req.user.branchId }];
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        const schemes = await prisma.schemeMaster.findMany({
            where,
            include: { branch: { select: { name: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(schemes);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getSchemeById = async (req, res) => {
    try {
        const scheme = await prisma.schemeMaster.findUnique({
            where: { id: parseInt(req.params.id) }
        });
        if (!scheme) return res.status(404).json({ error: 'Scheme not found' });
        res.json(scheme);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createScheme = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        const {
            name, description, durationMonths, emiType, emiAmount,
            bonusType, bonusValue, isActive, allowGoldWeight, branchId,
            appNumberPrefix, appNumberStarting, includeFYInAppNumber,
            emiReceiptPrefix, emiReceiptStarting, includeFYInEMIReceipt
        } = req.body;
        const scheme = await prisma.schemeMaster.create({
            data: {
                name,
                description,
                durationMonths: parseInt(durationMonths),
                emiType: emiType || 'FIXED',
                emiAmount: parseFloat(emiAmount),
                bonusType: bonusType || 'PERCENTAGE',
                bonusValue: parseFloat(bonusValue || 0),
                isActive: isActive !== undefined ? isActive : true,
                allowGoldWeight: allowGoldWeight !== undefined ? allowGoldWeight : false,
                branchId: branchId ? parseInt(branchId) : null,
                appNumberPrefix,
                appNumberStarting: appNumberStarting ? parseInt(appNumberStarting) : 1,
                includeFYInAppNumber: includeFYInAppNumber !== undefined ? includeFYInAppNumber : true,
                emiReceiptPrefix,
                emiReceiptStarting: emiReceiptStarting ? parseInt(emiReceiptStarting) : 1,
                includeFYInEMIReceipt: includeFYInEMIReceipt !== undefined ? includeFYInEMIReceipt : true
            }
        });
        res.status(201).json(scheme);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateScheme = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        const {
            name, description, durationMonths, emiType, emiAmount,
            bonusType, bonusValue, isActive, allowGoldWeight, branchId,
            appNumberPrefix, appNumberStarting, includeFYInAppNumber,
            emiReceiptPrefix, emiReceiptStarting, includeFYInEMIReceipt
        } = req.body;
        const scheme = await prisma.schemeMaster.update({
            where: { id: parseInt(req.params.id) },
            data: {
                name,
                description,
                durationMonths: durationMonths ? parseInt(durationMonths) : undefined,
                emiType,
                emiAmount: emiAmount ? parseFloat(emiAmount) : undefined,
                bonusType,
                bonusValue: bonusValue !== undefined ? parseFloat(bonusValue) : undefined,
                isActive,
                allowGoldWeight,
                branchId: branchId ? parseInt(branchId) : undefined,
                appNumberPrefix,
                appNumberStarting: appNumberStarting ? parseInt(appNumberStarting) : undefined,
                includeFYInAppNumber,
                emiReceiptPrefix,
                emiReceiptStarting: emiReceiptStarting ? parseInt(emiReceiptStarting) : undefined,
                includeFYInEMIReceipt
            }
        });
        res.json(scheme);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteScheme = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    try {
        await prisma.schemeMaster.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ message: 'Scheme deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
