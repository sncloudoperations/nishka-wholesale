const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        const results = await prisma.sqlQueryLog.findMany({
            take: 20,
            orderBy: { createdAt: 'desc' }
        });
        console.log(JSON.stringify(results, null, 2));
    } catch (e) {
        console.warn('SqlQueryLog table might not exist or there was an error:', e.message);
    } finally {
        await prisma.$disconnect();
    }
}

main();
