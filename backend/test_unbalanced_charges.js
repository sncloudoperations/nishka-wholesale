const api = require('./controllers/purchaseController');
const prisma = require('./utils/prismaClient');

async function runTest() {
    try {
        // 1. Get a valid ledger for charges (e.g., Courier Charges or similar)
        let ledger = await prisma.ledger.findFirst({
            where: { name: { contains: 'Charge' } }
        });

        if (!ledger) {
            // Find any expense ledger
            ledger = await prisma.ledger.findFirst({
                where: { group: { name: { contains: 'Expense' } } }
            });
        }

        if (!ledger) {
            console.log('No suitable ledger found for test, skipping.');
            return;
        }

        console.log('Using Ledger for Other Charge:', ledger.name);

        const req = {
            user: { id: 1, role: 'admin', branchId: 1 },
            body: {
                supplierId: 10,
                supplierName: 'Sangam Chains And Gold Llp',
                branchId: 1,
                invoiceNumber: 'BALANCING-TEST-ERR',
                purchaseDate: new Date().toISOString(),
                items: [{
                    productId: 32,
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
                otherCharges: 50.50,
                otherChargeDetails: [{
                    name: ledger.name,
                    ledgerId: ledger.id,
                    amount: 50.50,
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

        await api.createPurchase(req, res);
    } catch (e) {
        console.error('Test Script Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

runTest();
