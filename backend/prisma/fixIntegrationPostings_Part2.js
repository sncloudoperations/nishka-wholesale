const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Fixing Integration Finance Postings (Part 2)...');

    // 1. Get Ledgers
    const inputCGST = await prisma.ledger.findFirst({ where: { name: 'Input CGST' } });
    const inputSGST = await prisma.ledger.findFirst({ where: { name: 'Input SGST' } });
    const roundOff = await prisma.ledger.findFirst({ where: { name: 'Round Off Expense' } });

    if (!inputCGST || !inputSGST) throw new Error('Input Tax ledgers not found');
    if (!roundOff) throw new Error('Round Off ledger not found');

    // 2. Upsert Postings for Access Integration specific roles
    const postings = [
        { type: 'PURCHASE', role: 'TAX_CGST_INPUT', ledgerId: inputCGST.id, side: 'DEBIT' },
        { type: 'PURCHASE', role: 'TAX_SGST_INPUT', ledgerId: inputSGST.id, side: 'DEBIT' },
        { type: 'PURCHASE', role: 'ROUND_OFF', ledgerId: roundOff.id, side: 'DEBIT' }, // Purchase Round Off is usually Expense (if we paid more) or Income (if we paid less), default Debit for now, controller handles side dynamically based on amount sign? No, controller says: line 367 const side = r.amount > 0 ? 'DEBIT' : 'CREDIT';
        // But TransactionPosting requires a default side. FinancePostingEngine uses rule.side if defined.
        // If controller passes keys like role="ROUND_OFF", amount = -0.05.
        // FinancePostingEngine line 124: side: rule.side
        // Controller line 367 overrides it?
        // Controller line 369: calls resolveLedger(..., r.role)
        // Controller line 370: entries.push({ ..., side, ... }) where side is calculated from amount sign.
        // So the 'side' in DB is ignored by the controller logic for 'side', BUT 'resolveLedger' determines the ID.
        // So we just need to set a dummy side in DB configs if controller overrides it.
    ];

    for (const p of postings) {
        const existing = await prisma.transactionPosting.findFirst({
            where: { transactionType: p.type, role: p.role }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: { ledgerId: p.ledgerId, side: p.side, amountField: null, customFormula: null, condition: null }
            });
            console.log(`Updated: ${p.type} -> ${p.role}`);
        } else {
            await prisma.transactionPosting.create({
                data: { transactionType: p.type, role: p.role, ledgerId: p.ledgerId, side: p.side, isSystem: true }
            });
            console.log(`Created: ${p.type} -> ${p.role}`);
        }
    }

    console.log('Fix Part 2 Completed.');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
