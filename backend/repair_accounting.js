const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function repair() {
    console.log('--- REPAIRING ACCOUNTING SETUP ---');

    // 1. Ensure Groups
    const assetGroup = await prisma.accountGroup.upsert({
        where: { name: 'Cash-in-Hand' },
        update: {},
        create: { name: 'Cash-in-Hand', groupType: 'ASSETS' }
    });

    const bankGroup = await prisma.accountGroup.upsert({
        where: { name: 'Bank Accounts' },
        update: {},
        create: { name: 'Bank Accounts', groupType: 'ASSETS' }
    });

    const expenseGroup = await prisma.accountGroup.upsert({
        where: { name: 'Direct Expenses' },
        update: {},
        create: { name: 'Direct Expenses', groupType: 'EXPENSES' }
    });

    const sundryCreditorsGroup = await prisma.accountGroup.upsert({
        where: { name: 'Sundry Creditors' },
        update: {},
        create: { name: 'Sundry Creditors', groupType: 'LIABILITIES' }
    });

    // 2. Ensure Professional Ledgers
    const ledgerMap = {
        'Metal Purchase Account': expenseGroup.id,
        'Making Charges Account': expenseGroup.id,
        'Stone Purchase Account': expenseGroup.id,
        'Input GST Account': sundryCreditorsGroup.id,
        'Round Off': expenseGroup.id,
        'Sundry Creditors': sundryCreditorsGroup.id,
        'Cash': assetGroup.id,
        'Bank Account': bankGroup.id
    };

    const createdLedgers = {};
    for (const [name, groupId] of Object.entries(ledgerMap)) {
        const ledger = await prisma.ledger.upsert({
            where: { name },
            update: { groupId },
            create: { name, groupId, balanceType: name === 'Input GST Account' ? 'CREDIT' : 'DEBIT' }
        });
        createdLedgers[name] = ledger.id;
        console.log(`Ensured Ledger: ${name} (${ledger.id})`);
    }

    // 3. Update PURCHASE Posting Rules
    const rules = [
        { role: 'METAL_PURCHASE', side: 'DEBIT', ledgerId: createdLedgers['Metal Purchase Account'], field: 'metalAmount' },
        { role: 'MAKING_CHARGE', side: 'DEBIT', ledgerId: createdLedgers['Making Charges Account'], field: 'makingAmount' },
        { role: 'STONE_PURCHASE', side: 'DEBIT', ledgerId: createdLedgers['Stone Purchase Account'], field: 'stoneAmount' },
        { role: 'TAX_INPUT', side: 'DEBIT', ledgerId: createdLedgers['Input GST Account'], field: 'gstAmount' },
        { role: 'ROUND_OFF', side: 'DEBIT', ledgerId: createdLedgers['Round Off'], field: null },
        { role: 'SUPPLIER', side: 'CREDIT', ledgerId: createdLedgers['Sundry Creditors'], field: 'totalAmount' }
    ];

    for (const rule of rules) {
        if (rule.ledgerId || rule.role === 'SUPPLIER') {
            await prisma.transactionPosting.upsert({
                where: { transactionType_role: { transactionType: 'PURCHASE', role: rule.role } },
                update: {
                    side: rule.side,
                    ledgerId: rule.ledgerId,
                    amountField: rule.field,
                    customFormula: null
                },
                create: {
                    transactionType: 'PURCHASE',
                    role: rule.role,
                    side: rule.side,
                    ledgerId: rule.ledgerId,
                    amountField: rule.field
                }
            });
            console.log(`Updated Rule: ${rule.role}`);
        }
    }

    // 4. Delete Junk
    await prisma.ledger.deleteMany({ where: { name: 'tesldfdf' } }).catch(() => { });

    console.log('--- REPAIR COMPLETE ---');
    await prisma.$disconnect();
}

repair();
