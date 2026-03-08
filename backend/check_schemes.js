const { PrismaClient } = require('./generated/client_v2');
const prisma = new PrismaClient();

async function checkSchemes() {
    try {
        const schemes = await prisma.schemeMaster.findMany();
        console.log(JSON.stringify(schemes, null, 2));
    } catch (error) {
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

checkSchemes();
