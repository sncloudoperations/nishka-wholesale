const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function debug() {
    try {
        const count = await prisma.customerAdvance.count();
        console.log('Total Advances:', count);

        const lastOne = await prisma.customerAdvance.findFirst({
            orderBy: { id: 'desc' }
        });
        console.log('Last Advance:', lastOne);

        const branches = await prisma.branch.findMany({
            select: { id: true, name: true }
        });
        console.log('Branches:', branches);

        const users = await prisma.user.findMany({
            select: { id: true, username: true, branchId: true }
        });
        console.log('Users:', users);

    } catch (err) {
        console.error('Debug Error:', err);
    } finally {
        await prisma.$disconnect();
    }
}

debug();
