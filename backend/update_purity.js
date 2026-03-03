const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function convertPurities() {
    const fromPurity = '18K';
    const toPurity = '75.0';

    console.log(`Converting ${fromPurity} to ${toPurity}...`);

    const p = await prisma.product.updateMany({ where: { purity: fromPurity }, data: { purity: toPurity } });
    console.log(`Updated ${p.count} Products`);

    const b = await prisma.barcodeMaster.updateMany({ where: { purity: fromPurity }, data: { purity: toPurity } });
    console.log(`Updated ${b.count} Barcodes`);

    const pii = await prisma.productionIssueItem.updateMany({ where: { purity: fromPurity }, data: { purity: toPurity } });
    console.log(`Updated ${pii.count} ProductionIssueItems`);

    const pri = await prisma.productionReceiptItem.updateMany({ where: { purity: fromPurity }, data: { purity: toPurity } });
    console.log(`Updated ${pri.count} ProductionReceiptItems`);

    const mvi = await prisma.meltingVoucherItem.updateMany({ where: { purity: fromPurity }, data: { purity: toPurity } });
    console.log(`Updated ${mvi.count} MeltingVoucherItems`);

    // Let's also check for other K variations
    const allProducts = await prisma.product.findMany({ select: { purity: true }, distinct: ['purity'] });
    console.log("Distinct Product Purities Remaining:", allProducts.map(p => p.purity).filter(Boolean));
}

convertPurities().catch(console.error).finally(() => prisma.$disconnect());
