const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Get format string: Prefix/FY/Sequence
const getFinancialYearString = (date) => {
    const d = new Date(date);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const fyStart = month >= 4 ? year : year - 1;
    const fyEnd = (fyStart + 1).toString().slice(-2);
    return `${fyStart}-${fyEnd}`;
};

// Generate Voucher Number
const generateVoucherNumber = async (branchId, type, date = new Date()) => {
    let sequence = await prisma.voucherSequence.findUnique({
        where: {
            branchId_type: {
                branchId: parseInt(branchId),
                type
            }
        }
    });

    // If no sequence defined, create default
    if (!sequence) {
        sequence = await prisma.voucherSequence.create({
            data: {
                branchId: parseInt(branchId),
                type,
                prefix: type.substring(0, 3).toUpperCase(),
                currentSequence: 0
            }
        });
    }

    const nextSeq = sequence.currentSequence + 1;
    const paddedSeq = nextSeq.toString().padStart(sequence.padding, '0');
    const separator = sequence.separator;

    let voucherNumber = '';

    // Prefix
    if (sequence.prefix) voucherNumber += `${sequence.prefix}${separator}`;

    // Financial Year
    if (sequence.includeFiscalYear) {
        voucherNumber += `${getFinancialYearString(date)}${separator}`;
    }

    // Sequence
    voucherNumber += paddedSeq;

    // Suffix
    if (sequence.suffix) voucherNumber += `${separator}${sequence.suffix}`;

    return { voucherNumber, nextSeq };
};

// Increment Sequence (Call this after successful transaction)
const incrementSequence = async (branchId, type) => {
    await prisma.voucherSequence.update({
        where: {
            branchId_type: {
                branchId: parseInt(branchId),
                type
            }
        },
        data: {
            currentSequence: { increment: 1 }
        }
    });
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
