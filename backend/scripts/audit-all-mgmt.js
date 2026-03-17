const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function auditAllManagement() {
    try {
        console.log('--- Comprehensive Management User Audit ---');
        
        const mgmtUsers = await prisma.user.findMany({
            where: {
                employeeProfile: {
                    department: {
                        name: 'Management'
                    }
                }
            },
            include: {
                employeeProfile: {
                    include: {
                        department: true
                    }
                }
            }
        });

        console.log(`Found ${mgmtUsers.length} total management users.`);
        
        mgmtUsers.forEach(u => {
            console.log(`User ID: ${u.id}, Name: ${u.name || u.username}, Role: ${u.role}, Branch ID: ${u.branchId}, Dept: ${u.employeeProfile?.department?.name}`);
        });

        const branches = await prisma.branch.findMany();
        console.log('\n--- Branches ---');
        branches.forEach(b => {
            console.log(`Branch ID: ${b.id}, Name: ${b.branchName}`);
        });

    } catch (error) {
        console.error('Audit failed:', error);
    } finally {
        await prisma.$disconnect();
    }
}

auditAllManagement();
