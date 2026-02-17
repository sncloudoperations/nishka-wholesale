const axios = require('axios');

async function testGroupReport() {
    try {
        console.log('Testing getGroupReport for Sundry Creditors...');
        const response = await axios.get('http://localhost:5000/api/accounting/reports/group?groupName=Sundry+Creditors');
        console.log('Success:', response.status);
        console.log(JSON.stringify(response.data, null, 2));
    } catch (error) {
        console.error('Error:', error.response?.status, error.response?.statusText);
        console.error('Data:', error.response?.data);
    }
}

testGroupReport();
