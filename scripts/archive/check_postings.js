const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const rules = await prisma.transactionPosting.findMany({
        where: { transactionType: 'SALES' },
        include: { ledger: true, category: true }
    });
    console.log(JSON.stringify(rules, null, 2));
}

main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
