const api = require('./controllers/purchaseController');
const prisma = require('./utils/prismaClient');

// Mock Request and Response
const req = {
    user: { id: 1, role: 'admin', branchId: 1 },
    body: {
        supplierName: 'Sangam Chains And Gold Llp',
        branchId: 1,
        invoiceNumber: 'TEST-INV-001',
        purchaseDate: new Date().toISOString(),
        items: [{
            productId: 1, // Will need to fetch a valid product ID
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
        roundOffAmount: 0,
        otherCharges: 0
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
        // Fetch a valid product first
        const product = await prisma.product.findFirst();
        if (product) {
            req.body.items[0].productId = product.id;
            req.body.items[0].makingChargeType = 'per_gram'; // Mocking needed fields
            console.log('Using Product ID:', product.id);
        } else {
            console.log('No products found, test might fail validation');
        }

        await api.createPurchase(req, res);
    } catch (e) {
        console.error('Test Script Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

runTest();
