const axios = require('axios');
const dotenv = require('dotenv');
const path = require('path');

// Load env from backend
dotenv.config({ path: path.join(__dirname, '../backend/.env') });

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

async function testAI() {
    console.log('--- AI Integration Test ---');

    if (!GEMINI_API_KEY) {
        console.error('❌ Error: GEMINI_API_KEY is not set in backend/.env');
        process.exit(1);
    }

    try {
        console.log('Testing connectivity to Gemini API...');
        const response = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                contents: [
                    {
                        parts: [{ text: "Hello, who are you? Answer in 1 sentence." }]
                    }
                ]
            }
        );

        console.log('✅ Response received:', response.data.candidates[0].content.parts[0].text);
        console.log('Test Passed!');
    } catch (error) {
        console.error('❌ Test Failed:', error.response?.data || error.message);
    }
}

testAI();
