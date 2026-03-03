
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAllProducts() {
    try {
        const products = await prisma.product.findMany({
            include: { productModels: true }
        });

        console.log("All Products Image Data:");
        products.forEach(p => {
            console.log(`- ID: ${p.id}, Name: ${p.name}`);
            console.log(`  Product Image: ${p.imageUrl}`);
            p.productModels.forEach(m => {
                console.log(`  Model [${m.name}] Image: ${m.imageUrl}`);
            });
        });

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkAllProducts();
