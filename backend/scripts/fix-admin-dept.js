const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixSystemAdmin() {
    try {
        console.log('--- Fixing System Admin (ID 1) Department ---');
        
        // 1. Check if profile exists
        const profile = await prisma.employeeProfile.findFirst({
            where: { userId: 1 }
        });

        if (profile) {
            console.log('Profile exists, updating department...');
            await prisma.employeeProfile.update({
                where: { id: profile.id },
                data: { departmentId: 2 } // Management
            });
        } else {
            console.log('Profile does not exist, creating new profile...');
            await prisma.employeeProfile.create({
                data: {
                    userId: 1,
                    employeeCode: 'ADMIN001',
                    departmentId: 2, // Management
                    joiningDate: new Date(),
                    basicSalary: "0",
                    labourRule: "ADMIN",
                    nationalId: "ADMIN",
                    bankName: "ADMIN",
                    accountNumber: "ADMIN",
                    ifscCode: "ADMIN",
                    branchName: "HEAD OFFICE"
                }
            });
        }

        console.log('SUCCESS: System Admin (ID 1) is now in the Management department.');

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

fixSystemAdmin();
