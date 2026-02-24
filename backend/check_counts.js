const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
    try {
        const counts = {
            customers: await prisma.customer.count(),
            products: await prisma.product.count(),
            productStocks: await prisma.productStock.count(),
            saleItems: await prisma.saleItem.count(),
            users: await prisma.user.count(),
            branches: await prisma.branch.count()
        };
        console.log('Record Counts:', counts);
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await prisma.$disconnect();
    }
}

check();
