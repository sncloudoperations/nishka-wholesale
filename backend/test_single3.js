const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const fs = require('fs');

async function getSingleItemBulkStock(tx, branchId, type, itemId, purity = null) {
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

        const meltingWhere = { productId: parseInt(itemId), melting: { branchId } };
        if (purity && purity !== 'Unknown') meltingWhere.purity = purity.toString();
        const meltingAgg = await tx.meltingVoucherItem.aggregate({
            where: meltingWhere,
            _sum: { weight: true }
        });

        const available = bulkBarcodedWeight
            - Number(issueAgg._sum.weight || 0)
            - Number(meltingAgg._sum.weight || 0);

        return available;
    }
}

async function testSubmit() {
    console.log("Validation for 91.6:", await getSingleItemBulkStock(prisma, 4, 'PRODUCT', 54, '91.6'));
    console.log("Validation for 22K:", await getSingleItemBulkStock(prisma, 4, 'PRODUCT', 54, '22K'));
}

testSubmit().finally(() => prisma.$disconnect());
