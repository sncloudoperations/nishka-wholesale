const api = require('axios');
const dotenv = require('dotenv');
dotenv.config();

const test = async () => {
    try {
        // Need a token
        const loginRes = await api.post('http://localhost:5000/api/auth/login', {
            username: 'admin',
            password: 'password' // Hope this is correct
        });
        const token = loginRes.data.token;

        const res = await api.get('http://localhost:5000/api/production/job-cards/next-number', {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log('Success:', res.data);
    } catch (err) {
        console.error('Error:', err.response?.status, err.response?.data || err.message);
    }
};

test();
