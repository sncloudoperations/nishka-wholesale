const prisma = require('./utils/prismaClient');
const whatsappUtils = require('./utils/whatsappUtils');

async function testWhatsApp() {
    console.log("--- WhatsApp Verification Start ---");

    try {
        // 1. Check schema fields (via sample fetch)
        const settings = await prisma.whatsAppSetting.findFirst();
        console.log("Current Settings structure keys:", Object.keys(settings || {}));

        // 2. Mock a message send request for EMI
        console.log("\nTesting EMI Receipt Message (assuming toggles are ON)...");
        const emiData = {
            customer_name: "Test Customer",
            amount: "1500",
            account_number: "SCH/123",
            emi_no: "5",
            receipt_no: "REC-999"
        };

        // Note: This will attempt an actual API call if settings.apiKey is valid.
        // If no apiKey, it will log "WhatsApp: Global integration is inactive or missing API key"
        await whatsappUtils.sendTemplateMessage('emiReceipt', '919000000000', emiData);

        // 3. Mock a message send request for Scheme Registration
        console.log("\nTesting Scheme Registration Message...");
        const regData = {
            customer_name: "New Member",
            scheme_name: "Gold Savings 2024",
            account_number: "ACC-001",
            emi_amount: "5000",
            start_date: "07/03/2026"
        };
        await whatsappUtils.sendTemplateMessage('schemeRegistration', '919000000000', regData);

        // 4. Verify Log Entry
        const lastLog = await prisma.whatsAppLog.findFirst({
            orderBy: { timestamp: 'desc' }
        });
        if (lastLog) {
            console.log("\nLast Log Entry:", {
                mobile: lastLog.mobile,
                message: lastLog.message.substring(0, 50) + "...",
                status: lastLog.status
            });
        }

    } catch (error) {
        console.error("Verification failed:", error);
    } finally {
        await prisma.$disconnect();
        console.log("\n--- WhatsApp Verification End ---");
    }
}

testWhatsApp();
