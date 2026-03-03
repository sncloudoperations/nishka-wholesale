const api = require('./controllers/purchaseController');
const prisma = require('./utils/prismaClient');

// Mock Request and Response
const req = {
    user: { id: 1, role: 'admin', branchId: 1 },
    body: {
        supplierId: 10,
        branchId: 1,
        invoiceNumber: 'UNBALANCED-TEST',
        purchaseDate: new Date().toISOString(),
        items: [{
            productId: 32,
            quantity: 1,
            grossWeight: 100,
            stoneWeight: 0,
            netWeight: 100,
            purity: '93',
            baseTouch: 93,
            boardRate: 1000,
            makingCharge: 0,
            stoneAmount: 0,
            taxPercent: 3
        }],
        paymentMethod: 'Credit',
        roundOffAmount: 0,
        otherCharges: 100,
        otherChargeDetails: [{
            name: 'NON_EXISTENT_CHARGE',
            amount: 100,
            gstAmount: 0
        }]
    }
};

const res = {
    status: function (code) {
        this.statusCode = code;
        return this;
    },
    json: function (data) {
        console.log(`Response Status: ${this.statusCode}`);
        console.log('Response Body:', JSON.stringify(data, null, 2));
    }
};

async function runTest() {
    try {
        await api.createPurchase(req, res);
    } catch (e) {
        console.error('Test Script Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

runTest();
