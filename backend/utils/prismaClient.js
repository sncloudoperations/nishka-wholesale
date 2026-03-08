const { PrismaClient } = require('../generated/client_v3');

let prisma;

if (process.env.NODE_ENV === 'production') {
  const dbUrl = process.env.DATABASE_URL;
  const separator = dbUrl.includes('?') ? '&' : '?';
  prisma = new PrismaClient({
    datasources: {
      db: {
        url: `${dbUrl}${separator}connection_limit=20&pool_timeout=30`
      }
    }
  });
} else {
  if (!global.prisma) {
    global.prisma = new PrismaClient();
  }
  prisma = global.prisma;
}

module.exports = prisma;
