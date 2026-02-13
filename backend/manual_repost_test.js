const prisma = require('./utils/prismaClient');
const FinanceCorrectionService = require('./services/FinanceCorrectionService');

async function run() {
    const supplierId = 1;
    console.log(`Running manual repost for Supplier ${supplierId} with State 'Kerala'...`);

    await FinanceCorrectionService.repostSupplierPurchases(supplierId, 'Kerala');

    console.log('Finished.');
}

run().catch(console.error).finally(() => prisma.$disconnect());
