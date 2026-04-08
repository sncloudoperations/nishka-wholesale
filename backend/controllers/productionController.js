const { Prisma } = require('@prisma/client');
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

    try {
        const finalBranchId = branchId ? parseInt(branchId) : req.user.branchId;

        if (!finalBranchId) {
            return res.status(400).json({ error: 'Branch ID is required (please select a branch)' });
        }

        if (!jobCardNumber || jobCardNumber.trim() === '') {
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
                const stock = await getSingleItemBulkStock(tx, finalBranchId, item.type || 'PRODUCT', item.productId || item.stoneId, item.baseTouch);
                const reqWeight = parseFloat(item.weight || 0);
                const reqQty = parseInt(item.quantity || 1);

                if ((item.type || 'PRODUCT') === 'PRODUCT') {
                    if (reqWeight > Number(stock)) {
                        throw new Error(`Insufficient purity-wise bulk stock for Metal (${item.baseTouch}). Available: ${Number(stock).toFixed(3)}g`);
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
                            baseTouch: item.baseTouch,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                        })),
                    },
                },
            });

            // Update Stock (Decrement from branch)
            for (const item of items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: finalBranchId, productId: parseInt(item.productId) } },
                        update: { quantity: { decrement: parseInt(item.quantity || 1) } },
                        create: { branchId: finalBranchId, productId: parseInt(item.productId), quantity: -(parseInt(item.quantity || 1)) }
                    });
                }
                // Note: Stones are currently handled dynamically via movement aggregation in reports.
                // If a physical StoneStock table is added later, it should be updated here.
            }

            return issue;
        });

        res.status(201).json(result);
    } catch (error) {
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
            // 1. Fetch old issue to revert stock
            const oldIssue = await tx.productionIssue.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!oldIssue) throw new Error('Issue not found');
            if (oldIssue.status === 'CANCELLED') throw new Error('Cannot update a cancelled issue');

            // 2. Revert Old Stock (Increment back)
            for (const item of oldIssue.items) {
                if (item.productId) {
                    await tx.productStock.update({
                        where: { branchId_productId: { branchId: oldIssue.branchId, productId: item.productId } },
                        data: { quantity: { increment: item.quantity } }
                    });
                }
            }

            // 3. Delete existing items
            await tx.productionIssueItem.deleteMany({
                where: { issueId: parseInt(id) }
            });

            // 4. Update issue and create new items
            const updatedIssue = await tx.productionIssue.update({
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
                            baseTouch: item.baseTouch,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                        })),
                    },
                },
                include: { items: true }
            });

            // 5. Apply New Stock (Decrement again)
            for (const item of updatedIssue.items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: updatedIssue.branchId, productId: item.productId } },
                        update: { quantity: { decrement: item.quantity } },
                        create: { branchId: updatedIssue.branchId, productId: item.productId, quantity: -item.quantity }
                    });
                }
            }

            return updatedIssue;
        });
        res.json(result);
    } catch (error) {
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
                            baseTouch: item.baseTouch,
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
        res.status(500).json({ error: error.message });
    }
};

exports.updateProductionReceipt = async (req, res) => {
    const { id } = req.params;
    const { date, jobCardId, issueId, workerId, remarks, items, wastageWeight, pureWeight } = req.body;
    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch old receipt to revert stock
            const oldReceipt = await tx.productionReceipt.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!oldReceipt) throw new Error('Receipt not found');
            if (oldReceipt.status === 'CANCELLED') throw new Error('Cannot update a cancelled receipt');

            // 2. Revert Old Stock (Decrement back)
            for (const item of oldReceipt.items) {
                if (item.productId) {
                    await tx.productStock.update({
                        where: { branchId_productId: { branchId: oldReceipt.branchId, productId: item.productId } },
                        data: { quantity: { decrement: item.quantity } }
                    });
                }
            }

            // 3. Delete existing items
            await tx.productionReceiptItem.deleteMany({
                where: { receiptId: parseInt(id) }
            });

            // 4. Update receipt and create new items
            const updatedReceipt = await tx.productionReceipt.update({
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
                            baseTouch: item.baseTouch,
                            pureWeight: item.pureWeight ? parseFloat(item.pureWeight) : 0,
                            isSemiFinished: item.isSemiFinished ? true : false,
                        })),
                    },
                },
                include: { items: true }
            });

            // 5. Apply New Stock (Increment again)
            for (const item of updatedReceipt.items) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: updatedReceipt.branchId, productId: item.productId } },
                        update: { quantity: { increment: item.quantity } },
                        create: { branchId: updatedReceipt.branchId, productId: item.productId, quantity: item.quantity }
                    });
                }
            }

            return updatedReceipt;
        });
        res.json(result);
    } catch (error) {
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
                const stock = await getSingleItemBulkStock(tx, finalBranchId, 'PRODUCT', item.productId, item.baseTouch);
                const reqWeight = parseFloat(item.weight || 0);

                if (reqWeight > Number(stock)) {
                    throw new Error(`Insufficient purity-wise bulk stock for Melting (${item.baseTouch}). Available: ${Number(stock).toFixed(3)}g`);
                }
            }

            const melting = await tx.meltingVoucher.create({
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
                            baseTouch: item.baseTouch,
                            pureWeight: parseFloat(item.pureWeight || 0)
                        }))
                    }
                },
                include: { items: true }
            });

            // Update Product Stock (Decrement for Inputs)
            for (const item of (items || [])) {
                if (item.productId) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: finalBranchId, productId: parseInt(item.productId) } },
                        update: { quantity: { decrement: 0 } }, // Weight-based items might not use quantity, but we track it if needed.
                        // Actually, if it's weight-based bulk stock, quantity is used to track "packets" or "pieces" of metal if any.
                        // For melting, we usually consume pure metal pieces or scrap.
                        create: { branchId: finalBranchId, productId: parseInt(item.productId), quantity: 0 }
                    });
                }
            }
            
            return melting;
        });
        res.status(201).json(result);
    } catch (error) {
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
                if (!item.productId || !item.baseTouch) continue;

                const stock = await getSingleItemBulkStock(tx, finalBranchId, 'PRODUCT', item.productId, item.baseTouch);

                // Find existing weight of this specific product+baseTouch in this voucher
                const existingItem = await tx.meltingVoucherItem.findFirst({
                    where: { voucherId: parseInt(id), productId: parseInt(item.productId), baseTouch: item.baseTouch }
                });
                const existingWeight = existingItem ? parseFloat(existingItem.weight) : 0;

                const reqWeight = parseFloat(item.weight || 0);

                if (reqWeight > (Number(stock) + existingWeight)) {
                    throw new Error(`Insufficient purity-wise bulk stock for Melting (${item.baseTouch}). Available: ${(Number(stock) + existingWeight).toFixed(3)}g`);
                }
            }

            // 1. Fetch old items to revert stock
            const oldMelting = await tx.meltingVoucher.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            // 2. Delete old items
            await tx.meltingVoucherItem.deleteMany({
                where: { voucherId: parseInt(id) }
            });

            // 3. Update voucher and create new items
            const updatedMelting = await tx.meltingVoucher.update({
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
                            baseTouch: item.baseTouch,
                            pureWeight: parseFloat(item.pureWeight || 0)
                        }))
                    }
                },
                include: { items: true }
            });

            return updatedMelting;
        });
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteMeltingVoucher = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.$transaction(async (tx) => {
            const melting = await tx.meltingVoucher.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!melting) throw new Error('Melting voucher not found');

            // No special stock reversal needed for ProductStock since Melting currently handles stock via movement records.
            // However, we delete the items and then the voucher.
            await tx.meltingVoucherItem.deleteMany({ where: { meltingId: parseInt(id) } });
            await tx.meltingVoucher.delete({ where: { id: parseInt(id) } });
        });
        res.json({ message: 'Melting voucher deleted successfully' });
    } catch (error) {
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
        res.status(500).json({ error: error.message });
    }
};

exports.getBulkStock = async (req, res) => {
    try {
        const branchId = req.query.branchId ? parseInt(req.query.branchId) : req.user.branchId;
        if (!branchId) return res.json({ metals: [], stones: [] });

        // 1. Get products from BarcodeMaster (available/unsold)
        const barcodedAgg = await prisma.barcodeMaster.groupBy({
            by: ['productId', 'purity'],
            where: { 
                branchId, 
                saleId: null, // Critical: Only unsold items
                status: { notIn: ['Cancelled', 'Sold'] } // More inclusive than just 'Approved'
            },
            _sum: { netWeight: true }
        });

        // 2. Get non-barcoded stock from PurchaseItems
        // We look for where quantity > barcodedQty or netWeight > barcodedWeight
        const purchaseAgg = await prisma.purchaseItem.groupBy({
            by: ['productId', 'baseTouch'],
            where: { 
                purchase: { branchId },
                OR: [
                    { quantity: { gt: prisma.purchaseItem.fields.barcodedQty } },
                    { netWeight: { gt: prisma.purchaseItem.fields.barcodedWeight } }
                ]
            },
            _sum: { netWeight: true, barcodedWeight: true }
        });

        // 3. Get non-barcoded stock from RetailPurchaseItems
        const retailAgg = await prisma.retailPurchaseItem.groupBy({
            by: ['productId', 'baseTouch'],
            where: { 
                purchase: { branchId },
                OR: [
                    { quantity: { gt: prisma.retailPurchaseItem.fields.barcodedQty } },
                    { netWeight: { gt: prisma.retailPurchaseItem.fields.barcodedWeight } }
                ]
            },
            _sum: { netWeight: true, barcodedWeight: true }
        });

        const products = await prisma.product.findMany({ select: { id: true, name: true, purity: true, baseTouch: true } });
        const productMap = Object.fromEntries(products.map(p => [p.id, p]));

        const metalStockMap = {};

        // Helper to process aggregations
        const processStock = async (items, source) => {
            for (const stock of items) {
                const prod = productMap[stock.productId] || { name: 'Unknown Product', purity: '100', baseTouch: 100 };
                
                // Priority: baseTouch from stock record -> Product Numeric Base Touch -> Item Labeled Purity -> 100
                const resolvedBT = stock.baseTouch || stock.purity || prod.baseTouch || prod.purity || "100";
                let numericBaseTouch = parseFloat(resolvedBT) || 100;
                if (numericBaseTouch > 100) numericBaseTouch = 100;

                const baseTouchStr = numericBaseTouch.toString();
                const key = `${stock.productId}-${baseTouchStr}`;

                if (!metalStockMap[key]) {
                    const available = await getSingleItemBulkStock(prisma, branchId, 'PRODUCT', stock.productId, baseTouchStr);
                    if (Number(available) > 0.001) {
                        const pureWt = Number(available) * (numericBaseTouch / 100);
                        metalStockMap[key] = {
                            id: stock.productId,
                            name: prod.name,
                            baseTouch: baseTouchStr,
                            availableWeight: Number(available).toFixed(3),
                            pureWeight: pureWt.toFixed(3)
                        };
                    }
                }
            }
        };

        await processStock(barcodedAgg, 'BARCODE');
        await processStock(purchaseAgg, 'PURCHASE');
        await processStock(retailAgg, 'RETAIL');

        const metalStock = Object.values(metalStockMap);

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

        // Optimized worker summaries: batch aggregate issued vs received weight per worker
        // Raw SQL is used because Prisma's groupBy doesn't support grouping through relations (e.g., issue.workerId)
        const [workerIssues, workerReceipts] = await Promise.all([
            prisma.$queryRaw`
                SELECT i."workerId", SUM(ii.weight)::float as weight
                FROM "ProductionIssueItem" ii
                JOIN "ProductionIssue" i ON ii."issueId" = i.id
                WHERE i.status != 'CANCELLED' AND ii."stoneId" IS NULL
                ${finalBranchId ? Prisma.sql`AND i."branchId" = ${finalBranchId}` : Prisma.empty}
                GROUP BY i."workerId"
            `,
            prisma.$queryRaw`
                SELECT r."workerId", SUM(ri.weight)::float as weight
                FROM "ProductionReceiptItem" ri
                JOIN "ProductionReceipt" r ON ri."receiptId" = r.id
                WHERE r.status != 'CANCELLED'
                ${finalBranchId ? Prisma.sql`AND r."branchId" = ${finalBranchId}` : Prisma.empty}
                GROUP BY r."workerId"
            `
        ]);

        const issueMap = Object.fromEntries(workerIssues.map(i => [Number(i.workerId), Number(i.weight || 0)]));
        const receiptMap = Object.fromEntries(workerReceipts.map(r => [Number(r.workerId), Number(r.weight || 0)]));

        const workerSummaries = workers.map(worker => {
            const issued = issueMap[worker.id] || 0;
            const received = receiptMap[worker.id] || 0;
            const balance = issued - received;
            const currentStock = balance.toFixed(3);

            let status = 'Balanced';
            if (balance > 50) status = 'High Load';
            else if (balance > 0.001) status = 'Holding Stock';
            else if (balance < -0.001) status = 'Over-received';

            return {
                ...worker,
                currentStock,
                status
            };
        }).sort((a, b) => parseFloat(b.currentStock) - parseFloat(a.currentStock));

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
            workerSummaries
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

async function getSingleItemBulkStock(tx, branchId, type, itemId, inputBaseTouch = null) {
    try {
        if (type === 'PRODUCT') {
            const product = await tx.product.findUnique({
                where: { id: parseInt(itemId) },
                select: { purity: true, baseTouch: true }
            });

            const inputBTNum = inputBaseTouch && inputBaseTouch !== 'Unknown' ? parseFloat(inputBaseTouch) : null;

            // 1. Get Barcoded In (Unsold)
            const barcodedAggRaw = await tx.barcodeMaster.groupBy({
                by: ['purity'],
                where: { 
                    productId: parseInt(itemId), 
                    branchId, 
                    saleId: null,
                    status: { notIn: ['Cancelled', 'Sold'] }
                },
                _sum: { netWeight: true }
            });

            let totalIn = 0;
            for (const b of barcodedAggRaw) {
                let resolvedBTNum = Number(product?.baseTouch) || parseFloat(b.purity) || 100;
                if (inputBTNum === null || Math.abs(resolvedBTNum - inputBTNum) < 0.001) {
                    totalIn += Number(b._sum.netWeight || 0);
                }
            }

            // 2. Get Non-Barcoded In from Purchases
            const purchaseItems = await tx.purchaseItem.findMany({
                where: { productId: parseInt(itemId), purchase: { branchId } },
                select: { netWeight: true, barcodedWeight: true, baseTouch: true, purity: true }
            });

            for (const p of purchaseItems) {
                const resolvedBT = parseFloat(p.baseTouch) || parseFloat(p.purity) || parseFloat(product?.baseTouch) || 100;
                if (inputBTNum === null || Math.abs(resolvedBT - inputBTNum) < 0.001) {
                    const nonBarcodedWt = Math.max(0, Number(p.netWeight || 0) - Number(p.barcodedWeight || 0));
                    totalIn += nonBarcodedWt;
                }
            }

            // 3. Get Non-Barcoded In from Retail Purchases
            const retailItems = await tx.retailPurchaseItem.findMany({
                where: { productId: parseInt(itemId), purchase: { branchId } },
                select: { netWeight: true, barcodedWeight: true, baseTouch: true, purity: true }
            });

            for (const r of retailItems) {
                const resolvedBT = parseFloat(r.baseTouch) || parseFloat(r.purity) || parseFloat(product?.baseTouch) || 100;
                if (inputBTNum === null || Math.abs(resolvedBT - inputBTNum) < 0.001) {
                    const nonBarcodedWt = Math.max(0, Number(r.netWeight || 0) - Number(r.barcodedWeight || 0));
                    totalIn += nonBarcodedWt;
                }
            }

            const issueWhere = { productId: parseInt(itemId), issue: { branchId, status: { not: 'CANCELLED' } } };
            if (inputBaseTouch && inputBaseTouch !== 'Unknown') issueWhere.baseTouch = inputBaseTouch.toString();

            const issueAgg = await tx.productionIssueItem.aggregate({
                where: issueWhere,
                _sum: { weight: true }
            });

            const receiptWhere = { productId: parseInt(itemId), receipt: { branchId, status: { not: 'CANCELLED' } } };
            if (inputBaseTouch && inputBaseTouch !== 'Unknown') receiptWhere.baseTouch = inputBaseTouch.toString();
            const receiptAgg = await tx.productionReceiptItem.aggregate({
                where: receiptWhere,
                _sum: { weight: true }
            });

            const meltingWhere = { productId: parseInt(itemId), melting: { branchId } };
            if (inputBaseTouch && inputBaseTouch !== 'Unknown') meltingWhere.baseTouch = inputBaseTouch.toString();
            const meltingAgg = await tx.meltingVoucherItem.aggregate({
                where: meltingWhere,
                _sum: { weight: true }
            });

            const available = totalIn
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
        res.status(500).json({ error: error.message });
    }
};

exports.getWorkersLedgerReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, workerId } = req.query;
        let queryBranchId = branchId;

        // Permission check
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            queryBranchId = req.user.branchId;
        }

        const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;
        const start = startDate ? new Date(startDate) : new Date(0);
        const end = endDate ? new Date(endDate) : new Date();
        end.setHours(23, 59, 59, 999);

        // Fetch Workers
        const workerWhere = {
            OR: [
                { role: { in: ['worker', 'staff'] } },
                { workerIssues: { some: {} } },
                { workerReceipts: { some: {} } }
            ]
        };
        if (bId) workerWhere.branchId = bId;
        if (workerId) workerWhere.id = parseInt(workerId);

        const workers = await prisma.user.findMany({
            where: workerWhere,
            select: { id: true, name: true, username: true }
        });

        const report = await Promise.all(workers.map(async (worker) => {
            // 1. Opening Balance (Before startDate)
            const opIssues = await prisma.productionIssueItem.aggregate({
                where: {
                    issue: { workerId: worker.id, date: { lt: start }, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true, pureWeight: true, quantity: true }
            });

            const opReceipts = await prisma.productionReceiptItem.aggregate({
                where: {
                    receipt: { workerId: worker.id, date: { lt: start }, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true, pureWeight: true, quantity: true }
            });

            // 2. Period Movements (In range)
            const periodIssues = await prisma.productionIssueItem.aggregate({
                where: {
                    issue: { workerId: worker.id, date: { gte: start, lte: end }, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true, pureWeight: true, quantity: true }
            });

            const periodReceipts = await prisma.productionReceiptItem.aggregate({
                where: {
                    receipt: { workerId: worker.id, date: { gte: start, lte: end }, status: { not: 'CANCELLED' } }
                },
                _sum: { weight: true, pureWeight: true, quantity: true }
            });

            const ob = {
                weight: Number(opIssues._sum.weight || 0) - Number(opReceipts._sum.weight || 0),
                pureWeight: Number(opIssues._sum.pureWeight || 0) - Number(opReceipts._sum.pureWeight || 0),
                stones: Number(opIssues._sum.quantity || 0) - Number(opReceipts._sum.quantity || 0)
            };

            const issued = {
                weight: Number(periodIssues._sum.weight || 0),
                pureWeight: Number(periodIssues._sum.pureWeight || 0),
                stones: Number(periodIssues._sum.quantity || 0)
            };

            const received = {
                weight: Number(periodReceipts._sum.weight || 0),
                pureWeight: Number(periodReceipts._sum.pureWeight || 0),
                stones: Number(periodReceipts._sum.quantity || 0)
            };

            const cb = {
                weight: ob.weight + issued.weight - received.weight,
                pureWeight: ob.pureWeight + issued.pureWeight - received.pureWeight,
                stones: ob.stones + issued.stones - received.stones
            };

            return {
                workerId: worker.id,
                workerName: worker.name,
                username: worker.username,
                openingBalance: ob,
                issued,
                received,
                closingBalance: cb
            };
        }));

        res.json({
            startDate: start,
            endDate: end,
            data: report.filter(r => 
                Math.abs(r.openingBalance.weight) > 0.001 || 
                Math.abs(r.issued.weight) > 0.001 || 
                Math.abs(r.received.weight) > 0.001
            )
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};



