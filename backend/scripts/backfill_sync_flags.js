const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function backfill() {
  try {
    console.log('--- Starting Backfill for OnlineSale Sync Flags ---');
    
    // Set visibleInReceive = true for all DISPATCHED, READY, SENT sales that are not received
    const result = await prisma.onlineSale.updateMany({
      where: {
        status: { in: ['DISPATCHED', 'READY', 'SENT'] },
        isReceived: false,
        visibleInReceive: false
      },
      data: {
        visibleInReceive: true
      }
    });

    console.log(`Updated ${result.count} records to visibleInReceive = true`);

    // Ensure all RECEIVED sales have isReceived = true and visibleInReceive = false
    const resultReceived = await prisma.onlineSale.updateMany({
      where: {
        status: 'RECEIVED',
        OR: [
            { isReceived: false },
            { visibleInReceive: true }
        ]
      },
      data: {
        isReceived: true,
        visibleInReceive: false
      }
    });

    console.log(`Updated ${resultReceived.count} records to isReceived = true and visibleInReceive = false`);

  } catch (err) {
    console.error('Backfill Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

backfill();
