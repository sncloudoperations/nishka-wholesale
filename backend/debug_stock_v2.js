
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
    try {
        console.log("Checking Branches...");
        const branches = await prisma.branch.findMany();
        console.log(JSON.stringify(branches, null, 2));

        console.log("\nChecking Product 1...");
        const product = await prisma.product.findUnique({
            where: { id: 1 },
            include: { category: true }
        });
        console.log(JSON.stringify(product, null, 2));

        console.log("\nChecking Purchase 6...");
        const purchase = await prisma.purchase.findUnique({
            where: { id: 6 },
            include: { items: true }
        });
        console.log(JSON.stringify(purchase, null, 2));

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkData();
