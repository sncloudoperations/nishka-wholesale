const fs = require('fs');
const { execSync } = require('child_process');
const path = require('path');

const prismaDir = path.join(__dirname, 'prisma');
const schemaPath = path.join(prismaDir, 'schema.prisma');
const oldSchemaPath = path.join(prismaDir, 'schema.old.prisma');
const migrationsDir = path.join(prismaDir, 'migrations');

async function main() {
    try {
        let schema = fs.readFileSync(schemaPath, 'utf8');

        // Remove Hallmark Models gracefully
        const hallmarkModelsRegex = /model HallmarkIssue \{[\s\S]*?\}\s*model HallmarkIssueItem \{[\s\S]*?\}\s*model HallmarkReceipt \{[\s\S]*?\}\s*model HallmarkReceiptItem \{[\s\S]*?\}/g;
        let oldSchema = schema.replace(hallmarkModelsRegex, '');

        // Remove inverse relations from User, Branch, Supplier
        oldSchema = oldSchema.replace(/\s+issuedHallmarks\s+HallmarkIssue\[\]\s+@relation\("HallmarkIssuer"\)/g, '');
        oldSchema = oldSchema.replace(/\s+receivedHallmarks\s+HallmarkReceipt\[\]\s+@relation\("HallmarkReceiver"\)/g, '');
        oldSchema = oldSchema.replace(/\s+hallmarkIssues\s+HallmarkIssue\[\]/g, '');
        oldSchema = oldSchema.replace(/\s+hallmarkReceipts\s+HallmarkReceipt\[\]/g, '');
        oldSchema = oldSchema.replace(/\s+HallmarkIssue\s+HallmarkIssue\[\]/g, ''); // In case of dangling relation from error log
        oldSchema = oldSchema.replace(/\s+HallmarkReceipt\s+HallmarkReceipt\[\]/g, ''); // In case of dangling relation from error log

        fs.writeFileSync(oldSchemaPath, oldSchema);
        console.log("Created schema.old.prisma");

        const migrationName = '20260309002000_add_hallmark_models';
        const migrationDir = path.join(migrationsDir, migrationName);

        if (!fs.existsSync(migrationDir)) {
            fs.mkdirSync(migrationDir, { recursive: true });
        }

        // Generate SQL using diff
        console.log("Running prisma migrate diff...");
        execSync(`npx prisma migrate diff --from-schema-datamodel prisma/schema.old.prisma --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/${migrationName}/migration.sql`, { stdio: 'inherit', cwd: __dirname });

        // Mark as applied
        console.log("Running prisma migrate resolve...");
        execSync(`npx prisma migrate resolve --applied ${migrationName}`, { stdio: 'inherit', cwd: __dirname });

        console.log("Migration created and resolved successfully!");

        // Clean up
        fs.unlinkSync(oldSchemaPath);

    } catch (error) {
        console.error("Migration script failed:", error.message);
    }
}

main();
