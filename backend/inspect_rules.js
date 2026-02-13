const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function inspectRules() {
    console.log('--- PURCHASE POSTING RULES ---');
    const rules = await prisma.transactionPosting.findMany({
        where: { transactionType: 'PURCHASE' },
        include: { ledger: true }
    });
    console.table(rules.map(r => ({
        role: r.role,
        side: r.side,
        ledgerName: r.ledger?.name,
        ledgerId: r.ledgerId,
        formula: r.customFormula,
        field: r.amountField,
        condition: r.condition
    })));

    console.log('\n--- LEDGERS ---');
    const ledgerNames = ['Purchase Account', 'Cash', 'Input GST', 'Round Off', 'Sundry Creditors'];
    const ledgers = await prisma.ledger.findMany({
        where: { name: { in: ledgerNames } }
    });
    console.table(ledgers.map(l => ({ id: l.id, name: l.name })));

    await prisma.$disconnect();
}

inspectRules();
