const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Refining Transaction Postings for SALES ---');

    const getLedger = async (name) => {
        const l = await prisma.ledger.findUnique({ where: { name } });
        if (!l) {
            console.warn(`! Ledger not found: ${name}. Skipping rule configuration.`);
            return null;
        }
        return l.id;
    };

    const categories = await prisma.category.findMany();

    const rules = [
        // 1. ROUND_OFF -> dedicated "Round Off" ledger
        { role: 'ROUND_OFF', ledger: 'Round Off', side: 'DEBIT', amountField: 'roundOffAmount' },

        // 2. GST Splits (Individual components)
        { role: 'TAX_CGST_OUTPUT', ledger: 'Output CGST', side: 'CREDIT' },
        { role: 'TAX_SGST_OUTPUT', ledger: 'Output SGST', side: 'CREDIT' },
        { role: 'TAX_IGST_OUTPUT', ledger: 'Output IGST', side: 'CREDIT' },

        // 3. Hallmarking
        { role: 'HALLMARKING_INCOME', ledger: 'Hallmarking Charges', side: 'CREDIT' },

        // 4. Making & Stone (Global fallbacks)
        { role: 'MAKING_COLLECTED', ledger: 'Making Charges Collected', side: 'CREDIT' },
        { role: 'STONE_SALES', ledger: 'Stone Sales', side: 'CREDIT' }
    ];

    // Apply Global Rules
    for (const r of rules) {
        const ledgerId = await getLedger(r.ledger);
        if (!ledgerId) continue;

        const existing = await prisma.transactionPosting.findFirst({
            where: {
                transactionType: 'SALES',
                role: r.role,
                categoryId: null
            }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: {
                    ledgerId,
                    side: r.side,
                    amountField: r.amountField || null,
                    isSystem: true
                }
            });
        } else {
            await prisma.transactionPosting.create({
                data: {
                    transactionType: 'SALES',
                    role: r.role,
                    ledgerId,
                    side: r.side,
                    amountField: r.amountField || null,
                    isSystem: true
                }
            });
        }
        console.log(`+ Global Rule: [SALES -> ${r.role}] -> ${r.ledger}`);
    }

    // 5. Category Specific Metal Sales
    // We'll map "GOLD", "Gold", "18k Gold" etc to "Gold Sales"
    const goldCats = categories.filter(c => c.name.toLowerCase().includes('gold') || c.name.toLowerCase().includes('bullion') || c.name.toLowerCase().includes('bar'));
    const goldSalesLedgerId = await getLedger('Gold Sales');

    if (goldSalesLedgerId) {
        for (const cat of goldCats) {
            const existing = await prisma.transactionPosting.findFirst({
                where: {
                    transactionType: 'SALES',
                    role: 'METAL_SALES',
                    categoryId: cat.id
                }
            });

            if (existing) {
                await prisma.transactionPosting.update({
                    where: { id: existing.id },
                    data: { ledgerId: goldSalesLedgerId, side: 'CREDIT' }
                });
            } else {
                await prisma.transactionPosting.create({
                    data: {
                        transactionType: 'SALES',
                        role: 'METAL_SALES',
                        categoryId: cat.id,
                        ledgerId: goldSalesLedgerId,
                        side: 'CREDIT'
                    }
                });
            }
            console.log(`+ Category Rule: [SALES -> METAL_SALES -> ${cat.name}] -> Gold Sales`);
        }
    }

    // Diamond category mapping
    const diamondCat = categories.find(c => c.name.toLowerCase().includes('diamond'));
    const diamondSalesLedgerId = await getLedger('Diamond Sales');
    if (diamondCat && diamondSalesLedgerId) {
        const existing = await prisma.transactionPosting.findFirst({
            where: {
                transactionType: 'SALES',
                role: 'METAL_SALES',
                categoryId: diamondCat.id
            }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: { ledgerId: diamondSalesLedgerId, side: 'CREDIT' }
            });
        } else {
            await prisma.transactionPosting.create({
                data: {
                    transactionType: 'SALES',
                    role: 'METAL_SALES',
                    categoryId: diamondCat.id,
                    ledgerId: diamondSalesLedgerId,
                    side: 'CREDIT'
                }
            });
        }
        console.log(`+ Category Rule: [SALES -> METAL_SALES -> ${diamondCat.name}] -> Diamond Sales`);
    }

    console.log('--- Done ---');
}

main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
