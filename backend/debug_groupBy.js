const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
    const branchId = 1;
    const p = await prisma.purchaseItem.groupBy({
        by: ['productId', 'purity'],
        where: { purchase: { branchId } },
        _sum: { netWeight: true }
    });
    console.log('GroupBy B1:', p.length);
    const p2 = await prisma.purchaseItem.groupBy({
        by: ['productId', 'purity'],
        where: { purchase: { branchId: 2 } },
        _sum: { netWeight: true }
    });
    console.log('GroupBy B2:', p2.length);
}
test().finally(() => prisma.$disconnect());
