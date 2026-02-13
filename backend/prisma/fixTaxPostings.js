const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Fixing Purchase Tax Posting Rules...');

    // Fetch existing ledgers
    const inputCGST = await prisma.ledger.findUnique({ where: { name: 'Input CGST' } });
    const inputSGST = await prisma.ledger.findUnique({ where: { name: 'Input SGST' } });
    const inputIGST = await prisma.ledger.findUnique({ where: { name: 'Input IGST' } });

    if (!inputCGST || !inputSGST || !inputIGST) {
        console.error('Critical Tax Ledgers missing. Run seedJewelleryAccounts.js first.');
        return;
    }

    // Create/Update Posting Rules with _INPUT suffix as required by controller
    const postings = [
        { role: 'TAX_CGST_INPUT', ledgerId: inputCGST.id, side: 'DEBIT', amountField: 'taxAmount', customFormula: 'taxAmount / 2', condition: 'taxType == "GST"' },
        { role: 'TAX_SGST_INPUT', ledgerId: inputSGST.id, side: 'DEBIT', amountField: 'taxAmount', customFormula: 'taxAmount / 2', condition: 'taxType == "GST"' },
        { role: 'TAX_IGST_INPUT', ledgerId: inputIGST.id, side: 'DEBIT', amountField: 'taxAmount', condition: 'taxType == "IGST"' },

        // Fallback
        { role: 'TAX_INPUT', ledgerId: inputIGST.id, side: 'DEBIT', amountField: 'taxAmount' }
    ];

    for (const p of postings) {
        await prisma.transactionPosting.upsert({
            where: {
                transactionType_role: {
                    transactionType: 'PURCHASE',
                    role: p.role
                }
            },
            update: {
                ledgerId: p.ledgerId,
                side: p.side,
                amountField: p.amountField,
                customFormula: p.customFormula,
                condition: p.condition
            },
            create: {
                transactionType: 'PURCHASE',
                role: p.role,
                ledgerId: p.ledgerId,
                side: p.side,
                amountField: p.amountField,
                customFormula: p.customFormula,
                condition: p.condition,
                isSystem: true
            }
        });
        console.log(` - Fixed Rule: PURCHASE -> ${p.role}`);
    }

    console.log('Purchase Tax Posting Rules Fixed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
