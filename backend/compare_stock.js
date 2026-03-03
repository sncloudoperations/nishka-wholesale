const stockReportController = require('./controllers/stockReportController');
const productionController = require('./controllers/productionController');

async function testStock() {
    const req = { query: { branchId: 1 }, user: { role: 'admin', branchId: 1 } };

    console.log("=== STOCK BALANCE REPORT ===");
    const res1 = {
        json: (data) => console.log('StockBalance Data:', JSON.stringify(data[0], null, 2))
    };
    await stockReportController.getStockBalance(req, res1);

    console.log("\n=== MATERIAL ISSUE BULK STOCK ===");
    const res2 = {
        json: (data) => console.log('BulkStock Metals:', data.metals.filter(m => Number(m.availableWeight) > 50))
    };
    await productionController.getBulkStock(req, res2);
}

testStock().catch(console.error);
