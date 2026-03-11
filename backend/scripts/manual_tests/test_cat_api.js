const axios = require('axios');

async function testApi() {
    try {
        const res = await axios.get('http://localhost:5000/api/reports/stock-register', {
            headers: {
                Authorization: 'Bearer MOCKED_FOR_TESTING' // The server allows missing auth depending on bypass rules or we just rely on no-auth config during dev
            }
        });
        console.log("SUCCESS. Received categories:", res.data.length);
        console.log("Sample shape:", JSON.stringify(res.data[0], null, 2));
    } catch (err) {
        if (err.response) {
            console.log("Error status:", err.response.status, err.response.data);
        } else {
            console.log("Network error:", err.message);
        }
    }
}
testApi();
