const prisma = require('./utils/prismaClient');

async function testHistory() {
    console.log('Checking Prisma Client...');
    if (!prisma.sqlQueryLog) {
        console.error('ERROR: prisma.sqlQueryLog is undefined. Run "npx prisma generate".');
        return;
    }

    console.log('prisma.sqlQueryLog exists. Attempting to create a log entry...');
    try {
        const log = await prisma.sqlQueryLog.create({
            data: {
                query: 'SELECT 1;',
                userId: 1, // Assuming user ID 1 exists
                status: 'TEST',
                errorMessage: null
            }
        });
        console.log('Successfully created log entry:', log);

        console.log('Reading back history...');
        const history = await prisma.sqlQueryLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: { user: true }
        });
        console.log('Found history entries:', history.length);
        console.log(JSON.stringify(history, null, 2));

    } catch (error) {
        console.error('Failed to create log entry:', error);
    } finally {
        await prisma.$disconnect();
    }
}

testHistory();
