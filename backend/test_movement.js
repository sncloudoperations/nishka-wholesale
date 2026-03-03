const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const reportsController = require('./controllers/reportsController');

async function testMovement() {
    const req = {
        query: { productId: 54, branchId: 4, startDate: '2026-02-28', endDate: '2026-03-01' },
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

    await reportsController.getStockMovementRegister(req, res);
}

testMovement().catch(console.error).finally(() => prisma.$disconnect());
