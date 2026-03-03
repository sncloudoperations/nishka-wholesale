const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { processSalePosting } = require('../utils/accountingHelper');

async function test() {
    console.log('--- Testing Sales Posting Refinement ---');

    // Mock a complex sale
    const complexSale = {
        invoiceNumber: 'TEST-COMPLEX-001',
        saleDate: new Date(),
        branchId: 1,
        customer: { name: 'Test Customer', state: 'Kerala' },
        totalAmount: 110000,
        roundOffAmount: 0.50,
        paymentMethod: 'CREDIT',
        paidAmount: 0,
        items: [
            {
                product: { categoryId: 5, categoryName: 'Gold' },
                metalRate: 6000,
                netWeight: 10,  // Metal: 60000
                makingCharge: 5000,
                stoneCharges: 2000,
                taxAmount: 2010, // 3% of 67000
                taxRate: 3
            },
            {
                product: { categoryId: 9, categoryName: 'Diamond' },
                metalRate: 10000,
                netWeight: 2,   // Metal: 20000
                makingCharge: 10000,
                stoneCharges: 5000,
                taxAmount: 1050, // 3% of 35000
                taxRate: 3
            }
        ],
        otherChargeDetails: [
            { name: 'Hallmarking', amount: 400, gstAmount: 12, gstPercent: 3 }
        ]
    };

    console.log(`\nTesting with Mocked Complex Sale: ${complexSale.invoiceNumber}`);

    // Wrap in a transaction and rollback
    try {
        await prisma.$transaction(async (tx) => {
            // Mock VoucherPostingService.postVoucher to catch entries
            const VoucherPostingService = require('../services/voucherPostingService');
            const originalPostVoucher = VoucherPostingService.postVoucher;

            VoucherPostingService.postVoucher = async (tx, voucherData, entries) => {
                console.log('\n--- Intercepted Voucher ---');
                console.log('Type:', voucherData.type);
                console.log('Entries:');

                // Resolve ledger names for readability
                for (const entry of entries) {
                    const ledger = await tx.ledger.findUnique({ where: { id: entry.ledgerId } });
                    console.log(`  [${entry.side}] ${ledger?.name || entry.ledgerId}: ${entry.amount.toFixed(2)} (${entry.description || ''})`);
                }
                return { id: 999 }; // Dummy ID
            };

            try {
                await processSalePosting(tx, complexSale, 1);
                console.log('\nPosting process completed successfully.');
            } finally {
                // Restore original function
                VoucherPostingService.postVoucher = originalPostVoucher;
            }

            throw new Error('ROLLBACK_INTENDED');
        });
    } catch (e) {
        if (e.message !== 'ROLLBACK_INTENDED') {
            console.error('Test Failed with Error:', e);
        } else {
            console.log('\n--- Transaction Rolled Back Safely ---');
        }
    }
}

test().catch(e => console.error(e)).finally(() => prisma.$disconnect());
