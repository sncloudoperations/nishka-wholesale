const prisma = require('../utils/prismaClient');

/**
 * Stock Service - Unified Backend Calculation for Stock Balance
 * Matches logic between Stock Balance Report and POS availability.
 */
const StockService = {

    /**
     * Fetch synchronized stock balance for a branch.
     * Consolidates Barcoded Inventory minus Production/Melting adjustments.
     */
    getBranchStockBalance: async (branchId, categoryId, productId) => {
        const bId = branchId ? parseInt(branchId) : null;
        if (branchId && isNaN(bId)) throw new Error("Invalid Branch ID");

        const whereParentCondition = {
            ...(bId && { branchId: bId })
        };

        const whereStatusCondition = {
            status: 'Approved',
            ...whereParentCondition,
            ...(categoryId && { product: { categoryId: parseInt(categoryId) } }),
            ...(productId && { productId: parseInt(productId) })
        };

        const whereNonBarcodedCondition = {
            quantity: { gt: 0 },
            product: {
                hasBarcode: false,
                ...(categoryId && { categoryId: parseInt(categoryId) })
            },
            ...whereParentCondition,
            ...(productId && { productId: parseInt(productId) })
        };

        const whereItemCondition = {
            ...(categoryId && { product: { categoryId: parseInt(categoryId) } }),
            ...(productId && { productId: parseInt(productId) })
        };

        // 1. Fetch Barcodes Status 'Approved' (In Stock)
        const [barcodes, nonBarcodedStocks] = await Promise.all([
            prisma.barcodeMaster.findMany({
                where: whereStatusCondition,
                include: {
                    product: {
                        include: {
                            category: true,
                            productModels: true
                        }
                    }
                }
            }),
            prisma.productStock.findMany({
                where: whereNonBarcodedCondition,
                include: {
                    product: {
                        include: {
                            category: true,
                            productModels: true
                        }
                    }
                }
            })
        ]);

        // 2. Fetch Production & Melting Adjustments to find "issued but not sold" weight
        const [issuesAgg, receiptsAgg, meltingAgg] = await Promise.all([
            prisma.productionIssueItem.groupBy({
                by: ['productId', 'baseTouch'],
                where: { 
                    ...whereItemCondition,
                    issue: { ...whereParentCondition, status: { not: 'CANCELLED' } } 
                },
                _sum: { weight: true }
            }),
            prisma.productionReceiptItem.groupBy({
                by: ['productId', 'baseTouch'],
                where: { 
                    ...whereItemCondition,
                    receipt: { ...whereParentCondition, status: { not: 'CANCELLED' } } 
                },
                _sum: { weight: true }
            }),
            prisma.meltingVoucherItem.groupBy({
                by: ['productId', 'baseTouch'],
                where: { 
                    ...whereItemCondition,
                    melting: whereParentCondition 
                },
                _sum: { weight: true }
            })
        ]);

        // 3. Group Barcodes and Apply Deductions
        const productsMap = {};

        // Grouping barcodes
        barcodes.forEach(b => {
            const p = b.product;
            if (!p) return;

            const pid = p.id;
            const purity = (b.purity || p.purity || "100").toString();
            const key = `${pid}_${purity}`;

            if (!productsMap[key]) {
                const model = p.productModels?.[0];
                productsMap[key] = {
                    productId: pid,
                    productName: p.name,
                    purity: purity,
                    categoryName: p.category?.name || 'Uncategorized',
                    productImageUrl: p.imageUrl,
                    modelImageUrl: model?.imageUrl,
                    modelName: model?.name,
                    quantity: 0,
                    grossWeight: 0,
                    netWeight: 0,
                    stoneWeight: 0,
                    platinumWeight: 0,
                    pureWeight: 0,
                    touch: parseFloat(b.touch || p.purity || 91.6) || 0,
                    makingCharge: parseFloat(p.makingCharge || 0) || 0,
                    baseTouch: parseFloat(p.baseTouch || 0) || 0,
                    gstRate: parseFloat(p.taxRate || p.taxPercent || 0) || 0,
                    hasBarcode: p.hasBarcode || false,

                    // Advanced Pricing from Model
                    makingChargePercent: parseFloat(model?.makingChargePercent || 0) || 0,
                    makingChargePerGram: parseFloat(model?.makingChargePerGram || 0) || 0,
                    makingChargeFixed: parseFloat(model?.makingChargeFixed || 0) || 0,
                    mrpRate: parseFloat(model?.mrpRate || 0) || 0,
                    isMrpTaxInclusive: model?.isMrpTaxInclusive ?? true,
                    useTouchCalculation: model?.useTouchCalculation ?? true
                };
            }

            const row = productsMap[key];
            row.quantity += (parseInt(b.quantity) || 1);
            row.grossWeight += parseFloat(b.grossWeight || 0) || 0;
            row.netWeight += parseFloat(b.netWeight || 0) || 0;
            row.stoneWeight += parseFloat(b.stoneWeight || 0) || 0;
            row.platinumWeight += parseFloat(b.platinumWeight || 0) || 0;
        });

        // Grouping non-barcoded stocks
        nonBarcodedStocks.forEach(s => {
            const p = s.product;
            if (!p) return;

            const pid = p.id;
            const purity = (p.purity || "100").toString();
            const key = `${pid}_${purity}`;

            if (!productsMap[key]) {
                const model = p.productModels?.[0];
                productsMap[key] = {
                    productId: pid,
                    productName: p.name,
                    purity: purity,
                    categoryName: p.category?.name || 'Uncategorized',
                    productImageUrl: p.imageUrl,
                    modelImageUrl: model?.imageUrl,
                    modelName: model?.name,
                    quantity: 0,
                    grossWeight: 0,
                    netWeight: 0,
                    stoneWeight: 0,
                    platinumWeight: 0,
                    pureWeight: 0,
                    touch: parseFloat(p.purity || 91.6) || 0,
                    makingCharge: parseFloat(p.makingCharge || 0) || 0,
                    baseTouch: parseFloat(p.baseTouch || 0) || 0,
                    gstRate: parseFloat(p.taxRate || p.taxPercent || 0) || 0,
                    hasBarcode: false,

                    // Advanced Pricing from Model
                    makingChargePercent: parseFloat(model?.makingChargePercent || 0) || 0,
                    makingChargePerGram: parseFloat(model?.makingChargePerGram || 0) || 0,
                    makingChargeFixed: parseFloat(model?.makingChargeFixed || 0) || 0,
                    mrpRate: parseFloat(model?.mrpRate || 0) || 0,
                    isMrpTaxInclusive: model?.isMrpTaxInclusive ?? true,
                    useTouchCalculation: model?.useTouchCalculation ?? true
                };
            }

            const row = productsMap[key];
            const qty = parseInt(s.quantity) || 0;
            row.quantity += qty;
            row.grossWeight += (parseFloat(p.grossWeight || 0) || 0) * qty;
            row.netWeight += (parseFloat(p.netWeight || 0) || 0) * qty;
            row.stoneWeight += (parseFloat(p.stoneWeight || 0) || 0) * qty;
            row.platinumWeight += (parseFloat(p.platinumWeight || 0) || 0) * qty;
        });

        // Apply Adjustments (Issue - Receipt + Melting)
        // Adjustments are per Product & Purity bucket
        Object.keys(productsMap).forEach(key => {
            const row = productsMap[key];
            const pid = row.productId;
            const purity = row.purity;

            const matchPurity = (p) => (p || "100").toString() === purity;

            const issueWt = (issuesAgg || [])
                .filter(i => i.productId === pid && matchPurity(i.baseTouch))
                .reduce((s, i) => s + Number(i._sum?.weight || 0), 0);

            const receiptWt = (receiptsAgg || [])
                .filter(r => r.productId === pid && matchPurity(r.baseTouch))
                .reduce((s, r) => s + Number(r._sum?.weight || 0), 0);

            const meltingWt = (meltingAgg || [])
                .filter(m => m.productId === pid && matchPurity(m.baseTouch))
                .reduce((s, m) => s + Number(m._sum?.weight || 0), 0);

            const bulkDeduction = issueWt - receiptWt + meltingWt;

            // Reduce from current stock weights
            row.grossWeight = Math.max(0, row.grossWeight - bulkDeduction);
            row.netWeight = Math.max(0, row.netWeight - bulkDeduction);
            row.pureWeight = row.netWeight * (row.touch / 100);

            // If weight is now effectively 0 (less than 0.001g), adjust quantity to 0
            if (row.netWeight < 0.001) {
                row.quantity = 0;
                row.pureWeight = 0;
            }
        });

        // 6. Subtract Pending Sales (Drafts/Estimates) 
        // For barcoded items, they are already filtered out via BarcodeMaster status ('Locked').
        // For non-barcoded items (where barcodeId is null in SaleItem), we MUST subtract here.
        const pendingSaleItems = await prisma.saleItem.findMany({
            where: {
                ...whereItemCondition,
                sale: {
                    ...whereParentCondition,
                    status: { in: ['DRAFT', 'ESTIMATE'] }
                },
                product: { hasBarcode: false } // Only non-barcoded products need manual deduction from bulk stock
            },
            include: { product: true }
        });

        pendingSaleItems.forEach(item => {
            const pid = item.productId;
            const purity = (item.product?.purity || 91.6).toString();
            const key = `${pid}_${purity}`;

            if (productsMap[key]) {
                const p = productsMap[key];
                const itemQty = parseInt(item.quantity) || 0;
                p.quantity -= itemQty;
                p.grossWeight -= (parseFloat(item.grossWeight || 0) || 0);
                p.netWeight -= (parseFloat(item.netWeight || 0) || 0);
                p.stoneWeight -= (parseFloat(item.stoneWeight || 0) || 0);
                p.platinumWeight -= (parseFloat(item.platinumWeight || 0) || 0);
                // Pure weight reduction based on the net weight being subtracted
                const purityVal = parseFloat(purity) || 91.6;
                p.pureWeight -= ((parseFloat(item.netWeight || 0) || 0) * (purityVal / 100));
            }
        });


        // 7. Compute Loose Stock from both Wholesale and Retail Purchases (Barcoded Products) ------------------
        // For products with hasBarcode=true, staff may tag only part of the purchased weight.
        // Remaining (purchased - tagged) appears as invisible inventory unless we surface it here.
        const [retailPurchaseItems, wholesalePurchaseItems] = await Promise.all([
            prisma.retailPurchaseItem.findMany({
                where: {
                    purchase: {
                        status: { notIn: ['cancelled', 'CANCELLED'] },
                        ...(bId && { branchId: bId })
                    },
                    product: {
                        hasBarcode: true,
                        ...(categoryId && { categoryId: parseInt(categoryId) })
                    },
                    ...(productId && { productId: parseInt(productId) })
                },
                include: {
                    product: {
                        include: {
                            category: true,
                            productModels: true
                        }
                    }
                }
            }),
            prisma.purchaseItem.findMany({
                where: {
                    purchase: {
                        status: { notIn: ['cancelled', 'CANCELLED'] },
                        ...(bId && { branchId: bId })
                    },
                    product: {
                        hasBarcode: true,
                        ...(categoryId && { categoryId: parseInt(categoryId) })
                    },
                    ...(productId && { productId: parseInt(productId) })
                },
                include: {
                    product: {
                        include: {
                            category: true,
                            productModels: true
                        }
                    }
                }
            })
        ]);

        // Aggregate loose stock per product (purchased − barcoded)
        const allPurchaseItems = [...retailPurchaseItems, ...wholesalePurchaseItems];
        const looseStockMap = {};
        allPurchaseItems.forEach(item => {
            const p = item.product;
            if (!p) return;
            const pid = p.id;
            const purity = (p.purity || '91.6').toString();
            const key = `${pid}_${purity}_LOOSE`;

            const looseGw = Math.max(0, parseFloat(item.grossWeight || 0) - parseFloat(item.barcodedGrossWeight || 0));
            const looseNw = Math.max(0, parseFloat(item.netWeight || 0) - parseFloat(item.barcodedWeight || 0));
            const looseSw = Math.max(0, parseFloat(item.stoneWeight || 0) - parseFloat(item.barcodedStoneWeight || 0));

            if (looseNw < 0.001) return; // Skip if no meaningful untagged weight

            if (!looseStockMap[key]) {
                const model = p.productModels?.[0];
                looseStockMap[key] = {
                    productId: pid,
                    productName: p.name,
                    purity: purity,
                    categoryName: p.category?.name || 'Uncategorized',
                    productImageUrl: p.imageUrl,
                    modelImageUrl: model?.imageUrl,
                    modelName: model?.name,
                    quantity: 0,
                    grossWeight: 0,
                    netWeight: 0,
                    stoneWeight: 0,
                    platinumWeight: 0,
                    pureWeight: 0,
                    touch: parseFloat(p.purity || 91.6) || 91.6,
                    makingCharge: parseFloat(p.makingCharge || 0) || 0,
                    baseTouch: parseFloat(p.baseTouch || 0) || 0,
                    gstRate: parseFloat(p.taxRate || p.taxPercent || 0) || 0,
                    hasBarcode: true,
                    isLooseStock: true,
                    makingChargePercent: parseFloat(model?.makingChargePercent || 0) || 0,
                    makingChargePerGram: parseFloat(model?.makingChargePerGram || 0) || 0,
                    makingChargeFixed: parseFloat(model?.makingChargeFixed || 0) || 0,
                    mrpRate: parseFloat(model?.mrpRate || 0) || 0,
                    isMrpTaxInclusive: model?.isMrpTaxInclusive ?? true,
                    useTouchCalculation: model?.useTouchCalculation ?? true
                };
            }

            const row = looseStockMap[key];
            row.grossWeight += looseGw;
            row.netWeight += looseNw;
            row.stoneWeight += looseSw;
        });

        // Compute pureWeight
        Object.values(looseStockMap).forEach(row => {
            row.pureWeight = row.netWeight * (row.touch / 100);
        });

        const looseStockEntries = Object.values(looseStockMap);

        return [
            ...Object.values(productsMap).filter(row => row.quantity >= 0 || row.netWeight > 0.001),
            ...looseStockEntries
        ];
    }
};

module.exports = StockService;
