const prisma = require('./utils/prismaClient');

async function testTDS() {
    try {
        console.log('Fetching TDS rules via centralized client...');
        const tds = await prisma.tDS.findMany({
            include: { ledger: true }
        });
        console.log('TDS count:', tds.length);
    } catch (err) {
        console.error('FETCH ERROR:', err);
    } finally {
        // Not disconnecting if it's the global instance, but okay for script
        // await prisma.$disconnect(); 
        process.exit(0);
    }
}

testTDS();
