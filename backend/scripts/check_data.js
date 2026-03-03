const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const categories = await prisma.category.findMany();
    console.log('--- Categories ---');
    console.log(JSON.stringify(categories, null, 2));

    const sale = await prisma.sale.findFirst({
        where: { status: 'COMPLETED' },
        include: { items: { include: { product: true } } },
        orderBy: { createdAt: 'desc' }
    });
    console.log('\n--- Sample Sale ---');
    if (sale) {
        console.log(JSON.stringify(sale, null, 2));
    } else {
        console.log('No completed sales found.');
    }
}

main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
