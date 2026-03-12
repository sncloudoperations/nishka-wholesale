const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkPostings() {
    try {
        console.log('--- Current Transaction Postings ---');
        const postings = await prisma.transactionPosting.findMany({
            include: {
                ledger: { select: { name: true } },
                category: { select: { name: true } }
            }
        });

        console.table(postings.map(p => ({
            ID: p.id,
            Type: p.transactionType,
            Role: p.role,
            Ledger: p.ledger?.name,
            Category: p.category?.name || 'GLOBAL',
            Side: p.side
        })));

        console.log('\n--- Categories ---');
        const categories = await prisma.category.findMany({
            select: { id: true, name: true }
        });
        console.table(categories);

    } catch (error) {
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

checkPostings();
