

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkRepairs() {
    try {
        console.log('--- Checking CustomerRepair Table ---');
        const count = await prisma.customerRepair.count();
        console.log('Count:', count);
        
        const repairs = await prisma.customerRepair.findMany({
            take: 1,
            include: {
                customer: { select: { name: true, phone: true } },
                branch: { select: { name: true } },
                _count: { select: { items: true } }
            }
        });
        console.log('Sample Repair:', JSON.stringify(repairs, null, 2));
        console.log('--- Success ---');
    } catch (error) {
        console.error('--- Failure ---');
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

checkRepairs();
