const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkPurityTotals() {
    const receipts = await prisma.productionReceiptItem.groupBy({
        by: ['purity'],
        where: { productId: 54, receipt: { branchId: 4, status: { not: 'CANCELLED' } } },
        _sum: { weight: true }
    });

    const issues = await prisma.productionIssueItem.groupBy({
        by: ['purity'],
        where: { productId: 54, issue: { branchId: 4, status: { not: 'CANCELLED' } } },
        _sum: { weight: true }
    });

    console.log("Receipts:", receipts);
    console.log("Issues:", issues);
}

checkPurityTotals().finally(() => prisma.$disconnect());
