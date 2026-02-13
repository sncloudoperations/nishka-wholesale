const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const JewelleryPurchaseCalculationEngine = require('../utils/jewelleryPurchaseCalculationEngine');
const { processPurchasePosting } = require('../utils/accountingHelper');

async function simulatePurchase() {
    try {
        const payload = {
            supplierName: 'Test Supplier',
            items: [
                {
                    productId: 1, // Ensure this exists or change to valid ID
                    quantity: 1,
                    grossWeight: 10,
                    stoneWeight: 0,
                    netWeight: 10,
                    baseTouch: 91.6,
                    purity: 92,
                    boardRate: 8000,
                    taxPercent: 3,
                    stoneAmount: 0,
                    metalRate: 7150 // placeholder
                }
            ],
            paymentMethod: 'Cash',
            branchId: 1,
            roundOffAmount: -0.42 // typical roundoff
        };

        const result = await prisma.$transaction(async (tx) => {
            // ... truncated logic from purchaseController.js to test core components ...
            const items = payload.items;
            let metalTotal = 0, makingTotal = 0, stoneTotal = 0, gstTotal = 0, taxableTotal = 0, grandTotal = 0;

            const processedItems = items.map(item => {
                const results = JewelleryPurchaseCalculationEngine.calculateRow({
                    netWeight: parseFloat(item.netWeight) || 0,
                    baseTouch: parseFloat(item.baseTouch) || 0,
                    touch: parseFloat(item.purity) || 0,
                    boardRate: parseFloat(item.boardRate) || 0,
                    gstPercent: parseFloat(item.taxPercent) || 0,
                    stoneAmount: parseFloat(item.stoneAmount) || 0
                });

                metalTotal += parseFloat(results.metalAmount);
                makingTotal += parseFloat(results.makingAmount);
                stoneTotal += parseFloat(results.stoneAmount);
                gstTotal += parseFloat(results.gstAmount);
                taxableTotal += parseFloat(results.taxableAmount);
                grandTotal += parseFloat(results.grandTotal);

                return {
                    productId: item.productId,
                    quantity: item.quantity,
                    grossWeight: item.grossWeight,
                    stoneWeight: item.stoneWeight,
                    netWeight: item.netWeight,
                    purity: item.purity,
                    pureWeight: parseFloat(results.pureWeight) || 0,
                    makingCharges: parseFloat(results.makingAmount) || 0,
                    stoneValue: parseFloat(results.stoneAmount) || 0,
                    taxPercent: item.taxPercent,
                    taxAmount: parseFloat(results.gstAmount) || 0,
                    unitCost: parseFloat(results.finalRate) || 0,
                    totalCost: parseFloat(results.taxableAmount) || 0
                };
            });

            console.log('Calculation successful. Proceeding to create purchase...');

            const purchase = await tx.purchase.create({
                data: {
                    supplierId: null, // simplify
                    subTotal: taxableTotal,
                    taxAmount: gstTotal,
                    totalAmount: parseFloat(grandTotal) + (parseFloat(payload.roundOffAmount) || 0),
                    roundOffAmount: parseFloat(payload.roundOffAmount) || 0,
                    paidAmount: grandTotal,
                    balanceAmount: 0,
                    paymentMethod: 'Cash',
                    branchId: payload.branchId,
                    items: { create: processedItems }
                }
            });

            purchase.metalAmount = metalTotal;
            purchase.makingAmount = makingTotal;
            purchase.stoneAmount = stoneTotal;
            purchase.gstAmount = gstTotal;

            console.log('Purchase record created. Proceeding to accounting...');
            await processPurchasePosting(tx, purchase, 1);

            return purchase;
        });

        console.log('Simulation Successful:', result.id);
    } catch (err) {
        console.error('SIMULATION FAILED:', err.message);
        if (err.stack) console.error(err.stack);
    } finally {
        await prisma.$disconnect();
    }
}

simulatePurchase();
