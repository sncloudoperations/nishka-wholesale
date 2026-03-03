const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const productionController = require('./controllers/productionController');

async function testSubmit() {
    const req = {
        body: {
            issueNumber: `ISS-${Math.floor(Math.random() * 1000)}`,
            date: new Date().toISOString().split('T')[0],
            workerId: 1, // assumes worker 1 exists
            jobCardId: null,
            processTypeId: null,
            remarks: 'test bypass',
            branchId: 4,
            items: [
                {
                    type: 'PRODUCT',
                    productId: 54, // "22k Gold Ornaments"
                    weight: 10,  // We have 40g available
                    quantity: 1,
                    purity: '91.6', // Used to be 22K
                    pureWeight: 9.16
                }
            ]
        },
        user: { branchId: 4, role: 'admin' }
    };

    let statusCode = null;
    let jsonBody = null;

    const res = {
        status: (code) => {
            statusCode = code;
            return {
                json: (data) => {
                    jsonBody = data;
                    console.log(`Status ${code}:`, data);
                }
            };
        },
        json: (data) => {
            statusCode = 200;
            jsonBody = data;
            console.log("Success:", data);
        }
    };

    await productionController.createProductionIssue(req, res);
}

testSubmit().catch(console.error).finally(() => prisma.$disconnect());
