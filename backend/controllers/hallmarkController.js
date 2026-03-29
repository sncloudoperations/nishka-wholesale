const prisma = require('../utils/prismaClient');
const sequenceUtils = require('../utils/sequenceUtils');

exports.createIssue = async (req, res) => {
    try {
        const { branchId, supplierId, items, expectedReturnDate, remarks, issuedById } = req.body;

        if (!branchId || !supplierId || !items || items.length === 0) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const issue = await prisma.$transaction(async (tx) => {
            // Generate next voucher sequence for Hallmarking Issue using standard utility
            const issueNo = await sequenceUtils.getNextVoucherNumber(tx, parseInt(branchId), 'HALLMARK_ISSUE');

            let totalGross = 0;
            let totalNet = 0;
            let totalPieces = 0;

            items.forEach(i => {
                totalGross += parseFloat(i.grossWeight || 0);
                totalNet += parseFloat(i.netWeight || 0);
                totalPieces += parseInt(i.pieces || 1);
            });

            const newIssue = await tx.hallmarkIssue.create({
                data: {
                    issueNo,
                    branchId: parseInt(branchId),
                    supplierId: parseInt(supplierId),
                    issuedById: parseInt(issuedById || req.user?.id || 1), // fallback for testing
                    expectedReturnDate: expectedReturnDate ? new Date(expectedReturnDate) : null,
                    totalGrossWt: totalGross,
                    totalNetWt: totalNet,
                    totalPieces: totalPieces,
                    remarks,
                    items: {
                        create: items.map(item => ({
                            itemName: item.itemName,
                            purity: item.purity,
                            grossWeight: parseFloat(item.grossWeight || 0),
                            netWeight: parseFloat(item.netWeight || 0),
                            pieces: parseInt(item.pieces || 1)
                        }))
                    }
                },
                include: { items: true, supplier: true, branch: true }
            });

            return newIssue;
        });

        res.status(201).json(issue);
    } catch (error) {
        console.error('Error creating hallmark issue:', error);
        res.status(500).json({ error: error.message || 'Failed to create hallmark issue' });
    }
};

exports.getIssues = async (req, res) => {
    try {
        const { status, search, branchId } = req.query;
        const where = {};

        if (status) where.status = status;
        if (branchId) where.branchId = parseInt(branchId);
        if (search) {
            where.issueNo = { contains: search };
        }

        const issues = await prisma.hallmarkIssue.findMany({
            where,
            include: {
                supplier: true,
                issuedBy: { select: { username: true } },
                items: true,
                receipts: { select: { receiptNo: true } }
            },
            orderBy: { issueDate: 'desc' }
        });

        res.json({ issues });
    } catch (error) {
        console.error('Error fetching hallmark issues:', error);
        res.status(500).json({ error: 'Failed to fetch hallmark issues' });
    }
};

exports.getIssueById = async (req, res) => {
    try {
        const { id } = req.params;
        const issue = await prisma.hallmarkIssue.findUnique({
            where: { id: parseInt(id) },
            include: {
                supplier: true,
                items: true,
                receipts: true
            }
        });

        if (!issue) return res.status(404).json({ error: 'Hallmark issue not found' });
        res.json(issue);
    } catch (error) {
        console.error('Error fetching hallmark issue:', error);
        res.status(500).json({ error: 'Failed to fetch hallmark issue' });
    }
};

exports.createReceipt = async (req, res) => {
    try {
        const { hallmarkIssueId, branchId, supplierId, items, remarks, receivedById, totalCharges } = req.body;

        if (!hallmarkIssueId || !items || items.length === 0) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const receipt = await prisma.$transaction(async (tx) => {
            // Generate next voucher sequence for Hallmarking Receipt using standard utility
            const receiptNo = await sequenceUtils.getNextVoucherNumber(tx, parseInt(branchId), 'HALLMARK_RECEIPT');

            const newReceipt = await tx.hallmarkReceipt.create({
                data: {
                    receiptNo,
                    branchId: parseInt(branchId),
                    supplierId: parseInt(supplierId),
                    hallmarkIssueId: parseInt(hallmarkIssueId),
                    receivedById: parseInt(receivedById || req.user?.id || 1),
                    totalHallmarkCharges: parseFloat(totalCharges || 0),
                    remarks,
                    items: {
                        create: items.map(item => ({
                            hallmarkIssueItemId: parseInt(item.issueItemId),
                            receivedGrossWt: parseFloat(item.receivedGrossWt || 0),
                            receivedNetWt: parseFloat(item.receivedNetWt || 0),
                            receivedPieces: parseInt(item.receivedPieces || 1),
                            huid: item.huid || null,
                            hallmarkCharge: parseFloat(item.hallmarkCharge || 0)
                        }))
                    }
                },
                include: { items: true }
            });

            // Update Issue Status to COMPLETED or PARTIALLY_RECEIVED based on logic
            // For now, if a receipt is made, we will assume COMPLETED for simplicity
            await tx.hallmarkIssue.update({
                where: { id: parseInt(hallmarkIssueId) },
                data: { status: 'COMPLETED' }
            });

            return newReceipt;
        });

        res.status(201).json(receipt);
    } catch (error) {
        console.error('Error creating hallmark receipt:', error);
        res.status(500).json({ error: error.message || 'Failed to create hallmark receipt' });
    }
};

exports.getReceipts = async (req, res) => {
    try {
        const receipts = await prisma.hallmarkReceipt.findMany({
            include: {
                supplier: true,
                issue: { select: { issueNo: true } },
                receivedBy: { select: { username: true } },
                items: true
            },
            orderBy: { receiptDate: 'desc' }
        });
        res.json({ receipts });
    } catch (error) {
        console.error('Error fetching hallmark receipts:', error);
        res.status(500).json({ error: 'Failed to fetch hallmark receipts' });
    }
};
