const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Diagnostic: Voucher Branch Distribution ---');

    const distribution = await prisma.voucher.groupBy({
        by: ['branchId', 'voucherType'],
        _count: { id: true },
        _sum: { amount: true }
    });

    console.log('Branch ID | Type | Count | Sum');
    distribution.forEach(d => {
        console.log(`${d.branchId} | ${d.voucherType} | ${d._count.id} | ${d._sum.amount}`);
    });

    console.log('\n--- Diagnostic: Ledger Opening Balances ---');
    const opening = await prisma.ledger.findMany({
        where: { openingBalance: { gt: 0 } },
        select: { name: true, openingBalance: true }
    });
    opening.forEach(o => console.log(`${o.name}: ${o.openingBalance}`));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
