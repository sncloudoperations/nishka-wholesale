const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const categories = await prisma.category.findMany();
    const purchaseGroup = await prisma.accountGroup.findFirst({ where: { name: 'Purchase Accounts' } });
    const expenseGroup = await prisma.accountGroup.findFirst({ where: { name: 'Direct Expenses' } });

    if (!purchaseGroup || !expenseGroup) {
        console.error('Missing core account groups!');
        return;
    }

    console.log(`Found ${categories.length} categories.`);

    for (const cat of categories) {
        console.log(`Processing category: ${cat.name} (ID: ${cat.id})`);

        // 1. Ledgers
        const purchaseLedger = await prisma.ledger.upsert({
            where: { name: `${cat.name} Purchase Account` },
            update: {},
            create: { name: `${cat.name} Purchase Account`, groupId: purchaseGroup.id }
        });

        const makingLedger = await prisma.ledger.upsert({
            where: { name: `${cat.name} Making Charges Paid` },
            update: {},
            create: { name: `${cat.name} Making Charges Paid`, groupId: expenseGroup.id }
        });

        const stoneLedger = await prisma.ledger.upsert({
            where: { name: `${cat.name} Stone Charges Paid` },
            update: {},
            create: { name: `${cat.name} Stone Charges Paid`, groupId: purchaseGroup.id }
        });

        console.log(`  Ledgers ensured: ${purchaseLedger.name}, ${makingLedger.name}, ${stoneLedger.name}`);

        // 2. Transaction Postings
        const roles = [
            { role: 'METAL_PURCHASE', ledgerId: purchaseLedger.id, label: `${cat.name} Purchase` },
            { role: 'MAKING_CHARGE', ledgerId: makingLedger.id, label: `${cat.name} Making Charges` },
            { role: 'STONE_PURCHASE', ledgerId: stoneLedger.id, label: `${cat.name} Stone Charges` }
        ];

        for (const r of roles) {
            try {
                await prisma.transactionPosting.upsert({
                    where: {
                        transactionType_role_categoryId: {
                            transactionType: 'PURCHASE',
                            role: r.role,
                            categoryId: cat.id
                        }
                    },
                    update: { ledgerId: r.ledgerId, label: r.label },
                    create: {
                        transactionType: 'PURCHASE',
                        role: r.role,
                        categoryId: cat.id,
                        ledgerId: r.ledgerId,
                        label: r.label,
                        side: 'DEBIT',
                        postingMethod: 'SUM'
                    }
                });
                console.log(`    Rule ensured: ${r.role} -> ${r.label}`);
            } catch (e) {
                console.error(`    Error upserting rule ${r.role} for category ${cat.name}:`, e.message);
            }
        }
    }
    console.log('Setup completed successfully.');
}

main().catch(console.error).finally(() => prisma.$disconnect());
