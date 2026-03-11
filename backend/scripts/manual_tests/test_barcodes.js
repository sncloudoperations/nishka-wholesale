const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testBarcodedStock() {
    const branchId = 3; // Or whichever branch user screenshot is from. Let's try 1

    // Group approved barcodes by productId and purity
    const barcodedAgg = await prisma.barcodeMaster.groupBy({
        by: ['productId', 'purity'],
        where: { branchId: 4, status: 'Approved' },
        _sum: { netWeight: true }
    });

    const products = await prisma.product.findMany({ select: { id: true, name: true } });
    const productMap = Object.fromEntries(products.map(p => [p.id, p.name]));

    const metalStock = barcodedAgg.map(stock => {
        const netWt = Number(stock._sum.netWeight || 0);
        const purityVal = parseFloat(stock.purity || 0);
        return {
            id: stock.productId,
            name: productMap[stock.productId] || 'Unknown Product',
            purity: stock.purity || 'Unknown',
            availableWeight: netWt.toFixed(3),
            pureWeight: (netWt * (purityVal / 100)).toFixed(3)
        };
    }).filter(m => Number(m.availableWeight) > 0);

    console.log("Barcoded Metals for Branch 1:", metalStock);
}

testBarcodedStock().finally(() => prisma.$disconnect());
