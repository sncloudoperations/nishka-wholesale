const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const productionController = require('./controllers/productionController');

async function testSubmit() {
    const req = {
        body: {
            issueNumber: `ISS-${Math.floor(Math.random() * 1000)}`,
            date: new Date().toISOString().split('T')[0],
            workerId: 1,
            jobCardId: "",
            processTypeId: "",
            remarks: 'test empty strings',
            branchId: 4,
            items: [
                {
                    type: 'PRODUCT',
                    productId: 54,
                    weight: 5,
                    quantity: 1,
                    purity: '91.6',
                    pureWeight: 4.58
                }
            ]
        },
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
        json: (data) => console.log("Success:", data)
    };

    await productionController.createProductionIssue(req, res);
}

testSubmit().catch(console.error).finally(() => prisma.$disconnect());
