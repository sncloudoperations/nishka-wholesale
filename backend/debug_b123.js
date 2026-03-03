const productionController = require('./controllers/productionController');

async function testStock() {
    for (let i = 1; i <= 3; i++) {
        const req = { query: { branchId: i }, user: { role: 'admin' } };
        const res = {
            json: (data) => console.log(`B${i} Metals:`, data.metals.map(m => m.id))
        };
        try {
            await productionController.getBulkStock(req, res);
        } catch (e) { }
    }
}
testStock();
