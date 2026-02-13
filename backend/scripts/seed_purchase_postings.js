const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Transaction Posting Rules for Jewellery Purchase...');

    // 1. Ensure required ledgers exist (or use roles to resolve them)
    // We'll use specific amountField from our enriched data in purchaseController

    const purchaseRules = [
        {
            transactionType: 'PURCHASE',
            role: 'METAL_PURCHASE',
            label: 'Metal Purchase Account',
            side: 'DEBIT',
            amountField: 'metalAmount',
            isSystem: true
        },
        {
            transactionType: 'PURCHASE',
            role: 'MAKING_CHARGE',
            label: 'Making Charges Account',
            side: 'DEBIT',
            amountField: 'makingAmount',
            isSystem: true
        },
        {
            transactionType: 'PURCHASE',
            role: 'STONE_PURCHASE',
            label: 'Stone Purchase Account',
            side: 'DEBIT',
            amountField: 'stoneAmount',
            isSystem: true
        },
        {
            transactionType: 'PURCHASE',
            role: 'TAX_INPUT',
            label: 'Input GST Ledger',
            side: 'DEBIT',
            amountField: 'gstAmount',
            isSystem: true
        },
        {
            transactionType: 'PURCHASE',
            role: 'SUPPLIER', // The supplier ledger is resolved dynamically in dynamicPostingService
            label: 'Supplier Ledger',
            side: 'CREDIT',
            amountField: 'totalAmount',
            isSystem: true
        }
    ];

    // Find a default ledger (Suspense) for initial seed if not already mapped
    const suspenseGroup = await prisma.accountGroup.findFirst({ where: { name: 'Suspense Accounts' } });
    const defaultLedger = await prisma.ledger.findFirst({ where: { groupId: suspenseGroup?.id } });

    for (const rule of purchaseRules) {
        // We use upsert on (transactionType, role)
        await prisma.transactionPosting.upsert({
            where: {
                transactionType_role: {
                    transactionType: rule.transactionType,
                    role: rule.role
                }
            },
            update: {
                label: rule.label,
                side: rule.side,
                amountField: rule.amountField,
                isSystem: rule.isSystem
            },
            create: {
                transactionType: rule.transactionType,
                role: rule.role,
                label: rule.label,
                side: rule.side,
                amountField: rule.amountField,
                isSystem: rule.isSystem,
                ledgerId: defaultLedger?.id || 1 // Fallback, should be updated in UI
            }
        });
    }

    // Cleanup old Generic 'PURCHASE' rule if it exists and conflicts
    // In our case, we are replacing the logic. 
    // The previous 'MAIN_ACCOUNT' role might have been used for the whole amount.
    // Let's remove it if it exists to avoid double debit.
    await prisma.transactionPosting.deleteMany({
        where: {
            transactionType: 'PURCHASE',
            role: 'MAIN_ACCOUNT'
        }
    });

    console.log('Purchase Posting Rules seeded successfully.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
