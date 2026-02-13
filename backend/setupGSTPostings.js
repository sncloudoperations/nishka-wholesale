const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Configuring GST Posting Settings ---');

    // 1. Ensure Duties & Taxes Group exists
    const dutiesGroup = await prisma.accountGroup.findFirst({
        where: { name: 'Duties & Taxes' }
    });

    if (!dutiesGroup) {
        throw new Error('Duties & Taxes group not found. Please run seedAccounts.js first.');
    }

    console.log(`Found Duties & Taxes Group: ${dutiesGroup.name} (ID: ${dutiesGroup.id})`);

    // 2. Ensure Input Tax Ledgers exist
    const ledgersToEnsure = ['Input CGST', 'Input SGST', 'Input IGST'];
    const ledgerMap = {};

    for (const name of ledgersToEnsure) {
        const ledger = await prisma.ledger.upsert({
            where: { name },
            update: {},
            create: {
                name,
                groupId: dutiesGroup.id,
                balanceType: 'DEBIT', // Input tax is an asset/receivable usually, or debit balance liability
                isSystem: true
            }
        });
        ledgerMap[name] = ledger.id;
        console.log(`Ensured Ledger: ${name} (ID: ${ledger.id})`);
    }

    // 3. Configure Transaction Postings
    const postings = [
        {
            transactionType: 'PURCHASE',
            role: 'TAX_CGST_INPUT',
            ledgerId: ledgerMap['Input CGST'],
            label: 'Input CGST (Intrastate)',
            side: 'DEBIT',
            postingMethod: 'SUM',
            amountField: 'taxAmount' // Fallback, controller uses split logic
        },
        {
            transactionType: 'PURCHASE',
            role: 'TAX_SGST_INPUT',
            ledgerId: ledgerMap['Input SGST'],
            label: 'Input SGST (Intrastate)',
            side: 'DEBIT',
            postingMethod: 'SUM',
            amountField: 'taxAmount'
        },
        {
            transactionType: 'PURCHASE',
            role: 'TAX_IGST_INPUT',
            ledgerId: ledgerMap['Input IGST'],
            label: 'Input IGST (Interstate)',
            side: 'DEBIT',
            postingMethod: 'SUM',
            amountField: 'taxAmount'
        }
    ];

    for (const p of postings) {
        await prisma.transactionPosting.upsert({
            where: {
                transactionType_role: {
                    transactionType: p.transactionType,
                    role: p.role
                }
            },
            update: {
                ledgerId: p.ledgerId,
                label: p.label,
                side: p.side,
                postingMethod: p.postingMethod
            },
            create: p
        });
        console.log(`Configured Posting: ${p.transactionType} -> ${p.role}`);
    }

    console.log('--- GST Configuration Complete ---');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
