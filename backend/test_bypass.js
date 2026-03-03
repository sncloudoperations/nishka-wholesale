const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const productionController = require('./controllers/productionController');

async function testSubmit() {
    const req = {
        user: { branchId: 4, role: 'admin' },
        body: {
            issueNumber: 'ISS-999',
            date: new Date().toISOString(),
            workerId: 1,
            jobCardId: null,
            processTypeId: null,
            remarks: 'test bypass',
            branchId: 4,
            items: [
                {
                    productId: 54, // 22k Gold Ornaments
                    weight: 10,
                    quantity: 1,
                    type: 'PRODUCT',
                    purity: '91.6', // The conflicting purity
                    pureWeight: 9.16
                }
            ]
        }
    };

    const res = {
        status: (code) => ({
            json: (data) => console.log(`Status ${code}:`, data)
        }),
        json: (data) => console.log('Success:', data)
    };

    try {
        await productionController.createProductionIssue(req, res);
    } catch (e) {
        console.error('Test Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

testSubmit();
