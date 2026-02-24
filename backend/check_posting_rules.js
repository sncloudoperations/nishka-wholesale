const prisma = require('./utils/prismaClient');

async function checkRules() {
    try {
        const rules = await prisma.transactionPosting.findMany({
            where: {
                transactionType: { in: ['PURCHASE', 'PAYMENT'] }
            }
        });
        console.log("Current PURCHASE & PAYMENT Posting Rules:");
        console.table(rules);
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

checkRules();
