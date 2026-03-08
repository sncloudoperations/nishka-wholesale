const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Fixing Purchase Posting Rules...');

    // 1. Ensure necessary Ledgers exist
    console.log('Ensuring Ledgers exist...');

    // Making Charges Expense (Direct Expense)
    let makingExpenseGroup = await prisma.accountGroup.findFirst({ where: { name: 'Direct Expenses' } });
    if (!makingExpenseGroup) {
        console.error('Direct Expenses group not found! Please run seedJewelleryAccounts.js first.');
        return;
    }

    const makingExpenseLedger = await prisma.ledger.upsert({
        where: { name: 'Making Charges Expense' },
        update: {},
        create: {
            name: 'Making Charges Expense',
            groupId: makingExpenseGroup.id,
            balanceType: 'DEBIT',
            isSystem: true
        }
    });
    console.log(' - Ledger: Making Charges Expense');

    // Stone Purchase (Purchase Account)
    let purchaseGroup = await prisma.accountGroup.findFirst({ where: { name: 'Purchase Accounts' } });
    const stonePurchaseLedger = await prisma.ledger.upsert({
        where: { name: 'Stone Purchase' },
        update: {},
        create: {
            name: 'Stone Purchase',
            groupId: purchaseGroup.id,
            balanceType: 'DEBIT',
            isSystem: true
        }
    });
    console.log(' - Ledger: Stone Purchase');

    // Fetch existing ledgers for mapping
    const goldPurchaseLedger = await prisma.ledger.findUnique({ where: { name: 'Gold Purchase' } });
    const roundOffLedger = await prisma.ledger.findUnique({ where: { name: 'Round Off Expense' } });

    if (!goldPurchaseLedger || !roundOffLedger) {
        console.error('Critical ledgers (Gold Purchase, Round Off) missing.');
        return;
    }

    // 2. Create/Update Posting Rules
    const postings = [
        { role: 'METAL_PURCHASE', ledgerId: goldPurchaseLedger.id, side: 'DEBIT', amountField: 'metalAmount' },
        { role: 'MAKING_CHARGE', ledgerId: makingExpenseLedger.id, side: 'DEBIT', amountField: 'makingAmount' },
        { role: 'STONE_PURCHASE', ledgerId: stonePurchaseLedger.id, side: 'DEBIT', amountField: 'stoneAmount' },
        { role: 'ROUND_OFF', ledgerId: roundOffLedger.id, side: 'DEBIT', amountField: 'roundOffAmount' }
    ];

    for (const p of postings) {
        const existing = await prisma.transactionPosting.findFirst({
            where: { transactionType: 'PURCHASE', role: p.role }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: { ledgerId: p.ledgerId, side: p.side, amountField: p.amountField ?? null }
            });
            console.log(` - Updated Rule: PURCHASE -> ${p.role}`);
        } else {
            await prisma.transactionPosting.create({
                data: {
                    transactionType: 'PURCHASE',
                    role: p.role,
                    ledgerId: p.ledgerId,
                    side: p.side,
                    amountField: p.amountField ?? null,
                    isSystem: true
                }
            });
            console.log(` - Created Rule: PURCHASE -> ${p.role}`);
        }
    }

    console.log('Purchase Posting Rules Fixed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
