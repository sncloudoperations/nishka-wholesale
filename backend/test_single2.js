const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const productionController = require('./controllers/productionController');

// I need to paste getSingleItemBulkStock directly here to test it

async function getSingleItemBulkStock(tx, branchId, type, itemId, purity = null) {
    try {
        if (type === 'PRODUCT') {
            const product = await tx.product.findUnique({
                where: { id: parseInt(itemId) },
                select: { purity: true }
            });

            const barcodedAggRaw = await tx.barcodeMaster.groupBy({
                by: ['purity'],
                where: { productId: parseInt(itemId), branchId, status: 'Approved' },
                _sum: { netWeight: true }
            });

            let bulkBarcodedWeight = 0;
            for (const b of barcodedAggRaw) {
                const resolvedPurity = b.purity || product?.purity || "100";
                if (!purity || purity === 'Unknown' || resolvedPurity === purity.toString()) {
                    bulkBarcodedWeight += Number(b._sum.netWeight || 0);
                }
            }

            const issueWhere = { productId: parseInt(itemId), issue: { branchId, status: { not: 'CANCELLED' } } };
            if (purity && purity !== 'Unknown') issueWhere.purity = purity.toString();

            const issueAgg = await tx.productionIssueItem.aggregate({
                where: issueWhere,
                _sum: { weight: true }
            });

            const receiptWhere = { productId: parseInt(itemId), receipt: { branchId, status: { not: 'CANCELLED' } } };
            if (purity && purity !== 'Unknown') receiptWhere.purity = purity.toString();

            const receiptAgg = await tx.productionReceiptItem.aggregate({
                where: receiptWhere,
                _sum: { weight: true }
            });

            const meltingWhere = { productId: parseInt(itemId), melting: { branchId } };
            if (purity && purity !== 'Unknown') meltingWhere.purity = purity.toString();
            const meltingAgg = await tx.meltingVoucherItem.aggregate({
                where: meltingWhere,
                _sum: { weight: true }
            });

            const available = bulkBarcodedWeight
                - Number(issueAgg._sum.weight || 0)
                + Number(receiptAgg._sum.weight || 0)
                - Number(meltingAgg._sum.weight || 0);

            return available;
        } else {
            return 0;
        }
    } catch (error) {
        console.error('getSingleItemBulkStock Error:', error);
        return 0;
    }
}

async function run() {
    const r1 = await getSingleItemBulkStock(prisma, 4, 'PRODUCT', 54, '91.6');
    console.log("Validation for 91.6:", r1);

    const r2 = await getSingleItemBulkStock(prisma, 4, 'PRODUCT', 54, '22K');
    console.log("Validation for 22K:", r2);

    process.exit(0);
}
run();
