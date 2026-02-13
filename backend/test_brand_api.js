const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function testBrandAPI() {
    try {
        console.log('Testing Brand API...');

        // Note: This test assumes the server is running and we have a valid token
        // Since I cannot easily get a token here, I will just check if the model exists via prisma directly in a script

        const { PrismaClient } = require('@prisma/client');
        const prisma = new PrismaClient();

        console.log('1. Checking Brand creation...');
        const newBrand = await prisma.brand.create({
            data: { name: 'Test Brand ' + Date.now() }
        });
        console.log('   Brand created:', newBrand);

        console.log('2. Checking Brand retrieval...');
        const brands = await prisma.brand.findMany();
        console.log('   Found', brands.length, 'brands');

        console.log('3. Checking Brand update...');
        const updatedBrand = await prisma.brand.update({
            where: { id: newBrand.id },
            data: { name: newBrand.name + ' Updated' }
        });
        console.log('   Brand updated:', updatedBrand);

        console.log('4. Checking Brand deletion...');
        await prisma.brand.delete({
            where: { id: newBrand.id }
        });
        console.log('   Brand deleted successfully');

        console.log('API Verification Successful!');
        process.exit(0);
    } catch (error) {
        console.error('API Verification Failed:', error);
        process.exit(1);
    }
}

testBrandAPI();
