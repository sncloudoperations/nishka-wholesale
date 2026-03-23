const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function simulateOtpFlow() {
    try {
        const branchId = 3; // Calicut
        const customerId = 1; // Any customer
        const selectedManagementUserId = 1; // System Admin
        
        console.log(`--- Simulating OTP Flow for Branch ${branchId}, Admin User ${selectedManagementUserId} ---`);

        // 1. Resolve Recipient
        let recipientIds = [];
        if (selectedManagementUserId) {
            const specificUser = await prisma.user.findUnique({
                where: { id: selectedManagementUserId },
                select: { id: true, name: true }
            });
            if (specificUser) recipientIds = [specificUser.id];
        } else {
             const others = await prisma.user.findMany({
                where: {
                    OR: [
                        { branchId: { in: [branchId, 1] }, employeeProfile: { department: { name: { equals: 'Management', mode: 'insensitive' } } } },
                        { role: 'admin' }
                    ]
                },
                select: { id: true }
            });
            recipientIds = others.map(u => u.id);
        }

        console.log(`Step 1: Found recipients ${JSON.stringify(recipientIds)}`);

        // 2. Simulate Chat Message Creation
        const chatMessages = recipientIds.map(id => ({
            senderId: 1, // System admin sending to themselves for test
            receiverId: id,
            message: "OTP TEST",
            type: 'VOUCHER_REDEMPTION_OTP',
            payload: JSON.stringify({ otp: '123456' }),
            isRead: false
        }));

        console.log(`Step 2: Prepared ${chatMessages.length} chat messages`);

        // 3. Check Socket Room Target
        recipientIds.forEach(id => {
            console.log(`Step 3: Would emit to room 'user_${id}'`);
        });

        if (recipientIds.includes(1)) {
            console.log('SUCCESS: System Admin (ID 1) is a valid recipient in this flow.');
        } else {
            console.log('FAILURE: System Admin missing from recipient list.');
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

simulateOtpFlow();
