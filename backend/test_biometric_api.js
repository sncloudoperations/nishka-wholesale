const axios = require('axios');

async function testFullSync() {
    try {
        const machineId = 4; // Based on the screenshot error: sync/full/4
        const url = `http://localhost:5000/api/hrms/biometric/sync/full/${machineId}`;
        console.log(`Calling Full Sync for machine ${machineId}: ${url}`);

        // We need an auth token. I'll try to get one if possible, 
        // but for now let's see if we get a 401 or something else.
        const res = await axios.post(url);
        console.log('Response:', res.data);
    } catch (error) {
        if (error.response) {
            console.error('Error Response:', error.response.status, error.response.data);
        } else {
            console.error('Error Message:', error.message);
        }
    }
}

testFullSync();
