const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function updateAdmin() {
    try {
        const admin = await prisma.user.findUnique({
            where: { username: 'admin' }
        });

        if (!admin) {
            console.log('Admin user not found');
            return;
        }

        const allModules = ["DASHBOARD", "MASTER", "PURCHASE", "SALES", "ACCOUNTING", "REPORTS", "USERS", "SETTINGS", "INVENTORY", "CRM", "HRMS", "OMS", "PRODUCTION", "SCHEMES"];

        // Merge existing with all just in case
        const updatedModules = Array.from(new Set([...(admin.allowedModules || []), ...allModules]));

        await prisma.user.update({
            where: { id: admin.id },
            data: { allowedModules: updatedModules }
        });

        console.log('Admin permissions updated successfully');
        console.log('New modules:', updatedModules);
    } catch (error) {
        console.error('Error updating admin:', error);
    } finally {
        await prisma.$disconnect();
    }
}

updateAdmin();
