const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seedLogs() {
    try {
        const machine = await prisma.biometricMachine.findFirst();
        const user = await prisma.user.findFirst({ where: { role: 'admin' } });

        if (!machine || !user) {
            console.error('No machine or admin user found to seed logs');
            return;
        }

        const logs = [];
        const now = new Date();

        for (let i = 0; i < 6; i++) {
            const logDate = new Date(now);
            logDate.setMinutes(now.getMinutes() - (i * 30));

            logs.push({
                biometricId: machine.id,
                userId: i === 5 ? null : user.id, // The 6th log will be unmapped
                machineId: i === 5 ? '99999' : '10001',
                timestamp: logDate,
                status: i % 2 === 0 ? 'CHECK_IN' : 'CHECK_OUT',
                synced: true
            });
        }

        await prisma.biometricLog.createMany({ data: logs });
        console.log(`Seeded ${logs.length} dummy logs`);
    } catch (err) {
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

seedLogs();
