const prisma = require('./utils/prismaClient');

async function checkRecentBarcodes() {
    try {
        const barcodes = await prisma.barcodeMaster.findMany({
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: {
                product: true
            }
        });

        console.log("Recent Barcodes:");
        barcodes.forEach(b => {
            console.log(`ID: ${b.id}, Barcode: ${b.barcodeNo}, Status: ${b.status}, DesignID: ${b.designId}, DesignCode: ${b.designCode}, Created: ${b.createdAt}, Branch: ${b.branchId}`);
        });

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkRecentBarcodes();
