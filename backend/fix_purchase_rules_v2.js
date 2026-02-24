const prisma = require('./utils/prismaClient');

async function main() {
    console.log('Starting Fix for Purchase Posting Rules...');

    // 1. Ensure Ledgers
    const ledgers = [
        { name: 'Purchase Account', group: 'Purchase Accounts', type: 'DEBIT' },
        { name: 'Making Charges Paid', group: 'Direct Expenses', type: 'DEBIT' },
        { name: 'Input CGST', group: 'Duties & Taxes', type: 'DEBIT' },
        { name: 'Input SGST', group: 'Duties & Taxes', type: 'DEBIT' },
        { name: 'Input IGST', group: 'Duties & Taxes', type: 'DEBIT' },
        { name: 'Round Off', group: 'Indirect Expenses', type: 'DEBIT' },
        { name: 'Cash', group: 'Cash-in-Hand', type: 'DEBIT' },
        { name: 'Bank Account', group: 'Bank Accounts', type: 'DEBIT' }
    ];

    const ledgerMap = {};

    for (const l of ledgers) {
        // Ensure Group
        let group = await prisma.accountGroup.findFirst({ where: { name: l.group } });
        if (!group) {
            console.log(`Creating Group: ${l.group}`);
            // Simple creation, assuming parent exists or is root. 
            // For safety, let's assume standard hierarchy exists or map to Primary
            const primary = await prisma.accountGroup.findFirst({ where: { name: 'Primary' } });
            group = await prisma.accountGroup.create({
                data: { name: l.group, groupType: 'EXPENSES', parentId: primary?.id }
            });
        }

        const ledger = await prisma.ledger.upsert({
            where: { name: l.name },
            update: {},
            create: {
                name: l.name,
                groupId: group.id,
                balanceType: l.type,
                openingBalance: 0
            }
        });
        ledgerMap[l.name] = ledger.id;
        console.log(`Ensured Ledger: ${l.name} (ID: ${ledger.id})`);
    }

    // 2. Transaction Postings
    const rules = [
        // Purchase Rules
        { type: 'PURCHASE', role: 'METAL_PURCHASE', ledgerId: ledgerMap['Purchase Account'], side: 'DEBIT', method: 'SUM' },
        { type: 'PURCHASE', role: 'STONE_PURCHASE', ledgerId: ledgerMap['Purchase Account'], side: 'DEBIT', method: 'SUM' },
        { type: 'PURCHASE', role: 'MAKING_CHARGE', ledgerId: ledgerMap['Making Charges Paid'], side: 'DEBIT', method: 'SUM' },

        { type: 'PURCHASE', role: 'TAX_CGST_INPUT', ledgerId: ledgerMap['Input CGST'], side: 'DEBIT', method: 'SUM' },
        { type: 'PURCHASE', role: 'TAX_SGST_INPUT', ledgerId: ledgerMap['Input SGST'], side: 'DEBIT', method: 'SUM' },
        { type: 'PURCHASE', role: 'TAX_IGST_INPUT', ledgerId: ledgerMap['Input IGST'], side: 'DEBIT', method: 'SUM' },

        { type: 'PURCHASE', role: 'ROUND_OFF', ledgerId: ledgerMap['Round Off'], side: 'DEBIT', method: 'SUM' },

        // Payment Rules (Optional but good to have)
        { type: 'PAYMENT', role: 'CASH', ledgerId: ledgerMap['Cash'], side: 'CREDIT', method: 'SUM' },
        { type: 'PAYMENT', role: 'BANK', ledgerId: ledgerMap['Bank Account'], side: 'CREDIT', method: 'SUM' }
    ];

    for (const r of rules) {
        await prisma.transactionPosting.upsert({
            where: {
                transactionType_role: { transactionType: r.type, role: r.role }
            },
            update: {
                ledgerId: r.ledgerId,
                side: r.side
            },
            create: {
                transactionType: r.type,
                role: r.role,
                ledgerId: r.ledgerId,
                side: r.side,
                postingMethod: r.method,
                isSystem: true
            }
        });
        console.log(`Ensured Rule: ${r.type} -> ${r.role}`);
    }

    console.log('Fix Complete!');
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
