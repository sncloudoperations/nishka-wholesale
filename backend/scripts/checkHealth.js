const http = require('http');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkBackend() {
    console.log("Checking Backend Connectivity...");

    // 1. Check Database
    try {
        await prisma.$connect();
        const count = await prisma.user.count();
        console.log(`[DB] Connection Successful. User count: ${count}`);
    } catch (e) {
        console.error(`[DB] Connection Failed: ${e.message}`);
    } finally {
        await prisma.$disconnect();
    }

    // 2. Check API Endpoint
    const options = {
        hostname: 'localhost',
        port: process.env.PORT || 5001,
        path: '/api/health',
        method: 'GET'
    };

    const req = http.request(options, (res) => {
        console.log(`[API] Status Code: ${res.statusCode}`);
        res.on('data', (d) => {
            // process.stdout.write(d);
        });
    });

    req.on('error', (e) => {
        console.error(`[API] Request Failed: ${e.message}`);
        console.log("Suggestion: Backend server might be down. Please restart it.");
    });

    req.end();
}

checkBackend();
