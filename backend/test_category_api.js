const axios = require('axios');

async function testCategory() {
    try {
        console.log('Testing GET /api/categories...');
        const getRes = await axios.get('http://localhost:5000/api/categories');
        console.log('GET /api/categories Status:', getRes.status);

        console.log('Testing POST /api/categories (Dry Run/Validation)...');
        // We won't actually create spam, just check if it hits the controller logic
        // or fails with 500 immediately.
        // We'll try to create a category that likely exists or invalid data to trigger validation, 
        // to see if we get 400 instead of 500.

        try {
            await axios.post('http://localhost:5000/api/categories', {
                name: 'TEST_CATEGORY_PROBE_' + Date.now(),
                unitType: 'pc',
                labelTemplateId: '' // Test empty string
            });
            console.log('POST /api/categories Success');
        } catch (postErr) {
            console.log('POST /api/categories Error Status:', postErr.response?.status);
            console.log('POST /api/categories Error Data:', postErr.response?.data);
        }

    } catch (error) {
        console.error('API Test Failed:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        }
    }
}

testCategory();
