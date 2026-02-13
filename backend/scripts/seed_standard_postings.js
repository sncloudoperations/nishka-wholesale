const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seedStandardAccounting() {
    console.log('--- SEEDING WHOLESALE JEWELLERY ACCOUNTING ---');

    // 1. Groups
    const groupMap = {
        'Direct Expenses': 'EXPENSES',
        'Direct Income': 'INCOME',
        'Current Liabilities': 'LIABILITIES',
        'Sundry Creditors': 'LIABILITIES',
        'Sundry Debtors': 'ASSETS',
        'Fixed Assets': 'ASSETS',
        'Cash-in-Hand': 'ASSETS',
        'Bank Accounts': 'ASSETS'
    };

    const groupIds = {};
    for (const [name, type] of Object.entries(groupMap)) {
        const group = await prisma.accountGroup.upsert({
            where: { name },
            update: { groupType: type },
            create: { name, groupType: type }
        });
        groupIds[name] = group.id;
    }

    // 2. Core Ledgers
    const ledgers = [
        { name: 'Metal Purchase Account', group: 'Direct Expenses' },
        { name: 'Making Charges Paid', group: 'Direct Expenses' },
        { name: 'Stone Purchase Account', group: 'Direct Expenses' },
        { name: 'Input GST Account', group: 'Current Liabilities' },
        { name: 'Round Off', group: 'Direct Expenses' },

        { name: 'Wholesale Sales Account', group: 'Direct Income' },
        { name: 'Making Charges Collected', group: 'Direct Income' },
        { name: 'Output GST Account', group: 'Current Liabilities' },

        { name: 'Old Gold Purchase Account', group: 'Direct Expenses' },
        { name: 'Purity Difference Account', group: 'Direct Expenses' },

        { name: 'Stock on Approval Account', group: 'Fixed Assets' }, // Or Inventory group
        { name: 'Cash', group: 'Cash-in-Hand' }
    ];

    const ledgerIds = {};
    for (const l of ledgers) {
        const ledger = await prisma.ledger.upsert({
            where: { name: l.name },
            update: { groupId: groupIds[l.group] },
            create: { name: l.name, groupId: groupIds[l.group], balanceType: groupMap[l.group] === 'ASSETS' || groupMap[l.group] === 'EXPENSES' ? 'DEBIT' : 'CREDIT' }
        });
        ledgerIds[l.name] = ledger.id;
        console.log(`Ensured Ledger: ${l.name}`);
    }

    // 3. Transaction Posting Rules (Wholesale Standard)
    const rules = [
        // PURCHASE
        { type: 'PURCHASE', role: 'METAL_PURCHASE', side: 'DEBIT', ledger: 'Metal Purchase Account', field: 'metalAmount' },
        { type: 'PURCHASE', role: 'MAKING_CHARGE', side: 'DEBIT', ledger: 'Making Charges Paid', field: 'makingAmount' },
        { type: 'PURCHASE', role: 'STONE_PURCHASE', side: 'DEBIT', ledger: 'Stone Purchase Account', field: 'stoneAmount' },
        { type: 'PURCHASE', role: 'TAX_INPUT', side: 'DEBIT', ledger: 'Input GST Account', field: 'taxAmount' },
        { type: 'PURCHASE', role: 'ROUND_OFF', side: 'DEBIT', ledger: 'Round Off', field: 'roundOffAmount' },
        { type: 'PURCHASE', role: 'SUPPLIER', side: 'CREDIT', ledger: 'Sundry Creditors', field: 'totalAmount' }, // Resolves dynamically but mapped to group

        // SALES
        { type: 'SALES', role: 'METAL_SALES', side: 'CREDIT', ledger: 'Wholesale Sales Account', field: 'metalAmount' },
        { type: 'SALES', role: 'MAKING_COLLECTED', side: 'CREDIT', ledger: 'Making Charges Collected', field: 'makingAmount' },
        { type: 'SALES', role: 'TAX_OUTPUT', side: 'CREDIT', ledger: 'Output GST Account', field: 'taxAmount' },
        { type: 'SALES', role: 'ROUND_OFF', side: 'CREDIT', ledger: 'Round Off', field: 'roundOffAmount' },
        { type: 'SALES', role: 'CUSTOMER', side: 'DEBIT', ledger: 'Sundry Debtors', field: 'totalAmount' }
    ];

    for (const rule of rules) {
        await prisma.transactionPosting.upsert({
            where: { transactionType_role: { transactionType: rule.type, role: rule.role } },
            update: {
                side: rule.side,
                ledgerId: ledgerIds[rule.ledger] || 13, // Fallback to Sundry Creditors or similar if missing
                amountField: rule.field
            },
            create: {
                transactionType: rule.type,
                role: rule.role,
                side: rule.side,
                ledgerId: ledgerIds[rule.ledger] || 13,
                amountField: rule.field
            }
        });
        console.log(`Set Posting Rule: ${rule.type} -> ${rule.role}`);
    }

    console.log('--- SEED COMPLETE ---');
}

seedStandardAccounting().catch(console.error).finally(() => prisma.$disconnect());
