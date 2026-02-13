const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function list() {
    const ledgers = await prisma.ledger.findMany({
        include: { group: true }
    });
    console.table(ledgers.map(l => ({
        id: l.id,
        name: l.name,
        group: l.group.name,
        type: l.group.groupType
    })));
    await prisma.$disconnect();
}

list();
