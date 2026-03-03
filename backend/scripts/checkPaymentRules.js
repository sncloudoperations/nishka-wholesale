const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const rules = await prisma.transactionPosting.findMany({
        where: { transactionType: 'PAYMENT' },
        include: { ledger: true }
    });

    console.log('Payment Posting Rules:');
    rules.forEach(r => {
        console.log(`Role: ${r.role}, Ledger: ${r.ledger?.name}, Side: ${r.side}, Cat: ${r.categoryId}`);
    });
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
