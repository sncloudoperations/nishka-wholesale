const prisma = require('../utils/prismaClient');

async function seedFinance() {
    console.log("Seeding Finance Setup (Global)...");

    const groups = [
        { name: 'Sales Accounts', type: 'Income' },
        { name: 'Indirect Incomes', type: 'Income' },
        { name: 'Duties & Taxes', type: 'Liability' },
        { name: 'Sundry Debtors', type: 'Asset' },
        { name: 'Cash-in-Hand', type: 'Asset' },
        { name: 'Bank Accounts', type: 'Asset' }
    ];

    for (const g of groups) {
        await prisma.accountGroup.upsert({
            where: { name: g.name },
            update: {},
            create: { name: g.name, groupType: g.type, isSystem: true }
        });
        console.log(`Group: ${g.name}`);
    }

    // 2. Ledgers
    const ledgerMap = [
        { name: 'Metal Sales', group: 'Sales Accounts' },
        { name: 'Making Charges Collected', group: 'Indirect Incomes' },
        { name: 'Stone Sales', group: 'Sales Accounts' },
        { name: 'Output Tax (GST)', group: 'Duties & Taxes' },
        { name: 'Cash', group: 'Cash-in-Hand' },
        { name: 'Walk-in Customer', group: 'Sundry Debtors' } // Ensure default customer ledger exists
    ];

    const createdLedgers = {};

    for (const l of ledgerMap) {
        const group = await prisma.accountGroup.findUnique({ where: { name: l.group } });
        if (!group) throw new Error(`Group ${l.group} not found`);

        const ledger = await prisma.ledger.upsert({
            where: { name: l.name },
            update: {},
            create: {
                name: l.name,
                groupId: group.id,
                openingBalance: 0,
                balanceType: 'DEBIT',
                isSystem: true
            }
        });
        createdLedgers[l.name] = ledger;
        console.log(`Ledger: ${l.name}`);
    }

    // 3. Transaction Posting Rules
    const postings = [
        { type: 'SALES', role: 'METAL_SALES', ledger: 'Metal Sales', side: 'CREDIT' },
        { type: 'SALES', role: 'MAKING_COLLECTED', ledger: 'Making Charges Collected', side: 'CREDIT' },
        { type: 'SALES', role: 'STONE_SALES', ledger: 'Stone Sales', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_OUTPUT', ledger: 'Output Tax (GST)', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_CGST', ledger: 'Output Tax (GST)', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_SGST', ledger: 'Output Tax (GST)', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_IGST', ledger: 'Output Tax (GST)', side: 'CREDIT' },
        { type: 'SALES', role: 'ROUND_OFF', ledger: 'Metal Sales', side: 'CREDIT' }, // Fallback for Round Off

        { type: 'RECEIPT', role: 'CASH', ledger: 'Cash', side: 'DEBIT' }
    ];

    for (const p of postings) {
        const ledger = createdLedgers[p.ledger];
        if (ledger) {
            await prisma.transactionPosting.upsert({
                where: { transactionType_role: { transactionType: p.type, role: p.role } },
                update: { ledgerId: ledger.id },
                create: {
                    transactionType: p.type,
                    role: p.role,
                    ledgerId: ledger.id,
                    side: p.side,
                    isSystem: true
                }
            });
            console.log(`Rule: ${p.type} -> ${p.role}`);
        }
    }

    console.log("Seeding Complete!");
}

seedFinance()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
