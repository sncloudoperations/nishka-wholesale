const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const latestSales = await prisma.sale.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            invoiceNumber: true,
            status: true,
            branchId: true,
            salesmanId: true,
            totalAmount: true,
            createdAt: true
        }
    });

    console.log('--- Latest Sales ---');
    console.table(latestSales);

    const draftOrApproved = await prisma.sale.findMany({
        where: {
            status: { in: ['DRAFT', 'APPROVED', 'draft', 'approved'] }
        },
        select: {
            id: true,
            invoiceNumber: true,
            status: true,
            branchId: true,
            salesmanId: true
        }
    });

    console.log('--- Draft or Approved Sales ---');
    console.table(draftOrApproved);
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
