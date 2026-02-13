const dotenv = require('dotenv');
const path = require('path');

// Load .env from backend root if not already loaded
dotenv.config({ path: path.join(__dirname, '../.env') });

const requiredEnvVars = [
    'DATABASE_URL',
    'JWT_SECRET',
    'PORT'
];

const validateEnv = () => {
    const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);

    if (missing.length > 0) {
        console.error('❌ Missing required environment variables:');
        missing.forEach(m => console.error(`   - ${m}`));
        console.error('\nPlease check your .env file. Refer to .env.example for required fields.');
        process.exit(1);
    }

    console.log('✅ Environment variables validated.');
    console.log(`📡 Backend Port: ${process.env.PORT}`);
    console.log(`🌐 Frontend URL: ${process.env.FRONTEND_URL || 'Not Set (CORS may fail)'}`);
};

module.exports = { validateEnv };
