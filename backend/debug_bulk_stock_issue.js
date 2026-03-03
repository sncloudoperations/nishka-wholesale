const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
    const p1 = await prisma.purchaseItem.findMany({ where: { productId: 53 }, include: { purchase: true } });
    console.log('Purchases of 53:', p1.map(p => p.purchase.branchId));
}
test().finally(() => prisma.$disconnect());
