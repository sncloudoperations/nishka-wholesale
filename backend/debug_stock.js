
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
    try {
        console.log("Checking ProductStock...");
        const stock = await prisma.productStock.findMany();
        console.log(`ProductStock Count: ${stock.length}`);
        console.log(JSON.stringify(stock.slice(0, 5), null, 2));

        console.log("\nChecking BarcodeMaster (Approved)...");
        const barcodes = await prisma.barcodeMaster.findMany({ where: { status: 'Approved' } });
        console.log(`Approved Barcodes: ${barcodes.length}`);
        console.log(JSON.stringify(barcodes.slice(0, 5), null, 2));

        console.log("\nChecking Purchases...");
        const purchases = await prisma.purchase.findMany({ include: { items: true } });
        console.log(`Purchases Count: ${purchases.length}`);
        if (purchases.length > 0) {
            console.log("Sample Purchase Items:", JSON.stringify(purchases[0].items.slice(0, 2), null, 2));
        }

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkData();
