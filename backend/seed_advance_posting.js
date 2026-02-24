const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seed() {
    try {
        console.log('Seeding Customer Advance Posting Rules...');

        // 1. Ensure "Customer Advances" group exists under Current Liabilities (ID 21 usually)
        let liabilitiesGroup = await prisma.accountGroup.findFirst({ where: { name: 'Current Liabilities' } });
        if (!liabilitiesGroup) {
            liabilitiesGroup = await prisma.accountGroup.findFirst({ where: { name: 'Liabilities' } });
        }

        const advanceGroup = await prisma.accountGroup.upsert({
            where: { name: 'Customer Advances' },
            update: {},
            create: {
                name: 'Customer Advances',
                groupType: 'LIABILITIES',
                parentId: liabilitiesGroup?.id || null
            }
        });
        console.log('Account Group:', advanceGroup.name);

        // 2. Ensure "Customer Advance" liability ledger exists
        const advanceLedger = await prisma.ledger.upsert({
            where: { name: 'Customer Advance' },
            update: {},
            create: {
                name: 'Customer Advance',
                groupId: advanceGroup.id,
                balanceType: 'CREDIT',
                openingBalance: 0,
                description: 'Liability account for customer advances'
            }
        });
        console.log('Ledger:', advanceLedger.name);

        // 3. Find Cash and Bank Ledgers
        const cashLedger = await prisma.ledger.findFirst({ where: { name: 'Cash' } });
        const bankLedger = await prisma.ledger.findFirst({ where: { name: { contains: 'Bank' } } });

        if (!cashLedger) throw new Error('Cash ledger not found');
        if (!bankLedger) console.warn('Bank ledger not found, using ID 3 as fallback if possible');

        // Jump to debtors group (ID 12 or find by name)
        let debtorsGroup = await prisma.accountGroup.findFirst({ where: { name: 'Sundry Debtors' } });
        const debtorsLedger = await prisma.ledger.findFirst({ where: { groupId: debtorsGroup.id } });

        // 4. Create Posting Rules for CUSTOMER_ADVANCE
        await prisma.transactionPosting.deleteMany({
            where: { transactionType: 'CUSTOMER_ADVANCE' }
        });

        const rules = [
            {
                transactionType: 'CUSTOMER_ADVANCE',
                role: 'CUSTOMER',
                label: 'Advance Booking (Against Customer)',
                ledgerId: debtorsLedger.id, // Placeholder for dynamic resolution
                side: 'DEBIT',
                postingMethod: 'SUM',
                amountField: 'amountPaid', // CORE: Full advanceAmount
                isSystem: true
            },
            {
                transactionType: 'CUSTOMER_ADVANCE',
                role: 'CUSTOMER_ADVANCE_ACCOUNT',
                label: 'Customer Advance (Liability)',
                ledgerId: advanceLedger.id,
                side: 'CREDIT',
                postingMethod: 'SUM',
                amountField: 'amountPaid',
                isSystem: true
            }
        ];

        for (const rule of rules) {
            await prisma.transactionPosting.create({
                data: rule
            });
        }

        console.log('Posting rules seeded successfully.');

    } catch (err) {
        console.error('Seed Error:', err);
    } finally {
        await prisma.$disconnect();
    }
}

seed();
