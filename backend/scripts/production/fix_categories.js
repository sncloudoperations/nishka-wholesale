const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Fixing Uncategorized Products ---');

    // 1. Get Categories
    const categories = await prisma.category.findMany();
    console.log('Available Categories:', categories.map(c => c.name));

    // Helper to find category by loose name
    const findCat = (nameChunk) => categories.find(c => c.name.toLowerCase().includes(nameChunk.toLowerCase()));

    // 2. Get Uncategorized Products
    const products = await prisma.product.findMany({
        where: { categoryId: null }
    });

    console.log(`Found ${products.length} uncategorized products.`);

    let updated = 0;
    for (const p of products) {
        let targetCat = null;
        const name = p.name.toLowerCase();

        if (name.includes('18k') || name.includes('18kt')) {
            targetCat = findCat('18K');
        } else if (name.includes('22k') || name.includes('22kt')) {
            targetCat = findCat('22K') || findCat('GOLD'); // Fallback
        } else if (name.includes('silver')) {
            targetCat = findCat('SILVER');
        } else if (name.includes('diamond')) {
            targetCat = findCat('DIAMOND') || findCat('STONE');
        }

        // If no match, maybe default to "General" or first available if simplistic?
        // Let's create "General" if not exists and use it as fallback?
        // Or just log it.

        if (targetCat) {
            await prisma.product.update({
                where: { id: p.id },
                data: { categoryId: targetCat.id }
            });
            console.log(`Updated [${p.name}] -> Category: ${targetCat.name}`);
            updated++;
        } else {
            console.log(`Skipped [${p.name}] - No matching category found.`);
        }
    }

    console.log(`\nFixed ${updated} products.`);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
