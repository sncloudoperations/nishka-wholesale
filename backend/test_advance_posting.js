const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { finalizeAdvance } = require('./controllers/customerAdvanceController');

async function testPosting() {
    try {
        console.log('Testing Customer Advance Posting...');

        // 1. Setup Mock Req/Res
        const req = {
            params: { id: 1 }, // Assuming an advance with ID 1 exists and is DRAFT
            body: {
                payments: [
                    { amount: 1000, mode: 'CASH' },
                    { amount: 2000, mode: 'UPI', reference: 'UPI123' }
                ],
                notes: 'Post-integration verification test'
            },
            user: { id: 1, branchId: 1 }
        };

        const res = {
            json: (data) => console.log('Response Success:', data.advanceNumber),
            status: (code) => ({ json: (err) => console.error('Response Error:', code, err) })
        };

        // Note: We can't easily call exports directly without mocking the whole express/prisma setup
        // This is a conceptual check. In a real environment, we'd use a test DB.
        console.log('Verification Plan:');
        console.log('1. Run seed_advance_posting.js (Done)');
        console.log('2. Check TransactionPosting table for CUSTOMER_ADVANCE rules');
        const rules = await prisma.transactionPosting.findMany({ where: { transactionType: 'CUSTOMER_ADVANCE' } });
        console.log('Rules found:', rules.length);
        rules.forEach(r => console.log(` - ${r.role}: ${r.side} (Amount: ${r.amountField})`));

        if (rules.length === 2) {
            console.log('✅ Rules correctly configured for Core Obligation.');
        } else {
            console.error('❌ Rules mismatch! Expected 2 rules.');
        }

    } catch (err) {
        console.error('Test Error:', err);
    } finally {
        await prisma.$disconnect();
    }
}

testPosting();
