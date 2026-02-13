const prisma = require('./utils/prismaClient');

async function run() {
    const company = await prisma.companyProfile.findFirst();
    console.log(`Company State: ${company?.state || 'Not Set'}`);

    const suppliers = await prisma.supplier.findMany();
    console.table(suppliers.map(s => ({ id: s.id, name: s.name, state: s.state })));
}

run().catch(console.error).finally(() => prisma.$disconnect());
