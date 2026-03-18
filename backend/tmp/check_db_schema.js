const { Client } = require('pg');
require('dotenv').config();

async function checkSchema() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
    });

    try {
        await client.connect();
        console.log('Connected to database');

        const res = await client.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'Sale'
        `);

        console.log('Columns in Sale table:');
        const columns = res.rows.map(r => r.column_name);
        console.log(columns.join(', '));

        const expectedColumns = ['redeemedVouchers', 'roundOffAmount', 'useTouchCalculation', 'incentiveAmount'];
        expectedColumns.forEach(id => {
            if (!columns.includes(id)) {
                console.log(`MISSING COLUMN: ${id}`);
            } else {
                console.log(`PRESENT: ${id}`);
            }
        });

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.end();
    }
}

checkSchema();
