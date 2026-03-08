const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Fixing Integration Finance Postings...');

    // 1. Ensure "Making Charges Expense" Ledger exists (under Direct Expenses)
    // Find Group "Direct Expenses"
    const directExpenses = await prisma.accountGroup.findFirst({
        where: { name: 'Direct Expenses' } // Should exist from seedJewelleryAccounts
    });

    let makingChargesLedgerId;

    if (directExpenses) {
        const ledger = await prisma.ledger.upsert({
            where: { name: 'Making Charges Expense' },
            update: {},
            create: {
                name: 'Making Charges Expense',
                groupId: directExpenses.id,
                balanceType: 'DEBIT',
                isSystem: true
            }
        });
        makingChargesLedgerId = ledger.id;
        console.log(`Verified Ledger: Making Charges Expense (ID: ${ledger.id})`);
    } else {
        console.error('CRITICAL: "Direct Expenses" group not found. defaulting to Gold Purchase for Making Charges.');
    }

    // 2. Get IDs for Gold Purchase and Diamond Purchase
    const goldPurchase = await prisma.ledger.findUnique({ where: { name: 'Gold Purchase' } });
    const diamondPurchase = await prisma.ledger.findUnique({ where: { name: 'Diamond Purchase' } });

    if (!goldPurchase) throw new Error('Gold Purchase ledger not found');
    if (!diamondPurchase) console.warn('Diamond Purchase ledger not found - will map Stone to Gold Purchase');

    const stoneLedgerId = diamondPurchase ? diamondPurchase.id : goldPurchase.id;
    const makingLedgerId = makingChargesLedgerId || goldPurchase.id;

    // 3. Upsert Postings
    const postings = [
        { type: 'PURCHASE', role: 'METAL_PURCHASE', ledgerId: goldPurchase.id, side: 'DEBIT' },
        { type: 'PURCHASE', role: 'STONE_PURCHASE', ledgerId: stoneLedgerId, side: 'DEBIT' },
        { type: 'PURCHASE', role: 'MAKING_CHARGE', ledgerId: makingLedgerId, side: 'DEBIT' },
    ];

    for (const p of postings) {
        // Use findFirst + update/create to avoid compound unique key issues
        const existing = await prisma.transactionPosting.findFirst({
            where: {
                transactionType: p.type,
                role: p.role
            }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: {
                    ledgerId: p.ledgerId,
                    side: p.side,
                    amountField: null,
                    customFormula: null,
                    condition: null
                }
            });
            console.log(`Updated: ${p.type} -> ${p.role}`);
        } else {
            await prisma.transactionPosting.create({
                data: {
                    transactionType: p.type,
                    role: p.role,
                    ledgerId: p.ledgerId,
                    side: p.side,
                    isSystem: true
                }
            });
            console.log(`Created: ${p.type} -> ${p.role}`);
        }
    }

    console.log('Fix Completed.');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
