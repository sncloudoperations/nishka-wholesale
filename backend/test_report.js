const axios = require('axios');
async function test() {
  try {
    const login = await axios.post('http://localhost:5000/api/auth/login', { username: 'admin', password: 'password' });
    const token = login.data.token;
    const res = await axios.get('http://localhost:5000/api/reports/salesman-category-performance', { headers: { Authorization: Bearer  } });
    console.log(JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.error(err.response ? err.response.data : err.message);
  }
}
test();
