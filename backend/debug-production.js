const prisma = require('./utils/prismaClient');

async function debugProduction() {
    console.log('--- Production Diagnostic Start ---');
    console.log('NODE_ENV:', process.env.NODE_ENV);
    console.log('PORT:', process.env.PORT);
    console.log('DATABASE_URL length:', process.env.DATABASE_URL ? process.env.DATABASE_URL.length : 'MISSING');
    console.log('JWT_SECRET present:', !!process.env.JWT_SECRET);

    try {
        console.log('\n⏳ Testing Database connection...');
        await prisma.$connect();
        console.log('✅ Database connected successfully.');

        const userCount = await prisma.user.count();
        console.log(`✅ User table exists and has ${userCount} records.`);

        const settings = await prisma.systemSetting.findMany({ take: 1 });
        console.log('✅ SystemSetting table accessible.');

    } catch (error) {
        console.error('\n❌ DIAGNOSTIC FAILURE:');
        console.error('Error Code:', error.code);
        console.error('Error Message:', error.message);
        if (error.message.includes('PrismaClient could not find')) {
            console.error('💡 TIP: It seems Prisma engine is missing for this platform. Run "npx prisma generate" on the server.');
        }
    } finally {
        await prisma.$disconnect();
        console.log('\n--- Diagnostic Complete ---');
    }
}

debugProduction();
