const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const groups = await prisma.accountGroup.findMany({
        where: { name: { in: ['Sundry Debtors', 'Sundry Creditors'] } }
    });
    console.log('Accounting Groups:', JSON.stringify(groups, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
