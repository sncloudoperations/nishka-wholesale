const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const rules = await prisma.transactionPosting.findMany({
        where: {
            transactionType: {
                in: ['ONLINE_SALE', 'ONLINE_SALE_RECEIPT']
            }
        },
        include: { ledger: true }
    });
    console.log(JSON.stringify(rules, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
