const prisma = require('./prismaClient');

/**
 * Utility to generate and increment voucher sequences branch-wise.
 */
const SequenceUtils = {
    /**
     * Get the financial year string (e.g., 2024-25) for a given date.
     * @param {Date} date 
     * @returns {string}
     */
    getFinancialYearString: function (date) {
        const d = new Date(date);
        const month = d.getMonth() + 1;
        const year = d.getFullYear();
        const fyStart = month >= 4 ? year : year - 1;
        const fyEnd = (fyStart + 1).toString().slice(-2);
        return `${fyStart}-${fyEnd}`;
    },

    /**
     * ATOMIC: Get and increment the next voucher number.
     * Prevents race conditions during high concurrency.
     * @param {Object} tx - Prisma transaction client
     * @param {number} branchId 
     * @param {string} type 
     * @param {Date} date 
     * @param {string} [customPrefix] - Optional custom prefix to use for new sequences
     * @returns {Promise<string>}
     */
    getNextVoucherNumber: async function (tx, branchId, type, date = new Date(), customPrefix = null) {
        const bId = parseInt(branchId);
        const t = type.toUpperCase();

        // 1. Atomic Upsert & Increment
        // This ensures the record exists AND the sequence is locked for this transaction
        const sequence = await tx.voucherSequence.upsert({
            where: { branchId_type: { branchId: bId, type: t } },
            update: { currentSequence: { increment: 1 } },
            create: {
                branchId: bId,
                type: t,
                prefix: customPrefix || `${t.substring(0, 3).toUpperCase()}${await this._getStoreNumber(tx, bId)}`,
                currentSequence: 1,
                separator: '/',
                padding: 4,
                includeFiscalYear: true
            }
        });

        // 2. Format the number
        const nextSeq = sequence.currentSequence;
        const paddedSeq = nextSeq.toString().padStart(sequence.padding, '0');
        const separator = sequence.separator || '/';

        let voucherNumber = '';

        // Prefix
        if (sequence.prefix) voucherNumber += `${sequence.prefix}${separator}`;

        // Financial Year
        if (sequence.includeFiscalYear) {
            voucherNumber += `${this.getFinancialYearString(date)}${separator}`;
        }

        // Sequence
        voucherNumber += paddedSeq;

        // Suffix
        if (sequence.suffix) voucherNumber += `${separator}${sequence.suffix}`;

        return voucherNumber;
    },

    /**
     * Helper to get store number for a branch.
     */
    _getStoreNumber: async function (tx, branchId) {
        const branch = await tx.branch.findUnique({
            where: { id: branchId },
            select: { storeNumber: true }
        });
        return branch?.storeNumber || '';
    },

    /**
     * LEGACY FALLBACKS: Should be replaced by getNextVoucherNumber
     */
    generateSequence: async function (tx, branchId, type, date = new Date()) {
        console.warn('Deprecated: use getNextVoucherNumber instead of generateSequence');
        // We simulate a non-incrementing read for preview only
        const seq = await tx.voucherSequence.findUnique({
            where: { branchId_type: { branchId: parseInt(branchId), type: type.toUpperCase() } }
        });
        const current = seq ? seq.currentSequence : 0;
        const padding = seq ? seq.padding : 4;
        const prefix = seq ? seq.prefix : `${type.substring(0, 3).toUpperCase()}${await this._getStoreNumber(tx, branchId)}`;

        return `${prefix}/${this.getFinancialYearString(date)}/${(current + 1).toString().padStart(padding, '0')}`;
    },

    incrementSequence: async function (tx, branchId, type) {
        console.warn('Deprecated: getNextVoucherNumber handles incrementing now');
        // Do nothing to avoid double incrementing if combined with getNextVoucherNumber
    }
};

module.exports = SequenceUtils;
