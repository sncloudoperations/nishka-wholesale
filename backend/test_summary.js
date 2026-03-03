const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const reportsController = require('./controllers/reportsController');

async function testSummary() {
    const req = {
        query: { branchId: 4 },
        user: { branchId: 4, role: 'admin' }
    };

    let statusCode = null;

    const res = {
        status: (code) => {
            statusCode = code;
            return {
                json: (data) => console.log(`Status ${code}:`, data)
            };
        },
        json: (data) => console.log("Success:", JSON.stringify(data).substring(0, 500))
    };

    await reportsController.getStockSummary(req, res);
}

testSummary().catch(console.error).finally(() => prisma.$disconnect());
