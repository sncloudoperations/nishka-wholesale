const axios = require('axios');

async function debugBS() {
  try {
    const response = await axios.get('http://localhost:5000/api/accounting/reports/balance-sheet?asOfDate=2026-03-17', {
      headers: {
        // I might need a token here if there's middleware. 
        // Let's check middleware.
      }
    });
    console.log('Response:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    if (error.response) {
      console.error('Error Response:', error.response.status, error.response.data);
    } else {
      console.error('Error:', error.message);
    }
  }
}

debugBS();
