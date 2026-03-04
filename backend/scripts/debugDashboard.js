const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function debugDashboardPerformance() {
    const branchId = undefined; // Admin view
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const where = branchId ? { branchId } : {};

    console.time('Total Dashboard Stats');

    console.time('1. Sales Metrics');
    await prisma.sale.aggregate({ where, _sum: { totalAmount: true } });
    await prisma.sale.aggregate({ where: { ...where, saleDate: { gte: today } }, _sum: { totalAmount: true } });
    await prisma.sale.count({ where: { ...where, saleDate: { gte: today } } });
    await prisma.sale.count({ where });
    console.timeEnd('1. Sales Metrics');

    console.time('2. Inventory Metrics');
    await prisma.product.count();
    await prisma.productStock.count({ where: { ...where, quantity: { gt: 0 } } });
    await prisma.productStock.findMany({ where, orderBy: { quantity: 'asc' }, take: 5, include: { product: true } });
    console.timeEnd('2. Inventory Metrics');

    console.time('3. Customer Metrics');
    await prisma.customer.count({ where });
    const customerWhere = { ...where };
    customerWhere.sales = { some: {} };
    await prisma.customer.count({ where: customerWhere });
    console.timeEnd('3. Customer Metrics');

    console.time('4. Financial Summary');
    await prisma.payment.aggregate({ where: { ...where, type: 'receipt' }, _sum: { amount: true } });
    await prisma.expense.aggregate({ where, _sum: { amount: true } });
    await prisma.purchase.aggregate({ where, _sum: { totalAmount: true } });
    console.timeEnd('4. Financial Summary');

    console.time('5. Recent Sales');
    await prisma.sale.findMany({ where, take: 5, orderBy: { saleDate: 'desc' }, include: { customer: true, items: { include: { product: true } } } });
    console.timeEnd('5. Recent Sales');

    console.time('6. Fast Moving Products');
    const fastMovingRaw = await prisma.saleItem.groupBy({
        by: ['productId'],
        _sum: { quantity: true },
        where: { sale: where },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5
    });
    const productIds = fastMovingRaw.map(r => r.productId);
    await prisma.product.findMany({ where: { id: { in: productIds } } });
    console.timeEnd('6. Fast Moving Products');

    console.time('7. Celebrations');
    await prisma.user.findMany({ where: { employeeProfile: { isNot: null } }, include: { employeeProfile: { include: { designation: true } }, branch: true } });
    console.timeEnd('7. Celebrations');

    console.timeEnd('Total Dashboard Stats');
    await prisma.$disconnect();
}

debugDashboardPerformance();
