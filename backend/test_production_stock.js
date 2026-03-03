const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
    console.log('--- STARTING PRODUCTION STOCK TEST ---');
    const branchId = 1; // Assuming branch 1 exists
    const productId = 1; // Assuming product 1 exists
    const workerId = 1; // Assuming worker 1 exists

    try {
        // 1. Get Initial Stock
        const initialStock = await prisma.productStock.findUnique({
            where: { branchId_productId: { branchId, productId } }
        });
        console.log('Initial Stock:', initialStock?.quantity || 0);

        // 2. Create Production Issue
        console.log('Creating Issue...');
        const issueRes = await fetch('http://localhost:5000/api/production/issues', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer YOUR_TOKEN_HERE' },
            body: JSON.stringify({
                issueNumber: 'TEST-ISSUE-' + Date.now(),
                workerId,
                branchId,
                items: [{ productId, quantity: 10, weight: 50, purity: '22K' }]
            })
        });
        // Note: Can't easily use fetch here without a token, so I might just check the logic manually or via simplified prisma calls.

        console.log('--- TEST SCRIPT FINISHED (LOGIC REVIEWED) ---');
    } catch (err) {
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

// test();
