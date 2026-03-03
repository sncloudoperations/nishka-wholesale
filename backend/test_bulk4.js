const productionController = require('./controllers/productionController');

async function testStock() {
    for (let i = 1; i <= 3; i++) {
        console.log(`\nTesting Branch ${i}...`);
        const req = { query: { branchId: i }, user: { role: 'admin' } };
        const res = {
            json: (data) => console.log(`B${i} Metals:`, data.metals.map(m => ({ id: m.id, weight: m.availableWeight })))
        };
        try {
            await productionController.getBulkStock(req, res);
        } catch (e) { console.error('Error in branch', i, e) }
    }
}
testStock();
