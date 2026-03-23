const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyFixWithAdmins() {
    try {
        const branchId = 3; // Calicut
        console.log(`--- Verifying fix for branch ${branchId} (Including Admins) ---`);
        
        const managementUsers = await prisma.user.findMany({
            where: {
                OR: [
                    {
                        branchId: { in: [branchId, 1] },
                        employeeProfile: {
                            department: {
                                name: {
                                    equals: 'Management',
                                    mode: 'insensitive'
                                }
                            }
                        }
                    },
                    {
                        role: 'admin'
                    }
                ]
            },
            select: { 
                id: true, 
                name: true, 
                branchId: true,
                role: true,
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

        console.log(`Found ${managementUsers.length} potential approvers:`);
        console.table(managementUsers.map(u => ({
            id: u.id,
            name: u.name,
            branchId: u.branchId,
            role: u.role,
            dept: u.employeeProfile?.department?.name || 'N/A'
        })));

        const systemAdmin = managementUsers.find(u => u.name === 'System Admin');
        if (systemAdmin) {
            console.log('SUCCESS: System Admin is now correctly found as an approver.');
        } else {
            console.log('FAILURE: System Admin still missing.');
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

verifyFixWithAdmins();
