const productionController = require('./controllers/productionController');

async function testStock() {
    for (let i = 1; i <= 3; i++) {
        console.log(`\nTesting Branch ${i}...`);
        const req = { query: { branchId: i }, user: { role: 'admin' } };
        const res = {
            json: (data) => console.log(`B${i} Metals:`, JSON.stringify(data.metals, null, 2)),
            status: (s) => ({ json: (err) => console.error(err) })
        };
        try {
            await productionController.getBulkStock(req, res);
        } catch (e) { }
    }
}
testStock();
