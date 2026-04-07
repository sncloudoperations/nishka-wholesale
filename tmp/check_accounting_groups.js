const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkGroups() {
  const groups = await prisma.accountGroup.findMany({
    select: { name: true, groupType: true }
  });
  console.log('Account Groups and their Types:');
  console.table(groups);
  
  const incomeLedgers = await prisma.ledger.findMany({
    where: { group: { groupType: { contains: 'income', mode: 'insensitive' } } },
    select: { name: true, group: { select: { name: true, groupType: true } } }
  });
  console.log('\nLedgers under Income-like groups:');
  console.table(incomeLedgers.map(l => ({ 
    Ledger: l.name, 
    Group: l.group.name, 
    GroupType: l.group.groupType 
  })));

  process.exit(0);
}

checkGroups().catch(err => {
  console.error(err);
  process.exit(1);
});
