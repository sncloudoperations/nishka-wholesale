const prisma = require('../utils/prismaClient');
const sequenceUtils = require('../utils/sequenceUtils');

/**
 * Voucher Posting Service
 * 
 * Ensures all accounting entries follow double-entry rules (Dr = Cr).
 * Generates Vouchers and JournalEntries atomically.
 */

const VoucherPostingService = {
    /**
     * Post a balanced voucher.
     * @param {Object} tx - Prisma transaction client
     * @param {Object} params - { type, date, narration, reference, branchId, userId, voucherNumber }
     * @param {Array} entries - Array of { ledgerId, side, amount, description }
     */
    postVoucher: async function (tx, params, entries) {
        const { type, date, narration, reference, branchId, userId, voucherNumber: explicitVoucherNumber } = params;

        // 1. Validate Balance
        const totalDebit = parseFloat(entries.filter(e => e.side === 'DEBIT').reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0).toFixed(2));
        const totalCredit = parseFloat(entries.filter(e => e.side === 'CREDIT').reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0).toFixed(2));

        if (Math.abs(totalDebit - totalCredit) > 0.1) {
            throw new Error(`Atomic Posting Error: Unbalanced Voucher in ${type} (${reference}). Dr: ${totalDebit}, Cr: ${totalCredit}. Difference must be 0.`);
        }

        // 2. Generate and Increment Voucher Number Atomically (if not provided)
        const voucherNumber = explicitVoucherNumber || await sequenceUtils.getNextVoucherNumber(tx, branchId, type, date);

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
                        description: e.description || narration,
                        grossWeight: e.grossWeight || null,
                        stoneWeight: e.stoneWeight || null,
                        netWeight: e.netWeight || null,
                        pureWeight: e.pureWeight || null,
                        touch: e.touch || null
                    }))
                }
            }
        });

        return voucher;
    }
};

module.exports = VoucherPostingService;
