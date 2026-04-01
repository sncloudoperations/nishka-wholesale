const auth = require('./backend/middleware/authMiddleware');
console.log('Auth Middleware:', typeof auth, auth);

try {
    const salesReturnRoutes = require('./backend/routes/salesReturnRoutes');
    console.log('Sales Return Routes loaded successfully');
} catch (err) {
    console.error('Failed to load Sales Return Routes:');
    console.error(err);
}
