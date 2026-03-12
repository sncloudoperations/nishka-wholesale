const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Creating Category-Specific Ledgers and Postings ---');

    const categories = await prisma.category.findMany();

    // Get Direct Income Group ID (for Making/Stone charges)
    const directIncomeGroup = await prisma.accountGroup.findFirst({ where: { name: 'Direct Incomes' } });
    // Get Sales Account Group ID
    const salesGroup = await prisma.accountGroup.findFirst({ where: { name: 'Sales Accounts' } });

    if (!directIncomeGroup || !salesGroup) {
        console.error('Required Account Groups (Direct Incomes/Sales Accounts) not found.');
        return;
    }

    const upsertLedger = async (name, groupId, type) => {
        return await prisma.ledger.upsert({
            where: { name },
            update: {},
            create: {
                name,
                groupId,
                balanceType: 'CREDIT',
                isSystem: true
            }
        });
    };

    const upsertPostingRule = async (role, categoryId, ledgerId) => {
        const existing = await prisma.transactionPosting.findFirst({
            where: {
                transactionType: 'SALES',
                role: role,
                categoryId: categoryId
            }
        });

        if (existing) {
            return await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: { ledgerId, side: 'CREDIT', isSystem: true }
            });
        } else {
            return await prisma.transactionPosting.create({
                data: {
                    transactionType: 'SALES',
                    role: role,
                    categoryId: categoryId,
                    ledgerId,
                    side: 'CREDIT',
                    isSystem: true
                }
            });
        }
    };

    for (const cat of categories) {
        console.log(`\nProcessing Category: ${cat.name} (ID: ${cat.id})`);

        // 1. Metal Sales Ledger
        // Logic: If it's a gold category, use "Gold Sales", if Diamond use "Diamond Sales", else "[Category] Sales"
        let salesLedgerName = `${cat.name} Sales`;
        if (cat.name.toLowerCase().includes('gold') || cat.name.toLowerCase().includes('bullion') || cat.name.toLowerCase().includes('bar')) {
            salesLedgerName = 'Gold Sales';
        } else if (cat.name.toLowerCase().includes('diamond')) {
            salesLedgerName = 'Diamond Sales';
        } else if (cat.name.toLowerCase().includes('silver')) {
            salesLedgerName = 'Silver Sales';
        }

        const sLedger = await upsertLedger(salesLedgerName, salesGroup.id);
        await upsertPostingRule('METAL_SALES', cat.id, sLedger.id);
        console.log(`  + [METAL_SALES] -> ${sLedger.name}`);

        // 2. Making Charges Ledger
        const makingLedgerName = `${cat.name} Making Charges`;
        const mLedger = await upsertLedger(makingLedgerName, directIncomeGroup.id);
        await upsertPostingRule('MAKING_COLLECTED', cat.id, mLedger.id);
        console.log(`  + [MAKING_COLLECTED] -> ${mLedger.name}`);

        // 3. Stone Charges Ledger
        const stoneLedgerName = `${cat.name} Stone Charges`;
        const stLedger = await upsertLedger(stoneLedgerName, directIncomeGroup.id);
        await upsertPostingRule('STONE_SALES', cat.id, stLedger.id);
        console.log(`  + [STONE_SALES] -> ${stLedger.name}`);
    }

    console.log('\n--- Done ---');
}

main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
