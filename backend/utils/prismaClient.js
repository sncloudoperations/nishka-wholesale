const { PrismaClient } = require('../generated/client_v3');
const logger = require('./logger');

let prisma;

if (process.env.NODE_ENV === 'production') {
  const dbUrl = process.env.DATABASE_URL;
  // Standard connection pooling for production
  const separator = dbUrl.includes('?') ? '&' : '?';
  const pooledUrl = `${dbUrl}${separator}connection_limit=20&pool_timeout=30`;

  prisma = new PrismaClient({
    datasources: {
      db: {
        url: pooledUrl
      }
    },
    log: ['error', 'warn']
  });
} else {
  // Prevent multiple instances in development during hot-reloads
  if (!global.prisma) {
    global.prisma = new PrismaClient({
      log: ['query', 'error', 'warn']
    });
    logger.info('🆕 New PrismaClient instance initialized (Development)');
  }
  prisma = global.prisma;
}

// Initial connection check
prisma.$connect()
  .then(() => logger.info('🔌 Prisma connected to Database.'))
  .catch((err) => logger.error('❌ Prisma connection failed:', err));

module.exports = prisma;
