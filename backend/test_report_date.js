const stockReportController = require('./controllers/stockReportController');

async function testReport() {
    const req = {
        query: { branchId: 4, date: new Date().toISOString().split('T')[0] },
        user: { role: 'admin' }
    };

    const res = {
        status: (code) => ({
            json: (data) => console.error(`Error ${code}:`, data)
        }),
        json: (data) => {
            console.log("Report Result:", JSON.stringify(data, null, 2));
        }
    };

    await stockReportController.getStockBalance(req, res);
}

testReport();
