const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function debugJobCards() {
    try {
        console.log("Attempting to fetch job cards...");
        const jobCards = await prisma.jobCard.findMany({
            include: {
                model: true,
                issues: true,
                receipts: true,
            },
        });
        console.log("Success! Job cards count:", jobCards.length);
    } catch (error) {
        console.error("FATAL ERROR:", error);
    } finally {
        await prisma.$disconnect();
    }
}

debugJobCards();
