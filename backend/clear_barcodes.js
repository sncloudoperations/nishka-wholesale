const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        console.log('Deleting StockLedger...');
        await prisma.stockLedger.deleteMany();
        console.log('Deleting BarcodeStone...');
        await prisma.barcodeStone.deleteMany();
        console.log('Deleting BarcodeMaster...');
        await prisma.barcodeMaster.deleteMany();
        console.log('✅ Tables cleared.');
    } catch (e) {
        console.error('Error clearing tables:', e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
