const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
  try {
    const sales = await prisma.onlineSale.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        fromBranch: { select: { id: true, name: true } },
        toBranch: { select: { id: true, name: true } },
        onlineReceive: true
      }
    });

    console.log('--- Last 10 Online Sales ---');
    sales.forEach(s => {
      console.log(`ID: ${s.id}, No: ${s.transferNo}, Status: ${s.status}, From: ${s.fromBranch?.name} (${s.fromBranchId}), To: ${s.toBranch?.name} (${s.toBranchId}), Visible: ${s.visibleInReceive}, Received: ${s.isReceived}, RecLink: ${s.onlineReceive ? 'YES' : 'NO'}`);
    });

    // Check a specific user's branch if possible? No, but let's see which users are assigned to which branch
    const users = await prisma.user.findMany({
        take: 5,
        select: { id: true, username: true, branchId: true, branch: { select: { name: true } } }
    });
    console.log('--- Sample Users ---');
    users.forEach(u => {
        console.log(`ID: ${u.id}, User: ${u.username}, Branch: ${u.branch?.name} (${u.branchId})`);
    });

  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
}

checkData();
