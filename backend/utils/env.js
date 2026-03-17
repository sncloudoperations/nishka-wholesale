const dotenv = require('dotenv');
const path = require('path');
const logger = require('./logger');

// Load .env from backend root if not already loaded
dotenv.config({ path: path.join(__dirname, '../.env') });

const requiredEnvVars = [
    'DATABASE_URL',
    'JWT_SECRET',
    'PORT'
];

const validateEnv = () => {
    // 1. Auto-inject FRONTEND_URL in dev if missing
    if (!process.env.FRONTEND_URL && process.env.NODE_ENV !== 'production') {
        process.env.FRONTEND_URL = 'http://localhost:3000';
    }

    const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);
    
    // 2. FrontEnd URL is strictly required in production
    if (!process.env.FRONTEND_URL && process.env.NODE_ENV === 'production') {
        missing.push('FRONTEND_URL');
    }

    if (missing.length > 0) {
        logger.error('🔥 CRITICAL: Missing required environment variables:');
        missing.forEach(m => logger.error(`   - ${m}`));
        logger.error('Cannot secure application without all variables. Exiting.');
        process.exit(1);
    }

    logger.info('✅ Environment variables validated.');
    logger.info(`📡 Backend Port: ${process.env.PORT}`);
    logger.info(`🌐 Frontend URL: ${process.env.FRONTEND_URL || '*'}`);
    logger.info(`🛠️  Node Environment: ${process.env.NODE_ENV || 'development'}`);
};

module.exports = { validateEnv };
