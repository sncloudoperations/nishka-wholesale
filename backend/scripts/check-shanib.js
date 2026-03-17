const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkShanibProfile() {
    try {
        console.log('--- Checking Shanib Employee Profile ---');
        const profile = await prisma.employeeProfile.findFirst({
            where: { userId: 3 },
            include: { department: true }
        });
        console.log(JSON.stringify(profile, null, 2));

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

checkShanibProfile();
