const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const stones = await prisma.stoneMaster.findMany({ take: 5 });
    console.log('Stone Masters:', JSON.stringify(stones, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
