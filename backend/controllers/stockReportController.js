const prisma = require('../utils/prismaClient');
const StockService = require('../services/stockService');

exports.getStockBalance = async (req, res) => {
    try {
        const { branchId, categoryId, productId } = req.query;
        let queryBranchId = branchId;

        // Permission check
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            queryBranchId = req.user.branchId;
        }

        const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;

        // Get unified stock data from Service
        const stockBalance = await StockService.getBranchStockBalance(bId, categoryId, productId);

        // Group into report format (by category)
        const reportMap = {};

        stockBalance.forEach(item => {
            const catName = item.categoryName || 'Uncategorized';
            if (!reportMap[catName]) {
                reportMap[catName] = {
                    categoryName: catName,
                    products: [],
                    barcoded: { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0, plt: 0, tag: 0 },
                    untagged: { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0, plt: 0, tag: 0 },
                    totals: { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0, plt: 0, tag: 0 }
                };
            }

            const cat = reportMap[catName];
            const isBarcoded = item.hasBarcode && !item.isLooseStock;
            const isLoose = item.isLooseStock === true;
            cat.products.push({
                id: item.productId,
                name: item.productName,
                isLooseStock: isLoose,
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
                nonBarcodedQty: !isBarcoded && !isLoose ? item.quantity : 0,
                nonBarcodedGw: !isBarcoded && !isLoose ? item.grossWeight : 0,
                nonBarcodedSw: !isBarcoded && !isLoose ? item.stoneWeight : 0,
                nonBarcodedPlt: !isBarcoded && !isLoose ? (item.platinumWeight || 0) : 0,
                nonBarcodedNw: !isBarcoded && !isLoose ? item.netWeight : 0,
                nonBarcodedPw: !isBarcoded && !isLoose ? item.pureWeight : 0
            });

            const tagWt = parseFloat(item.tagWeight || 0);

            cat.totals.qty += item.quantity;
            cat.totals.gw += item.grossWeight;
            cat.totals.sw += item.stoneWeight;
            cat.totals.nw += item.netWeight;
            cat.totals.pw += item.pureWeight;
            cat.totals.plt += (item.platinumWeight || 0);
            cat.totals.tag += tagWt;

            if (isBarcoded) {
                cat.barcoded.qty += item.quantity;
                cat.barcoded.gw += item.grossWeight;
                cat.barcoded.sw += item.stoneWeight;
                cat.barcoded.nw += item.netWeight;
                cat.barcoded.pw += item.pureWeight;
                cat.barcoded.plt += (item.platinumWeight || 0);
                cat.barcoded.tag += tagWt;
            } else {
                // If it's loose stock OR a non-barcoded product category
                cat.untagged.qty += item.quantity;
                cat.untagged.gw += item.grossWeight;
                cat.untagged.sw += item.stoneWeight;
                cat.untagged.nw += item.netWeight;
                cat.untagged.pw += item.pureWeight;
                cat.untagged.plt += (item.platinumWeight || 0);
                cat.untagged.tag += tagWt;
            }
        });

        // Transform to array for frontend
        const result = Object.values(reportMap);
        res.json(result);

    } catch (error) {
        console.error('Stock Balance Report Error:', error);
        res.status(500).json({ error: error.message });
    }
};
