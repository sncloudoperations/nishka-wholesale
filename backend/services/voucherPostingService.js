const prisma = require('../utils/prismaClient');

/**
 * Voucher Posting Service
 * 
 * Ensures all accounting entries follow double-entry rules (Dr = Cr).
 * Generates Vouchers and JournalEntries atomically.
 */

const VoucherPostingService = {
    /**
     * Generate a unique voucher number.
     */
    generateVoucherNumber: async function (tx, type) {
        const prefix = {
            'SALES': 'SAL', 'PURCHASE': 'PUR', 'PAYMENT': 'PAY',
            'RECEIPT': 'REC', 'JOURNAL': 'JV', 'OLDGOLD': 'OGP', 'APPROVAL': 'APR'
        }[type] || 'VOU';

        const now = new Date();
        const yearMonth = `${now.getFullYear().toString().slice(-2)}${(now.getMonth() + 1).toString().padStart(2, '0')}`;

        const lastVoucher = await tx.voucher.findFirst({
            where: { voucherNumber: { startsWith: `${prefix}${yearMonth}` } },
            orderBy: { voucherNumber: 'desc' }
        });

        let sequence = 1;
        if (lastVoucher) {
            const lastSeq = parseInt(lastVoucher.voucherNumber.slice(-4));
            if (!isNaN(lastSeq)) sequence = lastSeq + 1;
        }

        return `${prefix}${yearMonth}${sequence.toString().padStart(4, '0')}`;
    },

    /**
     * Post a balanced voucher.
     * @param {Object} tx - Prisma transaction client
     * @param {Object} params - { type, date, narration, reference, branchId, userId }
     * @param {Array} entries - Array of { ledgerId, side, amount, description }
     */
    postVoucher: async function (tx, params, entries) {
        const { type, date, narration, reference, branchId, userId } = params;

        // 1. Validate Balance
        const totalDebit = parseFloat(entries.filter(e => e.side === 'DEBIT').reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0).toFixed(2));
        const totalCredit = parseFloat(entries.filter(e => e.side === 'CREDIT').reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0).toFixed(2));

        if (Math.abs(totalDebit - totalCredit) > 0.1) {
            throw new Error(`Atomic Posting Error: Unbalanced Voucher in ${type} (${reference}). Dr: ${totalDebit}, Cr: ${totalCredit}. Difference must be 0.`);
        }

        // 2. Generate Voucher Number
        const voucherNumber = await this.generateVoucherNumber(tx, type);

        // 3. Create Voucher and Entries
        const voucher = await tx.voucher.create({
            data: {
                voucherNumber,
                voucherType: type,
                date: date || new Date(),
                narration: narration || `Auto-posted ${type} for ${reference}`,
                totalAmount: Math.max(totalDebit, totalCredit),
                reference,
                branchId,
                createdBy: userId || 1,
                entries: {
                    create: entries.map(e => ({
                        debitLedgerId: e.side === 'DEBIT' ? e.ledgerId : null,
                        creditLedgerId: e.side === 'CREDIT' ? e.ledgerId : null,
                        amount: parseFloat(e.amount.toFixed(2)),
                        description: e.description || narration
                    }))
                }
            }
        });

        return voucher;
    }
};

module.exports = VoucherPostingService;
