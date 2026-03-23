const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const user = await prisma.user.findUnique({ where: { id: 1 } });
    console.log('User ID 1:', user ? 'EXISTS' : 'NOT FOUND');
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
