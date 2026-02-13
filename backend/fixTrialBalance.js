const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Inspecting & Fixing Trial Balance Imbalances ---');

    // 1. Ensure Round Off Ledger Exists
    let roundOffLedger = await prisma.ledger.findFirst({ where: { name: 'Round Off' } });
    if (!roundOffLedger) {
        console.log('Creating "Round Off" ledger...');
        // Find or create Indirect Expenses group
        let expenseGroup = await prisma.accountGroup.findFirst({ where: { name: 'Indirect Expenses' } });
        if (!expenseGroup) {
            expenseGroup = await prisma.accountGroup.create({
                data: { name: 'Indirect Expenses', groupType: 'EXPENSES' }
            });
        }
        roundOffLedger = await prisma.ledger.create({
            data: {
                name: 'Round Off',
                groupId: expenseGroup.id,
                balanceType: 'DEBIT',
                isSystem: true
            }
        });
    }
    console.log(`Using Round Off Ledger: ${roundOffLedger.name} (ID: ${roundOffLedger.id})`);

    // 2. Fetch all Vouchers with their entries
    const vouchers = await prisma.voucher.findMany({
        include: { entries: true },
        where: { status: 'POSTED' }
    });

    console.log(`Scanning ${vouchers.length} vouchers...`);

    let unbalancedCount = 0;
    let totalFixAmount = 0;

    for (const v of vouchers) {
        const totalDebit = v.entries
            .filter(e => e.debitLedgerId)
            .reduce((sum, e) => sum + Number(e.amount), 0);

        const totalCredit = v.entries
            .filter(e => e.creditLedgerId)
            .reduce((sum, e) => sum + Number(e.amount), 0);

        const diff = Number((totalDebit - totalCredit).toFixed(2));

        if (Math.abs(diff) > 0.001) {
            console.warn(`[UNBALANCED] Voucher ${v.voucherNumber} (ID: ${v.id}): Dr ${totalDebit.toFixed(2)} vs Cr ${totalCredit.toFixed(2)}. Diff: ${diff}`);
            unbalancedCount++;

            // Fix Logic
            const isDebitShort = diff < 0; // Dr < Cr (e.g. 100 vs 100.42 -> -0.42)
            const fixAmount = Math.abs(diff);

            console.log(` -> Fixing by adding ${isDebitShort ? 'DEBIT' : 'CREDIT'} entry of ${fixAmount} to Round Off.`);

            await prisma.journalEntry.create({
                data: {
                    voucherId: v.id,
                    debitLedgerId: isDebitShort ? roundOffLedger.id : null,
                    creditLedgerId: !isDebitShort ? roundOffLedger.id : null,
                    amount: fixAmount,
                    description: 'Auto-fix: Trial Balance Rounding Correction'
                }
            });

            // Update Voucher Total Amount if needed (usually max of sides)
            const newTotal = Math.max(totalDebit, totalCredit, (isDebitShort ? totalDebit + fixAmount : totalCredit + fixAmount));
            await prisma.voucher.update({
                where: { id: v.id },
                data: { totalAmount: newTotal }
            });

            totalFixAmount += diff;
        }
    }

    if (unbalancedCount === 0) {
        console.log('No unbalanced vouchers found. Trial Balance should be correct.');
    } else {
        console.log(`Fixed ${unbalancedCount} vouchers. Net adjustment: ${totalFixAmount.toFixed(2)}`);
    }
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
