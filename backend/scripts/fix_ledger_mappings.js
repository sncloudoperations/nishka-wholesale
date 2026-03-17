const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Fixing Ledger Mappings ---');

    const getLedger = async (name) => {
        const l = await prisma.ledger.findUnique({ where: { name } });
        return l ? l.id : null;
    };

    const rules = [
        // SALES mappings
        { type: 'SALES', role: 'TAX_CGST_OUTPUT', ledger: 'Output CGST', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_SGST_OUTPUT', ledger: 'Output SGST', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_IGST_OUTPUT', ledger: 'Output IGST', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_CGST', ledger: 'Output CGST', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_SGST', ledger: 'Output SGST', side: 'CREDIT' },
        { type: 'SALES', role: 'TAX_IGST', ledger: 'Output IGST', side: 'CREDIT' },
        { type: 'SALES', role: 'STONE_SALES', ledger: 'Stone Stock A/c', side: 'CREDIT' },
        { type: 'SALES', role: 'ROUND_OFF', ledger: 'Round Off Expense', side: 'CREDIT' },
        { type: 'SALES', role: 'DISCOUNT_ALLOWED', ledger: 'Discount Allowed', side: 'DEBIT' },

        // PURCHASE mappings
        { type: 'PURCHASE', role: 'TAX_CGST_INPUT', ledger: 'Input CGST', side: 'DEBIT' },
        { type: 'PURCHASE', role: 'TAX_SGST_INPUT', ledger: 'Input SGST', side: 'DEBIT' },
        { type: 'PURCHASE', role: 'TAX_IGST_INPUT', ledger: 'Input IGST', side: 'DEBIT' },
        { type: 'PURCHASE', role: 'TAX_CGST', ledger: 'Input CGST', side: 'DEBIT' },
        { type: 'PURCHASE', role: 'TAX_SGST', ledger: 'Input SGST', side: 'DEBIT' },
        { type: 'PURCHASE', role: 'TAX_IGST', ledger: 'Input IGST', side: 'DEBIT' },
        { type: 'PURCHASE', role: 'ROUND_OFF', ledger: 'Round Off Expense', side: 'DEBIT' }
    ];

    for (const r of rules) {
        const ledgerId = await getLedger(r.ledger);
        if (!ledgerId) {
            console.warn(`! Ledger not found: ${r.ledger}. Skipping ${r.type} -> ${r.role}`);
            continue;
        }

        const existing = await prisma.transactionPosting.findFirst({
            where: {
                transactionType: r.type,
                role: r.role,
                categoryId: null
            }
        });

        if (existing) {
            await prisma.transactionPosting.update({
                where: { id: existing.id },
                data: { ledgerId, side: r.side, isSystem: true }
            });
            console.log(`+ Updated Rule: [${r.type} -> ${r.role}] -> ${r.ledger}`);
        } else {
            await prisma.transactionPosting.create({
                data: {
                    transactionType: r.type,
                    role: r.role,
                    ledgerId,
                    side: r.side,
                    isSystem: true,
                    label: r.role.replace(/_/g, ' ')
                }
            });
            console.log(`+ Created Rule: [${r.type} -> ${r.role}] -> ${r.ledger}`);
        }
    }

    console.log('--- Done ---');
}

main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
