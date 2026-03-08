const { PrismaClient } = require('./generated/client_v2');
const prisma = new PrismaClient();

async function debug() {
    try {
        console.log("Starting debug enrollment...");

        // Find a customer and scheme to use
        const customer = await prisma.customer.findFirst();
        const scheme = await prisma.schemeMaster.findFirst();
        const branch = await prisma.branch.findFirst();

        if (!customer || !scheme || !branch) {
            console.error("Missing test data: customer, scheme or branch");
            return;
        }

        console.log(`Using Customer ID: ${customer.id}, Scheme ID: ${scheme.id}, Branch ID: ${branch.id}`);

        const result = await prisma.schemeRegistration.create({
            data: {
                accountNumber: `DEBUG-${Date.now()}`,
                customerId: customer.id,
                schemeId: scheme.id,
                branchId: branch.id,
                status: 'ACTIVE',
                startDate: new Date(),
                customerPhotoUrl: 'test_url_from_debug_script'
            }
        });

        console.log("Enrollment created successfully:", result.id);
    } catch (error) {
        console.error("PRISMA ERROR DETECTED:");
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

debug();
