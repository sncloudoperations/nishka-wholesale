const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Users and Basic Setup...');

    // 1. Create Company Profile
    const company = await prisma.companyProfile.upsert({
        where: { id: 1 },
        update: {},
        create: {
            companyName: 'Jewellery Store',
            address: 'Main Street, City',
            phone: '9876543210',
            email: 'admin@jewellery.com',
            state: 'KERALA', // Default state
            currencyCode: 'INR',
            currencySymbol: '₹',
            country: 'India'
        }
    });
    console.log('Company Profile verified.');

    // 2. Create Head Office Branch
    const branch = await prisma.branch.upsert({
        where: { id: 1 },
        update: {},
        create: {
            name: 'Head Office',
            type: 'HEAD_OFFICE',
            address: 'Main Street',
            isActive: true
        }
    });
    console.log('Head Office Branch verified.');

    // 3. Create Admin User
    const hashedPassword = await bcrypt.hash('123456', 10);
    const admin = await prisma.user.upsert({
        where: { username: 'admin' },
        update: {
            password: hashedPassword
        },
        create: {
            username: 'admin',
            password: hashedPassword,
            name: 'System Admin',
            role: 'admin',
            branchId: branch.id, // Associate with Head Office
            allowedModules: ["dashboard", "master", "purchase", "sales", "accounting", "reports", "users", "settings"]
        }
    });
    console.log(`Admin User verified: ${admin.username} / 123456`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
