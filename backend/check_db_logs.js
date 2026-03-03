const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkLogs() {
    try {
        const count = await prisma.biometricLog.count();
        console.log('Total logs in BiometricLog table:', count);

        if (count > 0) {
            const sample = await prisma.biometricLog.findFirst();
            console.log('Sample Log:', JSON.stringify(sample, null, 2));
        }
    } catch (err) {
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

checkLogs();
