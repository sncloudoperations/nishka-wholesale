const prisma = require('../utils/prismaClient');

async function checkConfig() {
    console.log("Checking Sales Posting Configuration...");

    const requiredRoles = ['METAL_SALES', 'MAKING_COLLECTED', 'TAX_OUTPUT', 'STONE_SALES', 'ROUND_OFF'];
    const type = 'SALES';

    const rules = await prisma.transactionPosting.findMany({
        where: {
            transactionType: type,
            role: { in: requiredRoles }
        },
        include: { ledger: true }
    });

    console.log(`Found ${rules.length} / ${requiredRoles.length} rules.`);

    requiredRoles.forEach(role => {
        const rule = rules.find(r => r.role === role);
        if (rule) {
            console.log(`[OK] ${role} -> Ledger: ${rule.ledger?.name}`);
        } else {
            console.log(`[MISSING] ${role}`);
        }
    });

    // Check Party Ledger resolution logic (simulated)
    console.log("\nChecking Default Concept Ledgers:");
    const defaults = ['Cash-in-Hand', 'Sales Account', 'Sundry Debtors']; // Common ones
    for (const name of defaults) {
        const l = await prisma.ledger.findFirst({ where: { name } });
        console.log(`${name}: ${l ? 'Found' : 'MISSING'}`);
    }
}

checkConfig()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
