const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
    const p = await prisma.product.findFirst({
        where: { name: { contains: '22k Gold Ornaments' } }
    });
    if (!p) return console.log("Product not found");
    const pId = p.id;
    console.log("Product:", p);

    const bId = 3; // Let's guess Branch 3 based on the user's earlier screenshots, or we can check all

    // Purchases
    const purchases = await prisma.purchaseItem.aggregate({
        where: { productId: pId },
        _sum: { netWeight: true, barcodedWeight: true }
    });
    console.log("Purchases for product:", purchases._sum);

    // Sales
    const sales = await prisma.saleItem.aggregate({
        where: { productId: pId },
        _sum: { quantity: true } // Need to look at default weight
    });
    console.log("Sales for product:", sales._sum);
}

test().finally(() => prisma.$disconnect());
