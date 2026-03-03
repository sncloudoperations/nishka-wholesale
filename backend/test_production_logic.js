const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testEndpoint() {
    try {
        // 1. Find an admin user
        const admin = await prisma.user.findFirst({
            where: { role: 'admin' }
        });

        console.log("Testing with admin:", admin ? admin.username : "NONE");
        if (admin) {
            const isAdmin = admin.role === 'admin';
            const where = isAdmin ? {} : { branchId: admin.branchId };
            console.log("Admin Query 'where':", JSON.stringify(where));

            const results = await prisma.jobCard.findMany({
                where,
                include: { model: true, issues: true, receipts: true }
            });
            console.log("Admin results count:", results.length);
        }

        // 2. Find a non-admin user
        const staff = await prisma.user.findFirst({
            where: { role: { not: 'admin' } }
        });

        console.log("Testing with staff:", staff ? staff.username : "NONE");
        if (staff) {
            const isAdmin = staff.role === 'admin';
            // Simulate the bug: if branchId is null and not admin
            const where = isAdmin ? {} : { branchId: staff.branchId };
            console.log("Staff Query 'where':", JSON.stringify(where));

            try {
                const results = await prisma.jobCard.findMany({
                    where,
                    include: { model: true, issues: true, receipts: true }
                });
                console.log("Staff results count:", results.length);
            } catch (e) {
                console.error("Staff Query FAILED:", e.message);
                if (e.message.includes("must not be null")) {
                    console.log("POSSIBLE BUG CONFIRMED: branchId is null for this user!");
                }
            }
        }
    } catch (error) {
        console.error("Test failed:", error);
    } finally {
        await prisma.$disconnect();
    }
}

testEndpoint();
