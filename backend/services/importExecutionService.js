const prisma = require('../utils/prismaClient');
const RetailPurchaseService = require('./retailPurchaseService');

/**
 * Import Execution Service
 * Handles the actual database insertion for validated import data.
 * Ensures operations are atomic per import batch.
 */
class ImportExecutionService {
    /**
     * Entry point for executing imports based on module name
     */
    static async execute(moduleName, validRows, user) {
        switch (moduleName) {
            case 'retailPurchase':
                return await this.executeRetailPurchase(validRows, user);
            default:
                throw new Error(`Import execution for module "${moduleName}" is not yet implemented.`);
        }
    }

    /**
     * Specifically handles Retail Purchase imports
     * Groups multiple rows with the same invoiceNumber into a single Purchase entry.
     */
    static async executeRetailPurchase(validRows, user) {
        // 1. Group rows by invoiceNumber
        const groups = {};
        validRows.forEach(row => {
            const key = row.invoiceNumber;
            if (!groups[key]) {
                // Initialize group with purchase-level data from the first row
                groups[key] = {
                    invoiceNumber: row.invoiceNumber,
                    purchaseDate: row.purchaseDate,
                    supplierId: row.supplierId,
                    paymentMethod: row.paymentMethod,
                    boardRate: row.boardRate,
                    branchId: row.branchId,
                    otherCharges: row.otherCharges || 0,
                    roundOffAmount: row.roundOffAmount || 0,
                    touchwise: row.touchwise || false,
                    taxFree: row.taxFree || false,
                    items: []
                };
            }
            // Add item-level data
            groups[key].items.push(row);
        });

        const results = [];

        // 2. Perform imports within a single transaction (Atomic across all groups)
        return await prisma.$transaction(async (tx) => {
            for (const key of Object.keys(groups)) {
                const groupData = groups[key];
                
                try {
                    const result = await RetailPurchaseService.createPurchase(tx, {
                        ...groupData,
                        userId: user.id
                    });
                    results.push(result);
                } catch (err) {
                    // Re-throw to roll back transaction
                    throw new Error(`Error importing Invoice ${key}: ${err.message}`);
                }
            }

            return {
                importedCount: results.length,
                totalItems: validRows.length,
                data: results
            };
        }, {
            timeout: 30000 // Extended timeout for bulk imports
        });
    }
}

module.exports = ImportExecutionService;
