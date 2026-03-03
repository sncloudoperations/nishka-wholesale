const productionController = require('./controllers/productionController');

async function testStock() {
    console.log("Testing Branch 1...");
    const req1 = { query: { branchId: 1 }, user: { role: 'admin' } };
    const res1 = { json: (data) => console.log('B1 Metals:', data.metals.length) };
    await productionController.getBulkStock(req1, res1);

    console.log("\nTesting Branch 2...");
    const req2 = { query: { branchId: 2 }, user: { role: 'admin' } };
    const res2 = { json: (data) => console.log('B2 Metals:', data.metals.length) };
    await productionController.getBulkStock(req2, res2);

    console.log("\nTesting Branch 3...");
    const req3 = { query: { branchId: 3 }, user: { role: 'admin' } };
    const res3 = { json: (data) => console.log('B3 Metals:', data.metals.length) };
    await productionController.getBulkStock(req3, res3);
}

testStock();
