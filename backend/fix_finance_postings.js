const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting Finance Posting Fix...');

    // 1. Define the rules we MUST have
    const requiredRules = [
        {
            transactionType: 'PURCHASE',
            role: 'METAL_PURCHASE',
            ledgerName: 'Gold Purchase', // Default to Gold Purchase, user can change later
            side: 'DEBIT',
            label: 'Metal Purchase'
        },
        {
            transactionType: 'PURCHASE',
            role: 'STONE_PURCHASE',
            ledgerName: 'Diamond Purchase', // Default to Diamond as it often holds stone value
            side: 'DEBIT',
            label: 'Stone Purchase'
        },
        {
            transactionType: 'PURCHASE',
            role: 'MAKING_CHARGE',
            ledgerName: 'Making Charges Expense',
            side: 'DEBIT',
            label: 'Making Charges'
        },
        {
            transactionType: 'PURCHASE',
            role: 'ROUND_OFF',
            ledgerName: 'Round Off Expense',
            side: 'DEBIT', // Expense when we pay more? customized in engine usually. Engine handles diff.
            label: 'Round Off'
        },
        {
            transactionType: 'PURCHASE',
            role: 'TAX_CGST_INPUT',
            ledgerName: 'Input CGST',
            side: 'DEBIT',
            label: 'Input CGST'
        },
        {
            transactionType: 'PURCHASE',
            role: 'TAX_SGST_INPUT',
            ledgerName: 'Input SGST',
            side: 'DEBIT',
            label: 'Input SGST'
        },
        {
            transactionType: 'PURCHASE',
            role: 'TAX_IGST_INPUT',
            ledgerName: 'Input IGST',
            side: 'DEBIT',
            label: 'Input IGST'
        }
    ];

    for (const rule of requiredRules) {
        // A. Find the ledger first
        const ledger = await prisma.ledger.findFirst({
            where: { name: rule.ledgerName }
        });

        if (!ledger) {
            console.error(`ERROR: Ledger '${rule.ledgerName}' not found. Cannot create rule for ${rule.role}.`);

            // Attempt fallback for Stone
            if (rule.role === 'STONE_PURCHASE') {
                const fallback = await prisma.ledger.findFirst({ where: { name: 'Stone Purchase' } });
                if (fallback) {
                    console.log(`  -> Found fallback 'Stone Purchase', using that.`);
                    rule.ledgerId = fallback.id;
                }
            }
            continue;
        }

        console.log(`Ensuring rule: ${rule.transactionType} -> ${rule.role} (Ledger: ${ledger.name})`);

        // B. Upsert the Posting Rule
        await prisma.transactionPosting.upsert({
            where: {
                transactionType_role: {
                    transactionType: rule.transactionType,
                    role: rule.role
                }
            },
            update: {
                ledgerId: ledger.id,
                side: rule.side,
                label: rule.label
            },
            create: {
                transactionType: rule.transactionType,
                role: rule.role,
                ledgerId: ledger.id,
                side: rule.side,
                label: rule.label,
                isSystem: true
            }
        });
        console.log(`  -> Success`);
    }

    console.log('Fix Complete.');
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
