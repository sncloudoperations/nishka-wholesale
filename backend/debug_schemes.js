const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
    try {
        const registrations = await prisma.schemeRegistration.aggregate({
            _count: { id: true },
            _sum: { totalAmountPaid: true, totalWeightAccumulated: true }
        });
        console.log("Registrations:", registrations);

        const activeRegistrations = await prisma.schemeRegistration.count({
            where: { status: 'ACTIVE' }
        });
        console.log("Active Registrations:", activeRegistrations);

        const emiCount = await prisma.schemeEMI.count();
        console.log("EMI Count:", emiCount);

        const emiSum = await prisma.schemeEMI.aggregate({
            _sum: { amount: true }
        });
        console.log("EMI Total Amount:", emiSum);

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

test();
