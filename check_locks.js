const { PrismaClient } = require('./backend/generated/client_v3');
const prisma = new PrismaClient();

async function main() {
    try {
        console.log('Checking for active transactions and locks...');
        const activity = await prisma.$queryRawUnsafe(`
            SELECT pid, query, state, wait_event_type, wait_event, query_start
            FROM pg_stat_activity 
            WHERE state != 'idle' AND pid != pg_backend_pid();
        `);
        console.log('--- Active Activity ---');
        console.table(activity);

        const locks = await prisma.$queryRawUnsafe(`
            SELECT
                blocked_locks.pid     AS blocked_pid,
                blocked_activity.query  AS blocked_query,
                blocking_locks.pid     AS blocking_pid,
                blocking_activity.query AS blocking_query,
                blocked_locks.mode     AS blocked_mode,
                blocking_locks.mode    AS blocking_mode
            FROM pg_catalog.pg_locks         blocked_locks
            JOIN pg_catalog.pg_stat_activity blocked_activity  ON blocked_locks.pid = blocked_activity.pid
            JOIN pg_catalog.pg_locks         blocking_locks 
                ON blocking_locks.locktype = blocked_locks.locktype
                AND blocking_locks.DATABASE IS NOT DISTINCT FROM blocked_locks.DATABASE
                AND blocking_locks.relation IS NOT DISTINCT FROM blocked_locks.relation
                AND blocking_locks.page IS NOT DISTINCT FROM blocked_locks.page
                AND blocking_locks.tuple IS NOT DISTINCT FROM blocked_locks.tuple
                AND blocking_locks.virtualxid IS NOT DISTINCT FROM blocked_locks.virtualxid
                AND blocking_locks.transactionid IS NOT DISTINCT FROM blocked_locks.transactionid
                AND blocking_locks.classid IS NOT DISTINCT FROM blocked_locks.classid
                AND blocking_locks.objid IS NOT DISTINCT FROM blocked_locks.objid
                AND blocking_locks.objsubid IS NOT DISTINCT FROM blocked_locks.objsubid
                AND blocking_locks.pid != blocked_locks.pid
            JOIN pg_catalog.pg_stat_activity blocking_activity ON blocking_locks.pid = blocking_activity.pid
            WHERE NOT blocked_locks.granted;
        `);
        console.log('--- Locks/Blocking ---');
        console.table(locks);

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
