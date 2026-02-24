const axios = require('axios');

const TOKEN = 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEsInVzZXJuYW1lIjoiYWRtaW4iLCJyb2xlIjoiYWRtaW4iLCJicmFuY2hJZCI6MSwiaWF0IjoxNzcxNzQ0MzcyLCJleHAiOjE3NzE4MzA3NzJ9.mmtCZf7fNH3iS0kjBn_3_iab3vYtnDVlhtCtCEhvftQ';
const API_URL = 'http://localhost:5000/api';

const endpoints = [
    '/customers',
    '/users?role=salesman',
    '/branches',
    '/new-pos/transaction-types',
    '/products',
    '/company'
];

async function simulate() {
    console.log('Starting POS simulation...');
    const requests = endpoints.map(ep => {
        console.log(`Requesting ${ep}...`);
        return axios.get(API_URL + ep, {
            headers: { Authorization: TOKEN }
        }).then(res => {
            console.log(`Success ${ep}: ${res.status}`);
            return res.data;
        }).catch(err => {
            console.error(`Error ${ep}: ${err.message}`);
            if (err.response) {
                console.error(`  Status: ${err.response.status}`);
                console.error(`  Data:`, err.response.data);
            }
            throw err;
        });
    });

    try {
        await Promise.all(requests);
        console.log('All requests finished successfully');
    } catch (err) {
        console.error('Simulation failed at Promise.all');
    }
}

simulate();
