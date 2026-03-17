const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
    try {
        const branch = await prisma.branch.findFirst();
        console.log('SUCCESS:', branch ? 'Branch found with planetTaxEnabled: ' + branch.planetTaxEnabled : 'No branches, but query succeeded.');
    } catch (e) {
        console.error('ERROR:', e.message);
    } finally {
        await prisma.$disconnect();
    }
}
test();
