const prisma = require('./prismaClient');

/**
 * Finance Posting Engine
 * 
 * Responsible for resolving ledgers and rules based on TransactionPosting mapping.
 * Strictly NO hardcoded ledgers.
 */

const FinancePostingEngine = {
    /**
     * Resolve a ledger for a specific transaction role.
     * @param {Object} tx - Prisma transaction client
     * @param {string} transactionType - e.g. 'PURCHASE', 'SALES'
     * @param {string} role - e.g. 'METAL_PURCHASE', 'TAX_INPUT_CGST'
     * @returns {Promise<Object>} Resolved ledger data or throws error
     */
    resolveLedger: async function (tx, transactionType, role) {
        const client = tx || prisma;

        const rule = await client.transactionPosting.findUnique({
            where: {
                transactionType_role: { transactionType, role }
            },
            include: { ledger: true }
        });

        if (!rule || !rule.ledger) {
            throw new Error(`Finance Posting Error: Missing ledger mapping for [${transactionType} -> ${role}]. Please configure in Finance Posting Setup.`);
        }

        return {
            id: rule.ledger.id,
            name: rule.ledger.name,
            side: rule.side,
            amountField: rule.amountField,
            customFormula: rule.customFormula,
            condition: rule.condition
        };
    },

    /**
     * Determine if a transaction is Inter-State based on Party state.
     */
    isInterState: async function (tx, companyState, partyState) {
        if (!companyState || !partyState) return false;
        return companyState.toLowerCase().trim() !== partyState.toLowerCase().trim();
    },

    /**
     * Resolve GST Ledgers based on state comparison.
     * Intra-state -> CGST + SGST
     * Inter-state -> IGST
     */
    resolveGSTLedgers: async function (tx, transactionType, isInterState) {
        const ledgers = [];

        if (isInterState) {
            ledgers.push(await this.resolveLedger(tx, transactionType, 'TAX_IGST'));
        } else {
            ledgers.push(await this.resolveLedger(tx, transactionType, 'TAX_CGST'));
            ledgers.push(await this.resolveLedger(tx, transactionType, 'TAX_SGST'));
        }

        return ledgers;
    },

    /**
     * Resolve Supplier/Customer Ledger dynamically.
     */
    resolvePartyLedger: async function (tx, partyName, partyGroup) {
        // This usually falls back to ensureLedger logic
        const { ensureLedger } = require('./accountingHelper');
        return await ensureLedger(tx, partyName, partyGroup);
    }
};

module.exports = FinancePostingEngine;
