const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Fixing Voucher Branch IDs ---');

    // 1. Get Vouchers with NULL branchId
    const vouchers = await prisma.voucher.findMany({
        where: { branchId: null },
        select: { id: true, voucherType: true, reference: true }
    });

    console.log(`Found ${vouchers.length} vouchers with missing Branch ID.`);

    let updatedCount = 0;
    let skippedCount = 0;

    for (const v of vouchers) {
        let branchId = null;

        try {
            // A. PURCHASE Vouchers
            if (v.voucherType === 'PURCHASE') {
                // references: "INV123" OR "PUR-ACC-101"
                let purchase = await prisma.purchase.findFirst({
                    where: { invoiceNumber: v.reference }
                });

                if (!purchase && v.reference.startsWith('PUR-ACC-')) {
                    const idStr = v.reference.replace('PUR-ACC-', '');
                    const pId = parseInt(idStr);
                    if (!isNaN(pId)) {
                        purchase = await prisma.purchase.findUnique({ where: { id: pId } });
                    }
                }

                if (purchase) branchId = purchase.branchId;
            }

            // B. SALES Vouchers
            else if (v.voucherType === 'SALES') {
                // references: "INV123" OR "SAL-505"
                let sale = await prisma.sale.findFirst({
                    where: { invoiceNumber: v.reference }
                });

                if (!sale && v.reference.startsWith('SAL-')) {
                    // Try to match if reference is just "SAL-{Salesno}" and invoiceNumber might match or be different
                    // Usually we search by InvoiceNumber which is passed as reference. 
                    // But if reference is purely internal ID format:
                    // We can't easily guess ID from "SAL-505" if 505 is Access No, unless we stored it.
                    // But usually reference = invoiceNumber.
                }

                if (sale) branchId = sale.branchId;
            }

            // C. RECEIPT Vouchers (linked to Sales)
            else if (v.voucherType === 'RECEIPT') {
                // Reference: "{InvNo}-RCPT" or "{InvNo}-RCPT-CASH"
                // Extract InvNo
                const parts = v.reference.split('-RCPT');
                if (parts.length > 0) {
                    const invNo = parts[0];
                    const sale = await prisma.sale.findFirst({
                        where: { invoiceNumber: invNo }
                    });
                    if (sale) branchId = sale.branchId;
                }
            }

            // D. PAYMENT Vouchers (linked to Purchases? Or Manual?)
            // If manual, we can't guess. If linked to Purchase...
            // Only if reference matches purchase invoice?
            // Usually not auto-synced as PAYMENT type from imports (Access Import sets status 'completed' and 'Credit' usually, or ignores payments).
            // But Access Sync DOES create Payments for Sales.


            // UPDATE if branchId found
            if (branchId) {
                await prisma.voucher.update({
                    where: { id: v.id },
                    data: { branchId: branchId }
                });
                updatedCount++;
                if (updatedCount % 100 === 0) process.stdout.write('.');
            } else {
                skippedCount++;
            }

        } catch (err) {
            console.error(`Error processing Voucher ${v.id} (${v.reference}): ${err.message}`);
        }
    }

    console.log(`\n\nRepair Complete.`);
    console.log(`Updated: ${updatedCount}`);
    console.log(`Skipped: ${skippedCount}`);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
