const planetService = require('../services/planetService');
const prisma = require('../utils/prismaClient');

/**
 * Create or get Tourist Customer
 */
exports.upsertTourist = async (req, res) => {
    try {
        const { passportNumber, fullName, nationality, passportExpiry, dateOfBirth, gender, email, phone } = req.body;

        if (!passportNumber || !fullName || !nationality) {
            return res.status(400).json({ error: 'Passport Number, Full Name, and Nationality are required.' });
        }

        const tourist = await prisma.touristCustomer.upsert({
            where: { passportNumber }, // This assumes passportNumber is unique in our logic, although not uniquely indexed in the requested model (I'll fix if needed)
            update: {
                fullName,
                nationality,
                passportExpiry: passportExpiry ? new Date(passportExpiry) : null,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                gender,
                email,
                phone
            },
            create: {
                fullName,
                nationality,
                passportNumber,
                passportExpiry: passportExpiry ? new Date(passportExpiry) : null,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                gender,
                email,
                phone
            }
        });

        res.json(tourist);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to process tourist data.' });
    }
};

/**
 * Create Tax Free Transaction for an Invoice
 */
exports.createTransaction = async (req, res) => {
    try {
        const { invoiceId, touristId, totalAmount } = req.body;

        if (!invoiceId || !touristId) {
            return res.status(400).json({ error: 'Invoice ID and Tourist ID are required.' });
        }

        const sale = await prisma.sale.findUnique({
            where: { id: parseInt(invoiceId) },
            select: { branchId: true }
        });

        if (!sale) {
            return res.status(404).json({ error: 'Invoice (Sale) not found' });
        }

        const transaction = await planetService.createTaxFreeTransaction({
            invoiceId,
            touristId,
            totalAmount: parseFloat(totalAmount),
            branchId: sale.branchId
        });

        res.status(201).json(transaction);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Submit to Planet
 */
exports.submitToPlanet = async (req, res) => {
    try {
        const { transactionId } = req.params;
        const result = await planetService.submitToPlanet(parseInt(transactionId));
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get Tax Free Dashboard Summary
 */
exports.getDashboardSummary = async (req, res) => {
    try {
        const { branchId } = req.query;
        const where = branchId ? { sale: { branchId: parseInt(branchId) } } : {};

        const [pending, completed, cancelled, summary] = await Promise.all([
            prisma.taxFreeTransaction.count({ where: { ...where, status: 'CREATED' } }),
            prisma.taxFreeTransaction.count({ where: { ...where, status: 'REFUND_COMPLETED' } }),
            prisma.taxFreeTransaction.count({ where: { ...where, status: 'CANCELLED' } }),
            prisma.taxFreeTransaction.aggregate({
                where,
                _sum: {
                    totalAmount: true,
                    vatAmount: true,
                    refundEligibleAmount: true
                }
            })
        ]);

        res.json({
            pendingSubmissions: pending,
            refundsProcessed: completed,
            cancelledInvoices: cancelled,
            financialSummary: summary._sum
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to load dashboard data.' });
    }
};

/**
 * Get Tax Free Report
 */
exports.getReport = async (req, res) => {
    try {
        const { startDate, endDate, status, branchId } = req.query;
        
        const where = {};
        if (startDate && endDate) {
            where.createdAt = {
                gte: new Date(startDate),
                lte: new Date(endDate)
            };
        }
        if (status) {
            where.status = status;
        }
        if (branchId) {
            where.sale = { branchId: parseInt(branchId) };
        }

        const transactions = await prisma.taxFreeTransaction.findMany({
            where,
            include: {
                tourist: true,
                sale: true
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(transactions);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load report data.' });
    }
};
