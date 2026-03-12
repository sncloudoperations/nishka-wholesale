const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Fixing Transaction Posting Rules ---');

    // 1. Find Tax Ledgers
    const ledgers = await prisma.ledger.findMany({
        where: {
            name: { in: ['Input CGST', 'Input SGST', 'Input IGST'] }
        }
    });

    const inputCGST = ledgers.find(l => l.name === 'Input CGST');
    const inputSGST = ledgers.find(l => l.name === 'Input SGST');
    const inputIGST = ledgers.find(l => l.name === 'Input IGST');

    if (!inputCGST || !inputSGST || !inputIGST) {
        console.error('Critical Error: Tax Ledgers not found. Please create them first.');
        // In a real scenario, we might create them here, but let's assume they exist as per check_tax_ledgers.js
        return;
    }

    // 2. Define Missing Rules
    const rules = [
        { role: 'TAX_CGST_INPUT', ledgerId: inputCGST.id, side: 'DEBIT' },
        { role: 'TAX_SGST_INPUT', ledgerId: inputSGST.id, side: 'DEBIT' },
        { role: 'TAX_IGST_INPUT', ledgerId: inputIGST.id, side: 'DEBIT' }
    ];

    // 3. Upsert Rules
    for (const rule of rules) {
        console.log(`Configuring Rule: PURCHASE -> ${rule.role}`);
        await prisma.transactionPosting.upsert({
            where: {
                transactionType_role: {
                    transactionType: 'PURCHASE',
                    role: rule.role
                }
            },
            update: {
                ledgerId: rule.ledgerId,
                side: rule.side
            },
            create: {
                transactionType: 'PURCHASE',
                role: rule.role,
                ledgerId: rule.ledgerId,
                side: rule.side,
                postingMethod: 'SUM',
                isSystem: true
            }
        });
    }

    console.log('--- Fix Complete ---');
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
