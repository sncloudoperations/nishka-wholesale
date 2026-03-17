const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkManagementUsers() {
    try {
        console.log('--- Auditing Management Users ---');
        const users = await prisma.user.findMany({
            where: {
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
                username: true,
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

        if (users.length === 0) {
            console.log('No users found in the "Management" department.');
            
            // Try searching for all departments to see names
            const depts = await prisma.department.findMany();
            console.log('Available Departments:', depts.map(d => d.name));
        } else {
            console.table(users.map(u => ({
                id: u.id,
                name: u.name,
                branchId: u.branchId,
                role: u.role,
                dept: u.employeeProfile?.department?.name
            })));
        }

        const branches = await prisma.branch.findMany({ select: { id: true, name: true } });
        console.log('Available Branches:', branches);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

checkManagementUsers();
