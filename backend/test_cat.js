const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
    try {
        const pItems = await prisma.purchaseItem.findMany({
            take: 5,
            orderBy: { id: 'desc' },
            include: { purchase: true }
        });
        console.log("Recent Purchases:");
        pItems.forEach(i => {
            console.log(`Purchase ID: ${i.purchase.id}, Status: ${i.purchase.status}, Item Wt: ${i.netWeight}, Prod ID: ${i.productId}, Branch: ${i.purchase.branchId}, Date: ${i.purchase.purchaseDate}`);
        });

        const products = await prisma.product.findMany({
            take: 5,
            select: { id: true, categoryId: true, netWeight: true }
        });
        console.log("\nProducts:");
        console.log(products);

    } catch (err) {
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

test();
