const axios = require('axios');

async function test() {
    console.log('Fetching /api/dashboard/sales-stats...');
    const start = Date.now();
    try {
        // Note: This requires a valid token or for the server to be in a state where we can hit it.
        // For simplicity, I will check the response time and if it hangs.
        // If it hangs, the timeout will trigger.
        const response = await axios.get('http://localhost:5000/api/dashboard/sales-stats', {
            timeout: 10000,
            headers: {
                // Mocking an admin user if possible, or just checking if it responds with 401/403 quickly
                'Authorization': 'Bearer MOCK_TOKEN'
            }
        });
        console.log('Status:', response.status);
    } catch (error) {
        if (error.code === 'ECONNABORTED') {
            console.error('TIMED OUT!');
        } else {
            console.log('Response (expected error or success):', error.message);
            if (error.response) {
                console.log('Status:', error.response.status);
            }
        }
    } finally {
        console.log(`Time taken: ${Date.now() - start}ms`);
    }
}

test();
