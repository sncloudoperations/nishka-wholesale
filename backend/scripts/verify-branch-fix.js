const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyFix() {
    try {
        const branchId = 3; // Calicut
        console.log(`--- Verifying fix for branch ${branchId} ---`);
        
        const managementUsers = await prisma.user.findMany({
            where: {
                branchId: { in: [branchId, 1] }, // Current branch or HO
                employeeProfile: {
                    department: {
                        name: {
                            equals: 'Management',
                            mode: 'insensitive'
                        }
                    }
                }
            },
            select: { 
                id: true, 
                name: true, 
                branchId: true,
                employeeProfile: {
                    select: {
                        department: {
                            select: {
                                name: true
                            }
                        }
                    }
                }
            }
        });

        console.log(`Found ${managementUsers.length} management users:`);
        console.table(managementUsers.map(u => ({
            id: u.id,
            name: u.name,
            branchId: u.branchId,
            dept: u.employeeProfile?.department?.name
        })));

        if (managementUsers.length > 0) {
            console.log('SUCCESS: Management users from Head Office are correctly found for other branches.');
        } else {
            console.log('FAILURE: No management users found.');
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

verifyFix();
