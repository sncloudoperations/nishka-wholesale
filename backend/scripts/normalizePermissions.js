const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function normalizePermissions() {
    try {
        console.log('Starting permission normalization...');
        const users = await prisma.user.findMany();

        let updatedCount = 0;
        for (const user of users) {
            if (user.allowedModules && Array.isArray(user.allowedModules)) {
                const normalizedModules = user.allowedModules.map(m => m.toUpperCase());

                // Check if anything actually changed
                const isDifferent = JSON.stringify(normalizedModules) !== JSON.stringify(user.allowedModules);

                if (isDifferent) {
                    await prisma.user.update({
                        where: { id: user.id },
                        data: { allowedModules: normalizedModules }
                    });
                    console.log(`Updated permissions for user: ${user.username}`);
                    updatedCount++;
                }
            }
        }

        console.log(`Normalization complete. ${updatedCount} users updated.`);
    } catch (error) {
        console.error('Normalization failed:', error);
    } finally {
        await prisma.$disconnect();
    }
}

normalizePermissions();
