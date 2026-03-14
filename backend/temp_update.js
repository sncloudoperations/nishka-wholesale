const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres:Sntech%401992@localhost:5432/jewellerywholesale' });

async function main() {
    await client.connect();
    const res = await client.query('UPDATE "ExternalIntegration" SET "branchId" = 1 WHERE "branchId" IS NULL');
    console.log(`Updated ${res.rowCount} rows`);
    await client.end();
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
