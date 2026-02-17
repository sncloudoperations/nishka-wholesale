const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const ledgers = await prisma.ledger.findMany({
        select: { id: true, name: true, group: { select: { name: true } } }
    });
    console.log('Existing Ledgers:');
    ledgers.forEach(l => console.log(`- ${l.name} (${l.group.name})`));

    const postings = await prisma.transactionPosting.findMany({
        where: { transactionType: 'PURCHASE' },
        select: { role: true, ledger: { select: { name: true } } }
    });
    console.log('\nExisting Purchase Postings:');
    postings.forEach(p => console.log(`- ${p.role} -> ${p.ledger.name}`));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
