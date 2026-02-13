const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function applyFix() {
    try {
        console.log('Starting Accounting Fix...');

        // 1. Ensure "Indirect Expenses" group exists
        let expenseGroup = await prisma.accountGroup.findFirst({
            where: { name: 'Indirect Expenses' }
        });

        if (!expenseGroup) {
            console.log('Creating "Indirect Expenses" group...');
            expenseGroup = await prisma.accountGroup.create({
                data: {
                    name: 'Indirect Expenses',
                    groupType: 'EXPENSES'
                }
            });
        }

        // 2. Ensure "Round Off" Ledger exists
        let roundOffLedger = await prisma.ledger.findUnique({
            where: { name: 'Round Off' }
        });

        if (!roundOffLedger) {
            console.log('Creating "Round Off" ledger...');
            roundOffLedger = await prisma.ledger.create({
                data: {
                    name: 'Round Off',
                    groupId: expenseGroup.id,
                    balanceType: 'DEBIT',
                    isSystem: true,
                    description: 'Automatic round off ledger for balancing transactions'
                }
            });
        }

        // 3. Ensure Purchase ROUND_OFF Rule exists
        const purchaseRule = await prisma.transactionPosting.findUnique({
            where: {
                transactionType_role: {
                    transactionType: 'PURCHASE',
                    role: 'ROUND_OFF'
                }
            }
        });

        if (!purchaseRule) {
            console.log('Creating PURCHASE ROUND_OFF rule...');
            await prisma.transactionPosting.create({
                data: {
                    transactionType: 'PURCHASE',
                    role: 'ROUND_OFF',
                    ledgerId: roundOffLedger.id,
                    side: 'DEBIT', // Side is determined dynamically by diff in dynamicPostingService.js
                    label: 'Round Off Account',
                    isSystem: true
                }
            });
        }

        // 4. Also add it for SALES for consistency if missing
        const salesRule = await prisma.transactionPosting.findUnique({
            where: {
                transactionType_role: {
                    transactionType: 'SALES',
                    role: 'ROUND_OFF'
                }
            }
        });

        if (!salesRule) {
            console.log('Creating SALES ROUND_OFF rule...');
            await prisma.transactionPosting.create({
                data: {
                    transactionType: 'SALES',
                    role: 'ROUND_OFF',
                    ledgerId: roundOffLedger.id,
                    side: 'CREDIT',
                    label: 'Round Off Account',
                    isSystem: true
                }
            });
        }

        console.log('Accounting Fix Applied Successfully!');
    } catch (err) {
        console.error('FIX FAILED:', err.message);
    } finally {
        await prisma.$disconnect();
    }
}

applyFix();
