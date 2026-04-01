const prisma = require('../utils/prismaClient');
const sequenceUtils = require('../utils/sequenceUtils');

/**
 * Create a new Sales Return Request (PENDING status)
 */
exports.createReturn = async (req, res) => {
    const { invoiceId, items, remarks } = req.body;
    const user = req.user;
    const branchId = user.branchId;

    if (!invoiceId || !items || items.length === 0) {
        return res.status(400).json({ error: "Invoice ID and items are required" });
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch original invoice
            const originalSale = await tx.sale.findUnique({
                where: { id: parseInt(invoiceId) },
                include: { items: true }
            });

            if (!originalSale) {
                throw new Error("Original invoice not found");
            }

            // 2. Calculate Bill Level Discount Ratio
            const billDiscount = parseFloat(originalSale.discountAmount || 0);
            const totalTaxable = parseFloat(originalSale.subTotal || 0);
            const billDiscountRatio = totalTaxable > 0 ? billDiscount / totalTaxable : 0;

            let returnSubTotal = 0;
            let returnTaxAmount = 0;
            let returnTotalAmount = 0;
            let returnDiscountAmount = 0;

            const returnItemsData = [];

            for (const returnItem of items) {
                const originalItem = originalSale.items.find(i => i.productId === parseInt(returnItem.productId));
                if (!originalItem) {
                    throw new Error(`Item with Product ID ${returnItem.productId} not found in original invoice`);
                }

                // Check remaining quantity for return
                const previouslyReturned = await tx.salesReturnItem.aggregate({
                    where: {
                        productId: originalItem.productId,
                        return: { invoiceId: originalSale.id, status: { in: ['PENDING', 'APPROVED'] } }
                    },
                    _sum: { qty: true }
                });
                const returnedQty = previouslyReturned._sum.qty || 0;
                const availableQty = originalItem.quantity - returnedQty;

                if (returnItem.qty > availableQty) {
                    throw new Error(`Returning quantity (${returnItem.qty}) exceeds available quantity (${availableQty}) for product ${returnItem.productId}`);
                }

                // Calculation Logic for Effective Price (Issue 1)
                const unitPrice = parseFloat(originalItem.total) / originalItem.quantity; // Price before line discount
                const itemLevelDiscountPerQty = parseFloat(originalItem.discountAmount || 0) / originalItem.quantity;
                const billLevelDiscountPerQty = (parseFloat(originalItem.total) / originalItem.quantity) * billDiscountRatio;
                
                const totalDiscountPerQty = itemLevelDiscountPerQty + billLevelDiscountPerQty;
                const effectiveRate = unitPrice - totalDiscountPerQty;
                
                const itemSubTotal = effectiveRate * returnItem.qty;
                const taxRate = parseFloat(originalItem.taxRate || 0);
                const itemTax = itemSubTotal * (taxRate / 100);
                const itemTotal = itemSubTotal + itemTax;

                returnSubTotal += itemSubTotal;
                returnTaxAmount += itemTax;
                returnTotalAmount += itemTotal;
                returnDiscountAmount += (totalDiscountPerQty * returnItem.qty);

                returnItemsData.push({
                    productId: originalItem.productId,
                    qty: parseInt(returnItem.qty),
                    originalRate: unitPrice,
                    discountShare: totalDiscountPerQty,
                    effectiveRate: effectiveRate,
                    taxAmount: itemTax,
                    total: itemTotal
                });
            }

            // 3. Status is PENDING by default
            const returnNo = await sequenceUtils.getNextVoucherNumber(tx, branchId, 'SALES_RETURN_REQ', new Date());

            const salesReturn = await tx.salesReturn.create({
                data: {
                    returnNo: returnNo || `SR-REQ-${Date.now()}`,
                    invoiceId: originalSale.id,
                    customerId: originalSale.customerId,
                    branchId: branchId,
                    status: 'PENDING',
                    subTotal: returnSubTotal,
                    taxAmount: returnTaxAmount,
                    totalAmount: returnTotalAmount,
                    discountAmount: returnDiscountAmount,
                    remarks: remarks,
                    createdById: user.id,
                    items: {
                        create: returnItemsData
                    }
                },
                include: { items: { include: { product: true } }, customer: true, invoice: true }
            });

            return salesReturn;
        });

        res.status(201).json(result);
    } catch (error) {
        console.error("Sales Return Creation Error:", error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get all returns with optional status filter
 */
exports.getAllReturns = async (req, res) => {
    const { status, branchId } = req.query;
    const user = req.user;
    
    const filterBranchId = user.role === 'admin' ? (branchId ? parseInt(branchId) : user.branchId) : user.branchId;

    try {
        const where = { branchId: filterBranchId };
        if (status) where.status = status;

        const returns = await prisma.salesReturn.findMany({
            where,
            include: {
                customer: true,
                invoice: true,
                createdBy: { select: { name: true } },
                approvedBy: { select: { name: true } },
                items: { include: { product: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(returns);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * Approve a Sales Return (Updates Stock and Accounting)
 */
exports.approveReturn = async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    try {
        const result = await prisma.$transaction(async (tx) => {
            const salesReturn = await tx.salesReturn.findUnique({
                where: { id: parseInt(id) },
                include: { items: true, invoice: true }
            });

            if (!salesReturn) throw new Error("Sales return request not found");
            if (salesReturn.status !== 'PENDING') throw new Error(`Invalid status: ${salesReturn.status}`);

            // 1. Update Stock Only Now (Issue 2)
            for (const item of salesReturn.items) {
                await tx.productStock.upsert({
                    where: { branchId_productId: { branchId: salesReturn.branchId, productId: item.productId } },
                    update: { quantity: { increment: item.qty } },
                    create: { branchId: salesReturn.branchId, productId: item.productId, quantity: item.qty }
                });
                
                // If it's a barcoded item, we might need to update barcode status too
                // (Assuming product has barcode or looking up barcodeMaster)
                const product = await tx.product.findUnique({ where: { id: item.productId } });
                if (product?.barcode) {
                     await tx.barcodeMaster.updateMany({
                        where: { barcodeNo: product.barcode, branchId: salesReturn.branchId },
                        data: { status: 'Approved' } // Put back to inventory
                    });
                }
            }

            // 2. Perform Accounting Impact
            try {
                const { processReturnPosting } = require('../utils/accountingHelper');
                await processReturnPosting(tx, salesReturn, user.id);
            } catch (accError) {
                console.error("Accounting Posting Failed for Return:", accError);
                // We might want to throw if accounting is critical
                throw new Error(`Accounting Error: ${accError.message}`);
            }

            // 3. Finalize Status
            const finalReturn = await tx.salesReturn.update({
                where: { id: parseInt(id) },
                data: {
                    status: 'APPROVED',
                    approvedById: user.id
                },
                include: { items: true, customer: true }
            });

            return finalReturn;
        });

        res.json({ message: "Sales return approved successfully", data: result });
    } catch (error) {
        console.error("Return Approval Error:", error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Reject a Sales Return Request
 */
exports.rejectReturn = async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    try {
        const salesReturn = await prisma.salesReturn.update({
            where: { id: parseInt(id) },
            data: {
                status: 'REJECTED'
            }
        });

        res.json({ message: "Sales return request rejected", data: salesReturn });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
