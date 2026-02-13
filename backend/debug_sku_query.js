
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
    try {
        const startDate = "2026-02-01";
        const endDate = "2026-02-10";

        const where = {};
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);

        where.createdAt = {
            gte: new Date(startDate),
            lte: end
        };

        console.log("Query 'where' clause:", JSON.stringify(where, null, 2));
        console.log("Start Date Object:", new Date(startDate).toISOString());
        console.log("End Date Object:", end.toISOString());

        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            orderBy: { createdAt: 'desc' }
        });

        console.log(`Found Barcodes: ${barcodes.length}`);
        if (barcodes.length > 0) {
            console.log("Sample Date:", barcodes[0].createdAt.toISOString());
        } else {
            console.log("No barcodes found with this date range.");
            // Check finding ALL
            const all = await prisma.barcodeMaster.count();
            console.log(`Total Barcodes in DB (ignoring date): ${all}`);
        }

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkData();
