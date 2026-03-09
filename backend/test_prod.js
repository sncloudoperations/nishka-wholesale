const axios = require('axios');

async function test() {
    try {
        const res = await axios.post('https://wholesale.worqithelpdesk.com/api/auth/login', {});
        console.log("Status:", res.status);
        console.log(res.data);
    } catch (err) {
        console.error("HTTP Status:", err.response?.status);
        console.error("Response Data:", err.response?.data);
    }
}

test();
