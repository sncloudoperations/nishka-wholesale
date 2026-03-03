const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const users = await prisma.user.findMany({
        include: { branch: true }
    });
    console.table(users.map(u => ({
        id: u.id,
        name: u.name,
        role: u.role,
        branchId: u.branchId,
        branchName: u.branch?.name
    })));
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
