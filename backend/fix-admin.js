const prisma = require('./utils/prismaClient');

async function fixAdminPermissions() {
    console.log('--- Fixing Admin Permissions ---');
    try {
        // 1. Fetch all available modules from the Module table
        const modules = await prisma.module.findMany({
            select: { key: true }
        });

        let moduleKeys = modules.map(m => m.key);

        // 2. If table is empty, use the standard fallback
        if (moduleKeys.length === 0) {
            console.log('Module table is empty. Using default fallback keys...');
            moduleKeys = ["DASHBOARD", "MASTER", "PURCHASE", "SALES", "ACCOUNTING", "REPORTS", "USERS", "SETTINGS", "INVENTORY", "CRM", "HRMS", "OMS", "PRODUCTION", "SCHEMES"];
        }

        // 3. Update the 'admin' role users who have empty or null allowedModules
        const admins = await prisma.user.findMany({
            where: { role: 'admin' }
        });

        console.log(`Found ${admins.length} admin users.`);

        for (const admin of admins) {
            // Check if admin is missing modules (either null, empty array, or just has a few)
            // Usually, if they have less than 5 modules, they were likely affected by the bug
            const currentModules = admin.allowedModules || [];
            if (currentModules.length < 5) {
                console.log(`Updating permissions for admin: ${admin.username}...`);
                await prisma.user.update({
                    where: { id: admin.id },
                    data: { allowedModules: moduleKeys }
                });
                console.log(`✅ Success for ${admin.username}`);
            } else {
                console.log(`Admin ${admin.username} already has ${currentModules.length} modules. Skipping.`);
            }
        }

        console.log('--- Fix Completed ---');
    } catch (err) {
        console.error('❌ Error fixing admin permissions:', err.message);
    } finally {
        await prisma.$disconnect();
    }
}

fixAdminPermissions();
