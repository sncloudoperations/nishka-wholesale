const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const sequences = await prisma.voucherSequence.findMany({
        where: { prefix: 'PUR' }
    });
    console.log('Sequences with prefix PUR:', JSON.stringify(sequences, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
