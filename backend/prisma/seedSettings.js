const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Administrative Settings...');

    // 1. System Settings
    const systemSettings = [
        { key: 'TERMINAL_LOCK', value: 'false', description: 'Restrict login to registered terminals only' },
        { key: 'ALLOW_NEGATIVE_STOCK', value: 'false', description: 'Allow billing even if stock is negative' },
        { key: 'DEFAULT_MAKE_CHARGE_TYPE', value: 'per_gram', description: 'Default calculation for making charges' }
    ];

    for (const setting of systemSettings) {
        await prisma.systemSetting.upsert({
            where: { key: setting.key },
            update: {},
            create: setting
        });
        console.log(`  - System Setting: ${setting.key}`);
    }

    // 2. GST Settings
    await prisma.gSTSettings.upsert({
        where: { id: 1 },
        update: {},
        create: {
            einvoiceUsername: '',
            ewayBillThreshold: 50000,
            autoGenerateEwayBill: false,
            apiMode: 'SANDBOX',
            invoicePrefix: 'INV',
            challanPrefix: 'DC'
        }
    });
    console.log('  - GST Settings verified.');

    // 3. WhatsApp Settings
    await prisma.whatsAppSetting.upsert({
        where: { id: 1 },
        update: {},
        create: {
            isActive: true,
            apiUrl: 'http://whatsappapi.fastsmsindia.com/wapp/api/send'
        }
    });
    console.log('  - WhatsApp Settings verified.');

    // 4. Financial Year
    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    const fyName = `FY ${currentYear}-${nextYear.toString().substring(2)}`;

    await prisma.financialYear.upsert({
        where: { name: fyName },
        update: {},
        create: {
            name: fyName,
            startDate: new Date(`${currentYear}-04-01`),
            endDate: new Date(`${nextYear}-03-31`),
            isClosed: false,
            isLocked: false
        }
    });
    console.log(`  - Financial Year: ${fyName}`);

    // 5. Metal Prices (Initial Defaults)
    const metals = [
        { metalType: 'GOLD', purity: '22K', rate: 6500 },
        { metalType: 'GOLD', purity: '24K', rate: 7100 },
        { metalType: 'SILVER', purity: '999', rate: 85 },
        { metalType: 'PLATINUM', purity: '950', rate: 3500 }
    ];

    for (const metal of metals) {
        // Since no unique key on metalType+purity, we check existence manually or use createMany if empty
        const exists = await prisma.metalPrice.findFirst({
            where: { metalType: metal.metalType, purity: metal.purity }
        });

        if (!exists) {
            await prisma.metalPrice.create({ data: metal });
            console.log(`  - Metal Price: ${metal.metalType} ${metal.purity}`);
        }
    }

    // 6. Branch Specific Settings (For Link Head Office - ID 1)
    // Ensure Branch 1 exists first (Should be created by seedUsers.js)
    const hoBranch = await prisma.branch.findUnique({ where: { id: 1 } });
    if (hoBranch) {
        // Barcode Settings
        await prisma.barcodeSetting.upsert({
            where: { branchId: 1 },
            update: {},
            create: {
                branchId: 1,
                nameFontSize: 20,
                barcodeFontSize: 18,
                showName: true,
                showPrice: true,
                paperSize: 'Single'
            }
        });
        console.log('  - HO Barcode Settings verified.');

        // Weighing Scale Settings
        await prisma.weighingScaleSetting.upsert({
            where: { branchId: 1 },
            update: {},
            create: {
                branchId: 1,
                baudRate: 9600,
                weightUnit: 'g',
                decimalPlaces: 3,
                captureMode: 'auto'
            }
        });
        console.log('  - HO Weighing Scale Settings verified.');
    } else {
        console.warn('  ! Head Office (Branch ID 1) not found. Skipping Branch Settings.');
    }

    console.log('Administrative Settings Seeding Completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
