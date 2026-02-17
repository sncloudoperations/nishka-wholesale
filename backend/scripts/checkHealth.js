const http = require('http');

const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/health',
    method: 'GET',
    timeout: 5000
};

const req = http.request(options, res => {
    console.log(`StatusCode: ${res.statusCode}`);
    res.on('data', d => {
        process.stdout.write(d);
    });
});

req.on('error', error => {
    console.error(`Error: ${error.message}`);
});

req.on('timeout', () => {
    req.destroy();
    console.error('Request timed out');
});

req.end();
