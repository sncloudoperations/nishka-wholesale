const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
    const p = await prisma.purchase.findMany({ select: { id: true, branchId: true } });
    console.log('Purchases:', p);
    const pi = await prisma.purchaseItem.findMany({ select: { purchaseId: true, productId: true, purity: true } });
    console.log('Purchase Items:', pi);
}
test().finally(() => prisma.$disconnect());
