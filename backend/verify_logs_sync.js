const axios = require('axios');
const jwt = require('jsonwebtoken');

const JWT_SECRET = "supersecret_billing_key";
const machineId = 4;

async function verifyLogs() {
    try {
        const token = jwt.sign({ userId: 1, username: 'admin', role: 'admin' }, JWT_SECRET, { expiresIn: '1h' });
        const url = `http://localhost:5000/api/hrms/biometric/sync/logs/${machineId}`;
        console.log(`Calling Logs Sync: ${url}`);

        const res = await axios.post(url, {}, {
            headers: { Authorization: `Bearer ${token}` }
        });

        console.log('Success Response:', res.data);
    } catch (error) {
        if (error.response) {
            console.error('Error Response:', error.response.status, JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('Error Message:', error.message);
        }
    }
}

verifyLogs();
