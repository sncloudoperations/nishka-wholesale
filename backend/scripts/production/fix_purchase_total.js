const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixPurchase() {
    try {
        const invoiceNo = 'RZGPS-2526-20';
        const purchase = await prisma.purchase.findFirst({
            where: { invoiceNumber: invoiceNo },
            include: { items: true }
        });

        if (!purchase) {
            console.log(`Purchase ${invoiceNo} not found.`);
            return;
        }

        const taxableSum = purchase.items.reduce((s, i) => s + parseFloat(i.totalCost || 0), 0);
        const taxSum = purchase.items.reduce((s, i) => s + parseFloat(i.taxAmount || 0), 0);
        const roundOff = parseFloat(purchase.roundOffAmount || 0);
        const trueTotal = taxableSum + taxSum + roundOff;

        console.log(`Fixing Purchase ${invoiceNo}:`);
        console.log(`Current Total: ${purchase.totalAmount}`);
        console.log(`New Calculated Total: ${trueTotal}`);

        await prisma.purchase.update({
            where: { id: purchase.id },
            data: {
                subTotal: taxableSum,
                taxAmount: taxSum,
                totalAmount: trueTotal,
                balanceAmount: trueTotal // Update balance if unpaid
            }
        });

        console.log('Update successful.');
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await prisma.$disconnect();
    }
}

fixPurchase();
