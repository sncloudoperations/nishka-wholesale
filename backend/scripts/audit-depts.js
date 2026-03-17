const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function auditDepartments() {
    try {
        console.log('--- Auditing Departments ---');
        const departments = await prisma.department.findMany();
        console.table(departments);

        console.log('\n--- Checking System Admin Employee Profile ---');
        const systemAdminProfile = await prisma.employeeProfile.findFirst({
            where: { userId: 1 },
            include: { department: true }
        });
        console.log(JSON.stringify(systemAdminProfile, null, 2));

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

auditDepartments();
