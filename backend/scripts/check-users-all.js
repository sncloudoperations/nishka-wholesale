const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAllUsers() {
    try {
        console.log('--- Auditing All Users ---');
        const users = await prisma.user.findMany({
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

        console.table(users.map(u => ({
            id: u.id,
            name: u.name,
            username: u.username,
            branchId: u.branchId,
            role: u.role,
            dept: u.employeeProfile?.department?.name || 'N/A'
        })));

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

checkAllUsers();
