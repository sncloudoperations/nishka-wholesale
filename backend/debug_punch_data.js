const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function debugData() {
    try {
        const uniqueMachineIds = await prisma.biometricLog.groupBy({
            by: ['machineId'],
            _count: { _all: true }
        });
        console.log('Unique Machine IDs in Logs:', JSON.stringify(uniqueMachineIds, null, 2));

        const employees = await prisma.employeeProfile.findMany({
            where: {
                employeeCode: { in: ['1', '10000', '10006', '10001'] }
            },
            select: {
                employeeCode: true,
                userId: true,
                user: { select: { name: true } }
            }
        });
        console.log('Relevant Employee Profiles:', JSON.stringify(employees, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

debugData();
