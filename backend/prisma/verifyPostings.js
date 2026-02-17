const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Verifying Finance Posting Setup...');
    console.log('--------------------------------------------------');

    const postings = await prisma.transactionPosting.findMany({
        include: {
            ledger: true
        },
        orderBy: [
            { transactionType: 'asc' },
            { role: 'asc' }
        ]
    });

    if (postings.length === 0) {
        console.warn('WARNING: No Transaction Posting rules found!');
        return;
    }

    // Group by Transaction Type
    const grouped = {};
    postings.forEach(p => {
        if (!grouped[p.transactionType]) grouped[p.transactionType] = [];
        grouped[p.transactionType].push(p);
    });

    for (const [type, rules] of Object.entries(grouped)) {
        console.log(`\nTransaction Type: ${type}`);
        console.table(rules.map(r => ({
            Role: r.role,
            Ledger: r.ledger.name,
            Side: r.side,
            AmountField: r.amountField,
            CustomFormula: r.customFormula || '-',
            Condition: r.condition || '-'
        })));
    }

    console.log('\n--------------------------------------------------');
    console.log('Verification Completed.');
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
