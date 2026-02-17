const { getTables, getTableData, executeSql } = require('../controllers/dataController');
const prisma = require('../utils/prismaClient');

// Mock Request and Response
const mockReq = (body = {}, query = {}, params = {}) => ({
    body,
    query,
    params,
    user: { role: 'admin' } // Simulate admin user
});

const mockRes = () => {
    const res = {};
    res.status = (code) => {
        res.statusCode = code;
        return res;
    };
    res.json = (data) => {
        res.data = data;
        return res;
    };
    return res;
};

async function runTests() {
    console.log('--- Starting SQL Editor Controller Tests ---');

    try {
        // 1. Test getTables
        console.log('\n1. Testing getTables...');
        const req1 = mockReq();
        const res1 = mockRes();
        await getTables(req1, res1);

        if (res1.data && Array.isArray(res1.data)) {
            console.log('✅ getTables success. Found ' + res1.data.length + ' tables.');
            if (res1.data.length > 0) console.log('   Sample:', res1.data.slice(0, 3));
        } else {
            console.error('❌ getTables failed:', res1.data || res1.statusCode);
        }

        // 2. Test executeSql (SELECT)
        console.log('\n2. Testing executeSql (SELECT 1)...');
        const req2 = mockReq({ query: 'SELECT 1 as val' });
        const res2 = mockRes();
        await executeSql(req2, res2);

        if (res2.data && Array.isArray(res2.data) && res2.data[0].val === 1) {
            console.log('✅ executeSql SELECT success.');
        } else {
            console.error('❌ executeSql SELECT failed:', res2.data || res2.statusCode);
        }

        // 3. Test getTableData (User table)
        console.log('\n3. Testing getTableData (User)...');
        const req3 = mockReq({}, { tableName: 'User', pageSize: 5 });
        const res3 = mockRes();
        await getTableData(req3, res3);

        if (res3.data && res3.data.data && Array.isArray(res3.data.data)) {
            console.log('✅ getTableData success. Found ' + res3.data.data.length + ' rows.');
            console.log('   Pagination:', res3.data.pagination);
        } else {
            console.error('❌ getTableData failed:', res3.data || res3.statusCode);
        }

    } catch (error) {
        console.error('❌ specific Test Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

runTests();
