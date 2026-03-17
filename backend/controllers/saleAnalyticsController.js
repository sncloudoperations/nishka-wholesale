const prisma = require('../utils/prismaClient');

/**
 * Sale Analytics Controller
 * Handles specialized reports for Diamond Carat, Item Performance, and GP Analytics.
 */

// Helper to get date range
const getDateRange = (startDate, endDate) => {
    if (!startDate || !endDate) return {};
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return {
        saleDate: {
            gte: start,
            lte: end
        }
    };
};

// 1. Diamond Carat Wise Report
exports.getDiamondCaratReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId } = req.query;
        const where = {
            saleItem: {
                sale: {
                    status: 'COMPLETED',
                    ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
                    ...getDateRange(startDate, endDate)
                }
            }
        };

        const stones = await prisma.saleItemStone.findMany({
            where,
            include: {
                stone: {
                    include: { type: true }
                },
                saleItem: true
            }
        });

        // Group by stone name (which often represents the carat/quality in diamond businesses)
        const grouping = stones.reduce((acc, s) => {
            const key = s.stone.name;
            if (!acc[key]) {
                acc[key] = {
                    name: key,
                    type: s.stone.type?.name || 'Other',
                    pieces: 0,
                    weight: 0,
                    stoneAmount: 0,
                    makingCharge: 0,
                    taxAmount: 0,
                    totalAmount: 0,
                    itemTotal: 0,
                    metalValue: 0,
                    netWeight: 0
                };
            }
            acc[key].pieces += s.pieces;
            acc[key].weight += parseFloat(s.weight);
            acc[key].stoneAmount += parseFloat(s.amount);
            
            // For making, tax, etc., we can aggregate from the saleItem level
            // Note: If an item has multiple diamonds of the SAME name, we just add once per item-stone record here
            // This is an approximation of the business value associated with this stone category
            const si = s.saleItem;
            acc[key].makingCharge += parseFloat(si.makingCharge || 0);
            acc[key].taxAmount += parseFloat(si.taxAmount || 0);
            acc[key].itemTotal += parseFloat(si.total || 0);
            acc[key].netWeight += parseFloat(si.netWeight || 0);
            
            // Collect unique barcodes/SKUs for context
            if (!acc[key].barcodes) acc[key].barcodes = new Set();
            const bcode = s.saleItem?.barcode?.barcodeNo || s.saleItem?.product?.sku || 'Manual';
            acc[key].barcodes.add(bcode);

            // Metal Value = Total - Making - Stone Charges
            const metalVal = parseFloat(si.total || 0) - parseFloat(si.makingCharge || 0) - parseFloat(si.stoneCharges || 0);
            acc[key].metalValue += metalVal;

            return acc;
        }, {});

        // Convert Sets to strings for frontend
        const finalResult = Object.values(grouping).map(item => ({
            ...item,
            barcodes: Array.from(item.barcodes).slice(0, 5).join(', ') + (item.barcodes.size > 5 ? '...' : '')
        }));

        res.json(finalResult.sort((a, b) => b.stoneAmount - a.stoneAmount));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// 2. Item Wise & Product Wise Performance Report
exports.getPerformanceReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, groupBy } = req.query;
        const where = {
            sale: {
                status: 'COMPLETED',
                ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
                ...getDateRange(startDate, endDate)
            }
        };

        // Fetch all sale items matching the criteria
        const saleItems = await prisma.saleItem.findMany({
            where,
            include: {
                product: {
                    select: {
                        name: true,
                        categoryName: true,
                        sku: true
                    }
                },
                barcode: {
                    select: {
                        barcodeNo: true
                    }
                }
            }
        });

        const aggregationMap = {};

        saleItems.forEach(item => {
            const key = groupBy === 'product' ? (item.barcodeId ? `b_${item.barcodeId}` : `p_${item.productId}`) : `p_${item.productId}`;
            
            if (!aggregationMap[key]) {
                aggregationMap[key] = {
                    id: groupBy === 'product' ? (item.barcodeId || item.productId) : item.productId,
                    name: item.product?.name || 'Unknown',
                    barcode: item.barcode?.barcodeNo || item.product?.sku || 'Manual',
                    category: item.product?.categoryName || 'General',
                    quantity: 0,
                    weight: 0,
                    revenue: 0,
                    tax: 0,
                    bills: new Set(),
                    metalAmount: 0,
                    makingAmount: 0,
                    stoneAmount: 0
                };
            }

            const agg = aggregationMap[key];
            agg.quantity += item.quantity;
            agg.weight += Number(item.netWeight || 0);
            agg.revenue += Number(item.total || 0);
            agg.tax += Number(item.taxAmount || 0);
            agg.bills.add(item.saleId);

            // Detailed breakdowns
            const metalVal = Number(item.netWeight || 0) * Number(item.metalRate || 0);
            const makingCharge = Number(item.makingCharge || 0);
            let totalMaking = 0;
            if (item.makingChargeType === 'per_gram') {
                totalMaking = makingCharge * Number(item.netWeight || 0);
            } else {
                totalMaking = makingCharge;
            }

            agg.metalAmount += metalVal;
            agg.makingAmount += totalMaking;
            agg.stoneAmount += Number(item.stoneCharges || 0);
        });

        const result = Object.values(aggregationMap).map(agg => ({
            ...agg,
            bills: agg.bills.size,
            // Optimization for frontend: ensure numbers are rounded
            metalAmount: Number(agg.metalAmount.toFixed(2)),
            makingAmount: Number(agg.makingAmount.toFixed(2)),
            stoneAmount: Number(agg.stoneAmount.toFixed(2)),
            weight: Number(agg.weight.toFixed(3)),
            revenue: Number(agg.revenue.toFixed(2)),
            tax: Number(agg.tax.toFixed(2))
        }));

        // Sort by revenue desc
        result.sort((a, b) => b.revenue - a.revenue);

        res.json(result);
    } catch (error) {
        console.error('Performance Report Error:', error);
        res.status(500).json({ error: 'Failed to generate performance report' });
    }
};

// 3. GP Collected Report (Gross Profit Analysis)
exports.getGPReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, categoryId, productId, groupBy } = req.query;
        const where = {
            status: 'COMPLETED',
            ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
            ...getDateRange(startDate, endDate),
            ...(categoryId || productId ? {
                items: {
                    some: {
                        ...(productId ? { productId: parseInt(productId) } : {}),
                        ...(categoryId ? { 
                            product: { 
                                categoryId: categoryId.toString().includes(',') 
                                    ? { in: categoryId.toString().split(',').map(id => parseInt(id.trim())) } 
                                    : parseInt(categoryId) 
                            } 
                        } : {})
                    }
                }
            } : {})
        };

        const sales = await prisma.sale.findMany({
            where,
            include: {
                items: {
                    include: {
                        barcode: true,
                        product: {
                            include: { category: true }
                        }
                    }
                }
            }
        });

        if (groupBy === 'category') {
            const categoryGroup = {};

            sales.forEach(sale => {
                if (!sale.items) return;
                sale.items.forEach(item => {
                    if (productId && item.productId !== parseInt(productId)) return;
                    if (categoryId && item.product?.categoryId !== parseInt(categoryId)) return;

                    const categoryName = item.product?.category?.name || 'Uncategorized';
                    const b = item.barcode;
                    
                    const total = Number(item.total || 0);
                    const making = Number(item.makingCharge || 0);
                    const stone = Number(item.stoneCharges || 0);
                    
                    const saleMetal = total - making - stone;
                    const saleMaking = making;
                    const saleStone = stone;

                    let costMetal = b ? Number(b.metalCost || 0) : 0;
                    let costMaking = b ? Number(b.makingCost || 0) : 0;
                    let costStone = b ? Number(b.stoneCost || 0) : 0;

                    if (costMetal === 0 && costMaking === 0 && costStone === 0) {
                        if (item.product?.costPrice) {
                            costMetal = Number(item.product.costPrice) * Number(item.netWeight || 1);
                        }
                    }

                    if (!categoryGroup[categoryName]) {
                        categoryGroup[categoryName] = {
                            category: categoryName,
                            saleMetal: 0, saleMaking: 0, saleStone: 0,
                            costMetal: 0, costMaking: 0, costStone: 0,
                            gpMetal: 0, gpMaking: 0, gpStone: 0,
                            totalGP: 0,
                            itemCount: 0,
                            totalWeight: 0
                        };
                    }

                    const group = categoryGroup[categoryName];
                    group.saleMetal += saleMetal;
                    group.saleMaking += saleMaking;
                    group.saleStone += saleStone;
                    group.costMetal += costMetal;
                    group.costMaking += costMaking;
                    group.costStone += costStone;
                    group.gpMetal += saleMetal - costMetal;
                    group.gpMaking += saleMaking - costMaking;
                    group.gpStone += saleStone - costStone;
                    group.totalGP += (saleMetal - costMetal) + (saleMaking - costMaking) + (saleStone - costStone);
                    group.itemCount += 1;
                    group.totalWeight += Number(item.netWeight || 0);
                });
            });

            return res.json(Object.values(categoryGroup).map(g => ({
                ...g,
                saleMetal: Number(g.saleMetal.toFixed(2)),
                saleMaking: Number(g.saleMaking.toFixed(2)),
                saleStone: Number(g.saleStone.toFixed(2)),
                costMetal: Number(g.costMetal.toFixed(2)),
                costMaking: Number(g.costMaking.toFixed(2)),
                costStone: Number(g.costStone.toFixed(2)),
                gpMetal: Number(g.gpMetal.toFixed(2)),
                gpMaking: Number(g.gpMaking.toFixed(2)),
                gpStone: Number(g.gpStone.toFixed(2)),
                totalGP: Number(g.totalGP.toFixed(2)),
                totalWeight: Number(g.totalWeight.toFixed(3))
            })));
        }

        const report = [];

        sales.forEach(sale => {
            if (!sale.items) return;
            sale.items.forEach(item => {
                if (productId && item.productId !== parseInt(productId)) return;
                if (categoryId && item.product?.categoryId !== parseInt(categoryId)) return;

                const b = item.barcode;
                
                const total = Number(item.total || 0);
                const making = Number(item.makingCharge || 0);
                const stone = Number(item.stoneCharges || 0);
                
                const saleMetal = total - making - stone;
                const saleMaking = making;
                const saleStone = stone;

                let costMetal = b ? Number(b.metalCost || 0) : 0;
                let costMaking = b ? Number(b.makingCost || 0) : 0;
                let costStone = b ? Number(b.stoneCost || 0) : 0;

                if (costMetal === 0 && costMaking === 0 && costStone === 0) {
                    if (item.product?.costPrice) {
                        costMetal = Number(item.product.costPrice) * Number(item.netWeight || 1);
                    }
                }

                const gpMetal = saleMetal - costMetal;
                const gpMaking = saleMaking - costMaking;
                const gpStone = saleStone - costStone;
                const totalGP = gpMetal + gpMaking + gpStone;

                report.push({
                    invoice: sale.invoiceNumber,
                    date: sale.saleDate,
                    category: item.product?.category?.name || 'Uncategorized',
                    barcode: b?.barcodeNo || item.product?.sku || 'Manual',
                    product: item.product?.name || 'Unknown',
                    netWeight: Number(item.netWeight || 0).toFixed(3),
                    saleMetal: Number((saleMetal || 0).toFixed(2)),
                    saleMaking: Number((saleMaking || 0).toFixed(2)),
                    saleStone: Number((saleStone || 0).toFixed(2)),
                    costMetal: Number((costMetal || 0).toFixed(2)),
                    costMaking: Number((costMaking || 0).toFixed(2)),
                    costStone: Number((costStone || 0).toFixed(2)),
                    gpMetal: Number((gpMetal || 0).toFixed(2)),
                    gpMaking: Number((gpMaking || 0).toFixed(2)),
                    gpStone: Number((gpStone || 0).toFixed(2)),
                    totalGP: Number((totalGP || 0).toFixed(2))
                });
            });
        });

        res.json(report);
    } catch (error) {
        console.error('GP Report Error:', error);
        res.status(500).json({ error: 'Failed to generate GP report: ' + error.message });
    }
};
