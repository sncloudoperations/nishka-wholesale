const StockService = require('../services/stockService');

/**
 * Inventory Controller
 */
exports.getStock = async (req, res) => {
    try {
        const { branchId } = req.query;
        let queryBranchId = branchId;

        // Role-based branch filtering (mirroring logic in other controllers)
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            queryBranchId = req.user.branchId;
        }

        const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;

        // Get unified stock data from Service
        const stockBalance = await StockService.getBranchStockBalance(bId);

        // Return flat array as expected by frontend
        res.json(stockBalance);

    } catch (error) {
        console.error('Inventory Stock Fetch Error:', error);
        res.status(500).json({ error: error.message });
    }
};
