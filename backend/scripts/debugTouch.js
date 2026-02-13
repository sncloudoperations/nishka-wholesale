const prisma = require('../utils/prismaClient');

async function listModels() {
    try {
        const models = await prisma.productModel.findMany({
            select: { name: true, touchPercent: true, touchCode: true }
        });
        console.log("Product Models:", models);
        console.log("Checking for 99.5:", models.find(m => parseFloat(m.touchPercent) === 99.5));
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

listModels();
