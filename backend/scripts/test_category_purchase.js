const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const API_URL = 'http://localhost:5000/api'; // Adjust if needed

async function runTest() {
    try {
        console.log('--- Verification: Category-wise Purchase Posting ---');

        // 1. Get/Create Categories and Ledgers
        const goldCat = await prisma.category.findFirst({ where: { name: '18k Gold' } });
        const gold2Cat = await prisma.category.findFirst({ where: { name: 'GOLD' } });

        if (!goldCat || !gold2Cat) {
            console.error('Missing required categories 18k Gold/GOLD for test');
            return;
        }

        // Create specific ledgers if they don't exist
        const goldPurchaseLedger = await prisma.ledger.upsert({
            where: { name: 'Gold Purchase Account' },
            update: {},
            create: { name: 'Gold Purchase Account', groupId: 15 }
        });

        const gold2PurchaseLedger = await prisma.ledger.upsert({
            where: { name: 'GOLD Purchase Account' },
            update: {},
            create: { name: 'GOLD Purchase Account', groupId: 15 }
        });

        // 2. Set up TransactionPosting Rules
        // Delete existing rules for these categories to avoid conflicts
        await prisma.transactionPosting.deleteMany({
            where: {
                transactionType: 'PURCHASE',
                role: 'METAL_PURCHASE',
                categoryId: { in: [goldCat.id, gold2Cat.id] }
            }
        });

        await prisma.transactionPosting.createMany({
            data: [
                { transactionType: 'PURCHASE', role: 'METAL_PURCHASE', categoryId: goldCat.id, ledgerId: goldPurchaseLedger.id, side: 'DEBIT', isSystem: false },
                { transactionType: 'PURCHASE', role: 'METAL_PURCHASE', categoryId: gold2Cat.id, ledgerId: gold2PurchaseLedger.id, side: 'DEBIT', isSystem: false }
            ]
        });

        console.log('Posting rules configured.');

        // 3. Find Products
        const goldProduct = await prisma.product.findFirst({ where: { categoryId: goldCat.id } });
        const gold2Product = await prisma.product.findFirst({ where: { categoryId: gold2Cat.id } });

        if (!goldProduct || !gold2Product) {
            console.error('Missing products in 18k Gold/GOLD categories for test');
            return;
        }

        // 4. Simulate Purchase via API or direct Controller call 
        // Since I'm in a script, I'll mock the request object and call the controller or just use direct Prisma logic if I want to skip auth/middleware.
        // But better to test the controller logic. I'll mock req/res.

        const purchaseController = require('../controllers/purchaseController');

        const req = {
            body: {
                supplierName: 'Test Category Supplier',
                supplierState: 'Kerala',
                paymentMethod: 'Credit',
                branchId: 1, // Assumes branch 1 exists
                items: [
                    {
                        productId: goldProduct.id,
                        quantity: 1,
                        grossWeight: 10,
                        netWeight: 10,
                        purity: 91.6,
                        baseTouch: 100,
                        boardRate: 5000,
                        taxPercent: 3
                    },
                    {
                        productId: gold2Product.id,
                        quantity: 1,
                        grossWeight: 2,
                        netWeight: 2,
                        purity: 100,
                        baseTouch: 100,
                        boardRate: 1000,
                        stoneAmount: 5000,
                        taxPercent: 3
                    }
                ]
            },
            user: { id: 1, role: 'admin', branchId: 1 }
        };

        const res = {
            status: function (s) { this.statusCode = s; return this; },
            json: function (data) { this.data = data; return this; }
        };

        console.log('Calling createPurchase...');
        await purchaseController.createPurchase(req, res);

        if (res.statusCode === 201) {
            console.log('Purchase Created Successfully. Voucher:', res.data.voucherNumber);

            // 5. Verify Journal Entries
            const voucher = await prisma.voucher.findUnique({
                where: { voucherNumber: res.data.voucherNumber },
                include: { entries: { include: { debitLedger: true, creditLedger: true } } }
            });

            console.log('\n--- Resulting Journal Entries ---');
            voucher.entries.forEach(e => {
                const ledger = e.debitLedger || e.creditLedger;
                const side = e.debitLedger ? 'DEBIT' : 'CREDIT';
                console.log(`${side}: ${ledger.name} -> ${e.amount}`);
            });

            const goldEntry = voucher.entries.find(e => e.debitLedger?.name === 'Gold Purchase Account');
            const gold2Entry = voucher.entries.find(e => e.debitLedger?.name === 'GOLD Purchase Account');

            if (goldEntry && gold2Entry) {
                console.log('\nSUCCESS: Found separate entries for Gold and GOLD purchase ledgers.');
            } else {
                console.error('\nFAILURE: Could not find split entries.');
            }

        } else {
            console.error('Purchase Creation Failed:', res.data);
        }

    } catch (error) {
        console.error('Test Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

runTest();
