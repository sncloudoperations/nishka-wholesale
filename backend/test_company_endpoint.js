const axios = require('axios');

async function test() {
    console.log('Fetching /api/company...');
    const start = Date.now();
    try {
        const response = await axios.get('http://localhost:5000/api/company', { timeout: 60000 });
        console.log('Success!', response.status);
        console.log('Data:', response.data);
    } catch (error) {
        console.error('Error:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        }
    } finally {
        console.log(`Time taken: ${Date.now() - start}ms`);
    }
}

test();
