const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Inspecting Legacy GST Ledgers ---');

    // List of potential legacy ledger names based on user feedback/screenshot
    // "Input CGST Account", "Output GST Account"
    const legacyPatterns = ['%GST Account%', '%CGST Account%', '%SGST Account%', '%IGST Account%'];

    // Find all ledgers matching these patterns
    const ledgers = await prisma.ledger.findMany({
        where: {
            OR: [
                { name: { contains: 'GST Account' } },
                { name: { contains: 'CGST Account' } }, // Extra check
                { name: { contains: 'SGST Account' } },
                { name: { contains: 'IGST Account' } }
            ]
        },
        include: {
            _count: {
                select: {
                    debitEntries: true,
                    creditEntries: true
                }
            }
        }
    });

    console.log(`Found ${ledgers.length} potential legacy ledgers:`);

    for (const l of ledgers) {
        const totalEntries = (l._count.debitEntries || 0) + (l._count.creditEntries || 0);
        console.log(`- ID: ${l.id} | Name: "${l.name}" | Group: ${l.groupId} | Entries: ${totalEntries} (Dr:${l._count.debitEntries}, Cr:${l._count.creditEntries}) | System: ${l.isSystem}`);
    }

    console.log('--- Inspection Complete ---');
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
