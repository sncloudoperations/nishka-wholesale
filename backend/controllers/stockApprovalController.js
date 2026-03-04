const prisma = require('../utils/prismaClient');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');

/**
 * Issue Stock on Approval (Stock Out)
 */
exports.issueStockApproval = async (req, res) => {
    const { customerId, supplierId, items, branchId: bodyBranchId, remarks } = req.body;
    const user = req.user;

    let branchId = user?.role === 'admin' ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId) : user?.branchId;
    if (!branchId) return res.status(403).json({ error: 'Unauthorized: No branch assigned.' });

    try {
        const result = await prisma.$transaction(async (tx) => {
            // Fetch Branch Settings for Bill Date
            const branch = await tx.branch.findUnique({ where: { id: branchId } });
            const effectiveDate = branch?.billDate || new Date();

            let totalWeight = 0;
            let totalPureWeight = 0;
            let totalValuation = 0;

            const processedItems = [];
            for (const item of items) {
                const product = await tx.product.findUnique({ where: { id: item.productId } });

                // Pure weight calculation for valuation
                const pureWt = parseFloat(item.netWeight) * (parseFloat(product.baseTouch || 0) / 100);
                const valuation = pureWt * parseFloat(item.metalRate || 0);

                totalWeight += parseFloat(item.netWeight);
                totalPureWeight += pureWt;
                totalValuation += valuation;

                processedItems.push({
                    productId: item.productId,
                    quantity: item.quantity,
                    grossWeight: item.grossWeight,
                    netWeight: item.netWeight,
                    pureWeight: pureWt,
                    status: 'PENDING'
                });

                // Update Main Stock (Decrement)
                await tx.productStock.update({
                    where: { branchId_productId: { branchId, productId: item.productId } },
                    data: { quantity: { decrement: parseInt(item.quantity) } }
                });
            }

            // 1. Create Approval Record
            const approval = await tx.stockApproval.create({
                data: {
                    approvalNumber: `APR-${Date.now()}`,
                    customerId: customerId ? parseInt(customerId) : null,
                    supplierId: supplierId ? parseInt(supplierId) : null,
                    date: effectiveDate,
                    totalWeight,
                    totalPureWeight,
                    remarks,
                    branchId,
                    items: { create: processedItems }
                }
            });

            // 2. FINANCIAL POSTING
            // Debit: Stock on Approval Account (Asset)
            // Credit: Main Stock Account (Asset/Inventory)
            const approvalLedger = await FinancePostingEngine.resolveLedger(tx, 'APPROVAL', 'MAIN_ACCOUNT').catch(() =>
                FinancePostingEngine.resolvePartyLedger(tx, 'Stock on Approval Account', 'Fixed Assets')
            );

            // For stock out, we credit the inventory ledger.
            // Wholesale standard: Main Stock (Credit), Approval Stock (Debit).
            const mainStockLedger = await FinancePostingEngine.resolveLedger(tx, 'INVENTORY', 'MAIN_ACCOUNT').catch(() =>
                FinancePostingEngine.resolvePartyLedger(tx, 'Main Stock Account', 'Fixed Assets')
            );

            await VoucherPostingService.postVoucher(tx, {
                type: 'APPROVAL', date: effectiveDate, reference: approval.approvalNumber, branchId, userId: user.id
            }, [
                { ledgerId: approvalLedger.id, side: 'DEBIT', amount: totalValuation, description: `Stock Issued on Approval #${approval.approvalNumber}` },
                { ledgerId: mainStockLedger.id, side: 'CREDIT', amount: totalValuation, description: `Stock Out from Main Inventory` }
            ]);

            return approval;
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Stock Approval Issue Failed:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Return Stock from Approval
 */
exports.returnStockApproval = async (req, res) => {
    const { id } = req.params;
    const { returnItems } = req.body; // Array of item IDs to return

    try {
        const result = await prisma.$transaction(async (tx) => {
            const approval = await tx.stockApproval.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!approval) throw new Error('Approval record not found');

            let reversedValuation = 0;

            for (const itemId of returnItems) {
                const item = approval.items.find(i => i.id === parseInt(itemId));
                if (item && item.status === 'PENDING') {
                    // Revert Stock
                    await tx.productStock.update({
                        where: { branchId_productId: { branchId: approval.branchId, productId: item.productId } },
                        data: { quantity: { increment: item.quantity } }
                    });

                    // Update Item Status
                    await tx.stockApprovalItem.update({
                        where: { id: item.id },
                        data: { status: 'RETURNED' }
                    });

                    // Calculate valuation for reversal (approx based on original pure weight and say current rate or fixed rate)
                    const product = await tx.product.findUnique({ where: { id: item.productId } });
                    const valuation = parseFloat(item.pureWeight) * parseFloat(product.price); // Simplified
                    reversedValuation += valuation;
                }
            }

            // 2. Reverse Accounting
            const approvalLedger = await FinancePostingEngine.resolveLedger(tx, 'APPROVAL', 'MAIN_ACCOUNT');
            const mainStockLedger = await FinancePostingEngine.resolveLedger(tx, 'INVENTORY', 'MAIN_ACCOUNT');

            await VoucherPostingService.postVoucher(tx, {
                type: 'JOURNAL', date: new Date(), reference: `REV-${approval.approvalNumber}`, branchId: approval.branchId, userId: 1
            }, [
                { ledgerId: mainStockLedger.id, side: 'DEBIT', amount: reversedValuation, description: `Stock Returned from Approval #${approval.approvalNumber}` },
                { ledgerId: approvalLedger.id, side: 'CREDIT', amount: reversedValuation, description: `Stock In to Main Inventory` }
            ]);

            return { message: 'Stock returned successfully' };
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
