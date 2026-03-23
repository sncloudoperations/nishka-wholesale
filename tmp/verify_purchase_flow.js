const fs = require('fs');
const logPath = 'd:/jewellery-/tmp/verify_results.txt';
function log(msg) {
  console.log(msg);
  fs.appendFileSync(logPath, msg + '\n');
}

fs.writeFileSync(logPath, 'Starting Verification...\n');

try {
  require('dotenv').config({ path: 'd:/jewellery-/backend/.env' });
  const prisma = require('d:/jewellery-/backend/utils/prismaClient');
  const { processRetailPurchasePosting } = require('d:/jewellery-/backend/utils/accountingHelper');

  async function verify() {
    log('--- STARTING PURCHASE FLOW VERIFICATION ---');
    
    try {
      await prisma.$transaction(async (tx) => {
        // 1. Ensure a supplier exists
        const supplier = await tx.supplier.upsert({
          where: { name: 'TEST_VERIFICATION_SUPPLIER' },
          update: {},
          create: { name: 'TEST_VERIFICATION_SUPPLIER', phone: '0000000000', state: 'KERALA' }
        });

        // 2. Create a Mock Retail Purchase
        const purchase = await tx.retailPurchase.create({
          data: {
            supplierId: supplier.id,
            branchId: 1,
            invoiceNumber: 'VERIFY-' + Date.now(),
            purchaseDate: new Date(),
            totalAmount: 1000,
            paidAmount: 0,
            paymentMethod: 'CREDIT',
            status: 'COMPLETED'
          }
        });

        log(`Created Mock Purchase: ID ${purchase.id}, Invoice ${purchase.invoiceNumber}`);

        // 3. Trigger Posting (Enforced logic)
        log('Triggering Accounting Posting...');
        const voucher = await processRetailPurchasePosting(tx, {
            ...purchase,
            supplier: supplier,
            metalAmt: 1000,
            makingAmt: 0,
            stoneAmt: 0,
            taxAmt: 0
        }, 1);

        if (!voucher) throw new Error('Voucher creation failed (returned null)');
        log(`Created Voucher: ID ${voucher.id}, Number ${voucher.voucherNumber}`);

        // 4. Update Purchase with voucherId (Enforced logic in controller)
        await tx.retailPurchase.update({
          where: { id: purchase.id },
          data: { voucherId: voucher.id }
        });

        // 5. Final Check
        const finalPurchase = await tx.retailPurchase.findUnique({
          where: { id: purchase.id },
          include: { voucher: true }
        });

        if (finalPurchase.voucherId === voucher.id) {
          log('SUCCESS: Purchase linked to Voucher correctly.');
        } else {
          throw new Error(`Linkage failed: Purchase has voucherId ${finalPurchase.voucherId}, expected ${voucher.id}`);
        }

        log('--- VERIFICATION COMPLETE (ROLLING BACK TO CLEAN UP) ---');
        throw new Error('ROLLBACK_INTENTIONAL');
      });
    } catch (error) {
      if (error.message === 'ROLLBACK_INTENTIONAL') {
        log('Verification successful and data rolled back.');
      } else {
        log('VERIFICATION FAILED: ' + error.message);
        log(error.stack);
        process.exit(1);
      }
    } finally {
      await prisma.$disconnect();
    }
  }

  verify();
} catch (e) {
  log('BOOTSTRAP ERROR: ' + e.message);
  log(e.stack);
  process.exit(1);
}
