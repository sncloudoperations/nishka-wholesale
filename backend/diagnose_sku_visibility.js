const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Diagnostic: SKU/Barcode Visibility ---');

    console.log('1. Checking Categories...');
    const uncategorizedProducts = await prisma.product.count({
        where: { categoryId: null }
    });
    console.log(`Products without Category: ${uncategorizedProducts}`);

    const categories = await prisma.category.findMany();
    console.log(`Total Categories: ${categories.length}`);
    if (categories.length > 0) {
        console.log(`Sample Category: ${categories[0].name} (ID: ${categories[0].id})`);
    }

    console.log('\n2. Checking Barcodes (SKUs)...');
    const totalBarcodes = await prisma.barcodeMaster.count();
    console.log(`Total Barcodes in System: ${totalBarcodes}`);

    if (totalBarcodes > 0) {
        const sampleBarcodes = await prisma.barcodeMaster.findMany({
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: { product: true }
        });

        console.log('\nLast 5 Barcodes:');
        sampleBarcodes.forEach(b => {
            console.log(`- [${b.barcodeNo}] Product: ${b.product?.name}, BranchId: ${b.branchId}, CreatedAt: ${b.createdAt}, Status: ${b.status}`);
            console.log(`  CatID: ${b.product?.categoryId} (Product has category?)`);
        });

        // Check for specific potential filter fails
        const nullBranch = await prisma.barcodeMaster.count({ where: { branchId: null } });
        console.log(`\nBarcodes with NULL BranchId: ${nullBranch}`);

        const oldDate = new Date();
        oldDate.setDate(oldDate.getDate() - 30);
        const olderThan30Days = await prisma.barcodeMaster.count({
            where: { createdAt: { lt: oldDate } }
        });
        console.log(`Barcodes older than 30 days: ${olderThan30Days}`);
    } else {
        console.log('WARNING: No Barcodes found. "Stock Balance" might be showing Non-Barcoded Stock (Inventory only).');
    }

    console.log('\n3. Checking Inventory (ProductStock)...');
    const stocks = await prisma.productStock.findMany({
        where: { quantity: { gt: 0 } },
        take: 5
    });
    console.log(`Found ${stocks.length} active stock entries (sample).`);
    stocks.forEach(s => {
        console.log(`- ProductID: ${s.productId}, BranchID: ${s.branchId}, Qty: ${s.quantity}`);
    });
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
