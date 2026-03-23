const fs = require('fs');
const logPath = 'd:/jewellery-/tmp/check_results.txt';
function log(msg) {
  fs.appendFileSync(logPath, msg + '\n');
}
fs.writeFileSync(logPath, 'Checking Rules...\n');

try {
  require('dotenv').config({ path: 'd:/jewellery-/backend/.env' });
  const prisma = require('d:/jewellery-/backend/utils/prismaClient');

  async function check() {
    try {
      const rules = await prisma.transactionPosting.findMany({
        where: { transactionType: 'RETAIL_PURCHASE' },
        include: { ledger: true }
      });
      log(JSON.stringify(rules, null, 2));
    } catch (error) {
      log('ERROR: ' + error.message);
    } finally {
      await prisma.$disconnect();
    }
  }
  check();
} catch (e) {
  log('BOOTSTRAP ERROR: ' + e.message);
}
