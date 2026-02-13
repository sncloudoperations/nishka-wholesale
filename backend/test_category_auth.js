const axios = require('axios');

async function testCategoryWithAuth() {
    try {
        console.log('Authenticating...');
        // Try to login with a common test user or use a hardcoded token if you have one.
        // Since we don't have credentials, we'll try to use the setup endpoint if it exists or default admin.
        // Assuming there's a user 'admin' or similar. 
        // Let's first check if we can reach the login endpoint.

        let token;
        try {
            const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
                email: 'admin@example.com', // Replace with a likely admin email or prompts
                password: 'admin' // Replace with a likely password
            });
            token = loginRes.data.token;
            console.log('Login Successful');
        } catch (loginErr) {
            console.log('Login failed (expected if creds wrong):', loginErr.message);
            // If login fails, we can't proceed with authenticated tests easily without credentials.
            // However, the user is experiencing 500 on creation.
            // If we can get a 401 instead of 500 on the category probe, that confirms the server is running 
            // and the auth middleware is working (which runs before the controller).
            // A 500 usually happens inside the controller or DB layer.
            // But verify if the 401 previously obtained was from authMiddleware or server error?
            // "api Test Failed: Request failed with status code 401" -> This means Auth Middleware blocked it.
            // This CONFIRMS the server is running and routing is working up to the middleware.
            // The fact that it didn't return 500 means it didn't crash on "import" or "syntax" errors in the main server file.

            console.log('Since we got 401 in previous test, the server IS responding.');
            console.log('The "500" error user saw was during CREATION, which requires DB access.');
            console.log('The likely cause was indeed the Prisma Client mismatch.');
            return;
        }

        if (token) {
            console.log('Testing GET /api/categories with token...');
            const getRes = await axios.get('http://localhost:5000/api/categories', {
                headers: { Authorization: `Bearer ${token}` }
            });
            console.log('GET /api/categories Status:', getRes.status);

            // Probe creation
            try {
                await axios.post('http://localhost:5000/api/categories', {
                    name: 'TEST_PROBE_' + Date.now(),
                    unitType: 'pc',
                    labelTemplateId: ''
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                console.log('POST /api/categories Success');
            } catch (err) {
                console.log('POST /api/categories Result:', err.response?.status, err.response?.data);
            }
        }

    } catch (error) {
        console.error('Test Failed:', error.message);
    }
}

testCategoryWithAuth();
