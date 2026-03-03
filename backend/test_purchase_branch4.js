const api = require('./controllers/purchaseController');
const prisma = require('./utils/prismaClient');

const req = {
    user: { id: 1, role: 'admin', branchId: 4 }, // Acting as admin for branch 4
    body: {
        supplierName: 'Sangam Chains And Gold Llp',
        branchId: 4,
        invoiceNumber: 'TEST-BRANCH4-' + Date.now(),
        purchaseDate: new Date().toISOString(),
        items: [{
            productId: 10,
            quantity: 1,
            grossWeight: 100,
            stoneWeight: 0,
            netWeight: 100,
            purity: '93',
            baseTouch: 93,
            boardRate: 11542.25,
            makingCharge: 112.62,
            stoneAmount: 0,
            taxPercent: 3
        }],
        paymentMethod: 'Cash',
        roundOffAmount: 0.03,
        otherCharges: 0
    }
};

const res = {
    status: function (code) { this.statusCode = code; return this; },
    json: function (data) {
        console.log(`Response Status: ${this.statusCode}`);
        if (this.statusCode === 500) {
            console.log('Error Body:', data.error);
        } else {
            console.log('Voucher Number:', data.voucherNumber);
        }
    }
};

async function runTest() {
    try {
        console.log('--- TEST RUN BRANCH 4 ---');
        await api.createPurchase(req, res);
    } catch (e) {
        console.error('Test Script Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

runTest();
