const prisma = require('./utils/prismaClient');

async function debugSkuSearch() {
    try {
        const startDate = new Date();
        startDate.setDate(1); // 1st of current month
        startDate.setHours(0, 0, 0, 0);

        const endDate = new Date();
        endDate.setHours(23, 59, 59, 999);

        console.log(`Searching from ${startDate.toISOString()} to ${endDate.toISOString()}`);

        const where = {
            createdAt: {
                gte: startDate,
                lte: endDate
            }
        };

        // Simulate Branch Filter (assuming Branch 1)
        const branchId = 1;
        where.OR = [
            { branchId: branchId },
            { purchase: { branchId: branchId } }
        ];

        console.log("Where Clause:", JSON.stringify(where, null, 2));

        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            include: {
                product: true
            },
            take: 10
        });

        console.log(`Found ${barcodes.length} barcodes.`);
        barcodes.forEach(b => {
            console.log(`- ${b.barcodeNo} (ID: ${b.id}, Branch: ${b.branchId}, PurchaseID: ${b.purchaseId}, Created: ${b.createdAt})`);
        });

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

debugSkuSearch();
