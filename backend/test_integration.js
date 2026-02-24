const axios = require('axios');

const API_URL = 'http://localhost:5000/api';
// Use the same auth token logic if needed, or assume dev environment has a valid session/bypass
// For this test, I'll just check if the endpoint logic compiles and responds (even if 401)

async function testIntegration() {
    try {
        console.log("Testing getAllAdvances with branchId...");
        // This might fail if server not running or auth required, but we can check the logs
        const res = await axios.get(`${API_URL}/customer-advances?status=DRAFT&branchId=1`);
        console.log("Response status:", res.status);
        console.log("Data count:", res.data.length);
    } catch (error) {
        console.log("Error (expected if unauthorized):", error.message);
    }
}

testIntegration();
