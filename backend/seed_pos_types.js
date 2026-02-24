const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const types = [
        { name: 'Sales', linkedType: 'Sales' },
        { name: 'Sales Return', linkedType: 'SalesReturn' },
        { name: 'Old Gold', linkedType: 'OldGold' }
    ];

    for (const type of types) {
        const existing = await prisma.transactionType.findUnique({
            where: { name: type.name }
        });

        if (!existing) {
            await prisma.transactionType.create({
                data: type
            });
            console.log(`Created Transaction Type: ${type.name}`);
        } else {
            console.log(`Transaction Type already exists: ${type.name}`);
        }
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
