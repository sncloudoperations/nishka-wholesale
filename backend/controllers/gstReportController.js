const prisma = require('../utils/prismaClient');
const { startOfMonth, endOfMonth, startOfDay, endOfDay } = require('date-fns');

// Helper to get date range
const getDateRange = (period, customStartDate, customEndDate) => {
    let startDate, endDate;
    const now = new Date();

    if (period === 'this_month') {
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
    } else if (period === 'last_month') {
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        startDate = startOfMonth(lastMonth);
        endDate = endOfMonth(lastMonth);
    } else if (customStartDate && customEndDate) {
        startDate = new Date(customStartDate);
        endDate = new Date(customEndDate);
    } else {
        // Default to this month
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
    }

    return {
        gte: startOfDay(startDate),
        lte: endOfDay(endDate)
    };
};

exports.getGSTR1 = async (req, res) => {
    try {
        const { period, startDate, endDate } = req.query;
        let branchId = req.query.branchId;

        // Enforce branch filter for non-admin users
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            if (branchId && parseInt(branchId) !== req.user.branchId) {
                console.warn(`Unauthorized GSTR-1 access attempt for branch ${branchId} by user ${req.user.username}`);
            }
            branchId = req.user.branchId;
        }

        const dateFilter = getDateRange(period, startDate, endDate);

        const where = {
            saleDate: dateFilter,
            status: 'COMPLETED', // Only completed sales
        };

        if (branchId) where.branchId = parseInt(branchId);

        const sales = await prisma.sale.findMany({
            where,
            include: {
                customer: true,
                // items: { include: { product: true } } // Removed for performance, not used in GSTR-1 summary
            },
            orderBy: { saleDate: 'asc' }
        });

        // Categorize into B2B and B2C
        const b2b = [];
        const b2c = [];

        for (const sale of sales) {
            const hasGst = sale.customer && sale.customer.gstNumber && sale.customer.gstNumber.trim() !== '';

            const saleData = {
                ...sale,
                invoiceDate: sale.saleDate.toISOString().split('T')[0],
                placeOfSupply: sale.customer?.state || 'Local',
                gstin: sale.customer?.gstNumber || '',
                customerName: sale.customer?.name || 'Walk-in Customer',
            };

            if (hasGst) {
                b2b.push(saleData);
            } else {
                b2c.push(saleData);
            }
        }

        res.json({
            period: { startDate, endDate },
            b2b,
            b2c,
            summary: {
                totalB2B: b2b.length,
                totalB2BValue: b2b.reduce((sum, s) => sum + Number(s.totalAmount), 0),
                totalB2C: b2c.length,
                totalB2CValue: b2c.reduce((sum, s) => sum + Number(s.totalAmount), 0),
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch GSTR-1 data' });
    }
};

exports.getGSTR2 = async (req, res) => {
    try {
        const { period, startDate, endDate } = req.query;
        let branchId = req.query.branchId;

        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            branchId = req.user.branchId;
        }

        const dateFilter = getDateRange(period, startDate, endDate);

        const where = {
            purchaseDate: dateFilter,
            status: 'completed',
        };

        if (branchId) where.branchId = parseInt(branchId);

        const purchases = await prisma.purchase.findMany({
            where,
            include: {
                supplier: true,
                // items: true // Not needed for summary
            },
            orderBy: { purchaseDate: 'asc' }
        });

        const b2b = [];
        const b2c = []; // Purchases from Unregistered Suppliers

        for (const purchase of purchases) {
            const hasGst = purchase.supplier && purchase.supplier.gstNumber && purchase.supplier.gstNumber.trim() !== '';

            const purchaseData = {
                ...purchase,
                invoiceDate: purchase.purchaseDate.toISOString().split('T')[0],
                placeOfSupply: purchase.supplier?.state || 'Local',
                gstin: purchase.supplier?.gstNumber || '',
                supplierName: purchase.supplier?.name || 'Unknown Supplier',
            };

            if (hasGst) {
                b2b.push(purchaseData);
            } else {
                b2c.push(purchaseData);
            }
        }

        res.json({
            period: { startDate, endDate },
            b2b,
            b2c,
            summary: {
                totalB2B: b2b.length,
                totalB2BValue: b2b.reduce((sum, p) => sum + Number(p.totalAmount), 0),
                totalB2C: b2c.length,
                totalB2CValue: b2c.reduce((sum, p) => sum + Number(p.totalAmount), 0),
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch GSTR-2 data' });
    }
};

exports.getGSTR3B = async (req, res) => {
    try {
        const { period, startDate, endDate } = req.query;
        let branchId = req.query.branchId;

        // Enforce branch filter for non-admin users
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            branchId = req.user.branchId;
        }

        const dateFilter = getDateRange(period, startDate, endDate);

        const where = {
            saleDate: dateFilter,
            status: 'COMPLETED'
        };
        if (branchId) where.branchId = parseInt(branchId);

        // We need aggregation of Taxable Value, IGST, CGST, SGST
        // Since our schema stores `taxAmount` on Sale and Items, but not split into I/C/S explicitly on the main Sale record in all setups,
        // we might need to iterate items or rely on `taxType` if available.
        // Assuming simple logic: Local = CGST+SGST, Interstate = IGST.

        const sales = await prisma.sale.findMany({
            where,
            include: { items: true, customer: true }
        });

        let totalTaxable = 0;
        let totalIGST = 0;
        let totalCGST = 0;
        let totalSGST = 0;

        // Need company state to determine Local vs Interstate
        const company = await prisma.companyProfile.findFirst();
        const companyState = company?.state?.toLowerCase() || '';

        for (const sale of sales) {
            // Calculate taxable value from items (Total - Tax) or usually accessible via subTotal
            // We use subTotal from Sale model which is usually Taxable Value
            const taxable = Number(sale.subTotal);
            const tax = Number(sale.taxAmount);

            totalTaxable += taxable;

            // Determine Tax Split
            const customerState = sale.customer?.state?.toLowerCase() || companyState; // Default to local if unknown
            const isLocal = customerState === companyState;

            if (isLocal) {
                totalCGST += tax / 2;
                totalSGST += tax / 2;
            } else {
                totalIGST += tax;
            }
        }

        res.json({
            outwardSupplies: {
                taxableValue: totalTaxable,
                igst: totalIGST,
                cgst: totalCGST,
                sgst: totalSGST,
                cess: 0, // Not implemented yet
                totalTax: totalIGST + totalCGST + totalSGST
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch GSTR-3B data' });
    }
};

exports.getHSNSummary = async (req, res) => {
    try {
        const { period, startDate, endDate } = req.query;
        let branchId = req.query.branchId;

        // Enforce branch filter for non-admin users
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            branchId = req.user.branchId;
        }

        const dateFilter = getDateRange(period, startDate, endDate);

        const where = {
            sale: {
                saleDate: dateFilter,
                status: 'COMPLETED'
            }
        };
        if (branchId) where.sale.branchId = parseInt(branchId);

        // Fetch all sale items 
        const items = await prisma.saleItem.findMany({
            where,
            include: {
                product: true,
                sale: true // to get state for tax split if needed
            }
        });

        // Group by HSN
        const hsnMap = {};

        for (const item of items) {
            const hsn = item.product.hsnCode || 'NA';
            const uqc = item.product.unit || 'NOS';

            if (!hsnMap[hsn]) {
                hsnMap[hsn] = {
                    hsnCode: hsn,
                    description: item.product.name, // Just taking one name, ideally distinct descriptions
                    uqc,
                    totalQuantity: 0,
                    totalValue: 0, // Total Invoice Value (incl tax)
                    taxableValue: 0,
                    igst: 0,
                    cgst: 0,
                    sgst: 0,
                    cess: 0
                };
            }

            // Aggregation
            const total = Number(item.total);
            const taxable = Number(item.total) - Number(item.taxAmount);
            const tax = Number(item.taxAmount);

            hsnMap[hsn].totalQuantity += item.quantity;
            hsnMap[hsn].totalValue += total;
            hsnMap[hsn].taxableValue += taxable;

            // Tax Split (Simple logic again)
            // We need company state again, can fetch once globally or outside loop
            // For now assuming we can't easily get company inside this loop without query
            // optimization. Let's assume Local 50/50 for simplicity or need to check Sale relation
            // But item.sale is included.

            // TODO: Get company state properly. For now we assume 'kerala' or passed in query?
            // Let's rely on Sale's customer state vs Company State logic if possible.
            // Simplification: equal split if not IGST. Real app needs true Place of Supply logic.

            hsnMap[hsn].cgst += tax / 2;
            hsnMap[hsn].sgst += tax / 2;
        }

        const hsnSummary = Object.values(hsnMap);

        res.json(hsnSummary);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch HSN Summary' });
    }
};

exports.getDetailedSalesGSTReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, categoryId, productId } = req.query;
        
        const dateFilter = (startDate && endDate) ? {
            gte: startOfDay(new Date(startDate)),
            lte: endOfDay(new Date(endDate))
        } : undefined;

        const where = {
            sale: {
                status: 'COMPLETED',
                ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
                ...(dateFilter ? { saleDate: dateFilter } : {})
            },
            ...(productId ? { productId: parseInt(productId) } : {}),
            ...(categoryId ? { 
                product: { 
                    categoryId: categoryId.toString().includes(',') 
                        ? { in: categoryId.toString().split(',').map(id => parseInt(id.trim())) } 
                        : parseInt(categoryId) 
                } 
            } : {})
        };

        const company = await prisma.companyProfile.findFirst();
        const companyState = company?.state?.toLowerCase() || '';

        const saleItems = await prisma.saleItem.findMany({
            where,
            include: {
                sale: {
                    include: {
                        customer: true,
                        branch: true,
                        payments: true
                    }
                },
                product: {
                    include: {
                        category: true
                    }
                }
            },
            orderBy: {
                sale: {
                    saleDate: 'asc'
                }
            }
        });

        const report = saleItems.map(item => {
            const sale = item.sale || {};
            const customer = sale.customer || {};
            const product = item.product || {};
            const itemTotal = Number(item.total || 0);
            const taxAmount = Number(item.taxAmount || 0);
            const customerState = customer?.state?.toLowerCase() || companyState;
            const isLocal = customerState === companyState;

            // Split tax into components
            const cgst = isLocal ? taxAmount / 2 : 0;
            const sgst = isLocal ? taxAmount / 2 : 0;
            const igst = isLocal ? 0 : taxAmount;

            // Calculate Metal Value
            const netWt = Number(item.netWeight || 0);
            const rate = Number(item.metalRate || 0);
            const metalValue = netWt * rate;
            
            // Making charges
            const makingCharge = Number(item.makingCharge || 0);
            let totalMaking = 0;
            if (item.makingChargeType === 'per_gram') {
                totalMaking = makingCharge * netWt;
            } else {
                totalMaking = makingCharge;
            }

            // Payment Breakdown
            const payments = sale.payments || [];
            let cashAmt = 0;
            let cardAmt = 0;
            let otherAmt = 0;

            if (payments.length > 0) {
                // If there are specific payments, we'll pro-rata them for this item based on item's total share of the sale
                // Or simply sum them if we just want the sale's payment details.
                // Usually for GST report, we show the payment breakdown of the INVOICE.
                // Since this is an item-wise report, we'll show the payment modes associated with the sale.
                payments.forEach(p => {
                    const m = (p.mode || 'CASH').toUpperCase();
                    if (m === 'CASH') cashAmt += Number(p.amount || 0);
                    else if (m === 'CARD' || m === 'CREDIT_CARD' || m === 'DEBIT_CARD') cardAmt += Number(p.amount || 0);
                    else otherAmt += Number(p.amount || 0);
                });

                // Pro-rata mapping (Simplified: if sale has multiple items, the total payments might exceed item total)
                // However, users usually want to see how much of the INVOICE was cash/card.
                // If we show it per item, it might be confusing if we just sum.
                // Let's pro-rata it so the sum of cash/card columns matches the item total.
                const saleTotal = Number(sale.totalAmount || 1);
                const itemShare = itemTotal / saleTotal;
                cashAmt = cashAmt * itemShare;
                cardAmt = cardAmt * itemShare;
                otherAmt = otherAmt * itemShare;
            } else {
                // Fallback to sale.paymentMethod if no detailed payments
                const m = (sale.paymentMethod || 'CASH').toUpperCase();
                if (m === 'CASH') cashAmt = itemTotal;
                else if (m === 'CARD') cardAmt = itemTotal;
                else otherAmt = itemTotal;
            }

            return {
                category: product?.category?.name || 'Uncategorized',
                billDate: sale.saleDate || new Date(),
                invoiceNumber: sale.invoiceNumber || 'N/A',
                customerName: customer?.name || 'Walk-in Customer',
                mobileNum: customer?.phone || '',
                gstin: customer?.gstin || '',
                hsnCode: product?.hsnCode || '',
                item: product?.name || '',
                grossWeight: Number(item.grossWeight || 0),
                platinum: 0,
                stoneWeight: Number(item.stoneWeight || 0),
                netWeight: netWt,
                metalValue: metalValue,
                stoneCharges: Number(item.stoneCharges || 0),
                totalMaking: totalMaking,
                billGrossAmc: itemTotal - taxAmount,
                discount: Number(item.discountAmount || 0),
                roundOff: Number(sale.roundOffAmount || 0),
                netAmount: itemTotal,
                gstPercentage: Number(item.taxRate || 0),
                sgst: sgst,
                cgst: cgst,
                igst: igst,
                cashAmount: cashAmt,
                cardAmount: cardAmt,
                otherAmount: otherAmt,
                billNetPay: itemTotal,
                stateName: customer?.state || '',
                stateCode: customer?.state || '', // Using same for now if code not separate
                billStatus: sale.status || 'UNKNOWN',
                documentNumber: (sale.invoiceNumber || '').split('-').pop() || '',
                billType: sale.isB2B ? 'B2B' : 'B2C',
                paymentMethod: sale.paymentMethod || 'N/A'
            };
        });

        const { groupBy } = req.query;
        if (groupBy === 'category') {
            const grouped = {};
            report.forEach(item => {
                const cat = item.category;
                const hsn = item.hsnCode || 'N/A';
                const cust = item.customerName || 'Walk-in';
                const key = `${cat}_${hsn}_${cust}`;

                if (!grouped[key]) {
                    grouped[key] = {
                        category: cat,
                        hsnCode: hsn,
                        customerName: cust,
                        mobileNum: item.mobileNum,
                        gstin: item.gstin,
                        itemCount: 0,
                        grossWeight: 0,
                        stoneWeight: 0,
                        netWeight: 0,
                        metalValue: 0,
                        stoneCharges: 0,
                        totalMaking: 0,
                        billGrossAmc: 0,
                        discount: 0,
                        netAmount: 0,
                        sgst: 0,
                        cgst: 0,
                        igst: 0,
                        cashAmount: 0,
                        cardAmount: 0,
                        otherAmount: 0,
                        billNetPay: 0
                    };
                }
                const g = grouped[key];
                g.itemCount += 1;
                g.grossWeight += item.grossWeight;
                g.stoneWeight += item.stoneWeight;
                g.netWeight += item.netWeight;
                g.metalValue += item.metalValue;
                g.stoneCharges += item.stoneCharges;
                g.totalMaking += item.totalMaking;
                g.billGrossAmc += item.billGrossAmc;
                g.discount += item.discount;
                g.netAmount += item.netAmount;
                g.sgst += item.sgst;
                g.cgst += item.cgst;
                g.igst += item.igst;
                g.cashAmount += item.cashAmount;
                g.cardAmount += item.cardAmount;
                g.otherAmount += item.otherAmount;
                g.billNetPay += item.billNetPay;
            });

            return res.json(Object.values(grouped).map(g => ({
                ...g,
                grossWeight: Number((g.grossWeight || 0).toFixed(3)),
                stoneWeight: Number((g.stoneWeight || 0).toFixed(3)),
                netWeight: Number((g.netWeight || 0).toFixed(3)),
                metalValue: Number((g.metalValue || 0).toFixed(2)),
                stoneCharges: Number((g.stoneCharges || 0).toFixed(2)),
                totalMaking: Number((g.totalMaking || 0).toFixed(2)),
                billGrossAmc: Number((g.billGrossAmc || 0).toFixed(2)),
                discount: Number((g.discount || 0).toFixed(2)),
                roundOff: Number((g.roundOff || 0).toFixed(2)),
                netAmount: Number((g.netAmount || 0).toFixed(2)),
                sgst: Number((g.sgst || 0).toFixed(2)),
                cgst: Number((g.cgst || 0).toFixed(2)),
                igst: Number((g.igst || 0).toFixed(2)),
                cashAmount: Number((g.cashAmount || 0).toFixed(2)),
                cardAmount: Number((g.cardAmount || 0).toFixed(2)),
                otherAmount: Number((g.otherAmount || 0).toFixed(2)),
                billNetPay: Number((g.billNetPay || 0).toFixed(2))
            })));
        }

        res.json(report);
    } catch (error) {
        console.error('Detailed Sales GST Report Error:', error);
        res.status(500).json({ error: 'Failed to generate detailed sales GST report: ' + error.message });
    }
};

exports.getDetailedSalesReturnGSTReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, categoryId, productId } = req.query;
        
        const dateFilter = (startDate && endDate) ? {
            gte: startOfDay(new Date(startDate)),
            lte: endOfDay(new Date(endDate))
        } : undefined;

        const where = {
            sale: {
                status: 'COMPLETED',
                isReturn: true,
                ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
                ...(dateFilter ? { saleDate: dateFilter } : {})
            },
            ...(productId ? { productId: parseInt(productId) } : {}),
            ...(categoryId ? { 
                product: { 
                    categoryId: categoryId.toString().includes(',') 
                        ? { in: categoryId.toString().split(',').map(id => parseInt(id.trim())) } 
                        : parseInt(categoryId) 
                } 
            } : {})
        };

        const company = await prisma.companyProfile.findFirst();
        const companyState = company?.state?.toLowerCase() || '';

        const saleItems = await prisma.saleItem.findMany({
            where,
            include: {
                sale: {
                    include: {
                        customer: true,
                        branch: true,
                        payments: true
                    }
                },
                product: {
                    include: {
                        category: true
                    }
                }
            },
            orderBy: {
                sale: {
                    saleDate: 'asc'
                }
            }
        });

        const report = saleItems.map(item => {
            const sale = item.sale || {};
            const customer = sale.customer || {};
            const product = item.product || {};
            const itemTotal = Math.abs(Number(item.total || 0));
            const taxAmount = Math.abs(Number(item.taxAmount || 0));
            const customerState = customer?.state?.toLowerCase() || companyState;
            const isLocal = customerState === companyState;

            const cgst = isLocal ? taxAmount / 2 : 0;
            const sgst = isLocal ? taxAmount / 2 : 0;
            const igst = isLocal ? 0 : taxAmount;

            const netWt = Math.abs(Number(item.netWeight || 0));
            const rate = Number(item.metalRate || 0);
            const metalValue = netWt * rate;
            
            const makingCharge = Number(item.makingCharge || 0);
            let totalMaking = 0;
            if (item.makingChargeType === 'per_gram') {
                totalMaking = makingCharge * netWt;
            } else {
                totalMaking = makingCharge;
            }

            // Payment Breakdown (Absolute values for returns)
            const payments = sale.payments || [];
            let cashAmt = 0;
            let cardAmt = 0;
            let otherAmt = 0;

            if (payments.length > 0) {
                payments.forEach(p => {
                    const m = (p.mode || 'CASH').toUpperCase();
                    if (m === 'CASH') cashAmt += Math.abs(Number(p.amount || 0));
                    else if (m === 'CARD' || m === 'CREDIT_CARD' || m === 'DEBIT_CARD') cardAmt += Math.abs(Number(p.amount || 0));
                    else otherAmt += Math.abs(Number(p.amount || 0));
                });
                const saleTotal = Math.abs(Number(sale.totalAmount || 1));
                const itemShare = itemTotal / (saleTotal || 1);
                cashAmt = cashAmt * itemShare;
                cardAmt = cardAmt * itemShare;
                otherAmt = otherAmt * itemShare;
            } else {
                const m = (sale.paymentMethod || 'CASH').toUpperCase();
                if (m === 'CASH') cashAmt = itemTotal;
                else if (m === 'CARD') cardAmt = itemTotal;
                else otherAmt = itemTotal;
            }

            return {
                category: product?.category?.name || 'Uncategorized',
                billDate: sale.saleDate || new Date(),
                invoiceNumber: sale.invoiceNumber || 'N/A',
                customerName: customer?.name || 'Walk-in Customer',
                mobileNum: customer?.phone || '',
                gstin: customer?.gstin || '',
                hsnCode: product?.hsnCode || '',
                item: product?.name || '',
                grossWeight: Math.abs(Number(item.grossWeight || 0)),
                stoneWeight: Math.abs(Number(item.stoneWeight || 0)),
                netWeight: netWt,
                metalValue: metalValue,
                stoneCharges: Math.abs(Number(item.stoneCharges || 0)),
                totalMaking: totalMaking,
                billGrossAmc: itemTotal - taxAmount,
                discount: Math.abs(Number(item.discountAmount || 0)),
                netAmount: itemTotal,
                gstPercentage: Number(item.taxRate || 0),
                sgst: sgst,
                cgst: cgst,
                igst: igst,
                cashAmount: cashAmt,
                cardAmount: cardAmt,
                otherAmount: otherAmt,
                billNetPay: itemTotal,
                billType: sale.isB2B ? 'B2B' : 'B2C'
            };
        });

        const { groupBy } = req.query;
        if (groupBy === 'category') {
            const grouped = {};
            report.forEach(item => {
                const key = `${item.category}_${item.hsnCode || 'N/A'}_${item.customerName || 'Walk-in'}`;
                if (!grouped[key]) {
                    grouped[key] = {
                        category: item.category,
                        hsnCode: item.hsnCode,
                        customerName: item.customerName,
                        mobileNum: item.mobileNum,
                        gstin: item.gstin,
                        itemCount: 0,
                        grossWeight: 0,
                        stoneWeight: 0,
                        netWeight: 0,
                        metalValue: 0,
                        stoneCharges: 0,
                        totalMaking: 0,
                        billGrossAmc: 0,
                        discount: 0,
                        sgst: 0,
                        cgst: 0,
                        igst: 0,
                        cashAmount: 0,
                        cardAmount: 0,
                        otherAmount: 0,
                        billNetPay: 0
                    };
                }
                const g = grouped[key];
                g.itemCount += 1;
                g.grossWeight += item.grossWeight;
                g.stoneWeight += item.stoneWeight;
                g.netWeight += item.netWeight;
                g.metalValue += item.metalValue;
                g.stoneCharges += item.stoneCharges;
                g.totalMaking += item.totalMaking;
                g.billGrossAmc += item.billGrossAmc;
                g.discount += item.discount;
                g.sgst += item.sgst;
                g.cgst += item.cgst;
                g.igst += item.igst;
                g.cashAmount += item.cashAmount;
                g.cardAmount += item.cardAmount;
                g.otherAmount += item.otherAmount;
                g.billNetPay += item.billNetPay;
            });

            return res.json(Object.values(grouped).map(g => ({
                ...g,
                grossWeight: Number(g.grossWeight.toFixed(3)),
                stoneWeight: Number(g.stoneWeight.toFixed(3)),
                netWeight: Number(g.netWeight.toFixed(3)),
                metalValue: Number(g.metalValue.toFixed(2)),
                billGrossAmc: Number(g.billGrossAmc.toFixed(2)),
                sgst: Number(g.sgst.toFixed(2)),
                cgst: Number(g.cgst.toFixed(2)),
                igst: Number(g.igst.toFixed(2)),
                cashAmount: Number(g.cashAmount.toFixed(2)),
                cardAmount: Number(g.cardAmount.toFixed(2)),
                otherAmount: Number(g.otherAmount.toFixed(2)),
                billNetPay: Number(g.billNetPay.toFixed(2))
            })));
        }

        res.json(report);
    } catch (error) {
        console.error('Detailed Sales Return GST Error:', error);
        res.status(500).json({ error: 'Failed to generate report: ' + error.message });
    }
};

exports.getDetailedPurchaseGSTReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, categoryId, productId } = req.query;
        
        const dateFilter = (startDate && endDate) ? {
            gte: startOfDay(new Date(startDate)),
            lte: endOfDay(new Date(endDate))
        } : undefined;

        const where = {
            purchase: {
                status: 'completed',
                ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
                ...(dateFilter ? { purchaseDate: dateFilter } : {})
            },
            ...(productId ? { productId: parseInt(productId) } : {}),
            ...(categoryId ? { 
                product: { 
                    categoryId: categoryId.toString().includes(',') 
                        ? { in: categoryId.toString().split(',').map(id => parseInt(id.trim())) } 
                        : parseInt(categoryId) 
                } 
            } : {})
        };

        const company = await prisma.companyProfile.findFirst();
        const companyState = company?.state?.toLowerCase() || '';

        const purchaseItems = await prisma.purchaseItem.findMany({
            where,
            include: {
                purchase: {
                    include: {
                        supplier: true,
                        branch: true
                    }
                },
                product: {
                    include: {
                        category: true
                    }
                }
            },
            orderBy: { purchase: { purchaseDate: 'asc' } }
        });

        const report = purchaseItems.map(item => {
            const purchase = item.purchase || {};
            const supplier = purchase.supplier || {};
            const product = item.product || {};
            const itemTotal = Number(item.totalCost || 0);
            const taxAmount = Number(item.taxAmount || 0);
            const supplierState = supplier?.state?.toLowerCase() || companyState;
            const isLocal = supplierState === companyState;

            const cgst = isLocal ? taxAmount / 2 : 0;
            const sgst = isLocal ? taxAmount / 2 : 0;
            const igst = isLocal ? 0 : taxAmount;

            const netWt = Number(item.netWeight || 0);
            const rate = Number(item.boardRate || 0);
            const metalValue = netWt * rate;
            
            const totalMaking = Number(item.makingCharges || 0) + Number(item.otherCharges || 0);

            // Purchase payments are usually simplified in this schema (no split payments table linked same as sale)
            // Using purchase.paymentMethod for breakdown
            let cashAmt = 0;
            let cardAmt = 0;
            let otherAmt = 0;
            const m = (purchase.paymentMethod || 'CASH').toUpperCase();
            if (m === 'CASH') cashAmt = itemTotal + taxAmount;
            else if (m === 'CARD' || m === 'BANK') cardAmt = itemTotal + taxAmount;
            else otherAmt = itemTotal + taxAmount;

            return {
                category: product?.category?.name || 'Uncategorized',
                billDate: purchase.purchaseDate || new Date(),
                invoiceNumber: purchase.invoiceNumber || 'N/A',
                customerName: supplier?.name || 'Walk-in Supplier',
                mobileNum: supplier?.phone || '',
                gstin: supplier?.gstNumber || '',
                hsnCode: product?.hsnCode || '',
                item: product?.name || '',
                grossWeight: Number(item.grossWeight || 0),
                stoneWeight: Number(item.stoneWeight || 0),
                netWeight: netWt,
                metalValue: metalValue,
                stoneCharges: Number(item.stoneValue || 0),
                totalMaking: totalMaking,
                billGrossAmc: itemTotal, // TotalCost in purchaseItem is already taxable value
                discount: 0,
                netAmount: itemTotal + taxAmount,
                gstPercentage: Number(item.taxPercent || 0),
                sgst: sgst,
                cgst: cgst,
                igst: igst,
                cashAmount: cashAmt,
                cardAmount: cardAmt,
                otherAmount: otherAmt,
                billNetPay: itemTotal + taxAmount,
                billType: supplier?.gstNumber ? 'B2B' : 'B2C'
            };
        });

        const { groupBy } = req.query;
        if (groupBy === 'category') {
            const grouped = {};
            report.forEach(item => {
                const key = `${item.category}_${item.hsnCode || 'N/A'}_${item.customerName || 'Walk-in'}`;
                if (!grouped[key]) {
                    grouped[key] = {
                        category: item.category,
                        hsnCode: item.hsnCode,
                        customerName: item.customerName,
                        mobileNum: item.mobileNum,
                        gstin: item.gstin,
                        itemCount: 0,
                        grossWeight: 0,
                        stoneWeight: 0,
                        netWeight: 0,
                        metalValue: 0,
                        stoneCharges: 0,
                        totalMaking: 0,
                        billGrossAmc: 0,
                        discount: 0,
                        sgst: 0,
                        cgst: 0,
                        igst: 0,
                        cashAmount: 0,
                        cardAmount: 0,
                        otherAmount: 0,
                        billNetPay: 0
                    };
                }
                const g = grouped[key];
                g.itemCount += 1;
                g.grossWeight += item.grossWeight;
                g.stoneWeight += item.stoneWeight;
                g.netWeight += item.netWeight;
                g.metalValue += item.metalValue;
                g.stoneCharges += item.stoneCharges;
                g.totalMaking += item.totalMaking;
                g.billGrossAmc += item.billGrossAmc;
                g.discount += item.discount;
                g.sgst += item.sgst;
                g.cgst += item.cgst;
                g.igst += item.igst;
                g.cashAmount += item.cashAmount;
                g.cardAmount += item.cardAmount;
                g.otherAmount += item.otherAmount;
                g.billNetPay += item.billNetPay;
            });

            return res.json(Object.values(grouped).map(g => ({
                ...g,
                grossWeight: Number(g.grossWeight.toFixed(3)),
                stoneWeight: Number(g.stoneWeight.toFixed(3)),
                netWeight: Number(g.netWeight.toFixed(3)),
                metalValue: Number(g.metalValue.toFixed(2)),
                billGrossAmc: Number(g.billGrossAmc.toFixed(2)),
                sgst: Number(g.sgst.toFixed(2)),
                cgst: Number(g.cgst.toFixed(2)),
                igst: Number(g.igst.toFixed(2)),
                cashAmount: Number(g.cashAmount.toFixed(2)),
                cardAmount: Number(g.cardAmount.toFixed(2)),
                otherAmount: Number(g.otherAmount.toFixed(2)),
                billNetPay: Number(g.billNetPay.toFixed(2))
            })));
        }

        res.json(report);
    } catch (error) {
        console.error('Detailed Purchase GST Error:', error);
        res.status(500).json({ error: 'Failed to generate report: ' + error.message });
    }
};

exports.getDetailedPurchaseReturnGSTReport = async (req, res) => {
    try {
        const { startDate, endDate, branchId, categoryId, productId } = req.query;
        
        const dateFilter = (startDate && endDate) ? {
            gte: startOfDay(new Date(startDate)),
            lte: endOfDay(new Date(endDate))
        } : undefined;

        const where = {
            purchaseReturn: {
                status: 'COMPLETED',
                ...(branchId && branchId !== 'all' ? { branchId: parseInt(branchId) } : {}),
                ...(dateFilter ? { returnDate: dateFilter } : {})
            },
            ...(productId ? { productId: parseInt(productId) } : {}),
            ...(categoryId ? { 
                product: { 
                    categoryId: categoryId.toString().includes(',') 
                        ? { in: categoryId.toString().split(',').map(id => parseInt(id.trim())) } 
                        : parseInt(categoryId) 
                } 
            } : {})
        };

        const company = await prisma.companyProfile.findFirst();
        const companyState = company?.state?.toLowerCase() || '';

        const returnItems = await prisma.purchaseReturnItem.findMany({
            where,
            include: {
                purchaseReturn: {
                    include: {
                        supplier: true,
                        branch: true
                    }
                },
                product: {
                    include: {
                        category: true
                    }
                }
            },
            orderBy: { purchaseReturn: { returnDate: 'asc' } }
        });

        const report = returnItems.map(item => {
            const ret = item.purchaseReturn || {};
            const supplier = ret.supplier || {};
            const product = item.product || {};
            const itemTotal = Number(item.totalCost || 0);
            const taxAmount = Number(item.taxAmount || 0);
            const supplierState = supplier?.state?.toLowerCase() || companyState;
            const isLocal = supplierState === companyState;

            const cgst = isLocal ? taxAmount / 2 : 0;
            const sgst = isLocal ? taxAmount / 2 : 0;
            const igst = isLocal ? 0 : taxAmount;

            const netWt = Number(item.netWeight || 0);
            
            let cashAmt = 0;
            let cardAmt = 0;
            let otherAmt = 0;
            const m = (ret.paymentMethod || 'NOTE').toUpperCase();
            if (m === 'CASH') cashAmt = itemTotal + taxAmount;
            else if (m === 'CARD') cardAmt = itemTotal + taxAmount;
            else otherAmt = itemTotal + taxAmount;

            return {
                category: product?.category?.name || 'Uncategorized',
                billDate: ret.returnDate || new Date(),
                invoiceNumber: ret.returnNumber || 'N/A',
                customerName: supplier?.name || 'Walk-in Supplier',
                mobileNum: supplier?.phone || '',
                gstin: supplier?.gstNumber || '',
                hsnCode: product?.hsnCode || '',
                item: product?.name || '',
                grossWeight: Number(item.grossWeight || 0),
                stoneWeight: Number(item.stoneWeight || 0),
                netWeight: netWt,
                metalValue: itemTotal - (Number(item.makingCharges || 0) + Number(item.stoneValue || 0)),
                stoneCharges: Number(item.stoneValue || 0),
                totalMaking: Number(item.makingCharges || 0),
                billGrossAmc: itemTotal,
                discount: 0,
                netAmount: itemTotal + taxAmount,
                gstPercentage: Number(item.taxPercent || 0),
                sgst: sgst,
                cgst: cgst,
                igst: igst,
                cashAmount: cashAmt,
                cardAmount: cardAmt,
                otherAmount: otherAmt,
                billNetPay: itemTotal + taxAmount,
                billType: supplier?.gstNumber ? 'B2B' : 'B2C'
            };
        });

        const { groupBy } = req.query;
        if (groupBy === 'category') {
            const grouped = {};
            report.forEach(item => {
                const key = `${item.category}_${item.hsnCode || 'N/A'}_${item.customerName || 'Walk-in'}`;
                if (!grouped[key]) {
                    grouped[key] = {
                        category: item.category,
                        hsnCode: item.hsnCode,
                        customerName: item.customerName,
                        mobileNum: item.mobileNum,
                        gstin: item.gstin,
                        itemCount: 0,
                        grossWeight: 0,
                        stoneWeight: 0,
                        netWeight: 0,
                        metalValue: 0,
                        stoneCharges: 0,
                        totalMaking: 0,
                        billGrossAmc: 0,
                        discount: 0,
                        sgst: 0,
                        cgst: 0,
                        igst: 0,
                        cashAmount: 0,
                        cardAmount: 0,
                        otherAmount: 0,
                        billNetPay: 0
                    };
                }
                const g = grouped[key];
                g.itemCount += 1;
                g.grossWeight += item.grossWeight;
                g.stoneWeight += item.stoneWeight;
                g.netWeight += item.netWeight;
                g.metalValue += item.metalValue;
                g.stoneCharges += item.stoneCharges;
                g.totalMaking += item.totalMaking;
                g.billGrossAmc += item.billGrossAmc;
                g.discount += item.discount;
                g.sgst += item.sgst;
                g.cgst += item.cgst;
                g.igst += item.igst;
                g.cashAmount += item.cashAmount;
                g.cardAmount += item.cardAmount;
                g.otherAmount += item.otherAmount;
                g.billNetPay += item.billNetPay;
            });

            return res.json(Object.values(grouped).map(g => ({
                ...g,
                grossWeight: Number(g.grossWeight.toFixed(3)),
                stoneWeight: Number(g.stoneWeight.toFixed(3)),
                netWeight: Number(g.netWeight.toFixed(3)),
                metalValue: Number(g.metalValue.toFixed(2)),
                billGrossAmc: Number(g.billGrossAmc.toFixed(2)),
                sgst: Number(g.sgst.toFixed(2)),
                cgst: Number(g.cgst.toFixed(2)),
                igst: Number(g.igst.toFixed(2)),
                cashAmount: Number(g.cashAmount.toFixed(2)),
                cardAmount: Number(g.cardAmount.toFixed(2)),
                otherAmount: Number(g.otherAmount.toFixed(2)),
                billNetPay: Number(g.billNetPay.toFixed(2))
            })));
        }

        res.json(report);
    } catch (error) {
        console.error('Detailed Purchase Return GST Error:', error);
        res.status(500).json({ error: 'Failed to generate report: ' + error.message });
    }
};
