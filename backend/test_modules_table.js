const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        const results = await prisma.$queryRawUnsafe('SELECT * FROM modules LIMIT 1');
        console.log('SUCCESS: Table exists');
        console.log(JSON.stringify(results, null, 2));
    } catch (e) {
        console.error('ERROR: ', e.message);
    } finally {
        await prisma.$disconnect();
    }
}

main();
