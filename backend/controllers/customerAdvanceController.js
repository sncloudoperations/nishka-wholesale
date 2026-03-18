const prisma = require('../utils/prismaClient');
const { format } = require('date-fns');
const { postVoucher, ensureLedger, getLedgerByRole } = require('../utils/accountingHelper');
const { postTransaction } = require('../services/dynamicPostingService');

// Get all customer advances
exports.getAllAdvances = async (req, res) => {
    try {
        const { status, branchId, customerId } = req.query;
        const where = {};
        if (status) where.status = status;
        if (customerId) where.customerId = parseInt(customerId);

        // Branch Filtering Logic
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            where.branchId = req.user.branchId;
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        const advances = await prisma.customerAdvance.findMany({
            where,
            include: {
                customer: {
                    select: { name: true, phone: true }
                },
                branch: {
                    select: { name: true }
                },
                salesman: {
                    select: { name: true }
                },
                advancePlan: {
                    select: { planName: true, days: true, advanceFrom: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(advances);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get advance by ID
exports.getAdvanceById = async (req, res) => {
    const { id } = req.params;
    try {
        const advance = await prisma.customerAdvance.findUnique({
            where: { id: parseInt(id) },
            include: {
                customer: true,
                branch: true,
                salesman: true,
                advancePlan: true,
                payments: true
            }
        });
        if (!advance) return res.status(404).json({ error: 'Advance not found' });
        res.json(advance);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create new customer advance (Draft)
exports.createAdvance = async (req, res) => {
    const {
        customerId,
        salesmanId,
        advancePlanId,
        purity,
        goldRate,
        bookingWeight,
        actualWeight,
        bookingPercentage,
        advanceAmount,
        remarks,
        advanceDate,
        status
    } = req.body;

    const branchId = req.user.branchId;

    try {
        if (!branchId) {
            console.error('Create Advance Error: No branch ID found in user session');
            return res.status(400).json({ error: 'User session has no branch assigned' });
        }

        // Generate Advance Number
        const lastAdvance = await prisma.customerAdvance.findFirst({
            orderBy: { id: 'desc' }
        });

        const dateStr = format(new Date(), 'yyyy');
        let nextId = 1;
        if (lastAdvance && lastAdvance.advanceNumber && lastAdvance.advanceNumber.includes(dateStr)) {
            const parts = lastAdvance.advanceNumber.split('-');
            const lastNum = parseInt(parts[parts.length - 1]);
            if (!isNaN(lastNum)) {
                nextId = lastNum + 1;
            }
        }
        const advanceNumber = `ADV-${dateStr}-${nextId.toString().padStart(4, '0')}`;

        // Calculate Due Date based on Plan
        let plan = null;
        if (advancePlanId) {
            plan = await prisma.advancePlanMaster.findUnique({
                where: { id: parseInt(advancePlanId) }
            });
        }

        // Fetch Branch Settings for Bill Date
        const branch = await prisma.branch.findUnique({ where: { id: parseInt(branchId) } });
        const startDate = advanceDate ? new Date(advanceDate) : (branch?.billDate || new Date());
        const dueDate = new Date(startDate);
        dueDate.setDate(dueDate.getDate() + (plan ? plan.days : 0));

        const advance = await prisma.customerAdvance.create({
            data: {
                advanceNumber,
                advanceDate: startDate,
                dueDate,
                customerId: customerId ? parseInt(customerId) : null,
                salesmanId: salesmanId ? parseInt(salesmanId) : null,
                branchId: parseInt(branchId),
                advancePlanId: advancePlanId ? parseInt(advancePlanId) : null,
                purity,
                goldRate: parseFloat(goldRate || 0),
                bookingWeight: parseFloat(bookingWeight || 0),
                actualWeight: parseFloat(actualWeight || bookingWeight || 0),
                bookingPercentage: parseFloat(bookingPercentage || 0),
                advanceAmount: parseFloat(advanceAmount || 0),
                remarks,
                status: status || 'DRAFT'
            },
            include: {
                customer: true,
                advancePlan: true
            }
        });

        res.status(201).json(advance);
    } catch (error) {
        console.error('Create Advance Error Details:', error);
        res.status(500).json({ error: 'Database Error: ' + error.message });
    }
};

exports.finalizeAdvance = async (req, res) => {
    const { id } = req.params;
    const { payments, paymentDate, reference, notes } = req.body;
    const userId = req.user.id;

    try {
        const result = await prisma.$transaction(async (tx) => {
            const advance = await tx.customerAdvance.findUnique({
                where: { id: parseInt(id) },
                include: { customer: true }
            });

            if (!advance) throw new Error('Advance not found');
            if (advance.status !== 'DRAFT') throw new Error('Only draft advances can be finalized');

            const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

            // 1. Update Advance Status
            const updatedAdvance = await tx.customerAdvance.update({
                where: { id: parseInt(id) },
                data: {
                    status: 'OPEN',
                    paidAmount: totalPaid,
                    balanceAmount: totalPaid, // The customer's redeemable balance is what they actually paid
                    remarks: notes || advance.remarks
                },
                include: { customer: true }
            });

            // 2. Create Payment Records
            for (const p of payments) {
                if (parseFloat(p.amount) <= 0) continue;

                await tx.payment.create({
                    data: {
                        type: 'RECEIPT',
                        amount: parseFloat(p.amount),
                        mode: p.mode,
                        reference: p.reference || reference || advance.advanceNumber,
                        description: `Advance Booking Payment: ${advance.advanceNumber}`,
                        paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
                        customerId: advance.customerId,
                        customerAdvanceId: advance.id,
                        branchId: advance.branchId,
                        bankId: p.bankId ? parseInt(p.bankId) : null
                    }
                });
            }

            // 3. Accounting/Ledger Posting (Dynamic)
            // 3a. Post core advance obligation (Dr Customer, Cr Advance Liability)
            await postTransaction(tx, 'CUSTOMER_ADVANCE', {
                ...updatedAdvance,
                amountPaid: parseFloat(updatedAdvance.advanceAmount)
            }, userId, updatedAdvance.advanceNumber, `Advance Booking - ${updatedAdvance.advanceNumber}`);

            // 3b. Post individual Receipt Vouchers for payments
            for (const p of payments) {
                if (parseFloat(p.amount) <= 0 || (p.mode || '').toUpperCase() === 'CREDIT') continue;

                // Use postTransaction for cleaner, dynamic logic
                await postTransaction(tx, 'CUSTOMER_ADVANCE_RECEIPT', {
                    ...p,
                    amount: parseFloat(p.amount),
                    customer: updatedAdvance.customer,
                    advanceNumber: updatedAdvance.advanceNumber,
                    paymentDate: paymentDate ? new Date(paymentDate) : new Date()
                }, userId, updatedAdvance.advanceNumber, `Advance Payment [${p.mode}] - ${updatedAdvance.advanceNumber}`);
            }

            return updatedAdvance;
        });

        res.json(result);
    } catch (error) {
        console.error('Finalize Advance Error:', error);
        res.status(500).json({ error: error.message });
    }
};

// Update advance status (Legacy/Manual)
exports.updateAdvanceStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    try {
        const advance = await prisma.customerAdvance.update({
            where: { id: parseInt(id) },
            data: { status }
        });
        res.json(advance);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateAdvance = async (req, res) => {
    const { id } = req.params;
    const {
        customerId, salesmanId, advancePlanId, purity, goldRate,
        bookingWeight, actualWeight, bookingPercentage, advanceAmount,
        paidAmount, balanceAmount, remarks, advanceDate, dueDate
    } = req.body;

    try {
        const advance = await prisma.customerAdvance.update({
            where: { id: parseInt(id) },
            data: {
                customerId: customerId ? parseInt(customerId) : undefined,
                salesmanId: salesmanId ? parseInt(salesmanId) : undefined,
                advancePlanId: advancePlanId ? parseInt(advancePlanId) : undefined,
                purity,
                goldRate: goldRate ? parseFloat(goldRate) : undefined,
                bookingWeight: bookingWeight ? parseFloat(bookingWeight) : undefined,
                actualWeight: actualWeight ? parseFloat(actualWeight) : undefined,
                bookingPercentage: bookingPercentage ? parseFloat(bookingPercentage) : undefined,
                advanceAmount: advanceAmount ? parseFloat(advanceAmount) : undefined,
                paidAmount: paidAmount ? parseFloat(paidAmount) : undefined,
                balanceAmount: balanceAmount ? parseFloat(balanceAmount) : undefined,
                remarks,
                advanceDate: advanceDate ? new Date(advanceDate) : undefined,
                dueDate: dueDate ? new Date(dueDate) : undefined,
            }
        });
        res.json(advance);
    } catch (error) {
        console.error('Update Advance Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.cancelAdvance = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await prisma.$transaction(async (tx) => {
            const advance = await tx.customerAdvance.findUnique({
                where: { id: parseInt(id) }
            });

            if (!advance) throw new Error('Advance record not found');
            if (advance.status === 'CANCELLED') throw new Error('Advance is already cancelled');

            // 1. Update status to CANCELLED
            const updated = await tx.customerAdvance.update({
                where: { id: parseInt(id) },
                data: { status: 'CANCELLED' }
            });

            // 2. Remove financial records
            await tx.payment.deleteMany({
                where: { customerAdvanceId: parseInt(id) }
            });

            // 3. Cancel associated accounting vouchers
            await tx.voucher.updateMany({
                where: { reference: advance.advanceNumber },
                data: { status: 'CANCELLED' }
            });

            return updated;
        });

        res.json({ message: 'Advance cancelled successfully', data: result });
    } catch (error) {
        console.error('Cancel Advance Error:', error);
        res.status(500).json({ error: error.message });
    }
};
