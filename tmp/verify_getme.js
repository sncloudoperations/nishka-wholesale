const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testGetMe() {
    try {
        const user = await prisma.user.findFirst({
            where: { username: 'admin' },
            include: {
                biometricLogs: {
                    take: 10,
                    orderBy: { timestamp: 'desc' },
                    include: {
                        machine: {
                            select: { name: true }
                        }
                    }
                }
            }
        });

        console.log('User Biometric Logs Found:', user.biometricLogs.length);
        if (user.biometricLogs.length > 0) {
            console.log('Sample Log:', JSON.stringify(user.biometricLogs[0], null, 2));
        } else {
            console.log('No biometric logs found for admin. This is expected if no punches were made yet.');
        }
    } catch (error) {
        console.error('Verification failed:', error);
    } finally {
        await prisma.$disconnect();
    }
}

testGetMe();
