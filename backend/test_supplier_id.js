const api = require('./controllers/purchaseController');
const prisma = require('./utils/prismaClient');

async function runTest() {
    try {
        // Fetch a valid product and supplier
        const product = await prisma.product.findFirst();
        const supplier = await prisma.supplier.findFirst();

        if (!product || !supplier) {
            console.log('Missing data for test');
            return;
        }

        console.log('Using Product ID:', product.id);
        console.log('Using Supplier ID:', supplier.id);

        const req = {
            user: { id: 1, role: 'admin', branchId: 1 },
            body: {
                supplierId: supplier.id, // Only sending ID like frontend
                branchId: 1,
                invoiceNumber: 'ID-RESOLVE-TEST',
                purchaseDate: new Date().toISOString(),
                items: [{
                    productId: product.id,
                    quantity: 1,
                    grossWeight: 10,
                    stoneWeight: 0,
                    netWeight: 10,
                    purity: '93',
                    baseTouch: 93,
                    boardRate: 7000,
                    makingCharge: 0,
                    stoneAmount: 0,
                    taxPercent: 3
                }],
                paymentMethod: 'Credit',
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

        await api.createPurchase(req, res);
    } catch (e) {
        console.error('Test Script Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

runTest();
