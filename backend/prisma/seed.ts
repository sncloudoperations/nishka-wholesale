import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
    try {
        console.log('--- Starting System Master Initialization ---');
        
        // Check if database URL is present
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL is not set in environment variables');
        }

        // 1. Company Profile
        console.log('Seeding Company Profile...');
        await prisma.companyProfile.upsert({
            where: { id: 1 },
            update: {},
            create: {
                companyName: 'Jewellery ERP Store',
                address: 'Main Commercial Street',
                phone: '9876543210',
                email: 'admin@jewelleryerp.com',
                state: 'KERALA',
                currencyCode: 'INR',
                currencySymbol: '₹',
                country: 'India',
                taxSystem: 'GST'
            }
        });

        // 2. Head Office Branch
        console.log('Seeding Head Office...');
        const branch = await prisma.branch.upsert({
            where: { id: 1 },
            update: {},
            create: {
                name: 'Head Office',
                type: 'HEAD_OFFICE',
                address: 'Main Street',
                isActive: true,
                state: 'KERALA',
                country: 'India'
            }
        });

        // 3. Admin User
        console.log('Seeding Admin User...');
        const hashedPassword = await bcrypt.hash('admin123', 10);
        const allModules = ["DASHBOARD", "MASTER", "PURCHASE", "SALES", "ACCOUNTING", "REPORTS", "USERS", "SETTINGS", "INVENTORY", "CRM", "HRMS", "OMS", "PRODUCTION", "SCHEMES"];
        
        await prisma.user.upsert({
            where: { username: 'admin' },
            update: { allowedModules: allModules },
            create: {
                username: 'admin',
                password: hashedPassword,
                name: 'System Admin',
                role: 'admin',
                branchId: branch.id,
                allowedModules: allModules,
                isActive: true
            }
        });

        // 4. Indian States
        console.log('Seeding Geographical Data (States)...');
        const states = [
            { code: '01', name: 'Jammu & Kashmir' }, { code: '02', name: 'Himachal Pradesh' },
            { code: '03', name: 'Punjab' }, { code: '04', name: 'Chandigarh' },
            { code: '05', name: 'Uttarakhand' }, { code: '06', name: 'Haryana' },
            { code: '07', name: 'Delhi' }, { code: '08', name: 'Rajasthan' },
            { code: '09', name: 'Uttar Pradesh' }, { code: '10', name: 'Bihar' },
            { code: '11', name: 'Sikkim' }, { code: '12', name: 'Arunachal Pradesh' },
            { code: '13', name: 'Nagaland' }, { code: '14', name: 'Manipur' },
            { code: '15', name: 'Mizoram' }, { code: '16', name: 'Tripura' },
            { code: '17', name: 'Meghalaya' }, { code: '18', name: 'Assam' },
            { code: '19', name: 'West Bengal' }, { code: '20', name: 'Jharkhand' },
            { code: '21', name: 'Odisha' }, { code: '22', name: 'Chhattisgarh' },
            { code: '23', name: 'Madhya Pradesh' }, { code: '24', name: 'Gujarat' },
            { code: '25', name: 'Daman & Diu' }, { code: '26', name: 'Dadra & Nagar Haveli' },
            { code: '27', name: 'Maharashtra' }, { code: '28', name: 'Andhra Pradesh' },
            { code: '29', name: 'Karnataka' }, { code: '30', name: 'Goa' },
            { code: '31', name: 'Lakshadweep' }, { code: '32', name: 'Kerala' },
            { code: '33', name: 'Tamil Nadu' }, { code: '34', name: 'Puducherry' },
            { code: '35', name: 'Andaman & Nicobar Islands' }, { code: '36', name: 'Telangana' },
            { code: '37', name: 'Andhra Pradesh (New)' }, { code: '38', name: 'Ladakh' }
        ];
        for (const s of states) {
            await prisma.state.upsert({
                where: { name: s.name },
                update: { code: s.code },
                create: { name: s.name, code: s.code, country: 'India' }
            });
        }

        // 5. Chart of Accounts (Tally Style)
        console.log('Seeding Professional Chart of Accounts...');
        const hierarchy = [
            { name: 'Assets', type: 'ASSETS', children: [
                { name: 'Current Assets', children: [
                    { name: 'Bank Accounts', ledgers: ['Main Bank A/c'] },
                    { name: 'Cash-in-Hand', ledgers: ['Cash Account'] },
                    { name: 'Stock-in-Hand', ledgers: ['Gold Stock A/c', 'Silver Stock A/c', 'Stone Stock A/c'] },
                    { name: 'Sundry Debtors', ledgers: ['Walk-in Customer'] },
                    { name: 'Loans & Advances (Asset)', ledgers: ['Staff Advance'] }
                ]},
                { name: 'Fixed Assets', ledgers: ['Furniture & Fixtures', 'Office Equipment', 'Building', 'Land'] }
            ]},
            { name: 'Liabilities', type: 'LIABILITIES', children: [
                { name: 'Current Liabilities', children: [
                    { name: 'Sundry Creditors', ledgers: ['Sundry Creditors'] },
                    { name: 'Duties & Taxes', ledgers: ['Input CGST', 'Output CGST', 'Input SGST', 'Output SGST', 'Input IGST', 'Output IGST', 'Cess Account'] },
                    { name: 'Customer Advances', ledgers: ['Customer Advance'] },
                    { name: 'Provisions', ledgers: ['Salary Payable', 'Rent Payable'] }
                ]},
                { name: 'Loans (Liability)', children: [
                    { name: 'Bank OD A/c', ledgers: [] },
                    { name: 'Secure Loans', ledgers: [] },
                    { name: 'Unsecure Loans', ledgers: [] }
                ]}
            ]},
            { name: 'Income', type: 'INCOME', children: [
                { name: 'Sales Accounts', ledgers: ['Gold Sales', 'Silver Sales', 'Diamond Sales', 'Old Gold Sales'] },
                { name: 'Direct Incomes', ledgers: ['Making Charges Collected', 'Hallmarking Collected', 'HUID Collected', 'Certification Charges Collected'] },
                { name: 'Indirect Incomes', ledgers: ['Discount Received', 'Interest Received'] }
            ]},
            { name: 'Expenses', type: 'EXPENSES', children: [
                { name: 'Purchase Accounts', ledgers: ['Gold Purchase', 'Silver Purchase', 'Diamond Purchase', 'Old Gold Purchase'] },
                { name: 'Direct Expenses', ledgers: ['Making Charges Paid', 'Wages', 'Hallmarking Paid', 'HUID Paid'] },
                { name: 'Indirect Expenses', ledgers: ['Rent', 'Salaries', 'Round Off Expense', 'Discount Allowed', 'Ad Expenses', 'Electricity Charges'] }
            ]},
            { name: 'Equity', type: 'EQUITY', ledgers: ["Capital Account", "Reserves & Surplus"] }
        ];

        async function seedGroups(data: any, parentId: number | null = null, groupType: string | null = null) {
            const type = data.type || groupType || 'ASSETS';
            const group = await prisma.accountGroup.upsert({
                where: { name: data.name },
                update: { groupType: type },
                create: { name: data.name, groupType: type, parentId: parentId, isSystem: true }
            });

            if (data.children) {
                for (const child of data.children) {
                    await seedGroups(child, group.id, type);
                }
            }

            if (data.ledgers) {
                for (const lName of data.ledgers) {
                    await prisma.ledger.upsert({
                        where: { name: lName },
                        update: {},
                        create: {
                            name: lName,
                            groupId: group.id,
                            balanceType: ['ASSETS', 'EXPENSES'].includes(type) ? 'DEBIT' : 'CREDIT',
                            isSystem: true,
                            openingBalance: 0
                        }
                    });
                }
            }
        }

        for (const root of hierarchy) {
            await seedGroups(root);
        }

        // 6. Transaction Types
        console.log('Seeding Transaction Types...');
        const transTypes = [
            { name: 'Sales', linkedType: 'Sales' },
            { name: 'Sales Return', linkedType: 'SalesReturn' },
            { name: 'Purchase', linkedType: 'Purchase' },
            { name: 'Purchase Return', linkedType: 'PurchaseReturn' },
            { name: 'Old Gold', linkedType: 'OldGold' },
            { name: 'Receipt', linkedType: 'Receipt' },
            { name: 'Payment', linkedType: 'Payment' },
            { name: 'Journal', linkedType: 'Journal' },
            { name: 'Contra', linkedType: 'Contra' }
        ];
        for (const t of transTypes) {
            await prisma.transactionType.upsert({
                where: { name: t.name },
                update: {},
                create: t
            });
        }

        // 7. Transaction Posting Rules
        console.log('Seeding Posting Rules...');
        const rules = [
            { type: 'SALES', role: 'MAIN_ACCOUNT', side: 'DEBIT', ledger: 'Walk-in Customer' },
            { type: 'SALES', role: 'METAL_SALES', side: 'CREDIT', ledger: 'Gold Sales' },
            { type: 'SALES', role: 'MAKING_COLLECTED', side: 'CREDIT', ledger: 'Making Charges Collected' },
            { type: 'SALES', role: 'STONE_SALES', side: 'CREDIT', ledger: 'Stone Stock A/c' },
            { type: 'SALES', role: 'TAX_CGST', side: 'CREDIT', ledger: 'Output CGST' },
            { type: 'SALES', role: 'TAX_SGST', side: 'CREDIT', ledger: 'Output SGST' },
            { type: 'SALES', role: 'TAX_IGST', side: 'CREDIT', ledger: 'Output IGST' },
            { type: 'SALES', role: 'TAX_CGST_OUTPUT', side: 'CREDIT', ledger: 'Output CGST' },
            { type: 'SALES', role: 'TAX_SGST_OUTPUT', side: 'CREDIT', ledger: 'Output SGST' },
            { type: 'SALES', role: 'TAX_IGST_OUTPUT', side: 'CREDIT', ledger: 'Output IGST' },
            { type: 'SALES', role: 'CESS', side: 'CREDIT', ledger: 'Cess Account' },
            { type: 'SALES', role: 'HALLMARK', side: 'CREDIT', ledger: 'Hallmarking Collected' },
            { type: 'SALES', role: 'HUID', side: 'CREDIT', ledger: 'HUID Collected' },
            { type: 'SALES', role: 'DISCOUNT', side: 'DEBIT', ledger: 'Discount Allowed' },
            { type: 'SALES', role: 'DISCOUNT_ALLOWED', side: 'DEBIT', ledger: 'Discount Allowed' },
            { type: 'SALES', role: 'ROUND_OFF', side: 'CREDIT', ledger: 'Round Off Expense' },
            { type: 'SALES', role: 'OLD_GOLD', side: 'DEBIT', ledger: 'Old Gold Sales' },
            
            // PURCHASE (Wholesale)
            { type: 'PURCHASE', role: 'SUPPLIER',        side: 'CREDIT', ledger: 'Sundry Creditors',     amountField: 'totalAmount' },
            { type: 'PURCHASE', role: 'METAL_PURCHASE',  side: 'DEBIT',  ledger: 'Gold Purchase',         amountField: 'metalAmt' },
            { type: 'PURCHASE', role: 'MAKING_CHARGE',   side: 'DEBIT',  ledger: 'Making Charges Paid',   amountField: 'makingAmt' },
            { type: 'PURCHASE', role: 'TAX_CGST',        side: 'DEBIT',  ledger: 'Input CGST',            amountField: 'taxAmt' },
            { type: 'PURCHASE', role: 'TAX_SGST',        side: 'DEBIT',  ledger: 'Input SGST',            amountField: 'taxAmt' },
            { type: 'PURCHASE', role: 'TAX_IGST',        side: 'DEBIT',  ledger: 'Input IGST',            amountField: 'taxAmt' },
            { type: 'PURCHASE', role: 'TAX_CGST_INPUT',  side: 'DEBIT',  ledger: 'Input CGST',            amountField: 'taxAmt' },
            { type: 'PURCHASE', role: 'TAX_SGST_INPUT',  side: 'DEBIT',  ledger: 'Input SGST',            amountField: 'taxAmt' },
            { type: 'PURCHASE', role: 'TAX_IGST_INPUT',  side: 'DEBIT',  ledger: 'Input IGST',            amountField: 'taxAmt' },
            { type: 'PURCHASE', role: 'HUID',            side: 'DEBIT',  ledger: 'HUID Paid',             amountField: 'huidAmt' },
            { type: 'PURCHASE', role: 'OLD_GOLD',        side: 'CREDIT', ledger: 'Old Gold Purchase',     amountField: 'oldGoldAmt' },
            { type: 'PURCHASE', role: 'ROUND_OFF',       side: 'DEBIT',  ledger: 'Round Off Expense',     amountField: 'roundOffAmount' },
            
            // RETAIL_PURCHASE
            { type: 'RETAIL_PURCHASE', role: 'SUPPLIER',        side: 'CREDIT', ledger: 'Sundry Creditors',   amountField: 'totalAmount' },
            { type: 'RETAIL_PURCHASE', role: 'METAL_PURCHASE',  side: 'DEBIT',  ledger: 'Gold Purchase',       amountField: 'metalAmt' },
            { type: 'RETAIL_PURCHASE', role: 'MAKING_CHARGE',   side: 'DEBIT',  ledger: 'Making Charges Paid', amountField: 'makingAmt' },
            { type: 'RETAIL_PURCHASE', role: 'TAX_CGST_INPUT',  side: 'DEBIT',  ledger: 'Input CGST',          amountField: 'taxAmt' },
            { type: 'RETAIL_PURCHASE', role: 'TAX_SGST_INPUT',  side: 'DEBIT',  ledger: 'Input SGST',          amountField: 'taxAmt' },
            { type: 'RETAIL_PURCHASE', role: 'TAX_IGST_INPUT',  side: 'DEBIT',  ledger: 'Input IGST',          amountField: 'taxAmt' },
            { type: 'RETAIL_PURCHASE', role: 'HUID',            side: 'DEBIT',  ledger: 'HUID Paid',           amountField: 'huidAmt' },
            { type: 'RETAIL_PURCHASE', role: 'ROUND_OFF',       side: 'DEBIT',  ledger: 'Round Off Expense',   amountField: 'roundOffAmount' },

            { type: 'RECEIPT', role: 'ADVANCE', side: 'CREDIT', ledger: 'Customer Advance' },
            { type: 'RECEIPT', role: 'CREDIT_SETTLE', side: 'CREDIT', ledger: 'Walk-in Customer' },
            { type: 'RECEIPT', role: 'DISCOUNT', side: 'DEBIT', ledger: 'Discount Allowed' },
            { type: 'CONTRA', role: 'CASH', side: 'DEBIT', ledger: 'Cash Account' },
            { type: 'CONTRA', role: 'BANK', side: 'DEBIT', ledger: 'Main Bank A/c' },
            // Purchase Return Rules
            { type: 'PURCHASE_RETURN', role: 'MAIN_ACCOUNT', side: 'DEBIT', ledger: 'Sundry Creditors' },
            { type: 'PURCHASE_RETURN', role: 'METAL_PURCHASE', side: 'CREDIT', ledger: 'Gold Purchase' },
            { type: 'PURCHASE_RETURN', role: 'MAKING_CHARGE', side: 'CREDIT', ledger: 'Making Charges Paid' },
            { type: 'PURCHASE_RETURN', role: 'TAX_CGST', side: 'CREDIT', ledger: 'Input CGST' },
            { type: 'PURCHASE_RETURN', role: 'TAX_SGST', side: 'CREDIT', ledger: 'Input SGST' },
            { type: 'PURCHASE_RETURN', role: 'TAX_IGST', side: 'CREDIT', ledger: 'Input IGST' },
            { type: 'PURCHASE_RETURN', role: 'HUID', side: 'CREDIT', ledger: 'HUID Paid' },
            // Sales Return Rules
            { type: 'SALES_RETURN', role: 'MAIN_ACCOUNT', side: 'CREDIT', ledger: 'Walk-in Customer' },
            { type: 'SALES_RETURN', role: 'METAL_SALES', side: 'DEBIT', ledger: 'Gold Sales' },
            { type: 'SALES_RETURN', role: 'MAKING_COLLECTED', side: 'DEBIT', ledger: 'Making Charges Collected' },
            { type: 'SALES_RETURN', role: 'TAX_CGST', side: 'DEBIT', ledger: 'Output CGST' },
            { type: 'SALES_RETURN', role: 'TAX_SGST', side: 'DEBIT', ledger: 'Output SGST' },
            { type: 'SALES_RETURN', role: 'TAX_IGST', side: 'DEBIT', ledger: 'Output IGST' },

            // ONLINE_SALE Rules (Dispatch/Submit side)
            { type: 'ONLINE_SALE', role: 'MAIN_ACCOUNT', side: 'DEBIT', ledger: 'Walk-in Customer' },
            { type: 'ONLINE_SALE', role: 'METAL_SALES', side: 'CREDIT', ledger: 'Gold Sales' },
            { type: 'ONLINE_SALE', role: 'MAKING_COLLECTED', side: 'CREDIT', ledger: 'Making Charges Collected' },
            { type: 'ONLINE_SALE', role: 'STONE_SALES', side: 'CREDIT', ledger: 'Stone Stock A/c' },
            { type: 'ONLINE_SALE', role: 'TAX_CGST', side: 'CREDIT', ledger: 'Output CGST' },
            { type: 'ONLINE_SALE', role: 'TAX_SGST', side: 'CREDIT', ledger: 'Output SGST' },
            { type: 'ONLINE_SALE', role: 'TAX_IGST', side: 'CREDIT', ledger: 'Output IGST' },
            { type: 'ONLINE_SALE', role: 'ROUND_OFF', side: 'CREDIT', ledger: 'Round Off Expense' },

            // ONLINE_SALE_RECEIPT Rules (Receive side)
            { type: 'ONLINE_SALE_RECEIPT', role: 'MAIN_ACCOUNT', side: 'DEBIT', ledger: 'Gold Stock A/c' },
            { type: 'ONLINE_SALE_RECEIPT', role: 'PAYMENT_ACCOUNT', side: 'CREDIT', ledger: 'Sundry Debtors' }
        ];

        for (const r of rules) {
            const ledger = await prisma.ledger.findUnique({ where: { name: r.ledger } });
            if (ledger) {
                const existing = await prisma.transactionPosting.findFirst({
                    where: { transactionType: r.type, role: r.role, categoryId: null }
                });
                if (existing) {
                    await prisma.transactionPosting.update({
                        where: { id: existing.id },
                        data: { ledgerId: ledger.id, side: r.side as any, amountField: (r as any).amountField || null }
                    });
                } else {
                    await prisma.transactionPosting.create({
                        data: {
                            transactionType: r.type,
                            role: r.role,
                            ledgerId: ledger.id,
                            side: r.side as any,
                            amountField: (r as any).amountField || null,
                            isSystem: true,
                            label: r.role.replace(/_/g, ' ')
                        }
                    });
                }
            }
        }

        // 8. Planet Tax Free Configuration
        console.log('Seeding Planet Tax Free Configuration...');
        await prisma.planetConfig.upsert({
            where: { id: 1 },
            update: {},
            create: {
                merchantId: 'MERC-MOCK-12345',
                terminalId: 'TERM-MOCK-001',
                apiKey: 'MOCK-API-KEY-PLANET-UAE',
                outletId: 'OUTLET-001',
                countryCode: 'AE',
                vatRate: 5.0,
                serviceFee: 10.0
            }
        });

        console.log('--- System Master Initialization Completed ---');
    } catch (error) {
        const errorMsg = error instanceof Error ? error.stack : String(error);
        console.error('CRITICAL SEED ERROR:', error);
        fs.writeFileSync('seed-error.log', errorMsg || 'Unknown error');
        process.exit(1);
    }
}

main()
    .finally(async () => {
        await prisma.$disconnect();
    });
