const prisma = require('./utils/prismaClient');

async function checkStockStatus() {
    try {
        console.log("Checking Purchase Items...");
        const purchaseItems = await prisma.purchaseItem.findMany({
            where: { quantity: { gt: 0 } },
            take: 10
        });
        console.log(`Found ${purchaseItems.length} purchase items.`);
        purchaseItems.forEach(p => {
            console.log(`- ID: ${p.id}, ProductID: ${p.productId}, Qty: ${p.quantity}, BarcodedQty: ${p.barcodedQty}`);
        });

        console.log("\nChecking Product Stock...");
        const productStocks = await prisma.productStock.findMany({
            take: 10
        });
        console.log(`Found ${productStocks.length} stock entries.`);
        productStocks.forEach(s => {
            console.log(`- ProductID: ${s.productId}, Branch: ${s.branchId}, Qty: ${s.quantity}`);
        });

        console.log("\nChecking Barcode Master...");
        const barcodeCount = await prisma.barcodeMaster.count();
        console.log(`Total Barcodes: ${barcodeCount}`);

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkStockStatus();
