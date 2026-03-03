const prisma = require('../utils/prismaClient');

// Job Card Controllers
exports.getJobCards = async (req, res) => {
    try {
        const isAdmin = req.user?.role === 'admin';
        const where = isAdmin ? {} : { branchId: req.user?.branchId };

        const jobCards = await prisma.jobCard.findMany({
            where,
            include: {
                model: true,
                issues: true,
                receipts: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(jobCards);
    } catch (error) {
        console.error('getJobCards Error Logged:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getNextJobCardNumber = async (req, res) => {
    console.log('DEBUG: getNextJobCardNumber called with query:', req.query);
    try {
        // Support passing branchId as a query param (for admins)
        const queryBranchId = req.query.branchId ? parseInt(req.query.branchId) : null;
        const branchId = queryBranchId || req.user.branchId;

        if (!branchId) {
            return res.status(400).json({ error: 'Branch ID is required to generate sequence' });
        }

        const currentYear = new Date().getFullYear();
        const prefix = `JC-${currentYear}-`;

        // Find the highest sequence number for this year and branch
        const lastJobCard = await prisma.jobCard.findFirst({
            where: {
                jobCardNumber: {
                    startsWith: prefix
                },
                branchId: branchId
            },

            orderBy: {
                jobCardNumber: 'desc'
            }
        });

        let nextSeq = 1;
        if (lastJobCard) {
            const parts = lastJobCard.jobCardNumber.split('-');
            if (parts.length === 3) {
                const lastNum = parseInt(parts[2]);
                if (!isNaN(lastNum)) {
                    nextSeq = lastNum + 1;
                }
            }
        }

        const formattedNumber = `${prefix}${nextSeq.toString().padStart(3, '0')}`;
        res.json({ nextNumber: formattedNumber });
    } catch (error) {
        console.error('getNextJobCardNumber Error Logged:', error);
        res.status(500).json({ error: error.message });
    }
};







exports.createJobCard = async (req, res) => {
    const { jobCardNumber, date, targetDate, modelId, quantity, expectedWeight, remarks, branchId } = req.body;
    console.log('DEBUG: createJobCard called with body:', req.body);
    console.log('DEBUG: User branchId:', req.user?.branchId);

    try {
        const finalBranchId = branchId ? parseInt(branchId) : req.user.branchId;
        console.log('DEBUG: Calculated finalBranchId:', finalBranchId);

        if (!finalBranchId) {
            console.error('DEBUG: Branch ID is missing');
            return res.status(400).json({ error: 'Branch ID is required (please select a branch)' });
        }

        if (!jobCardNumber || jobCardNumber.trim() === '') {
            console.error('DEBUG: jobCardNumber is missing');
            return res.status(400).json({ error: 'Job Card Number is not generated. Please select a branch first.' });
        }

        const jobCard = await prisma.jobCard.create({

            data: {
                jobCardNumber,
                date: date ? new Date(date) : new Date(),
                targetDate: targetDate ? new Date(targetDate) : null,
                modelId: parseInt(modelId),
                quantity: parseInt(quantity || 0),
                expectedWeight: expectedWeight ? parseFloat(expectedWeight) : null,
                remarks,
                branchId: finalBranchId,
                status: 'PENDING'
            },
        });
        console.log('DEBUG: Job Card created successfully:', jobCard.id);
        res.status(201).json(jobCard);
    } catch (error) {
        console.error('createJobCard Error Logged:', error);
        res.status(500).json({ error: error.message });
    }
};




// Material Issue Controllers
exports.getProductionIssues = async (req, res) => {
    try {
        const { startDate, endDate, workerId, jobCardId, status } = req.query;
        const isAdmin = req.user?.role === 'admin';
        const where = isAdmin ? {} : { branchId: req.user?.branchId };

        if (startDate && endDate) {
            where.date = { gte: new Date(startDate), lte: new Date(endDate) };
        }
        if (workerId) where.workerId = parseInt(workerId);
        if (jobCardId) where.jobCardId = parseInt(jobCardId);
        if (status) where.status = status;

        const issues = await prisma.productionIssue.findMany({
            where,
            include: {
                jobCard: true,
                processType: true,
                worker: { select: { id: true, name: true, username: true } },
                items: {
                    include: {
                        product: true,
                        stone: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(issues);
    } catch (error) {
        console.error('getProductionIssues Error Logged:', error);
        res.status(500).json({ error: error.message });
    }
};




exports.createProductionIssue = async (req, res) => {
    const { issueNumber, date, jobCardId, workerId, processTypeId, remarks, items, branchId } = req.body;
    try {
        const finalBranchId = branchId ? parseInt(branchId) : req.user.branchId;
        if (!finalBranchId) return res.status(400).json({ error: 'Branch ID is required' });

        const result = await prisma.$transaction(async (tx) => {
            // Stock Validation
            for (const item of items) {
                const stock = await getSingleItemBulkStock(tx, finalBranchId, item.type || 'PRODUCT', item.productId || item.stoneId, item.purity);
                const reqWeight = parseFloat(item.weight || 0);
                const reqQty = parseInt(item.quantity || 1);

                if ((item.type || 'PRODUCT') === 'PRODUCT') {
                    if (reqWeight > Number(stock)) {
                        throw new Error(`Insufficient purity-wise bulk stock for Metal (${item.purity}). Available: ${Number(stock).toFixed(3)}g`);
                    }
                } else {
                    if (reqWeight > Number(stock.weight)) {
                        throw new Error(`Insufficient bulk stock for Stone. Available: ${Number(stock.weight).toFixed(3)}ct`);
                    }
                    if (reqQty > stock.pieces) {
                        throw new Error(`Insufficient pieces for Stone. Available: ${stock.pieces} pcs`);
                    }
                }
            }

            const issue = await tx.productionIssue.create({
                data: {
                    issueNumber,
                    date: date ? new Date(date) : new Date(),
                    jobCard: jobCardId ? { connect: { id: parseInt(jobCardId) } } : undefined,
                    processType: processTypeId ? { connect: { id: parseInt(processTypeId) } } : undefined,
                    worker: { connect: { id: parseInt(workerId) } },
                    remarks,
                    branch: { connect: { id: finalBranchId } },
                    items: {
                        create: items.map(item => ({
                            productId: item.productId ? parseInt(item.productId) : null,
                            stoneId: item.stoneId ? parseInt(item.stoneId) : null,
                            quantity: parseInt(item.quantity || 1),
                            weight: item.weight ? parseFloat(item.weight) : 0,
                            purity: item.purity,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                        })),
                    },
                },
            });

            // Update Product Stock (Decrement)
            for (const item of items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: finalBranchId, productId: parseInt(item.productId) } },
                        update: { quantity: { decrement: parseInt(item.quantity || 1) } },
                        create: { branchId: finalBranchId, productId: parseInt(item.productId), quantity: -(parseInt(item.quantity || 1)) }
                    });
                }
            }

            return issue;
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('createProductionIssue Error:', error);
        require('fs').writeFileSync('crash_report.txt', JSON.stringify({ body: req.body, error: error.message, stack: error.stack }, null, 2));
        if (error.message.includes('Insufficient')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
};

exports.updateProductionIssue = async (req, res) => {
    const { id } = req.params;
    const { date, workerId, jobCardId, processTypeId, remarks, items } = req.body;
    try {
        const result = await prisma.$transaction(async (tx) => {
            // Delete existing items
            await tx.productionIssueItem.deleteMany({
                where: { issueId: parseInt(id) }
            });

            // Update issue and create new items
            return await tx.productionIssue.update({
                where: { id: parseInt(id) },
                data: {
                    date: date ? new Date(date) : undefined,
                    worker: { connect: { id: parseInt(workerId) } },
                    jobCard: jobCardId ? { connect: { id: parseInt(jobCardId) } } : { disconnect: true },
                    processType: processTypeId ? { connect: { id: parseInt(processTypeId) } } : { disconnect: true },
                    remarks,
                    items: {
                        create: items.map(item => ({
                            productId: item.productId ? parseInt(item.productId) : null,
                            stoneId: item.stoneId ? parseInt(item.stoneId) : null,
                            quantity: parseInt(item.quantity || 1),
                            weight: item.weight ? parseFloat(item.weight) : 0,
                            purity: item.purity,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                        })),
                    },
                },
            });
        });
        res.json(result);
    } catch (error) {
        console.error('updateProductionIssue Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.deleteProductionIssue = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.$transaction(async (tx) => {
            const issue = await tx.productionIssue.update({
                where: { id: parseInt(id) },
                data: { status: 'CANCELLED' },
                include: { items: true }
            });

            // Revert Product Stock (Increment back)
            for (const item of issue.items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: issue.branchId, productId: parseInt(item.productId) } },
                        update: { quantity: { increment: parseInt(item.quantity || 1) } },
                        create: { branchId: issue.branchId, productId: parseInt(item.productId), quantity: parseInt(item.quantity || 1) }
                    });
                }
            }
        });
        res.json({ message: 'Issue cancelled successfully' });
    } catch (error) {
        console.error('deleteProductionIssue Error:', error);
        res.status(500).json({ error: error.message });
    }
};




// Material Receipt Controllers
exports.getProductionReceipts = async (req, res) => {
    try {
        const { startDate, endDate, workerId, jobCardId, status } = req.query;
        const isAdmin = req.user?.role === 'admin';
        const where = isAdmin ? {} : { branchId: req.user?.branchId };

        if (startDate && endDate) {
            where.date = { gte: new Date(startDate), lte: new Date(endDate) };
        }
        if (workerId) where.workerId = parseInt(workerId);
        if (jobCardId) where.jobCardId = parseInt(jobCardId);
        if (status) where.status = status;

        const receipts = await prisma.productionReceipt.findMany({
            where,
            include: {
                jobCard: true,
                worker: { select: { id: true, name: true, username: true } },
                issue: { include: { items: { include: { product: true } } } },
                items: {
                    include: {
                        product: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(receipts);
    } catch (error) {
        console.error('getProductionReceipts Error Logged:', error);
        res.status(500).json({ error: error.message });
    }
};




exports.createProductionReceipt = async (req, res) => {
    const { receiptNumber, date, jobCardId, issueId, workerId, remarks, items, wastageWeight, pureWeight, branchId } = req.body;
    try {
        const finalBranchId = branchId ? parseInt(branchId) : req.user.branchId;
        if (!finalBranchId) return res.status(400).json({ error: 'Branch ID is required' });

        const receipt = await prisma.$transaction(async (tx) => {
            const newReceipt = await tx.productionReceipt.create({
                data: {
                    receiptNumber,
                    date: date ? new Date(date) : new Date(),
                    jobCard: jobCardId ? { connect: { id: parseInt(jobCardId) } } : undefined,
                    issue: issueId ? { connect: { id: parseInt(issueId) } } : undefined,
                    worker: { connect: { id: parseInt(workerId) } },
                    remarks,
                    wastageWeight: wastageWeight ? parseFloat(wastageWeight) : 0,
                    pureWeight: pureWeight ? parseFloat(pureWeight) : 0,
                    branch: { connect: { id: finalBranchId } },
                    items: {
                        create: items.map(item => ({
                            productId: item.productId ? parseInt(item.productId) : null,
                            quantity: parseInt(item.quantity || 1),
                            weight: item.weight ? parseFloat(item.weight) : 0,
                            purity: item.purity,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                            isSemiFinished: item.isSemiFinished ? true : false,
                        })),
                    },
                },
            });

            // Update Product Stock (Increment)
            for (const item of items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: finalBranchId, productId: parseInt(item.productId) } },
                        update: { quantity: { increment: parseInt(item.quantity || 1) } },
                        create: { branchId: finalBranchId, productId: parseInt(item.productId), quantity: parseInt(item.quantity || 1) }
                    });
                }
            }

            return newReceipt;
        });

        res.status(201).json(receipt);
    } catch (error) {
        console.error('createProductionReceipt Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.updateProductionReceipt = async (req, res) => {
    const { id } = req.params;
    const { date, jobCardId, issueId, workerId, remarks, items, wastageWeight, pureWeight } = req.body;
    try {
        const result = await prisma.$transaction(async (tx) => {
            // Delete existing items
            await tx.productionReceiptItem.deleteMany({
                where: { receiptId: parseInt(id) }
            });

            // Update receipt and create new items
            return await tx.productionReceipt.update({
                where: { id: parseInt(id) },
                data: {
                    date: date ? new Date(date) : undefined,
                    jobCard: jobCardId ? { connect: { id: parseInt(jobCardId) } } : { disconnect: true },
                    issue: issueId ? { connect: { id: parseInt(issueId) } } : { disconnect: true },
                    worker: { connect: { id: parseInt(workerId) } },
                    remarks,
                    wastageWeight: wastageWeight ? parseFloat(wastageWeight) : 0,
                    pureWeight: pureWeight ? parseFloat(pureWeight) : 0,
                    items: {
                        create: items.map(item => ({
                            productId: item.productId ? parseInt(item.productId) : null,
                            quantity: parseInt(item.quantity || 1),
                            weight: item.weight ? parseFloat(item.weight) : 0,
                            purity: item.purity,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                            isSemiFinished: item.isSemiFinished ? true : false,
                        })),
                    },
                },
            });
        });
        res.json(result);
    } catch (error) {
        console.error('updateProductionReceipt Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.deleteProductionReceipt = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.$transaction(async (tx) => {
            const receipt = await tx.productionReceipt.update({
                where: { id: parseInt(id) },
                data: { status: 'CANCELLED' },
                include: { items: true }
            });

            // Revert Product Stock (Decrement back)
            for (const item of receipt.items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: receipt.branchId, productId: parseInt(item.productId) } },
                        update: { quantity: { decrement: parseInt(item.quantity || 1) } },
                        create: { branchId: receipt.branchId, productId: parseInt(item.productId), quantity: -(parseInt(item.quantity || 1)) }
                    });
                }
            }
        });
        res.json({ message: 'Receipt cancelled successfully' });
    } catch (error) {
        console.error('deleteProductionReceipt Error:', error);
        res.status(500).json({ error: error.message });
    }
};




// Process Voucher Controllers
exports.getMeltingVouchers = async (req, res) => {
    try {
        const isAdmin = req.user?.role === 'admin';
        const where = isAdmin ? {} : { branchId: req.user?.branchId };

        const vouchers = await prisma.meltingVoucher.findMany({
            where,
            include: {
                worker: { select: { id: true, name: true } },
                jobCard: true,
                branch: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(vouchers);
    } catch (error) {
        console.error('getMeltingVouchers Error Logged:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.createMeltingVoucher = async (req, res) => {
    const { voucherNumber, date, jobCardId, inputWeight, outputWeight, wastage, mixMetalWeight, workerId, remarks, items, branchId } = req.body;
    try {
        const finalBranchId = branchId ? parseInt(branchId) : req.user.branchId;
        if (!finalBranchId) return res.status(400).json({ error: 'Branch ID is required' });

        const result = await prisma.$transaction(async (tx) => {
            // Stock Validation
            for (const item of (items || [])) {
                const stock = await getSingleItemBulkStock(tx, finalBranchId, 'PRODUCT', item.productId, item.purity);
                const reqWeight = parseFloat(item.weight || 0);

                if (reqWeight > Number(stock)) {
                    throw new Error(`Insufficient purity-wise bulk stock for Melting (${item.purity}). Available: ${Number(stock).toFixed(3)}g`);
                }
            }

            return await tx.meltingVoucher.create({
                data: {
                    voucherNumber,
                    date: date ? new Date(date) : new Date(),
                    jobCard: jobCardId ? { connect: { id: parseInt(jobCardId) } } : undefined,
                    worker: { connect: { id: parseInt(workerId) } },
                    inputWeight: inputWeight ? parseFloat(inputWeight) : 0,
                    outputWeight: outputWeight ? parseFloat(outputWeight) : 0,
                    wastage: wastage ? parseFloat(wastage) : 0,
                    mixMetalWeight: mixMetalWeight ? parseFloat(mixMetalWeight) : 0,
                    remarks,
                    branch: { connect: { id: finalBranchId } },
                    items: {
                        create: (items || []).map(item => ({
                            productId: parseInt(item.productId),
                            weight: parseFloat(item.weight),
                            purity: item.purity,
                            pureWeight: parseFloat(item.pureWeight || 0)
                        }))
                    }
                },
                include: { items: true }
            });
        });
        res.status(201).json(result);
    } catch (error) {
        console.error('createMeltingVoucher Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.updateMeltingVoucher = async (req, res) => {
    const { id } = req.params;
    const { date, workerId, jobCardId, inputWeight, outputWeight, wastage, mixMetalWeight, remarks, items, branchId } = req.body;
    try {
        const finalBranchId = branchId ? parseInt(branchId) : req.user.branchId;
        if (!finalBranchId) return res.status(400).json({ error: 'Branch ID is required' });

        const result = await prisma.$transaction(async (tx) => {
            // Stock Validation (Add back existing items weight before checking)
            for (const item of (items || [])) {
                if (!item.productId || !item.purity) continue;

                const stock = await getSingleItemBulkStock(tx, finalBranchId, 'PRODUCT', item.productId, item.purity);

                // Find existing weight of this specific product+purity in this voucher
                const existingItem = await tx.meltingVoucherItem.findFirst({
                    where: { voucherId: parseInt(id), productId: parseInt(item.productId), purity: item.purity }
                });
                const existingWeight = existingItem ? parseFloat(existingItem.weight) : 0;

                const reqWeight = parseFloat(item.weight || 0);

                if (reqWeight > (Number(stock) + existingWeight)) {
                    throw new Error(`Insufficient purity-wise bulk stock for Melting (${item.purity}). Available: ${(Number(stock) + existingWeight).toFixed(3)}g`);
                }
            }

            // Delete old items
            await tx.meltingVoucherItem.deleteMany({
                where: { voucherId: parseInt(id) }
            });

            return await tx.meltingVoucher.update({
                where: { id: parseInt(id) },
                data: {
                    date: date ? new Date(date) : undefined,
                    jobCard: jobCardId ? { connect: { id: parseInt(jobCardId) } } : { disconnect: true },
                    worker: { connect: { id: parseInt(workerId) } },
                    inputWeight: inputWeight ? parseFloat(inputWeight) : 0,
                    outputWeight: outputWeight ? parseFloat(outputWeight) : 0,
                    wastage: wastage ? parseFloat(wastage) : 0,
                    mixMetalWeight: mixMetalWeight ? parseFloat(mixMetalWeight) : 0,
                    remarks,
                    items: {
                        create: (items || []).map(item => ({
                            productId: parseInt(item.productId),
                            weight: parseFloat(item.weight),
                            purity: item.purity,
                            pureWeight: parseFloat(item.pureWeight || 0)
                        }))
                    }
                },
                include: { items: true }
            });
        });
        res.json(result);
    } catch (error) {
        console.error('updateMeltingVoucher Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.deleteMeltingVoucher = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.meltingVoucher.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Melting voucher deleted successfully' });
    } catch (error) {
        console.error('deleteMeltingVoucher Error:', error);
        res.status(500).json({ error: error.message });
    }
};




exports.getWorkerStockSummary = async (req, res) => {
    try {
        const { branchId } = req.query;
        const user = req.user;

        let queryBranchId = branchId;
        if (user.role !== 'admin' && user.branchType !== 'HEAD_OFFICE') {
            queryBranchId = user.branchId;
        }
        const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;

        const baseWhere = {
            OR: [
                { role: 'worker' },
                { workerIssues: { some: {} } },
                { workerReceipts: { some: {} } },
                { workerMelting: { some: {} } }
            ]
        };

        const where = bId ? { ...baseWhere, branchId: bId } : baseWhere;

        const workers = await prisma.user.findMany({
            where,
            select: { id: true, name: true, username: true }
        });

        const summaries = await Promise.all(workers.map(async (worker) => {
            // Aggregate Gold Stock
            const issues = await prisma.productionIssueItem.aggregate({
                where: {
                    issue: { workerId: worker.id, status: { not: 'CANCELLED' } },
                    stoneId: null
                },
                _sum: { weight: true }
            });

            const receipts = await prisma.productionReceiptItem.aggregate({
                where: {
                    receipt: { workerId: worker.id, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true }
            });

            const goldStock = (Number(issues._sum.weight || 0) - Number(receipts._sum.weight || 0)).toFixed(3);

            // Aggregate Stone Stock
            const stoneIssues = await prisma.productionIssueItem.aggregate({
                where: {
                    issue: { workerId: worker.id, status: { not: 'CANCELLED' } },
                    productId: null
                },
                _sum: { quantity: true }
            });
            const stoneStock = Number(stoneIssues._sum.quantity || 0);

            // Active Job Cards
            const activeJobs = await prisma.jobCard.count({
                where: { issues: { some: { workerId: worker.id } }, status: { in: ['PENDING', 'IN_PROGRESS'] } }
            });

            return {
                ...worker,
                goldStock,
                stoneStock,
                pendingJobCards: activeJobs
            };
        }));

        res.json(summaries);
    } catch (error) {
        console.error('getWorkerStockSummary Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getWorkerLedger = async (req, res) => {
    const { id } = req.params;
    try {
        const worker = await prisma.user.findUnique({
            where: { id: parseInt(id) },
            select: { id: true, name: true, username: true }
        });

        if (!worker) return res.status(404).json({ error: 'Worker not found' });

        // Fetch all related transactions
        const [issues, receipts, melting] = await Promise.all([
            prisma.productionIssue.findMany({
                where: { workerId: parseInt(id), status: { not: 'CANCELLED' } },
                include: { items: { include: { product: true, stone: true } } },
                orderBy: { date: 'desc' }
            }),
            prisma.productionReceipt.findMany({
                where: { workerId: parseInt(id), status: { not: 'CANCELLED' } },
                include: { items: { include: { product: true } } },
                orderBy: { date: 'desc' }
            }),
            prisma.meltingVoucher.findMany({
                where: { workerId: parseInt(id) },
                orderBy: { date: 'desc' }
            })
        ]);

        // Merge and sort by date
        const ledger = [
            ...issues.map(v => ({ type: 'ISSUE', date: v.date, ref: v.issueNumber, goldIn: v.items.reduce((acc, i) => acc + (i.stoneId ? 0 : Number(i.weight)), 0), stoneIn: v.items.reduce((acc, i) => acc + (i.stoneId ? i.quantity : 0), 0), remarks: v.remarks })),
            ...receipts.map(v => ({ type: 'RECEIPT', date: v.date, ref: v.receiptNumber, goldOut: Number(v.pureWeight || 0), remarks: v.remarks })),
            ...melting.map(v => ({ type: 'MELTING', date: v.date, ref: v.voucherNumber, goldIn: Number(v.inputWeight), goldOut: Number(v.outputWeight), remarks: `Wastage: ${v.wastage}g` })),
        ].sort((a, b) => new Date(b.date) - new Date(a.date));

        res.json({ worker, ledger });
    } catch (error) {
        console.error('getWorkerLedger Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getBulkStock = async (req, res) => {
    try {
        const branchId = req.query.branchId ? parseInt(req.query.branchId) : req.user.branchId;
        if (!branchId) return res.json({ metals: [], stones: [] });

        // Get ONLY Barcoded stock per user requirements ("only barcoded stock only")
        const barcodedAgg = await prisma.barcodeMaster.groupBy({
            by: ['productId', 'purity'],
            where: { branchId, status: 'Approved' },
            _sum: { netWeight: true }
        });

        const products = await prisma.product.findMany({ select: { id: true, name: true, purity: true, baseTouch: true } });
        const productMap = Object.fromEntries(products.map(p => [p.id, p]));

        const metalStock = await Promise.all(barcodedAgg.map(async (stock) => {
            const prod = productMap[stock.productId] || { name: 'Unknown Product', purity: '100', baseTouch: 100 };
            const pName = prod.name;
            const purityStr = stock.purity || prod.purity || "100";

            // Call the shared validation function to apply fractional deductions securely
            const available = await getSingleItemBulkStock(prisma, branchId, 'PRODUCT', stock.productId, purityStr);

            // Calculate pure weight based on numeric purity or baseTouch
            let numericPurity = parseFloat(purityStr);
            if (isNaN(numericPurity)) numericPurity = Number(prod.baseTouch) || 100;
            if (numericPurity > 100) numericPurity = 100;

            const pureWt = Number(available) * (numericPurity / 100);

            return {
                id: stock.productId,
                name: pName,
                purity: purityStr,
                availableWeight: Number(available).toFixed(3),
                pureWeight: pureWt.toFixed(3)
            };
        }));

        const stones = await prisma.stoneMaster.findMany({ where: { isActive: true }, select: { id: true, name: true } });
        const stoneStock = await Promise.all(stones.map(async (s) => {
            const stock = await getSingleItemBulkStock(prisma, branchId, 'STONE', s.id);
            return { id: s.id, name: s.name, availableWeight: Number(stock.weight).toFixed(3), availablePieces: stock.pieces };
        }));

        res.json({
            metals: metalStock.filter(m => Number(m.availableWeight) > 0),
            stones: stoneStock.filter(s => Number(s.availableWeight) > 0 || s.availablePieces > 0)
        });
    } catch (error) {
        console.error('getBulkStock Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getProductionDashboardStats = async (req, res) => {
    try {
        const { startDate, endDate, branchId } = req.query;
        const isAdmin = req.user?.role === 'admin';
        // Robust branchId parsing
        let finalBranchId = undefined;
        if (branchId && branchId !== '') {
            finalBranchId = parseInt(branchId);
        } else if (!isAdmin) {
            finalBranchId = req.user.branchId;
        }

        const where = {};
        if (finalBranchId) where.branchId = finalBranchId;

        const dateWhere = {};
        if (startDate && endDate && startDate !== '' && endDate !== '') {
            dateWhere.createdAt = {
                gte: new Date(startDate),
                lte: new Date(new Date(endDate).setHours(23, 59, 59, 999))
            };
        }

        const [
            activeJobs,
            totalIssued,
            totalReceived,
            recentActivityJobCards,
            recentActivityIssues,
            recentActivityReceipts,
            workers,
            processTypes
        ] = await Promise.all([
            prisma.jobCard.count({
                where: {
                    ...where,
                    ...dateWhere,
                    status: { in: ['PENDING', 'IN_PROGRESS'] }
                }
            }),
            prisma.productionIssueItem.aggregate({
                where: {
                    issue: { ...where, ...dateWhere, status: { not: 'CANCELLED' } },
                    stoneId: null
                },
                _sum: { weight: true }
            }),
            prisma.productionReceiptItem.aggregate({
                where: {
                    receipt: { ...where, ...dateWhere, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true }
            }),
            prisma.jobCard.findMany({
                where: { ...where, ...dateWhere },
                take: 5,
                orderBy: { createdAt: 'desc' },
                include: { model: true }
            }),
            prisma.productionIssue.findMany({
                where: { ...where, ...dateWhere },
                take: 5,
                orderBy: { createdAt: 'desc' },
                include: { worker: { select: { name: true } } }
            }),
            prisma.productionReceipt.findMany({
                where: { ...where, ...dateWhere },
                take: 5,
                orderBy: { createdAt: 'desc' },
                include: { worker: { select: { name: true } } }
            }),
            prisma.user.findMany({
                where: {
                    role: 'worker',
                    ...(finalBranchId ? { branchId: finalBranchId } : {})
                },
                select: { id: true, name: true, username: true }
            }),
            prisma.processType.findMany({
                select: { id: true, name: true }
            })
        ]);

        const processStats = [];
        for (const pt of processTypes) {
            const count = await prisma.productionIssue.count({
                where: { ...where, ...dateWhere, processTypeId: pt.id, status: 'ISSUED' }
            });
            const metal = await prisma.productionIssueItem.aggregate({
                where: {
                    issue: { ...where, ...dateWhere, processTypeId: pt.id, status: 'ISSUED' },
                    stoneId: null
                },
                _sum: { weight: true }
            });
            if (count > 0 || parseFloat(metal._sum.weight || 0) > 0) {
                processStats.push({
                    id: pt.id,
                    name: pt.name,
                    activeJobs: count,
                    pendingWeight: (metal._sum.weight || 0).toFixed(3)
                });
            }
        }

        const workerSummaries = [];
        for (const worker of workers) {
            const wIssue = await prisma.productionIssueItem.aggregate({
                where: {
                    issue: { workerId: worker.id, status: { not: 'CANCELLED' } },
                    stoneId: null
                },
                _sum: { weight: true }
            });
            const wReceipt = await prisma.productionReceiptItem.aggregate({
                where: {
                    receipt: { workerId: worker.id, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true }
            });
            const currentStock = (Number(wIssue._sum.weight || 0) - Number(wReceipt._sum.weight || 0)).toFixed(3);
            if (parseFloat(currentStock) !== 0) {
                workerSummaries.push({
                    ...worker,
                    currentStock
                });
            }
        }

        res.json({
            stats: {
                activeJobs,
                metalInProcess: (Number(totalIssued._sum.weight || 0) - Number(totalReceived._sum.weight || 0)).toFixed(3),
                totalWorkers: workers.length
            },
            processStats,
            recentActivity: {
                jobCards: recentActivityJobCards,
                issues: recentActivityIssues,
                receipts: recentActivityReceipts
            },
            workerSummaries: workerSummaries.sort((a, b) => b.currentStock - a.currentStock)
        });
    } catch (error) {
        console.error('getProductionDashboardStats Error:', error);
        res.status(500).json({ error: error.message });
    }
};

async function getSingleItemBulkStock(tx, branchId, type, itemId, purity = null) {
    try {
        if (type === 'PRODUCT') {
            const product = await tx.product.findUnique({
                where: { id: parseInt(itemId) },
                select: { purity: true }
            });

            const barcodedAggRaw = await tx.barcodeMaster.groupBy({
                by: ['purity'],
                where: { productId: parseInt(itemId), branchId, status: 'Approved' },
                _sum: { netWeight: true }
            });

            let bulkBarcodedWeight = 0;
            for (const b of barcodedAggRaw) {
                const resolvedPurity = b.purity || product?.purity || "100";
                if (!purity || purity === 'Unknown' || resolvedPurity === purity.toString()) {
                    bulkBarcodedWeight += Number(b._sum.netWeight || 0);
                }
            }

            const issueWhere = { productId: parseInt(itemId), issue: { branchId, status: { not: 'CANCELLED' } } };
            if (purity && purity !== 'Unknown') issueWhere.purity = purity.toString();

            const issueAgg = await tx.productionIssueItem.aggregate({
                where: issueWhere,
                _sum: { weight: true }
            });

            const receiptWhere = { productId: parseInt(itemId), receipt: { branchId, status: { not: 'CANCELLED' } } };
            if (purity && purity !== 'Unknown') receiptWhere.purity = purity.toString();
            const receiptAgg = await tx.productionReceiptItem.aggregate({
                where: receiptWhere,
                _sum: { weight: true }
            });

            const meltingWhere = { productId: parseInt(itemId), melting: { branchId } };
            if (purity && purity !== 'Unknown') meltingWhere.purity = purity.toString();
            const meltingAgg = await tx.meltingVoucherItem.aggregate({
                where: meltingWhere,
                _sum: { weight: true }
            });

            const available = bulkBarcodedWeight
                - Number(issueAgg._sum.weight || 0)
                + Number(receiptAgg._sum.weight || 0)
                - Number(meltingAgg._sum.weight || 0);

            return available;
        } else {
            const purchaseAgg = await tx.purchaseItemStone.aggregate({
                where: { stoneId: parseInt(itemId), purchaseItem: { purchase: { branchId } } },
                _sum: { pieces: true, weight: true }
            });

            const issueAgg = await tx.productionIssueItem.aggregate({
                where: { stoneId: parseInt(itemId), issue: { branchId, status: { not: 'CANCELLED' } } },
                _sum: { quantity: true, weight: true }
            });

            const availableWeight = Number(purchaseAgg._sum.weight || 0) - Number(issueAgg._sum.weight || 0);
            const availablePieces = Number(purchaseAgg._sum.pieces || 0) - Number(issueAgg._sum.quantity || 0);

            return {
                pieces: availablePieces,
                weight: availableWeight
            };
        }
    } catch (error) {
        console.error('getSingleItemBulkStock Error:', error);
        return type === 'PRODUCT' ? 0 : { pieces: 0, weight: 0 };
    }
}

exports.getPendingIssues = async (req, res) => {
    const { workerId, jobCardId } = req.query;
    try {
        const where = {
            status: { not: 'CANCELLED' }
            // Removed: receipts: { none: { status: { not: 'CANCELLED' } } } to allow partial receipts
        };

        if (workerId) where.workerId = parseInt(workerId);
        if (jobCardId) where.jobCardId = parseInt(jobCardId);

        const issues = await prisma.productionIssue.findMany({
            where,
            include: {
                items: { include: { product: true, stone: true } },
                receipts: {
                    where: { status: { not: 'CANCELLED' } },
                    include: { items: true }
                }
            },
            orderBy: { date: 'desc' }
        });

        // Filter out fully received issues if needed, or send all and let frontend show balance
        const pendingIssues = issues.filter(issue => {
            const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
            const totalReceived = issue.receipts.reduce((sum, receipt) => sum + receipt.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0);
            return (totalIssued - totalReceived) > 0.001; // Only return issues with pending balance > 0
        });

        res.json(pendingIssues);
    } catch (error) {
        console.error('getPendingIssues Error:', error);
        res.status(500).json({ error: error.message });
    }
};



