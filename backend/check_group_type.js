const prisma = require('./utils/prismaClient');

async function run() {
    const group = await prisma.group.findFirst({
        where: { name: 'Duties & Taxes' }
    });
    console.log('Duties & Taxes Group:', group);
}

run().catch(console.error).finally(() => prisma.$disconnect());
