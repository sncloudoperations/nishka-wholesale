const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const sequenceUtils = require('../utils/sequenceUtils');

// Generate Voucher Number
const generateVoucherNumber = async (branchId, type, date = new Date()) => {
    const voucherNumber = await sequenceUtils.generateSequence(prisma, branchId, type, date);
    // Note: This helper returns { voucherNumber, nextSeq } for some legacy calls if needed
    // But most places just need the number. 
    // In sequenceUtils, currentSequence is tracked.
    const seq = await prisma.voucherSequence.findUnique({
        where: { branchId_type: { branchId: parseInt(branchId), type: type.toUpperCase() } }
    });
    return { voucherNumber, nextSeq: (seq?.currentSequence || 0) + 1 };
};

// Increment Sequence
const incrementSequence = async (branchId, type) => {
    await sequenceUtils.incrementSequence(prisma, branchId, type);
};

// API: Get Settings for a Branch
exports.getSettings = async (req, res) => {
    try {
        const { branchId } = req.params;
        const settings = await prisma.voucherSequence.findMany({
            where: { branchId: parseInt(branchId) }
        });
        res.json(settings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// API: Update Setting
exports.updateSetting = async (req, res) => {
    try {
        const { branchId } = req.params;
        const { type, prefix, suffix, separator, padding, includeFiscalYear, currentSequence } = req.body;

        const setting = await prisma.voucherSequence.upsert({
            where: {
                branchId_type: {
                    branchId: parseInt(branchId),
                    type
                }
            },
            update: {
                prefix, suffix, separator, padding: parseInt(padding), includeFiscalYear, currentSequence: parseInt(currentSequence)
            },
            create: {
                branchId: parseInt(branchId),
                type,
                prefix, suffix, separator, padding: parseInt(padding), includeFiscalYear, currentSequence: parseInt(currentSequence)
            }
        });
        res.json(setting);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.generateVoucherNumber = generateVoucherNumber;
exports.incrementSequence = incrementSequence;
