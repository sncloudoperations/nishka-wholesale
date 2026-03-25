const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting CRM Visit to Customer Sync...');

    // 1. Fetch all visits with customer and assigned user info
    const visits = await prisma.cRMVisit.findMany({
        where: { customerId: { not: null } },
        orderBy: { visitDate: 'desc' },
        include: {
            customer: true,
            assignedUser: true
        }
    });

    console.log(`Found ${visits.length} visits to process.`);

    const customerUpdates = new Map();

    // 2. Process visits (since they are ordered by date desc, the first one for each customer is the latest)
    for (const visit of visits) {
        if (!customerUpdates.has(visit.customerId)) {
            customerUpdates.set(visit.customerId, {
                lastInteraction: visit.visitDate || visit.createdAt,
                accountManagerId: visit.assignedTo,
                notes: visit.purpose,
                customerType: visit.status === 'CONVERTED' ? 'Converted' : 
                             (visit.status === 'LOST' ? 'Dropped Lead' : 'Active Lead')
            });
        }
    }

    console.log(`Syncing ${customerUpdates.size} unique customers...`);

    let updatedCount = 0;
    for (const [customerId, updateData] of customerUpdates) {
        try {
            await prisma.customer.update({
                where: { id: customerId },
                data: updateData
            });
            updatedCount++;
        } catch (err) {
            console.error(`Failed to update customer ${customerId}:`, err.message);
        }
    }

    console.log(`Successfully synced ${updatedCount} customers.`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
