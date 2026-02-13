const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
    try {
        const groups = await prisma.accountGroup.findMany({ select: { id: true, name: true } });
        console.log('Account Groups:', JSON.stringify(groups, null, 2));

        const roundOff = await prisma.ledger.findFirst({ where: { name: 'Round Off' } });
        console.log('Round Off Ledger:', roundOff);

    } catch (err) {
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

check();
