const prisma = require('./prismaClient');

/**
 * Accounting Verifier Utility
 * 
 * Functions to audit the integrity of the accounting system.
 */

const AccountingVerifier = {
    /**
     * Verify Trial Balance balance.
     * sum(Debit) - sum(Credit) should be 0.
     */
    verifyTrialBalance: async function (branchId) {
        const where = branchId ? { branchId: parseInt(branchId) } : {};

        const vouchers = await prisma.voucher.findMany({
            where: { status: { not: 'CANCELLED' }, ...where },
            include: { entries: true }
        });

        let totalDebit = 0;
        let totalCredit = 0;

        for (const v of vouchers) {
            for (const e of v.entries) {
                if (e.debitLedgerId) totalDebit += parseFloat(e.amount);
                if (e.creditLedgerId) totalCredit += parseFloat(e.amount);
            }
        }

        const difference = parseFloat((totalDebit - totalCredit).toFixed(2));

        return {
            totalDebit: parseFloat(totalDebit.toFixed(2)),
            totalCredit: parseFloat(totalCredit.toFixed(2)),
            difference,
            isBalanced: Math.abs(difference) < 0.1,
            voucherCount: vouchers.length
        };
    },

    /**
     * Check for unmapped transaction types.
     */
    checkUnmappedPostings: async function () {
        const transactionTypes = ['PURCHASE', 'SALES', 'PAYMENT', 'RECEIPT', 'OLDGOLD', 'APPROVAL'];
        const results = [];

        for (const type of transactionTypes) {
            const rules = await prisma.transactionPosting.findMany({ where: { transactionType: type } });
            results.push({ type, ruleCount: rules.length, isConfigured: rules.length > 0 });
        }

        return results;
    }
};

module.exports = AccountingVerifier;
