
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting reproduction script...');

    try {
        // 1. Check Groups
        const debtors = await prisma.accountGroup.findFirst({ where: { name: 'Sundry Debtors' } });
        console.log('Sundry Debtors:', debtors ? 'FOUND' : 'NOT FOUND', debtors);

        const creditors = await prisma.accountGroup.findFirst({ where: { name: 'Sundry Creditors' } });
        console.log('Sundry Creditors:', creditors ? 'FOUND' : 'NOT FOUND', creditors);

        if (!debtors || !creditors) {
            console.error("Critical groups missing!");
            return;
        }

        // 2. Simulate logic
        const fetchLedgerMovements = async () => {
            console.time('fetchLedgerMovements');
            const debits = await prisma.$queryRawUnsafe(`
            SELECT je."debitLedgerId" as id, v."branchId", SUM(je."amount") as amount
            FROM "JournalEntry" je
            JOIN "Voucher" v ON je."voucherId" = v."id"
            WHERE je."debitLedgerId" IS NOT NULL AND v."status" = 'POSTED'
            GROUP BY je."debitLedgerId", v."branchId"
        `);
            console.log('Debits count:', debits.length);
            const credits = await prisma.$queryRawUnsafe(`
            SELECT je."creditLedgerId" as id, v."branchId", SUM(je."amount") as amount
            FROM "JournalEntry" je
            JOIN "Voucher" v ON je."voucherId" = v."id"
            WHERE je."creditLedgerId" IS NOT NULL AND v."status" = 'POSTED'
            GROUP BY je."creditLedgerId", v."branchId"
        `);
            console.log('Credits count:', credits.length);
            console.timeEnd('fetchLedgerMovements');
        };

        await fetchLedgerMovements();

        // 3. Test recursive group fetch (simplified)
        const getAllGroupIds = async (parentId) => {
            // console.log('Fetching children for', parentId);
            const children = await prisma.accountGroup.findMany({ select: { id: true }, where: { parentId } });
            let ids = [parentId];
            for (const child of children) {
                ids = [...ids, ...(await getAllGroupIds(child.id))];
            }
            return ids;
        };

        console.time('getAllGroupIds Debtors');
        const debtorIds = await getAllGroupIds(debtors.id);
        console.log('Debtor Group IDs count:', debtorIds.length);
        console.timeEnd('getAllGroupIds Debtors');

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
