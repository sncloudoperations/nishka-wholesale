const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const barcode = await prisma.barcodeMaster.findFirst({
        where: { designId: 36 },
        include: { product: true }
    });

    console.log('Barcode with designId 36:', JSON.stringify(barcode, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
