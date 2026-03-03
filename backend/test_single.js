const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const productionController = require('./controllers/productionController');

async function testSingleStock() {
    // 54 = 22k Gold Ornaments, Branch 4, Purity 22K
    const stock = await productionController._testExportGetSingleItemBulkStock(prisma, 4, 'PRODUCT', 54, '22K');
    console.log("Stock from function:", stock);
}

testSingleStock().catch(console.error).finally(() => prisma.$disconnect());
