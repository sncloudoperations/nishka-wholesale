const axios = require('axios');

async function test() {
    try {
        const res = await axios.post('http://localhost:5000/api/auth/login', {
            username: 'admin',
            password: 'password'
        });
        console.log(res.data);
    } catch (err) {
        console.error("HTTP Status:", err.response?.status);
        console.error("Response Data:", err.response?.data);
    }
}

test();
