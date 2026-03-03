const axios = require('axios');
const jwt = require('jsonwebtoken');

const JWT_SECRET = "supersecret_billing_key";

async function verifyPunchHistory() {
    try {
        const token = jwt.sign({ userId: 1, username: 'admin', role: 'admin' }, JWT_SECRET, { expiresIn: '1h' });
        const url = `http://localhost:5000/api/hrms/biometric/punch-history?startDate=2020-01-01`;
        console.log(`Calling Punch History: ${url}`);

        const res = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` }
        });

        console.log(`Successfully fetched ${res.data.length} logs`);
        if (res.data.length > 0) {
            console.log('Sample Log:', JSON.stringify(res.data[0], null, 2));
        }
    } catch (error) {
        if (error.response) {
            console.error('Error Response:', error.response.status, JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('Error Message:', error.message);
        }
    }
}

verifyPunchHistory();
