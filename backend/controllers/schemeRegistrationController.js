const prisma = require('../utils/prismaClient');
const SequenceUtils = require('../utils/sequenceUtils');

// Enrollment
exports.enrollCustomer = async (req, res) => {
    try {
        const { customerId, schemeId, salesmanId, startDate, remarks } = req.body;
        const branchId = req.user.branchId;

        const scheme = await prisma.schemeMaster.findUnique({ where: { id: parseInt(schemeId) } });
        if (!scheme) return res.status(404).json({ error: 'Scheme not found' });

        const result = await prisma.$transaction(async (tx) => {
            const accountNumber = await SequenceUtils.getNextVoucherNumber(tx, branchId, 'SCHEME_ACCOUNT');

            return await tx.schemeRegistration.create({
                data: {
                    accountNumber,
                    customerId: parseInt(customerId),
                    schemeId: parseInt(schemeId),
                    salesmanId: salesmanId ? parseInt(salesmanId) : null,
                    startDate: startDate ? new Date(startDate) : new Date(),
                    remarks,
                    branchId: parseInt(branchId),
                    status: 'ACTIVE'
                },
                include: { customer: true, scheme: true }
            });
        });
        res.status(201).json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get Registrations
exports.getAllRegistrations = async (req, res) => {
    try {
        const { branchId, status } = req.query;
        const where = {};
        if (status) where.status = status;
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            where.branchId = req.user.branchId;
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        const registrations = await prisma.schemeRegistration.findMany({
            where,
            include: { customer: true, scheme: true, salesman: { select: { name: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(registrations);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Receive EMI
exports.receiveEMI = async (req, res) => {
    try {
        const { registrationId, amount, goldWeight, goldRate, remarks, paymentMode, reference } = req.body;
        const branchId = req.user.branchId;

        const reg = await prisma.schemeRegistration.findUnique({
            where: { id: parseInt(registrationId) },
            include: { scheme: true, emis: true }
        });

        if (!reg) return res.status(404).json({ error: 'Registration not found' });
        if (reg.status !== 'ACTIVE') return res.status(400).json({ error: 'Scheme is not active' });

        const emiNumber = reg.emis.length + 1;
        const paidAmount = parseFloat(amount);

        // Validation for MULTIPLIER type
        if (reg.scheme.emiType === 'MULTIPLIER') {
            const baseEMI = parseFloat(reg.scheme.emiAmount);
            if (paidAmount % baseEMI !== 0 || paidAmount <= 0) {
                return res.status(400).json({ error: `Amount must be a multiple of ₹${baseEMI} (e.g., ${baseEMI}, ${baseEMI * 2}, ${baseEMI * 3}...)` });
            }
        }

        // Use a transaction to ensure payment and EMI are created together
        const result = await prisma.$transaction(async (tx) => {
            // 1. Create Payment record for accounting
            const payment = await tx.payment.create({
                data: {
                    type: 'RECEIPT',
                    amount: paidAmount,
                    mode: paymentMode || 'CASH',
                    reference,
                    description: `Scheme EMI Payment - ${reg.accountNumber} (EMI #${emiNumber})`,
                    customerId: reg.customerId,
                    branchId: branchId,
                    paymentDate: new Date()
                }
            });

            // 2. Create EMI record
            const emi = await tx.schemeEMI.create({
                data: {
                    registrationId: reg.id,
                    emiNumber,
                    amount: paidAmount,
                    goldWeight: goldWeight ? parseFloat(goldWeight) : null,
                    goldRate: goldRate ? parseFloat(goldRate) : null,
                    paymentId: payment.id,
                    remarks
                }
            });

            // 3. Update Registration totals
            const updatedReg = await tx.schemeRegistration.update({
                where: { id: reg.id },
                data: {
                    totalPaidAmount: { increment: paidAmount },
                    totalGoldWeight: goldWeight ? { increment: parseFloat(goldWeight) } : undefined
                }
            });

            return { emi, updatedReg };
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Close Scheme
exports.closeScheme = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, remarks } = req.body; // COMPLETED, CLOSED, CANCELLED

        let bonusCalculated = 0;
        if (status === 'COMPLETED') {
            const reg = await prisma.schemeRegistration.findUnique({
                where: { id: parseInt(id) },
                include: { scheme: true }
            });

            if (reg && reg.scheme) {
                const s = reg.scheme;
                if (s.bonusType === 'PERCENTAGE') {
                    bonusCalculated = (parseFloat(reg.totalPaidAmount) * parseFloat(s.bonusValue)) / 100;
                }
            }
        }

        const registration = await prisma.schemeRegistration.update({
            where: { id: parseInt(id) },
            data: {
                status,
                remarks: remarks + (bonusCalculated > 0 ? ` (Bonus: ₹${bonusCalculated})` : ''),
                updatedAt: new Date()
            }
        });

        res.json({ ...registration, bonusCalculated });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
