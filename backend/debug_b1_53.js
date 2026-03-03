const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
    const p = await prisma.purchaseItem.groupBy({
        by: ['productId', 'purity'],
        where: { purchase: { branchId: 1 } },
        _sum: { netWeight: true }
    });
    console.log('B1 GroupBy has 53?', p.some(x => x.productId === 53));

    const purchaseQuery = await prisma.purchaseItem.findMany({
        where: { purchase: { branchId: 1 }, productId: 53 }
    });
    console.log('B1 direct findMany for 53:', purchaseQuery.length);
}
test().finally(() => prisma.$disconnect());
