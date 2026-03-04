const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const statuses = await prisma.lead.groupBy({
        by: ['status'],
        _count: { id: true }
    });
    console.log('Lead Statuses:', JSON.stringify(statuses, null, 2));

    const responses = await prisma.lead.groupBy({
        by: ['response'],
        _count: { id: true }
    });
    console.log('Lead Responses:', JSON.stringify(responses, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
