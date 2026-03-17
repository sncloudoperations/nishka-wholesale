const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyFinalFix() {
    try {
        const branchId = 3; // Calicut
        console.log(`--- Verifying FINAL fix for branch ${branchId} (Strict Department Check) ---`);
        
        const managementUsers = await prisma.user.findMany({
            where: {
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

        const systemAdmin = managementUsers.find(u => u.name === 'System Admin');
        if (systemAdmin) {
            console.log('SUCCESS: System Admin is now correctly found as an approver within the "Management" department.');
        } else {
            console.log('FAILURE: System Admin still missing.');
        }

        // Also check ID inclusion in generateRedemptionOtp logic simulation
        const specificRecipient = await prisma.user.findUnique({
             where: { id: 1 },
             include: { employeeProfile: { include: { department: true } } }
        });

        const isManagement = specificRecipient?.employeeProfile?.department?.name?.toLowerCase() === 'management';
        console.log(`Specific Recipient (ID 1) status: ${isManagement ? 'MANAGEMENT' : 'NOT MANAGEMENT'}`);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

verifyFinalFix();
