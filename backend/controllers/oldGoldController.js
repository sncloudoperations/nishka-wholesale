const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');

/**
 * Create Old Gold Purchase
 */
exports.createOldGoldPurchase = async (req, res) => {
    const { customerId, items, branchId: bodyBranchId, remarks } = req.body;
    const user = req.user;

    let branchId = user?.role === 'admin' ? (bodyBranchId ? parseInt(bodyBranchId) : user?.branchId) : user?.branchId;
    if (!branchId) return res.status(403).json({ error: 'Unauthorized: No branch assigned.' });

    if (!items || items.length === 0) return res.status(400).json({ error: 'At least one item required for Old Gold purchase.' });

    try {
        const result = await prisma.$transaction(async (tx) => {
            // Fetch Branch Settings for Bill Date
            const branch = await tx.branch.findUnique({ where: { id: branchId } });
            const effectiveDate = branch?.billDate || new Date();

            let totalPureWeight = 0;
            let totalAmount = 0;
            const processedItems = items.map(item => {
                const pureWt = JewelleryValuationEngine.getPureWeight(item.netWeight, item.touch);
                const amount = parseFloat(item.amount || 0);

                totalPureWeight += parseFloat(pureWt);
                totalAmount += amount;

                return {
                    description: item.description,
                    grossWeight: item.grossWeight,
                    stoneWeight: item.stoneWeight || 0,
                    netWeight: item.netWeight,
                    touch: item.touch,
                    pureWeight: pureWt,
                    rate: item.rate,
                    amount: amount,
                    categoryId: item.categoryId ? parseInt(item.categoryId) : null
                };
            });

            // 1. Create Old Gold Record
            const invoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'OLDGOLD', effectiveDate);
            const oldGold = await tx.oldGoldPurchase.create({
                data: {
                    invoiceNumber,
                    customerId: customerId ? parseInt(customerId) : null,
                    purchaseDate: effectiveDate,
                    totalAmount,
                    pureWeight: totalPureWeight,
                    remarks,
                    branchId,
                    items: { create: processedItems }
                },
                include: { customer: true }
            });

            // 2. FINANCIAL POSTING (Wholesale Standard)
            const entries = [];
            const ref = oldGold.invoiceNumber;

            // Debit: Old Gold Purchase Account
            const ogLedger = await FinancePostingEngine.resolveLedger(tx, 'OLDGOLD', 'MAIN_ACCOUNT').catch(() =>
                FinancePostingEngine.resolvePartyLedger(tx, 'Old Gold Purchase Account', 'Direct Expenses')
            );
            entries.push({ ledgerId: ogLedger.id, side: 'DEBIT', amount: totalAmount, description: `Old Gold Purchase #${ref}` });

            // Credit: Customer / Cash
            const partyLedger = await FinancePostingEngine.resolvePartyLedger(tx, oldGold.customer?.name || 'Cash', oldGold.customer ? 'Sundry Debtors' : 'Cash-in-Hand');
            entries.push({ ledgerId: partyLedger.id, side: 'CREDIT', amount: totalAmount, description: `Credit for Old Gold #${ref}` });

            // Atomic Voucher
            await VoucherPostingService.postVoucher(tx, {
                type: 'OLDGOLD', date: effectiveDate, reference: ref, branchId, userId: user.id
            }, entries);

            return oldGold;
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Old Gold Purchase Failed:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get all Old Gold Purchases
 */
exports.getOldGoldPurchases = async (req, res) => {
    const { branchId } = req.query;
    const user = req.user;

    try {
        const where = {};
        if (user.role === 'admin') {
            if (branchId) where.branchId = parseInt(branchId);
        } else {
            where.branchId = user.branchId;
        }

        const purchases = await prisma.oldGoldPurchase.findMany({
            where,
            include: { customer: true, items: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(purchases);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
