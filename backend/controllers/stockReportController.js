const prisma = require('../utils/prismaClient');

exports.getStockBalance = async (req, res) => {
    try {
        const { branchId, date } = req.query;
        let queryBranchId = branchId;

        // Permission check
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            queryBranchId = req.user.branchId;
        }

        const bId = queryBranchId && queryBranchId !== 'all' ? parseInt(queryBranchId) : null;
        const asOfDate = date ? new Date(date) : new Date();
        asOfDate.setHours(23, 59, 59, 999);
        console.log(`REPORT REQUEST: StockBalance. Date: ${date}, Branch: ${bId}`);

        // 1. Get All Active Products with Category
        const products = await prisma.product.findMany({
            include: { category: true }
        });
        console.log(`REPORT: Found ${products.length} products`);

        // 2. Fetch Aggregates (Parallel for performance)
        // We need:
        // A. Total Stock (ProductStock table is current snapshot, but for back-dated we need calculations. 
        //    However, user mostly wants CURRENT stock balance. 
        //    If date is provided and is in past, we have to calculate. 
        //    Let's assume CURRENT stock for now as per requirement "current stock balance report").
        //    Using ProductStock is faster than recalculating from ledger for current stats.

        let productStocks = [];
        if (bId) {
            productStocks = await prisma.productStock.findMany({
                where: { branchId: bId },
            });
        } else {
            // Aggregate across all branches if no branch selected (or user is admin viewing all)
            // The original code had aggregation logic here. The instruction implies a simpler fetch for all branches.
            // Let's assume the instruction intends to simplify this to a direct fetch for all branches.
            productStocks = await prisma.productStock.findMany({});
        }
        console.log(`REPORT: Found ${productStocks.length} productStock entries. Sample:`, productStocks[0]);

        // 3. Fetch Barcoded Stock
        // Status 'Approved' means it's in stock. 'Sold' is out. 'Draft' is not yet in stock.
        const barcodeWhere = {
            status: 'Approved',
            ...(bId ? { purchase: { branchId: bId } } : {}) // Assuming barcodes belong to branch via purchase or we need a branchId on BarcodeMaster
        };
        // Note: BarcodeMaster usually tracks current status. 
        // If we need historical, we check StockLedger. 
        // For Current Balance:

        const barcodes = await prisma.barcodeMaster.findMany({
            where: barcodeWhere,
            select: {
                productId: true,
                netWeight: true,
                grossWeight: true,
                stoneWeight: true,
                touch: true
            }
        });

        // 4. Group Data
        const reportMap = {};

        // Initialize with Products
        products.forEach(p => {
            if (!reportMap[p.categoryId]) {
                reportMap[p.categoryId] = {
                    categoryId: p.categoryId,
                    categoryName: p.category?.name || 'Uncategorized',
                    products: []
                };
            }
        });

        // Helper to find product stats
        const getProductStats = (pid) => {
            const p = products.find(x => x.id === pid);
            if (!p) return null;

            // Total Stock (Quantity)
            const pStock = productStocks.find(s => s.productId === pid);
            const totalQty = pStock ? pStock.quantity : 0;

            // Barcoded Stock
            const pBarcodes = barcodes.filter(b => b.productId === pid);
            const barcodedQty = pBarcodes.length;
            const barcodedGw = pBarcodes.reduce((sum, b) => sum + parseFloat(b.grossWeight || 0), 0);
            const barcodedSw = pBarcodes.reduce((sum, b) => sum + parseFloat(b.stoneWeight || 0), 0);
            const barcodedNw = pBarcodes.reduce((sum, b) => sum + parseFloat(b.netWeight || 0), 0);
            const barcodedPw = pBarcodes.reduce((sum, b) => sum + (parseFloat(b.netWeight || 0) * (parseFloat(b.touch || p.purity || 91.6) / 100)), 0);

            // Total Weights (Estimate for Non-Barcoded based on Master Avg or simply Manual Entry?)
            // Requires logic: 
            // If we have total Qty, and Barcoded Qty. 
            // Non-Barcoded Qty = Total - Barcoded.
            // But we don't know the exact weight of Non-Barcoded items if they are not in BarcodeMaster.
            // HOWEVER, the user request screenshot implies we DO obtain these weights.
            // EITHER:
            // A) We calculate Total Weight from Purchase/Sales history (Ledger) -> Very heavy.
            // B) We assume Product master has 'Gross Weight' which is an average? No.
            // C) We look at `Product` table fields? `grossWeight`, `netWeight` in Product are likely for single unit reference.
            // D) Valid approach: We fetch `PurchaseItem` specific columns for balance? 
            //    Back in `barcodeController.js`, we saw `getBarcodablePurchaseLines` uses `barcodedWeight` vs `netWeight`.
            //    This implies `PurchaseItem` holds the truth for non-barcoded weights (Purchase Balance).

            return {
                totalQty,
                barcodedQty,
                barcodedGw,
                barcodedSw,
                barcodedNw,
                barcodedPw
            };
        };

        // CORRECT APPROACH FOR TOTAL WEIGHTS:
        // We must aggregate from `PurchaseItem` where `quantity > barcodedQty`.
        // This gives us the "Non-Barcoded" Stock coming from Purchases.
        // OLD STOCK? If there's opening stock not in purchase items, it might be missed.
        // But let's assume system flow: Purchase -> Stock.

        // Let's first fetch "Purchase Balances" (Active Inventory from Purchases)
        const allPurchaseItems = await prisma.purchaseItem.findMany({
            where: {
                quantity: { gt: 0 }, // Only items with some stock
                ...(bId ? { purchase: { branchId: bId } } : {})
            },
            include: { product: true }
        });

        const purchaseItems = allPurchaseItems.filter(item => item.quantity > item.barcodedQty);

        // Now we can accurately calculate Non-Barcoded Stock
        const nonBarcodedStats = {};
        purchaseItems.forEach(item => {
            if (!nonBarcodedStats[item.productId]) {
                nonBarcodedStats[item.productId] = { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0 };
            }
            const balQty = item.quantity - item.barcodedQty;
            const balGw = parseFloat(item.grossWeight || 0) - parseFloat(item.barcodedGrossWeight || 0);
            const balSw = parseFloat(item.stoneWeight || 0) - parseFloat(item.barcodedStoneWeight || 0);
            const balNw = parseFloat(item.netWeight || 0) - parseFloat(item.barcodedWeight || 0);

            // Calc pure weight for balance
            // Purity from item or product
            const touch = parseFloat(item.purity || item.product.purity || 0); // Assuming purity is saved as value or we parse string
            // If purity is string like '22K', we need conversion. But likely decimal in DB based on usage?
            // Schema says `purity Decimal`. Good.
            const pw = balNw * (touch / 100);

            nonBarcodedStats[item.productId].qty += balQty;
            nonBarcodedStats[item.productId].gw += balGw;
            nonBarcodedStats[item.productId].sw += balSw;
            nonBarcodedStats[item.productId].nw += balNw;
            nonBarcodedStats[item.productId].pw += pw;
        });

        // Now build the response
        products.forEach(p => {
            const pid = p.id;
            const stats = getProductStats(pid);
            const nbStats = nonBarcodedStats[pid] || { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0 };

            // Calculate Totals
            const totalQty = (stats?.barcodedQty || 0) + nbStats.qty;
            const totalGw = (stats?.barcodedGw || 0) + nbStats.gw;
            const totalSw = (stats?.barcodedSw || 0) + nbStats.sw;
            const totalNw = (stats?.barcodedNw || 0) + nbStats.nw;
            const totalPw = (stats?.barcodedPw || 0) + nbStats.pw;

            // Only add if there is stock
            if (totalQty > 0 || totalGw > 0) {
                if (reportMap[p.categoryId]) {
                    reportMap[p.categoryId].products.push({
                        id: p.id,
                        name: p.name,
                        // Barcoded
                        barcodedQty: stats?.barcodedQty || 0,
                        barcodedGw: stats?.barcodedGw || 0,
                        barcodedSw: stats?.barcodedSw || 0,
                        barcodedNw: stats?.barcodedNw || 0,
                        barcodedPw: stats?.barcodedPw || 0,
                        // Non-Barcoded (Bulk)
                        nonBarcodedQty: nbStats.qty,
                        nonBarcodedGw: nbStats.gw,
                        nonBarcodedSw: nbStats.sw,
                        nonBarcodedNw: nbStats.nw,
                        nonBarcodedPw: nbStats.pw,
                        // Total
                        totalQty,
                        totalGw,
                        totalSw,
                        totalNw,
                        totalPw
                    });
                }
            }
        });

        // Transform map to array and compute category totals
        const result = Object.values(reportMap)
            .filter(c => c.products.length > 0)
            .map(c => {
                const catTotal = c.products.reduce((acc, p) => ({
                    qty: acc.qty + p.totalQty,
                    gw: acc.gw + p.totalGw,
                    sw: acc.sw + p.totalSw,
                    nw: acc.nw + p.totalNw,
                    pw: acc.pw + p.totalPw
                }), { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0 });

                return {
                    ...c,
                    totals: catTotal
                };
            });

        res.json(result);

    } catch (error) {
        console.error('Stock Balance Report Error:', error);
        res.status(500).json({ error: error.message });
    }
};
