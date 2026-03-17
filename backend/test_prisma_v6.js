const prisma = require('./utils/prismaClient');
async function test() {
    try {
        console.log('Testing Branch query...');
        const branch = await prisma.branch.findFirst();
        if (branch) {
            console.log(`SUCCESS: Branch found. insuranceLimit: ${branch.insuranceLimit}, insuranceLogoUrl: ${branch.insuranceLogoUrl}`);
        } else {
            console.log('SUCCESS: Branch query ran (no branches found).');
        }
    } catch (e) {
        console.error('ERROR:', e);
    } finally {
        await prisma.$disconnect();
    }
}
test();
