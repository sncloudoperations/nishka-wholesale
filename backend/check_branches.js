const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const users = await prisma.user.findMany({
        select: {
            id: true,
            username: true,
            role: true,
            branchId: true
        }
    });
    console.log('--- USERS ---');
    console.log(JSON.stringify(users, null, 2));

    const branches = await prisma.branch.findMany({
        select: {
            id: true,
            name: true
        }
    });
    console.log('--- BRANCHES ---');
    console.log(JSON.stringify(branches, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
