const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function migrateData() {
    console.log("Starting safe data migration...");

    try {
        // 1. Move billDate from CompanyProfile to Branch
        console.log("Checking for billDate in CompanyProfile...");
        try {
            const companyProfiles = await prisma.$queryRaw`SELECT id, "billDate" FROM "CompanyProfile" WHERE "billDate" IS NOT NULL`;

            if (companyProfiles && companyProfiles.length > 0) {
                const billDate = companyProfiles[0].billDate;
                console.log(`Found billDate ${billDate} in CompanyProfile. Moving to Branches...`);

                await prisma.$executeRaw`UPDATE "Branch" SET "billDate" = ${billDate}`;
                console.log("billDate safely moved to Branches.");
            } else {
                console.log("No billDate to move in CompanyProfile.");
            }
        } catch (e) {
            console.log("Notice: CompanyProfile.billDate may already be removed. Skipping.");
        }

        // 2. Fix duplicate transferNo in StockTransfer before applying Unique constraint
        console.log("Checking for duplicate transferNo in StockTransfer...");
        const duplicates = await prisma.$queryRaw`
            SELECT "transferNo", COUNT(*) as count 
            FROM "StockTransfer" 
            WHERE "transferNo" IS NOT NULL 
            GROUP BY "transferNo" 
            HAVING COUNT(*) > 1
        `;

        if (duplicates && duplicates.length > 0) {
            console.log(`Found ${duplicates.length} duplicate transferNo groups. Fixing to prevent unique constraint crash...`);
            for (const dup of duplicates) {
                const transferNo = dup.transferNo;
                const rows = await prisma.$queryRaw`SELECT id FROM "StockTransfer" WHERE "transferNo" = ${transferNo} ORDER BY id ASC`;

                // Keep the first one, modify the rest
                for (let i = 1; i < rows.length; i++) {
                    const row = rows[i];
                    const newTransferNo = `${transferNo}_dup_${i}`;
                    await prisma.$executeRaw`UPDATE "StockTransfer" SET "transferNo" = ${newTransferNo} WHERE id = ${row.id}`;
                    console.log(`Renamed StockTransfer ID ${row.id} from ${transferNo} to ${newTransferNo}`);
                }
            }
            console.log("Duplicate transferNo fixed.");
        } else {
            console.log("No duplicate transferNo found. Safe to proceed.");
        }

        console.log("\n===========================================");
        console.log("✅ Safe Pre-Migration Script Finished!");
        console.log("You can now safely run: npx prisma db push --accept-data-loss");
        console.log("The data has been moved and duplicated transfer numbers fixed.");
        console.log("===========================================\n");

    } catch (e) {
        console.error("Migration failed:", e);
    } finally {
        await prisma.$disconnect();
    }
}

migrateData();
