const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Migrating and Cleaning Legacy Ledgers ---');

    // 1. Migrate "Input CGST Account" (ID: 6) -> "Input CGST"
    const legacyInputCGST = await prisma.ledger.findFirst({ where: { name: 'Input CGST Account' } });
    const newInputCGST = await prisma.ledger.findFirst({ where: { name: 'Input CGST' } });

    if (legacyInputCGST && newInputCGST) {
        console.log(`Migrating entries from "${legacyInputCGST.name}" (ID: ${legacyInputCGST.id}) to "${newInputCGST.name}" (ID: ${newInputCGST.id})...`);

        // Update Debit Ledger References
        const updateDr = await prisma.journalEntry.updateMany({
            where: { debitLedgerId: legacyInputCGST.id },
            data: { debitLedgerId: newInputCGST.id }
        });
        console.log(`Updated ${updateDr.count} entries where it was Debit Ledger.`);

        // Update Credit Ledger References
        const updateCr = await prisma.journalEntry.updateMany({
            where: { creditLedgerId: legacyInputCGST.id },
            data: { creditLedgerId: newInputCGST.id }
        });
        console.log(`Updated ${updateCr.count} entries where it was Credit Ledger.`);

        // Delete associated Transaction Postings (Old Rules)
        const deletedPostings = await prisma.transactionPosting.deleteMany({
            where: { ledgerId: legacyInputCGST.id }
        });
        console.log(`Deleted ${deletedPostings.count} associated Transaction Rules.`);

        // Double check count before delete
        const remainingDr = await prisma.journalEntry.count({ where: { debitLedgerId: legacyInputCGST.id } });
        const remainingCr = await prisma.journalEntry.count({ where: { creditLedgerId: legacyInputCGST.id } });

        if (remainingDr === 0 && remainingCr === 0) {
            await prisma.ledger.delete({ where: { id: legacyInputCGST.id } });
            console.log(`Deleted legacy ledger: "${legacyInputCGST.name}"`);
        } else {
            console.error('Failed to migrate all entries, skipping deletion.');
        }
    } else {
        console.log('Skipping Input CGST migration: Ledgers not found or already processed.');
    }

    // 2. Delete "Output GST Account" (ID: 29)
    const legacyOutputGST = await prisma.ledger.findFirst({ where: { name: 'Output GST Account' } });
    if (legacyOutputGST) {
        // Delete associated Transaction Postings first
        const deletedPostingsOut = await prisma.transactionPosting.deleteMany({
            where: { ledgerId: legacyOutputGST.id }
        });
        console.log(`Deleted ${deletedPostingsOut.count} associated Transaction Rules for Output GST.`);

        // Double check for safety
        const countDr = await prisma.journalEntry.count({ where: { debitLedgerId: legacyOutputGST.id } });
        const countCr = await prisma.journalEntry.count({ where: { creditLedgerId: legacyOutputGST.id } });

        if (countDr === 0 && countCr === 0) {
            await prisma.ledger.delete({ where: { id: legacyOutputGST.id } });
            console.log(`Deleted empty legacy ledger: "${legacyOutputGST.name}"`);
        } else {
            console.warn(`Cannot delete "${legacyOutputGST.name}" because it has entries (Dr:${countDr}, Cr:${countCr}). Please investigate manually.`);
        }
    } else {
        console.log('Legacy "Output GST Account" not found.');
    }

    console.log('--- Cleanup Complete ---');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
