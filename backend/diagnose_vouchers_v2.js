const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Diagnostic: Voucher Branch Distribution ---');

    // Group by Branch
    const distribution = await prisma.voucher.groupBy({
        by: ['branchId'],
        _count: { id: true },
        _sum: { totalAmount: true }
    });

    console.log('Branch ID | Count | Total Sum');
    distribution.forEach(d => {
        console.log(`${d.branchId} | ${d._count.id} | ${d._sum.totalAmount}`);
    });

    console.log('\n--- Diagnostic: Journal Entry Branch Distribution ---');
    // Journal Entries also have voucher.branchId link
    const jeDistribution = await prisma.$queryRaw`
        SELECT v."branchId", COUNT(je.id) as count, SUM(je.amount) as sum
        FROM "JournalEntry" je
        JOIN "Voucher" v ON je."voucherId" = v.id
        GROUP BY v."branchId"
    `;

    console.log('Branch ID | JE Count | JE Sum');
    jeDistribution.forEach(d => {
        console.log(`${d.branchId} | ${d.count} | ${d.sum}`);
    });
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
