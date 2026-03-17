const prisma = require('./utils/prismaClient');
async function test() {
    try {
        console.log('Testing ProductModel query...');
        const products = await prisma.productModel.findMany({
            include: { branch: true },
            take: 1
        });
        if (products.length > 0) {
            console.log('SUCCESS: ProductModel found. imageUrl2:', products[0].imageUrl2);
        } else {
            console.log('SUCCESS: ProductModel query ran (no data found).');
        }

        console.log('Testing Branch query...');
        const branch = await prisma.branch.findFirst();
        if (branch) {
            console.log('SUCCESS: Branch found. oldAutoCalculation:', branch.oldAutoCalculation);
        } else {
            console.log('SUCCESS: Branch query ran (no branches found).');
        }
    } catch (e) {
        console.error('ERROR:', e);
    } finally {
        await prisma.$disconnect();
    }
}
test();
