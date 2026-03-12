const axios = require('axios');
const FormData = require('form-data');

async function testTimeout() {
    try {
        const data = new FormData();
        data.append('name', 'Test Update Model');
        data.append('designCode', 'TEST-MOD-1');
        data.append('touchPercent', '91.6');
        data.append('touchCode', '916');
        data.append('categoryId', '1');
        data.append('isActive', 'true');
        data.append('makingChargePercent', '0');
        data.append('makingChargePerGram', '0');
        data.append('makingChargeFixed', '0');
        data.append('mrpRate', '0');

        console.log('Sending PUT request to /api/model-masters/1...');
        const startTime = Date.now();
        const res = await axios.put('http://localhost:5000/api/model-masters/1', data, {
            headers: { ...data.getHeaders() },
            timeout: 10000
        });
        console.log(`Success in ${Date.now() - startTime}ms`, res.data);
    } catch (err) {
        if (err.response) {
            console.error('Server error:', err.response.data);
        } else {
            console.error('Request failed:', err.message);
        }
    }
}

testTimeout();
