const accountingReportsController = require('./controllers/accountingReportsController');
const prisma = require('./utils/prismaClient');

async function test() {
    console.log("Testing Accounting Reports Controller...");

    const req = {
        query: {
            startDate: '2024-01-01',
            endDate: '2024-12-31',
            branchId: '1'
        }
    };

    const res = {
        json: (data) => {
            console.log("Success! Response Keys:");
            console.log(Object.keys(data));
            if (data.trialBalance) {
                console.log(`Trial Balance Rows: ${data.trialBalance.length}`);
                console.log(`Calculated Opening: ${data.totalOpening}`);
                console.log(`Calculated Closing: ${data.totalClosing}`);
            }
            if (data.netProfit !== undefined) {
                console.log(`Net Profit: ${data.netProfit}`);
            }
            if (data.totalAssets !== undefined) {
                console.log(`Total Assets: ${data.totalAssets}`);
            }
        },
        status: (code) => {
            console.log(`Status: ${code}`);
            return {
                json: (err) => console.log("Error:", err)
            };
        }
    };

    try {
        console.log("\n--- Testing Trial Balance ---");
        await accountingReportsController.getTrialBalance(req, res);

        console.log("\n--- Testing Profit & Loss ---");
        await accountingReportsController.getProfitLoss(req, res);

        console.log("\n--- Testing Balance Sheet ---");
        await accountingReportsController.getBalanceSheet(req, res);

    } catch (e) {
        console.error("Test execution failed:", e);
    } finally {
        await prisma.$disconnect();
    }
}

test();
