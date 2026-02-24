const axios = require('axios');

async function testCreateAdvance() {
    try {
        // We'll need a token or mock the auth for a local test if possible,
        // but since this is running on the user's machine where the server is likely running:
        const baseUrl = 'http://localhost:5000/api';

        console.log('Testing GET /customer-advances...');
        try {
            const getRes = await axios.get(`${baseUrl}/customer-advances`);
            console.log('GET Success:', getRes.status);
        } catch (err) {
            console.log('GET Failed (Expected if no auth):', err.response?.status || err.message);
        }

        console.log('\nTesting POST /customer-advances (Checking if 404 is gone)...');
        try {
            const postRes = await axios.post(`${baseUrl}/customer-advances`, {});
            console.log('POST Response:', postRes.status);
        } catch (err) {
            // If it's 401/400, the route EXISTS (not 404)
            console.log('POST Result:', err.response?.status || err.message);
            if (err.response?.status !== 404) {
                console.log('✅ Success: Route is registered (not 404).');
            } else {
                console.log('❌ Failure: Route is still returning 404.');
            }
        }
    } catch (error) {
        console.error('Test Error:', error.message);
    }
}

testCreateAdvance();
