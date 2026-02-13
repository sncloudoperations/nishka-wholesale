const prisma = require('../utils/prismaClient');
const FinancePostingEngine = require('../utils/financePostingEngine');

const FinanceCorrectionService = {
    /**
     * Repost Tax Entries for all purchases of a supplier when their state changes.
     * @param {number} supplierId 
     * @param {string} newSupplierState 
     */
    repostSupplierPurchases: async function (supplierId, newSupplierState) {
        console.log(`[FinanceCorrection] Starting Tax Repost for Supplier ${supplierId} -> New State: ${newSupplierState}`);

        try {
            await prisma.$transaction(async (tx) => {
                // 1. Get Company Profile for State
                const company = await tx.companyProfile.findFirst();
                if (!company?.state) {
                    console.warn('[FinanceCorrection] Company state not found, skipping repost.');
                    return;
                }

                const companyState = company.state;
                const isInterState = await FinancePostingEngine.isInterState(tx, companyState, newSupplierState);

                console.log(`[FinanceCorrection] GST Mode: ${isInterState ? 'INTER-STATE (IGST)' : 'INTRA-STATE (CGST+SGST)'}`);

                // 2. Get all Purchases for this Supplier
                const purchases = await tx.purchase.findMany({
                    where: { supplierId: parseInt(supplierId) }
                });

                console.log(`[FinanceCorrection] Found ${purchases.length} purchases to process.`);

                // 3. Resolve Target Tax Ledgers
                let targetLedgers = [];
                if (isInterState) {
                    targetLedgers.push(await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_IGST_INPUT'));
                } else {
                    targetLedgers.push(await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_CGST_INPUT'));
                    targetLedgers.push(await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', 'TAX_SGST_INPUT'));
                }

                // 4. Process each purchase
                for (const purchase of purchases) {
                    const ref = purchase.invoiceNumber || `PUR-${purchase.id}`;

                    // Find associated Voucher manually (No DB relation)
                    const voucher = await tx.voucher.findFirst({
                        where: {
                            reference: ref,
                            voucherType: 'PURCHASE'
                        },
                        include: {
                            entries: {
                                include: { debitLedger: true }
                            }
                        }
                    });

                    if (!voucher) {
                        console.warn(`[FinanceCorrection] Voucher not found for Purchase #${purchase.id} (Ref: ${ref}). Skipping.`);
                        continue;
                    }
                    const originalEntries = voucher.entries;

                    // Identify existing Tax Entries
                    // We look for entries where the ledger is a tax ledger. 
                    // Assumption: Tax Ledgers are in "Duties & Taxes" group or have names like "Input %"
                    // Better: Check if the ledger references match our known tax ledgers? 
                    // Since we don't know exactly which ledgers were used (could be legacy), we filter by name pattern or group if possible.
                    // SAFEST: Filter entries that *look* like tax entries based on the Purchase's tax amount.

                    // However, Purchase model has `taxAmount`. We can assume the sum of tax entries equals this.
                    // Let's filter entries associated with known tax ledgers.

                    // Get IDs of all possible tax ledgers to safely identify them
                    // We'll fetch all ledgers under "Duties & Taxes" (Group ID 6 usually, but let's find it)
                    // actually, checking against the `taxAmount` is safer.

                    const taxEntries = originalEntries.filter(entry => {
                        // Heuristic: It's a Debit entry and the ledger name contains "Input" and ("GST" or "Tax")
                        // tailored to the specific ledgers we created: "Input CGST", "Input SGST", "Input IGST", "Input VAT"
                        const name = entry.debitLedger?.name?.toLowerCase() || '';
                        return entry.debitLedgerId && (name.includes('input') && (name.includes('gst') || name.includes('tax')));
                    });

                    const totalTaxInVoucher = taxEntries.reduce((sum, e) => sum + Number(e.amount), 0);

                    // Validation: Does voucher tax match purchase tax?
                    if (Math.abs(totalTaxInVoucher - Number(purchase.taxAmount)) > 1.0) {
                        console.warn(`[FinanceCorrection] Voucher ${voucher.voucherNumber} tax total (${totalTaxInVoucher}) mismatches Purchase tax (${purchase.taxAmount}). Skipping safe update.`);
                        continue;
                    }

                    if (totalTaxInVoucher <= 0) continue; // No tax to re-allocate

                    console.log(`[FinanceCorrection] Updating Voucher ${voucher.voucherNumber}. Tax: ${totalTaxInVoucher}`);

                    // Delete Old Tax Entries
                    const entryIds = taxEntries.map(e => e.id);
                    await tx.journalEntry.deleteMany({ where: { id: { in: entryIds } } });

                    // Create New Tax Entries
                    const newEntriesData = [];

                    if (isInterState) {
                        // IGST - Full Amount
                        newEntriesData.push({
                            voucherId: voucher.id,
                            debitLedgerId: targetLedgers[0].id,
                            amount: totalTaxInVoucher,
                            description: `Purchase Tax (IGST) - Reposted`
                        });
                    } else {
                        // CGST / SGST - Split
                        const halfTax = Number((totalTaxInVoucher / 2).toFixed(2));
                        const otherHalf = Number((totalTaxInVoucher - halfTax).toFixed(2));

                        newEntriesData.push({
                            voucherId: voucher.id,
                            debitLedgerId: targetLedgers[0].id, // CGST
                            amount: halfTax,
                            description: `Purchase Tax (CGST) - Reposted`
                        });
                        newEntriesData.push({
                            voucherId: voucher.id,
                            debitLedgerId: targetLedgers[1].id, // SGST
                            amount: otherHalf,
                            description: `Purchase Tax (SGST) - Reposted`
                        });
                    }

                    // Insert New Entries
                    await tx.journalEntry.createMany({ data: newEntriesData });
                }
            });
            console.log('[FinanceCorrection] Reposting Complete.');
        } catch (e) {
            console.error('[FinanceCorrection] Error reposting taxes:', e);
            throw e; // Propagate error to controller
        }
    }
};

module.exports = FinanceCorrectionService;
