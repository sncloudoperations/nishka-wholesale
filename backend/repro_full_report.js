
const prisma = require('./utils/prismaClient'); // Use internal client to ensure same config

async function main() {
    console.log('Starting full reproduction script...');
    const groupName = process.argv[2] || 'Sundry Debtors';
    console.log(`Testing report for group: "${groupName}"`);

    try {
        console.time('Total Time');

        // 1. Find Root Group
        const rootGroup = await prisma.accountGroup.findFirst({
            where: { name: groupName }
        });

        if (!rootGroup) {
            console.error('Group not found');
            return;
        }
        console.log('Root Group:', rootGroup.id, rootGroup.name);

        // 2. Fetch All Descendant Groups and Ledgers
        const getAllGroupIds = async (parentId) => {
            const children = await prisma.accountGroup.findMany({ select: { id: true }, where: { parentId } });
            let ids = [parentId];
            for (const child of children) {
                ids = [...ids, ...(await getAllGroupIds(child.id))];
            }
            return ids;
        };

        console.time('getAllGroupIds');
        const relevantGroupIds = await getAllGroupIds(rootGroup.id);
        console.timeEnd('getAllGroupIds');
        console.log('Relevant Group IDs count:', relevantGroupIds.length);

        console.time('fetchGroups');
        const groups = await prisma.accountGroup.findMany({
            where: { id: { in: relevantGroupIds } },
            include: { ledgers: true },
            orderBy: { name: 'asc' }
        });
        console.timeEnd('fetchGroups');
        console.log('Groups fetched:', groups.length);

        // 3. Fetch Movements
        const fetchLedgerMovements = async (startDate, endDate) => {
            // Mocking the logic from controller
            const startExpr = startDate ? `AND v."date" >= '${startDate.toISOString()}'` : '';
            const endExpr = endDate ? `AND v."date" <= '${endDate.toISOString()}'` : '';

            const debits = await prisma.$queryRawUnsafe(`
        SELECT je."debitLedgerId" as id, v."branchId", SUM(je."amount") as amount
        FROM "JournalEntry" je
        JOIN "Voucher" v ON je."voucherId" = v."id"
        WHERE je."debitLedgerId" IS NOT NULL AND v."status" = 'POSTED' ${startExpr} ${endExpr}
        GROUP BY je."debitLedgerId", v."branchId"
      `);

            const credits = await prisma.$queryRawUnsafe(`
        SELECT je."creditLedgerId" as id, v."branchId", SUM(je."amount") as amount
        FROM "JournalEntry" je
        JOIN "Voucher" v ON je."voucherId" = v."id"
        WHERE je."creditLedgerId" IS NOT NULL AND v."status" = 'POSTED' ${startExpr} ${endExpr}
        GROUP BY je."creditLedgerId", v."branchId"
      `);

            return { debits, credits };
        };

        console.time('fetchLedgerMovements');
        const { debits, credits } = await fetchLedgerMovements(null, new Date());
        console.timeEnd('fetchLedgerMovements');
        console.log('Debits rows:', debits.length);
        console.log('Credits rows:', credits.length);

        // 4. Process Ledgers (Simulate loop)
        console.time('Process Ledgers');
        const ledgerBalances = {};
        const allLedgers = groups.flatMap(g => g.ledgers);
        console.log('Total Ledgers to process:', allLedgers.length);

        // Simple processing simulation
        for (const ledger of allLedgers) {
            // Just checking if we crash here
            ledgerBalances[ledger.id] = { id: ledger.id, name: ledger.name, closing: 0 };
        }
        console.timeEnd('Process Ledgers');

        console.timeEnd('Total Time');
        console.log('Success!');

    } catch (e) {
        console.error('ERROR:', e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
