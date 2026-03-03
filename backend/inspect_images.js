
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkImages() {
    try {
        console.log("Checking Non-Barcode Stock Images...");
        const nonBarcodeStock = await prisma.barcodeMaster.findMany({
            where: {
                product: {
                    hasBarcode: false
                }
            },
            include: {
                product: {
                    include: {
                        productModels: true
                    }
                }
            }
        });

        console.log("Total entries:", nonBarcodeStock.length);
        nonBarcodeStock.forEach(s => {
            console.log(`Product: ${s.product?.name}`);
            console.log(`- Product Image URL: ${s.product?.imageUrl}`);
            console.log(`- Model Image URL: ${s.product?.productModels?.[0]?.imageUrl}`);
        });

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkImages();
