const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Jewellery Chart of Accounts...');

    // 1. Define Hierarchy
    const hierarchy = [
        {
            name: 'Assets',
            type: 'ASSETS',
            children: [
                {
                    name: 'Current Assets',
                    children: [
                        { name: 'Cash-in-Hand', ledgers: ['Cash Account', 'Petty Cash'] },
                        { name: 'Bank Accounts', ledgers: ['Bank Account'] },
                        { name: 'Stock-in-Hand', ledgers: ['Gold Stock', 'Silver Stock', 'Diamond Stock'] },
                        { name: 'Sundry Debtors', ledgers: ['Walk-in Customer'] }
                    ]
                },
                {
                    name: 'Fixed Assets',
                    ledgers: ['Furniture & Fixtures', 'Machinery & Equipment']
                }
            ]
        },
        {
            name: 'Liabilities',
            type: 'LIABILITIES',
            children: [
                {
                    name: 'Current Liabilities',
                    children: [
                        { name: 'Sundry Creditors', ledgers: [] },
                        { name: 'Duties & Taxes', ledgers: ['Input CGST', 'Output CGST', 'Input SGST', 'Output SGST', 'Input IGST', 'Output IGST'] }
                    ]
                },
                {
                    name: 'Loans (Liability)',
                    ledgers: ['Bank OD A/c', 'Unsecured Loans']
                }
            ]
        },
        {
            name: 'Income',
            type: 'INCOME',
            children: [
                {
                    name: 'Sales Accounts',
                    ledgers: ['Gold Sales', 'Silver Sales', 'Diamond Sales', 'Old Gold Sales']
                },
                {
                    name: 'Direct Incomes',
                    ledgers: ['Making Charges', 'Hallmarking Charges']
                },
                {
                    name: 'Indirect Incomes',
                    ledgers: ['Discount Received', 'Interest Received']
                }
            ]
        },
        {
            name: 'Expenses',
            type: 'EXPENSES',
            children: [
                {
                    name: 'Purchase Accounts',
                    ledgers: ['Gold Purchase', 'Silver Purchase', 'Diamond Purchase', 'Old Gold Purchase', 'Consumables']
                },
                {
                    name: 'Direct Expenses',
                    ledgers: ['Wages', 'Manufacturing Labor']
                },
                {
                    name: 'Indirect Expenses',
                    ledgers: ['Rent', 'Salaries', 'Electricity', 'Round Off Expense'] // Added Round Off Expense here
                }
            ]
        },
        {
            name: 'Equity',
            type: 'EQUITY',
            children: [
                {
                    name: 'Capital Account',
                    ledgers: ["Owner's Capital", "Drawings"]
                }
            ]
        }
    ];

    // Helper to traverse and create
    async function createGroup(groupData, parentId = null) {
        console.log(`Processing Group: ${groupData.name}`);

        const group = await prisma.accountGroup.upsert({
            where: { name: groupData.name },
            update: {},
            create: {
                name: groupData.name,
                groupType: groupData.type || 'ASSETS', // Determine type logic better if nested
                parentId: parentId,
                isSystem: true
            }
        });

        // Update type if it was inherited or needs fixing (simplified for now, assuming root sets type)
        // Ideally we pass type down.

        if (groupData.children) {
            for (const child of groupData.children) {
                // Pass parent type down
                child.type = groupData.type;
                await createGroup(child, group.id);
            }
        }

        if (groupData.ledgers) {
            for (const ledgerName of groupData.ledgers) {
                await prisma.ledger.upsert({
                    where: { name: ledgerName },
                    update: {},
                    create: {
                        name: ledgerName,
                        groupId: group.id,
                        balanceType: ['ASSETS', 'EXPENSES'].includes(groupData.type) ? 'DEBIT' : 'CREDIT',
                        isSystem: true
                    }
                });
                console.log(`  - Ledger: ${ledgerName}`);
            }
        }
    }

    for (const root of hierarchy) {
        await createGroup(root);
    }

    // 2. Default Posting Rules (TransactionPosting)
    console.log('\nSeeding Transaction Postings...');

    // Helper to get ledger ID
    const getLedger = async (name) => {
        const l = await prisma.ledger.findUnique({ where: { name } });
        if (!l) throw new Error(`Ledger not found: ${name}`);
        return l.id;
    };

    const postings = [
        // SALES
        { type: 'SALES', role: 'MAIN_ACCOUNT', ledger: 'Gold Sales', side: 'CREDIT', amountField: 'subTotal' },
        { type: 'SALES', role: 'TAX_CGST', ledger: 'Output CGST', side: 'CREDIT', amountField: 'taxAmount', customFormula: 'taxAmount / 2', condition: 'taxType == "GST"' },
        { type: 'SALES', role: 'TAX_SGST', ledger: 'Output SGST', side: 'CREDIT', amountField: 'taxAmount', customFormula: 'taxAmount / 2', condition: 'taxType == "GST"' },
        { type: 'SALES', role: 'TAX_IGST', ledger: 'Output IGST', side: 'CREDIT', amountField: 'taxAmount', condition: 'taxType == "IGST"' },
        { type: 'SALES', role: 'ROUND_OFF', ledger: 'Round Off Expense', side: 'DEBIT', amountField: 'roundOffAmount' }, // Round off is usually expense/income

        // PURCHASE
        { type: 'PURCHASE', role: 'MAIN_ACCOUNT', ledger: 'Gold Purchase', side: 'DEBIT', amountField: 'subTotal' },
        { type: 'PURCHASE', role: 'TAX_CGST', ledger: 'Input CGST', side: 'DEBIT', amountField: 'taxAmount', customFormula: 'taxAmount / 2', condition: 'taxType == "GST"' },
        { type: 'PURCHASE', role: 'TAX_SGST', ledger: 'Input SGST', side: 'DEBIT', amountField: 'taxAmount', customFormula: 'taxAmount / 2', condition: 'taxType == "GST"' },
        { type: 'PURCHASE', role: 'TAX_IGST', ledger: 'Input IGST', side: 'DEBIT', amountField: 'taxAmount', condition: 'taxType == "IGST"' },

        // OLD GOLD PURCHASE
        { type: 'OLD_GOLD_PURCHASE', role: 'MAIN_ACCOUNT', ledger: 'Old Gold Purchase', side: 'DEBIT', amountField: 'totalAmount' }
    ];

    for (const p of postings) {
        try {
            const ledgerId = await getLedger(p.ledger);

            // Use findFirst + update/create — schema no longer has 2-column unique key transactionType_role
            const existing = await prisma.transactionPosting.findFirst({
                where: { transactionType: p.type, role: p.role }
            });

            if (existing) {
                await prisma.transactionPosting.update({
                    where: { id: existing.id },
                    data: {
                        ledgerId,
                        side: p.side,
                        amountField: p.amountField ?? null,
                        customFormula: p.customFormula ?? null,
                        condition: p.condition ?? null
                    }
                });
            } else {
                await prisma.transactionPosting.create({
                    data: {
                        transactionType: p.type,
                        role: p.role,
                        ledgerId,
                        side: p.side,
                        amountField: p.amountField ?? null,
                        customFormula: p.customFormula ?? null,
                        condition: p.condition ?? null,
                        isSystem: true
                    }
                });
            }
            console.log(`  - Configured: ${p.type} -> ${p.role}`);
        } catch (e) {
            console.error(`  ! Failed to configure ${p.type} -> ${p.role}: ${e.message}`);
        }
    }

    console.log('Jewellery Finance Seeding Completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
