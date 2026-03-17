const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seedPostingRules() {
    const rules = [
        // Rules for CUSTOMER_ADVANCE (Liability Creation)
        {
            transactionType: 'CUSTOMER_ADVANCE',
            label: 'CUSTOMER DEBIT',
            role: 'CUSTOMER',
            ledgerId: 6, // Default to Walk-in if not resolved, but service resolves dynamically
            side: 'DEBIT',
            amountField: 'advanceAmount',
            isSystem: true
        },
        {
            transactionType: 'CUSTOMER_ADVANCE',
            label: 'ADVANCE LIABILITY',
            role: 'ADVANCE_LIABILITY',
            ledgerId: 20, // Customer Advance Ledger
            side: 'CREDIT',
            amountField: 'advanceAmount',
            isSystem: true
        },
        // Rules for CUSTOMER_ADVANCE_RECEIPT (Money Receipt)
        {
            transactionType: 'CUSTOMER_ADVANCE_RECEIPT',
            label: 'CASH RECEIPT',
            role: 'CASH',
            ledgerId: 2, // Cash Account
            side: 'DEBIT',
            amountField: 'amount',
            condition: 'mode === "CASH"',
            isSystem: true
        },
        {
            transactionType: 'CUSTOMER_ADVANCE_RECEIPT',
            label: 'BANK RECEIPT',
            role: 'BANK',
            ledgerId: 1, // Main Bank A/c
            side: 'DEBIT',
            amountField: 'amount',
            condition: 'mode !== "CASH"',
            isSystem: true
        },
        {
            transactionType: 'CUSTOMER_ADVANCE_RECEIPT',
            label: 'CUSTOMER CREDIT',
            role: 'CUSTOMER',
            ledgerId: 6,
            side: 'CREDIT',
            amountField: 'amount',
            isSystem: true
        }
    ];

    console.log('Seeding Posting Rules...');
    for (const rule of rules) {
        const existing = await prisma.transactionPosting.findFirst({
            where: {
                transactionType: rule.transactionType,
                role: rule.role,
                categoryId: null
            }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: rule
            });
        } else {
            await prisma.transactionPosting.create({
                data: rule
            });
        }
    }
    console.log('Posting Rules seeded successfully.');
}

seedPostingRules()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
