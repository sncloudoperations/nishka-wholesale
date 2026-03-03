const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const vouchers = await prisma.voucher.findMany({
        where: {
            createdAt: { gte: new Date('2026-03-01T10:05:00.000Z') } // UTC for 15:35 IST
        }
    });
    console.log('Vouchers created after 15:35 IST:', JSON.stringify(vouchers, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
