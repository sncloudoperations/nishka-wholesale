const prisma = require('../utils/prismaClient');
const StockService = require('../services/stockService');

exports.getStockBalance = async (req, res) => {
    try {
        const { branchId } = req.query;
        let queryBranchId = branchId;

        // Permission check
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            queryBranchId = req.user.branchId;
        }

        const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;

        // Removed: if (!bId) return res.status(400).json({ error: "Branch ID is required" });
        // Allow bId to be null for 'all' branches support


        // Get unified stock data from Service
        const stockBalance = await StockService.getBranchStockBalance(bId);

        // Group into report format (by category)
        const reportMap = {};

        stockBalance.forEach(item => {
            const catName = item.categoryName || 'Uncategorized';
            if (!reportMap[catName]) {
                reportMap[catName] = {
                    categoryName: catName,
                    products: [],
                    totals: { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0, plt: 0 }
                };
            }

            const cat = reportMap[catName];
            const isBarcoded = item.hasBarcode;
            cat.products.push({
                id: item.productId,
                name: item.productName,
                totalQty: item.quantity,
                totalGw: item.grossWeight,
                totalSw: item.stoneWeight,
                totalNw: item.netWeight,
                totalPw: item.pureWeight,
                totalPlt: item.platinumWeight || 0,
                // Split for UI compatibility (Barcoded vs Non-Barcoded)
                barcodedQty: isBarcoded ? item.quantity : 0,
                barcodedGw: isBarcoded ? item.grossWeight : 0,
                barcodedSw: isBarcoded ? item.stoneWeight : 0,
                barcodedPlt: isBarcoded ? (item.platinumWeight || 0) : 0,
                barcodedNw: isBarcoded ? item.netWeight : 0,
                barcodedPw: isBarcoded ? item.pureWeight : 0,
                nonBarcodedQty: !isBarcoded ? item.quantity : 0,
                nonBarcodedGw: !isBarcoded ? item.grossWeight : 0,
                nonBarcodedSw: !isBarcoded ? item.stoneWeight : 0,
                nonBarcodedPlt: !isBarcoded ? (item.platinumWeight || 0) : 0,
                nonBarcodedNw: !isBarcoded ? item.netWeight : 0,
                nonBarcodedPw: !isBarcoded ? item.pureWeight : 0
            });

            cat.totals.qty += item.quantity;
            cat.totals.gw += item.grossWeight;
            cat.totals.sw += item.stoneWeight;
            cat.totals.nw += item.netWeight;
            cat.totals.pw += item.pureWeight;
            cat.totals.plt += (item.platinumWeight || 0);
        });

        // Transform to array for frontend
        const result = Object.values(reportMap);
        res.json(result);

    } catch (error) {
        console.error('Stock Balance Report Error:', error);
        res.status(500).json({ error: error.message });
    }
};
