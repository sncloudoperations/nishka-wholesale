const dotenv = require('dotenv');
const path = require('path');
const logger = require('./logger');

// Load .env from backend root if not already loaded
dotenv.config({ path: path.join(__dirname, '../.env') });

const requiredEnvVars = [
    'DATABASE_URL',
    'JWT_SECRET',
    'PORT',
    'FRONTEND_URL'
];

const validateEnv = () => {
    const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);

    if (missing.length > 0) {
        logger.error('❌ Missing required environment variables:');
        missing.forEach(m => logger.error(`   - ${m}`));
        process.exit(1);
    }

    logger.info('✅ Environment variables validated.');
    logger.info(`📡 Backend Port: ${process.env.PORT}`);
    logger.info(`🌐 Frontend URL: ${process.env.FRONTEND_URL}`);
    logger.info(`🛠️  Node Environment: ${process.env.NODE_ENV || 'development'}`);
};

module.exports = { validateEnv };
