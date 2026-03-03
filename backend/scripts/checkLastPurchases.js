const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const purchases = await prisma.purchase.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { branch: true }
    });

    console.log('Last 10 Purchases:');
    purchases.forEach(p => {
        console.log(`ID: ${p.id}, Inv: ${p.invoiceNumber}, Branch: ${p.branch.name} (ID: ${p.branchId}), Total: ${p.totalAmount}, Created: ${p.createdAt}`);
    });
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
