const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const notificationController = require('./controllers/notificationController');

async function debugNotifications() {
    console.log('--- Debugging Notifications ---');

    // 1. Check for HEAD_OFFICE branches
    const hoBranches = await prisma.branch.findMany({
        where: { type: 'HEAD_OFFICE' }
    });
    console.log(`Found ${hoBranches.length} HEAD_OFFICE branches:`, hoBranches.map(b => `${b.name} (${b.id})`));

    if (hoBranches.length === 0) {
        console.error('ERROR: No HEAD_OFFICE branches found. Notification logic depends on this.');
        return;
    }

    // 2. Check for Users in those branches
    const hoUsers = await prisma.user.findMany({
        where: {
            branch: {
                type: 'HEAD_OFFICE'
            }
        },
        include: { branch: true }
    });
    console.log(`Found ${hoUsers.length} Users in HEAD_OFFICE branches:`, hoUsers.map(u => `${u.username} (ID: ${u.id}, Branch: ${u.branch.name})`));

    if (hoUsers.length === 0) {
        console.error('ERROR: No users found in HEAD_OFFICE branches. Notifications have no recipients.');
        return;
    }

    // 3. Try to create a test notification for the first user
    const testUser = hoUsers[0];
    console.log(`Attempting to create notification for user: ${testUser.username} (ID: ${testUser.id})`);

    try {
        // We can't easily test socket.io here without a running server context, 
        // but we can test the database insertion part of the controller if we mock req/res or just call the utility if exposed.
        // I noticed I exported `createNotification` in notificationController.js.

        const newNotif = await notificationController.createNotification(
            testUser.id,
            ' DEBUG TEST ',
            'This is a debug notification to verify DB insertion.',
            'INFO',
            '/test-link'
        );

        console.log('Notification created successfully:', newNotif);
    } catch (error) {
        console.error('Failed to create notification:', error);
    }
}

debugNotifications()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
