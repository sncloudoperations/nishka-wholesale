const prisma = require('../utils/prismaClient');
const posCalculator = require('../services/posCalculatorService');
const { processSalePosting } = require('../utils/accountingHelper');
const sequenceUtils = require('../utils/sequenceUtils');
const StockService = require('../services/stockService');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const { getIO } = require('../utils/socket');

// Helper to record history
const recordBarcodeHistory = async (tx, barcodeId, action, details, userId) => {
    try {
        await tx.barcodeHistory.create({
            data: {
                barcodeId,
                action,
                details,
                userId,
                date: new Date()
            }
        });
    } catch (err) {
    }
};

exports.createSale = async (req, res) => {
    try {
        const {
            customerId,
            salesmanId,
            branchId,
            transactionTypeId, // SALE, SALES_RETURN, OLD_GOLD
            billDate,
            items, // Array of line items
            globalGstRate, // The Tax % (e.g. 3)
            boardRate, // The 99.5 Rate Inclusive of Tax (Required for calculations)
            conv, // Conversion %
            paymentMethod,
            paidAmount,
            gstRule, // IGST, CGST_SGST
            status, // DRAFT (Hold) or COMPLETED
            useTouchCalculation,
            oldGoldData, // Array of old gold items from customer
            oldGoldAmount // Pre-calculated total old gold value
        } = req.body;

        const saleStatus = (status || 'COMPLETED').toUpperCase();
        const useTouch = useTouchCalculation !== false; // Default to true


        // 1. Basic Validation
        if (!items || items.length === 0) {
            return res.status(400).json({ error: "No items in bill" });
        }
        if (!branchId) {
            return res.status(400).json({ error: "Branch is required" });
        }

        // 2. Fetch Transaction Type to determine Stock/Ledger behavior
        let transType;
        if (transactionTypeId) {
            transType = await prisma.transactionType.findUnique({
                where: { id: parseInt(transactionTypeId) }
            });
        } else {
            // Fallback: find any 'Sale' type (case-insensitive)
            transType = await prisma.transactionType.findFirst({
                where: { name: { contains: 'sale', mode: 'insensitive' } }
            });
        }

        if (!transType) {
            return res.status(400).json({ error: "Invalid Transaction Type or 'SALE' not found in database." });
        }

        // --- RETAIL POS VALIDATION ---
        // Fetch branch to check type
        const branch = await prisma.branch.findUnique({
            where: { id: parseInt(branchId) },
            select: { type: true }
        });

        const retailVoucherTypes = ['Sales', 'Sales Return', 'Old Gold'];
        if (branch && branch.type !== 'WHOLESALE') {
            const isAuthorized = retailVoucherTypes.some(type => 
                transType.name.toLowerCase().includes(type.toLowerCase())
            );
            if (!isAuthorized) {
                return res.status(400).json({ 
                    error: `Voucher type '${transType.name}' is not authorized for Retail POS. Allowed: ${retailVoucherTypes.join(', ')}` 
                });
            }
        }

        const finalTransactionTypeId = transType.id;



        // 3. Determine Tax Type (Inter/Intra)
        let isInterState = false;
        if (customerId) {
            const branch = await prisma.branch.findUnique({ where: { id: parseInt(branchId) } });
            const customer = await prisma.customer.findUnique({ where: { id: parseInt(customerId) } });
            if (branch?.state && customer?.state && branch.state.trim().toLowerCase() !== customer.state.trim().toLowerCase()) {
                isInterState = true;
            }
        }

        // Fetch active metal rates for purity matching
        const metalPrices = await prisma.metalPrice.findMany({
            orderBy: { updatedAt: 'desc' }
        });

        const result = await prisma.$transaction(async (tx) => {
            let totalAmount = 0;
            let totalTaxAmount = 0;
            let totalCgst = 0;
            let totalSgst = 0;
            let totalIgst = 0;
            let totalGrossWeight = 0;
            let totalNetWeight = 0;
            let totalPureWeight = 0;

            // 3. Process Items & Calculate
            const processedItems = items.map(item => {
                const itemRate = item.boardRate || boardRate;

                // Find matching purity rate if available
                const purityMatch = metalPrices.find(r => r.purity === item.purity);
                const specificMetalRate = purityMatch ? purityMatch.rate : null;

                const calc = posCalculator.calculateLineItem({
                    ...item,
                    boardRate: itemRate,
                    useTouchCalculation: item.useTouchCalculation ?? useTouch,
                    specificMetalRate: specificMetalRate
                }, globalGstRate, isInterState, conv);

                totalAmount = parseFloat((totalAmount + calc.grandTotal).toFixed(2));
                totalTaxAmount = parseFloat((totalTaxAmount + calc.gstAmount).toFixed(2));
                totalCgst = parseFloat((totalCgst + calc.cgstAmount).toFixed(2));
                totalSgst = parseFloat((totalSgst + calc.sgstAmount).toFixed(2));
                totalIgst = parseFloat((totalIgst + calc.igstAmount).toFixed(2));
                totalGrossWeight = parseFloat((totalGrossWeight + calc.grossWeight).toFixed(3));
                totalNetWeight = parseFloat((totalNetWeight + calc.netWeight).toFixed(3));
                totalPureWeight = parseFloat((totalPureWeight + calc.pureWeight).toFixed(3));

                return {
                    productId: parseInt(item.productId),
                    quantity: parseInt(item.quantity || 1),
                    unitPrice: calc.metalRate,
                    total: calc.finalAmount, // Before Tax
                    grossWeight: calc.grossWeight,
                    netWeight: calc.netWeight,
                    stoneWeight: calc.stoneWeight || 0,
                    productTouch: calc.productTouch,
                    salesTouch: calc.salesTouch,
                    mcPerGramValue: calc.mcPerGramValue,
                    pureWeight: calc.pureWeight,
                    metalRate: calc.metalRate,
                    taxAmount: calc.gstAmount,
                    taxRate: parseFloat(globalGstRate),
                    discountAmount: 0,
                    discountPercent: 0,
                    barcodeId: item.barcodeId,
                    boardRate: itemRate,
                    purity: (item.purity || "100").toString(),
                    stoneCharges: calc.stoneCharge,
                    makingCharge: calc.mcPerGramValue,
                    makingChargePercent: parseFloat(item.makingChargePercent || 0) || 0,
                    makingChargeFixed: parseFloat(item.makingChargeFixed || 0) || 0,
                    mrpRate: parseFloat(item.mrpRate || 0) || 0,
                    isMrpTaxInclusive: item.isMrpTaxInclusive !== false,
                    useTouchCalculation: item.useTouchCalculation ?? useTouch,
                    stones: {
                        create: (item.stones || []).map(s => ({
                            stoneId: parseInt(s.stoneId),
                            pieces: parseInt(s.pieces) || 0,
                            weight: parseFloat(s.weight) || 0,
                            rate: parseFloat(s.rate) || 0,
                            amount: parseFloat(s.amount) || 0,
                            description: s.description,
                            unit: s.unit || 'ct'
                        }))
                    }
                };
            });

            // 3.1 Process Other Charges into calculation
            const otherChargeDetails = req.body.otherChargeDetails || [];
            if (Array.isArray(otherChargeDetails)) {
                for (const charge of otherChargeDetails) {
                    const cTax = parseFloat(charge.gstAmount || 0) || 0;
                    const cAmt = parseFloat(charge.amount || 0) || 0;
                    totalTaxAmount = parseFloat((totalTaxAmount + cTax).toFixed(2));
                    totalAmount = parseFloat((totalAmount + (cAmt + cTax)).toFixed(2));
                }
            }

            // 4. Create or Update Sale Record
            const rOff = parseFloat(req.body.roundOffAmount || 0) || 0;
            const finalTotal = totalAmount + rOff;

            // --- Robust Validation ---
            const isReturn = transType.name.toLowerCase().includes('return');
            if (!isReturn) {
                if (finalTotal < 0) {
                    throw new Error(`Invalid Grand Total: ${finalTotal}. Redemptions cannot exceed the bill value.`);
                }
                
                // Ensure at least one valid board rate or specific rate was used
                const validRateItems = items.filter(i => (parseFloat(i.boardRate) > 0 || parseFloat(boardRate) > 0 || (i.productId && metalPrices.some(mp => mp.purity === i.purity))));
                if (validRateItems.length === 0 && processedItems.every(pi => pi.total === 0)) {
                   throw new Error("Board Rate or Metal Rate is required for all products in a sale.");
                }
            }

            let sale;
            const saleData = {
                customerId: customerId ? parseInt(customerId) : null,
                salesmanId: salesmanId ? parseInt(salesmanId) : null,
                branchId: parseInt(branchId),
                otherCharges: parseFloat(req.body.otherCharges || 0) || 0,
                otherChargeDetails: req.body.otherChargeDetails || [],
                transactionTypeId: finalTransactionTypeId,
                saleDate: new Date(billDate || Date.now()),
                subTotal: (totalAmount - totalTaxAmount),
                taxAmount: totalTaxAmount,
                totalAmount: finalTotal,
                status: saleStatus,
                grossWeight: totalGrossWeight,
                netWeight: totalNetWeight,
                stoneWeight: items.reduce((acc, i) => acc + (parseFloat(i.stoneWeight) || 0), 0),
                paymentMethod,
                paidAmount: paidAmount ? parseFloat(paidAmount) : 0,
                balanceAmount: finalTotal - (paidAmount ? parseFloat(paidAmount) : 0),
                globalGstRate: parseFloat(globalGstRate) || 0,
                gstRule,
                boardRate: parseFloat(boardRate || 0) || 0,
                roundOffAmount: rOff,
                useTouchCalculation: useTouch,
                oldGoldAmount: oldGoldAmount ? parseFloat(oldGoldAmount) : 0
            };

            if (req.body.id) {
                const existingId = parseInt(req.body.id);
                const existingSale = await tx.sale.findUnique({
                    where: { id: existingId },
                    include: { items: true, transactionType: true }
                });

                if (!existingSale) {
                    return res.status(404).json({ error: "Existing sale not found. It may have been deleted or finalized by another user." });
                }

                // If editing a COMPLETED or APPROVED sale, we must REVERT previous impacts (Stock & Accounts)
                if (existingSale.status === 'COMPLETED' || existingSale.status === 'APPROVED') {

                    // 1. Revert Stock
                    const oldIsReturn = existingSale.transactionType?.name === 'Sales Return';
                    for (const item of existingSale.items) {
                        await tx.productStock.upsert({
                            where: { branchId_productId: { branchId: existingSale.branchId, productId: item.productId } },
                            update: { quantity: oldIsReturn ? { decrement: item.quantity } : { increment: item.quantity } },
                            create: { branchId: existingSale.branchId, productId: item.productId, quantity: oldIsReturn ? -item.quantity : item.quantity }
                        });
                    }

                    // 2. Revert Payments & Vouchers (Only if COMPLETED, as APPROVED might not have payments yet)
                    if (existingSale.status === 'COMPLETED') {
                        await tx.payment.deleteMany({ where: { saleId: existingId } });
                        await tx.voucher.updateMany({
                            where: { reference: existingSale.invoiceNumber },
                            data: { status: 'CANCELLED', reference: `${existingSale.invoiceNumber}-REV-${Date.now()}` }
                        });
                    }
                }

                // Unlock previous barcodes before updating
                await tx.barcodeMaster.updateMany({
                    where: { saleId: existingId },
                    data: { status: 'Approved', isLocked: false, saleId: null }
                });

                // Clear old items
                await tx.saleItem.deleteMany({ where: { saleId: existingId } });

                sale = await tx.sale.update({
                    where: { id: existingId },
                    data: {
                        ...saleData,
                        invoiceNumber: existingSale.invoiceNumber, // Preserve invoice number for updates
                        items: {
                            create: processedItems.map(({ barcodeId, stones, ...rest }) => ({
                                ...rest,
                                stones: stones
                            }))
                        }
                    },
                    include: {
                        customer: true,
                        items: {
                            include: {
                                product: true,
                                stones: { include: { stone: true } }
                            }
                        }
                    }
                });
            } else {
                // Create New
                const isReturn = transType.name === 'Sales Return';
                const isOldGold = transType.name === 'Old Gold';

                let seqType = 'SALES';
                if (saleStatus === 'DRAFT') seqType = 'DRAFT';
                else if (saleStatus === 'ESTIMATE') seqType = 'ESTIMATE';
                else if (isReturn) seqType = 'CREDIT_NOTE';
                else if (isOldGold) seqType = 'OLDGOLD';

                const invoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, parseInt(branchId), seqType, new Date(billDate || Date.now()));
                sale = await tx.sale.create({
                    data: {
                        ...saleData,
                        invoiceNumber,
                        items: {
                            create: processedItems.map(({ barcodeId, stones, ...rest }) => ({
                                ...rest,
                                stones: stones
                            }))
                        }
                    },
                    include: {
                        customer: true,
                        items: {
                            include: {
                                product: true,
                                stones: { include: { stone: true } }
                            }
                        }
                    }
                });
            }

            // Consume Edit Request if provided and approved
            if (req.body.requestId) {
                await tx.saleEditRequest.updateMany({
                    where: { id: parseInt(req.body.requestId), status: 'APPROVED' },
                    data: { status: 'CONSUMED' }
                });
            }

            // 5. SKU Locking Logic
            // If items have barcodeId, we must lock them or mark as sold
            // If DRAFT -> Lock
            // If COMPLETED -> Mark Sold (and link saleId)

            const barcodeIds = processedItems.filter(i => i.barcodeId).map(i => i.barcodeId);

            if (barcodeIds.length > 0) {
                if (saleStatus === 'DRAFT' || saleStatus === 'ESTIMATE' || saleStatus === 'APPROVED') {
                    // Lock Barcodes
                    await tx.barcodeMaster.updateMany({
                        where: { id: { in: barcodeIds } },
                        data: {
                            status: 'Locked',
                            isLocked: true,
                            lockedAt: new Date(),
                            lockedById: req.user?.id || 1, // Fallback
                            saleId: sale.id
                        }
                    });
                } else if (saleStatus === 'COMPLETED') {
                    // Mark Sold
                    await tx.barcodeMaster.updateMany({
                        where: { id: { in: barcodeIds } },
                        data: {
                            status: 'Sold',
                            isLocked: false, // No longer locked, it's sold
                            saleId: sale.id
                        }
                    });
                }

                // Log History for each barcode
                for (const bId of barcodeIds) {
                    const isTemp = saleStatus === 'DRAFT' || saleStatus === 'ESTIMATE' || saleStatus === 'APPROVED';
                    const action = isTemp ? 'Locked' : 'Sold';
                    const details = isTemp ? `${saleStatus} Bill: ${sale.invoiceNumber}` : `Invoice: ${sale.invoiceNumber}`;
                    await recordBarcodeHistory(tx, bId, action, details, req.user?.id || 1);
                }
            }

            // 5. Stock & Ledger Impact (ONLY IF COMPLETED or APPROVED)
            if (saleStatus === 'COMPLETED' || saleStatus === 'APPROVED') {
                await processStockAndLedger(tx, sale, processedItems, transType, req.user?.id || 1);
            }

            // 6. Create Old Gold Purchase record if old gold data was provided
            if (oldGoldData && Array.isArray(oldGoldData) && oldGoldData.length > 0 && saleStatus !== 'DRAFT') {
                const branch = await tx.branch.findUnique({ where: { id: parseInt(branchId) } });
                const effectiveDate = branch?.billDate || new Date(billDate || Date.now());

                const processedOgItems = oldGoldData
                    .filter(i => parseFloat(i.amount) > 0)
                    .map(item => {
                        const nWt = parseFloat(item.netWeight || 0);
                        const touch = parseFloat(item.touch || 0);
                        const pureWt = (nWt * touch) / 100;
                        return {
                            description: item.description || 'Old Gold Item',
                            grossWeight: parseFloat(item.grossWeight || 0),
                            stoneWeight: parseFloat(item.stoneWeight || 0),
                            netWeight: nWt,
                            touch,
                            pureWeight: parseFloat(pureWt.toFixed(3)),
                            rate: parseFloat(item.rate || 0),
                            amount: parseFloat(item.amount || 0)
                        };
                    });

                if (processedOgItems.length > 0) {
                    const ogTotalAmount = processedOgItems.reduce((s, i) => s + i.amount, 0);
                    const ogTotalPureWt = processedOgItems.reduce((s, i) => s + i.pureWeight, 0);

                    const ogInvoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, parseInt(branchId), 'OLDGOLD', effectiveDate);
                    await tx.oldGoldPurchase.create({
                        data: {
                            invoiceNumber: ogInvoiceNumber,
                            customerId: customerId ? parseInt(customerId) : null,
                            purchaseDate: effectiveDate,
                            totalAmount: ogTotalAmount,
                            pureWeight: parseFloat(ogTotalPureWt.toFixed(3)),
                            remarks: `Exchange against Sale #${sale.invoiceNumber}`,
                            branchId: parseInt(branchId),
                            items: { create: processedOgItems }
                        }
                    });
                }
            }

            // 7. AML COMPLIANCE CHECK
            const AMLService = require('../utils/amlService');
            const amlCheck = await AMLService.runCheck({
                transactionId: sale.id,
                transactionType: 'POS_Sale',
                customerId: sale.customerId,
                amount: sale.totalAmount,
                branchId: sale.branchId,
                userId: req.user?.id || 1
            });

            return { ...sale, amlFlagged: amlCheck.flagged, amlCheckId: amlCheck.id };
        });

        res.json(result);
    } catch (error) {
        console.error('[newPosController] createSale ERROR:', error.message, error.stack);
        res.status(500).json({
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Extracted Helper for Stock/Ledger logic so it can be reused in finalize
async function processStockAndLedger(tx, sale, items, transType, userId, payments = null) {
    // Robustness: Fallback if transType is null
    const typeName = transType?.name || 'Sales';
    const isReturn = typeName === 'Sales Return';
    const isOldGold = typeName === 'Old Gold';
    const isSale = typeName === 'Sales';

    // Stock Impact
    for (const item of items) {
        // If OLD_GOLD, we might not deduct stock? 
        // Requirement: "OLD_GOLD -> No product stock".
        if (isOldGold) continue;

        if (isSale) {
            // Deduct Stock
            await tx.productStock.upsert({
                where: { branchId_productId: { branchId: sale.branchId, productId: item.productId } },
                update: { quantity: { decrement: item.quantity } },
                create: { branchId: sale.branchId, productId: item.productId, quantity: -item.quantity }
            });
            // Mark Barcode as Sold if exists
            // (Logic for barcode status update usually goes here if using unique barcodes)
        } else if (isReturn) {
            // Add Stock
            await tx.productStock.upsert({
                where: { branchId_productId: { branchId: sale.branchId, productId: item.productId } },
                update: { quantity: { increment: item.quantity } },
                create: { branchId: sale.branchId, productId: item.productId, quantity: item.quantity }
            });
        }
    }

    // Ledger Posting
    // Use existing helper which handles Sales posting dynamic rules
    // We pass the created sale object.
    // Note: `processSalePosting` handles "SALES" transaction type logic.
    // If it's SALES_RETURN, we might need different logic.
    // For now, assuming `processSalePosting` checks positive/negative or we might need to handle it.
    // The User Req: "SALE -> Ledger: Party Debit", "SALES_RETURN -> Ledger: Party Credit".
    // `processSalePosting` (in accountingHelper) calls `postTransaction` with 'SALES'.
    // If we change type to 'SALES_RETURN' it might fail if rules aren't set.
    // But 'SALES' with negative amount usually works for returns in some systems.
    // Safe bet: If Return, we should probably call a specific return posting or rely on `processSalePosting`
    // to be smart. 
    // Given "Do not rename unrelated modules", I will try to use `processSalePosting` for SALE.
    // For RETURN/OLD_GOLD, I might need custom calls to `postTransaction`.

    if (isSale) {
        // We must ensure the sale object has items and customer for the posting helper
        const fullSale = await tx.sale.findUnique({
            where: { id: sale.id },
            include: { items: { include: { product: true } }, customer: true, transactionType: true }
        });
        await processSalePosting(tx, fullSale, userId, payments);
    } else {
        // Implement Return/Old Gold Posting logic if `processSalePosting` isn't sufficient.
        // For now, let's assume standard Sale posting for the MVP or add TODO.
        // Requirement 7: "OLD_GOLD -> Only pure weight ledger entry"? 
        // "Pure weight ledger entry" implies Metal Ledger?
        // This is complex functionality. 
        // Verify: "OLD_GOLD -> No product stock. Only pure weight ledger entry".
        // I will add a placeholder for Old Gold specific posting or map it to a Purchase?
        // Usually Old Gold is a "Purchase" from Customer.
        // But it's entered in "POS Sale Module"?
        // If it's pure weight entry: likely 'METAL_RECEIPT' from Customer.
    }
}

exports.finalizeSale = async (req, res) => {
    try {
        const { saleId, paymentMethod, paidAmount, paymentDetails, payments, discountAmount, items } = req.body;
        console.log(`[Finalize] Starting finalization for Sale ID: ${saleId}`);

        const result = await prisma.$transaction(async (tx) => {
            const sale = await tx.sale.findUnique({
                where: { id: parseInt(saleId) },
                include: { items: true, transactionType: true }
            });

            if (!sale) {
                console.error(`[Finalize] Sale not found: ${saleId}`);
                throw new Error("Sale record not found");
            }

            if (sale.status === 'COMPLETED') {
                console.warn(`[Finalize] Sale ${saleId} is already COMPLETED.`);
                throw new Error("This sale has already been finalized/completed");
            }

            const finalDiscount = parseFloat(discountAmount || 0);

            // Revert previous impact if moving from APPROVED to COMPLETED to avoid double deduction
            if (sale.status === 'APPROVED') {
                const oldIsReturn = sale.transactionType?.name === 'Sales Return';
                const oldInvoiceNumber = sale.invoiceNumber;

                // 1. Revert Stock
                for (const item of sale.items) {
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: sale.branchId, productId: item.productId } },
                        update: { quantity: oldIsReturn ? { decrement: item.quantity } : { increment: item.quantity } },
                        create: { branchId: sale.branchId, productId: item.productId, quantity: oldIsReturn ? -item.quantity : item.quantity }
                    });
                }

                // 2. Revert Ledger Postings (Journal Entries)
                // We use the temporary invoiceNumber that was used during Approval
                if (oldInvoiceNumber) {
                    await tx.journalEntry.deleteMany({
                        where: { voucher: { reference: oldInvoiceNumber } }
                    });
                }
            }

            // Calculate total paid from multi-payment or single
            let totalPaid = 0;
            if (payments && Array.isArray(payments)) {
                totalPaid = payments
                    .filter(p => (p.mode || '').toUpperCase() !== 'CREDIT')
                    .reduce((acc, p) => acc + parseFloat(p.amount || 0), 0);
            } else {
                totalPaid = parseFloat(paidAmount || 0);
            }

            // Validation: Ensure total paid matches expected amount (after discount)
            // Note: We use a small epsilon for float comparison
            const expectedTotal = Number(sale.totalAmount) - finalDiscount;
            console.log(`[Finalize] Expected: ${expectedTotal}, Received: ${totalPaid}`);
            
            // If totalReceived is less than expected, throw error (unless it's a CREDIT sale which we skip here)
            // But usually Cash Counter is for immediate settlement.
            if (totalPaid < expectedTotal - 0.01) {
                 // Check if there is any CREDIT mode in payments
                 const hasCredit = payments?.some(p => (p.mode || '').toUpperCase() === 'CREDIT');
                 if (!hasCredit) {
                    throw new Error(`Insufficient payment amount. Expected: ${expectedTotal}, Received: ${totalPaid}`);
                 }
            }

            // Generate final invoice number if it was a draft
            const isReturn = sale.transactionType?.name === 'Sales Return';
            const isOldGold = sale.transactionType?.name === 'Old Gold';
            let seqType = 'SALES';
            if (isReturn) seqType = 'CREDIT_NOTE';
            else if (isOldGold) seqType = 'OLDGOLD';

            const finalInvoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, sale.branchId, seqType, new Date());
            console.log(`[Finalize] Generated Invoice Number: ${finalInvoiceNumber}`);

            // Update Items with pro-rata discount if provided
            let calculatedSubTotal = 0;
            if (items && Array.isArray(items)) {
                for (const item of items) {
                    const originalItemTotal = parseFloat(item.total || 0);
                    calculatedSubTotal += originalItemTotal;
                    await tx.saleItem.update({
                        where: { id: item.id },
                        data: {
                            discountAmount: parseFloat(item.discountAmount || 0),
                            // Keep total as original (Gross) to show in invoice item rows
                            // The discount is subtracted at header level
                        }
                    });
                }
            } else {
                calculatedSubTotal = parseFloat(sale.subTotal || 0);
            }

            const newTotalAmount = Number(calculatedSubTotal) + Number(sale.taxAmount || 0) - finalDiscount;

            const updatedSale = await tx.sale.update({
                where: { id: sale.id },
                data: {
                    status: 'COMPLETED',
                    invoiceNumber: finalInvoiceNumber,
                    paymentMethod: payments && Array.isArray(payments) ? payments[0].mode : paymentMethod, // Keep first mode as primary for legacy ref
                    paidAmount: totalPaid,
                    subTotal: calculatedSubTotal,
                    discountAmount: finalDiscount,
                    totalAmount: newTotalAmount,
                    balanceAmount: newTotalAmount - totalPaid,
                }
            });

            // Handle Advance Conversion
            const advancePayment = payments?.find(p => (p.mode || '').toUpperCase() === 'CONVERT_TO_ADVANCE');
            if (advancePayment && Math.abs(parseFloat(advancePayment.amount)) > 0) {
                const advanceAmount = Math.abs(parseFloat(advancePayment.amount));

                // Generate Advance Number
                const dateStr = new Date().getFullYear().toString();
                const lastAdvance = await tx.customerAdvance.findFirst({
                    orderBy: { id: 'desc' },
                    where: { advanceNumber: { contains: `ADV-${dateStr}` } }
                });

                let nextId = 1;
                if (lastAdvance && lastAdvance.advanceNumber) {
                    const parts = lastAdvance.advanceNumber.split('-');
                    const lastNum = parseInt(parts[parts.length - 1]);
                    if (!isNaN(lastNum)) nextId = lastNum + 1;
                }
                const advanceNumber = `ADV-${dateStr}-${nextId.toString().padStart(4, '0')}`;

                // Calculate weight if rate is available
                let weight = 0;
                if (sale.boardRate > 0) {
                    weight = parseFloat((advanceAmount / sale.boardRate).toFixed(3));
                }

                const newAdvance = await tx.customerAdvance.create({
                    data: {
                        advanceNumber,
                        advanceDate: new Date(),
                        dueDate: new Date(),
                        customerId: sale.customerId,
                        salesmanId: sale.salesmanId,
                        branchId: sale.branchId,
                        advanceAmount: advanceAmount,
                        paidAmount: advanceAmount,
                        balanceAmount: 0,
                        goldRate: parseFloat(sale.boardRate || 0),
                        bookingWeight: weight,
                        actualWeight: weight,
                        bookingPercentage: 0,
                        purity: "99.9", // Standard Gold Advance
                        status: 'OPEN',
                        remarks: `Converted from Change of Invoice: ${finalInvoiceNumber}`
                    }
                });

                // Create a payment record for the advance as well for reporting consistency
                await tx.payment.create({
                    data: {
                        type: 'RECEIPT',
                        amount: advanceAmount,
                        mode: 'SALE_CONVERSION',
                        reference: finalInvoiceNumber,
                        paymentDate: new Date(),
                        customerId: sale.customerId,
                        customerAdvanceId: newAdvance.id,
                        branchId: sale.branchId,
                        description: `Advance received via conversion from Invoice #${finalInvoiceNumber}`
                    }
                });
            }

            // Create individual Payment records
            if (payments && Array.isArray(payments)) {
                for (const p of payments) {
                    if ((p.mode || '').toUpperCase() === 'CREDIT') continue;
                    await tx.payment.create({
                        data: {
                            type: 'RECEIPT',
                            amount: parseFloat(p.amount),
                            mode: p.mode,
                            reference: p.reference || finalInvoiceNumber,
                            paymentDate: new Date(),
                            saleId: sale.id,
                            branchId: sale.branchId,
                            description: `Payment via ${p.mode} for ${finalInvoiceNumber}`
                        }
                    });
                }
            } else if (totalPaid > 0) {
                // Legacy fallback: Create a single payment record if using single amount
                await tx.payment.create({
                    data: {
                        type: 'RECEIPT',
                        amount: totalPaid,
                        mode: paymentMethod || 'CASH',
                        reference: finalInvoiceNumber,
                        paymentDate: new Date(),
                        saleId: sale.id,
                        branchId: sale.branchId,
                        description: `Payment for ${finalInvoiceNumber}`
                    }
                });
            }

            // Mark Linked Barcodes as Sold
            await tx.barcodeMaster.updateMany({
                where: { saleId: sale.id },
                data: {
                    status: 'Sold',
                    isLocked: false
                }
            });

            // Log History for each barcode
            const barcodes = await tx.barcodeMaster.findMany({ where: { saleId: sale.id }, select: { id: true } });
            for (const b of barcodes) {
                await recordBarcodeHistory(tx, b.id, 'Sold', `Invoice: ${finalInvoiceNumber}`, req.user?.id || 1);
            }

            // Process Stock & Ledger
            const isReturnSub = sale.transactionType?.name === 'Sales Return';
            const isOldGoldSub = sale.transactionType?.name === 'Old Gold';
            let seqTypeSub = 'SALES';
            if (isReturnSub) seqTypeSub = 'CREDIT_NOTE';
            else if (isOldGoldSub) seqTypeSub = 'OLDGOLD';

            console.log(`[Finalize] Processing Stock and Ledger for ${finalInvoiceNumber}`);
            await processStockAndLedger(tx, updatedSale, sale.items, sale.transactionType, req.user?.id || 1, payments);

            // Fetch the final sale with all relations for printing
            const finalSale = await tx.sale.findUnique({
                where: { id: updatedSale.id },
                include: {
                    items: {
                        include: {
                            product: {
                                include: {
                                    productModels: true,
                                    category: true
                                }
                            },
                            stones: { include: { stone: true } }
                        }
                    },
                    customer: true,
                    salesman: true,
                    transactionType: true
                }
            });

            // 7. AML COMPLIANCE CHECK
            const AMLService = require('../utils/amlService');
            const amlCheck = await AMLService.runCheck({
                transactionId: updatedSale.id,
                transactionType: 'POS_Sale',
                customerId: updatedSale.customerId,
                amount: updatedSale.totalAmount,
                branchId: updatedSale.branchId,
                userId: req.user?.id || 1
            });

            return { sale: finalSale, amlFlagged: amlCheck.flagged, amlCheckId: amlCheck.id };
        });

        console.log(`[Finalize] Successfully finalized Sale ID: ${saleId}`);
        res.json(result);
    } catch (error) {
        console.error(`[Finalize] Error finalizing Sale ID: ${req.body?.saleId}:`, error.message);
        res.status(500).json({ error: error.message });
    }
};

exports.getDrafts = async (req, res) => {
    try {
        const { branchId } = req.query;

        const isAdmin = req.user.role === 'admin';
        const isHO = req.user.branchType === 'HEAD_OFFICE';
        const effectiveBranchId = (isAdmin || isHO) ? (branchId || req.user.branchId) : req.user.branchId;

        const where = {
            status: { in: ['DRAFT', 'APPROVED'] }
        };
        if (effectiveBranchId && !isNaN(parseInt(effectiveBranchId))) {
            where.branchId = parseInt(effectiveBranchId);
        }

        const drafts = await prisma.sale.findMany({
            where,
            include: {
                customer: true,
                salesman: true,
                items: {
                    include: {
                        product: {
                            include: {
                                productModels: true,
                                category: true
                            }
                        },
                        stones: {
                            include: { stone: true }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(drafts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Helper for Invoice Number
async function generateInvoiceNumber(tx, branchId, prefix) {
    const count = await tx.sale.count({
        where: { branchId: parseInt(branchId) }
    });
    // Format: PRE-BRANCH-001 (Simplistic)
    // Real world needs more robust specific sequences per FY.
    return `${prefix}-${branchId}-${(count + 1).toString().padStart(6, '0')}`;
}

exports.getTransactionTypes = async (req, res) => {
    try {
        const types = await prisma.transactionType.findMany();
        res.json(types);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getSkuDetails = async (req, res) => {
    try {
        const { code } = req.params;

        // 1. Fetch Barcode
        const barcode = await prisma.barcodeMaster.findFirst({
            where: { barcodeNo: code },
            include: {
                product: {
                    include: {
                        productModels: true,
                        category: true
                    }
                },
                stones: {
                    include: { stone: true }
                }
            }
        });

        if (!barcode) {
            return res.status(404).json({ error: "Barcode not found" });
        }

        // 1.5 Previously we blocked non-barcode products here, but we now allow them 
        // if a valid unique barcode record exists in barcodeMaster.

        // 2. Validate & Lock
        const LOCK_TIMEOUT_MINUTES = 20;

        if (barcode.status === 'Sold') {
            return res.status(400).json({ error: "Item already Sold" });
        }
        if (barcode.status === 'Reversed') {
            return res.status(400).json({ error: "Item has been Reversed and cannot be sold" });
        }

        const userId = req.user?.id || 1;
        const now = new Date();

        if (barcode.isLocked && barcode.lockedById && barcode.lockedById !== userId) {
            const lockTime = new Date(barcode.lockedAt);
            const diffMinutes = (now - lockTime) / 1000 / 60;

            if (diffMinutes < LOCK_TIMEOUT_MINUTES) {
                // Fetch locker's name for a better error message
                const locker = await prisma.user.findUnique({
                    where: { id: barcode.lockedById },
                    select: { name: true, username: true }
                });
                return res.status(409).json({
                    error: `Item is currently being billed by ${locker?.name || locker?.username || 'another user'}`
                });
            }
        }

        // Apply/Refresh the lock
        await prisma.barcodeMaster.update({
            where: { id: barcode.id },
            data: {
                isLocked: true,
                status: 'Locked',
                lockedById: userId,
                lockedAt: now
            }
        });

        // Record History (Optional but helpful)
        await recordBarcodeHistory(prisma, barcode.id, 'Locked', 'Locked via POS scan', userId);

        // 3. Construct Response
        // Mapping as per requirement
        const model = barcode.product?.productModels?.find(m => m.id === barcode.designId) || barcode.product?.productModels?.[0];
        const baseTouch = parseFloat(model?.touchPercent || barcode.product?.baseTouch || 0);

        // Calculate a formatted modelMakingSpec for frontend display consistency
        let modelMakingSpec = "";
        if (model) {
            if (model.mrpRate && parseFloat(model.mrpRate) > 0) {
                modelMakingSpec = `₹${model.mrpRate} MRP`;
            } else if (model.useTouchCalculation !== false) {
                modelMakingSpec = `${(parseFloat(model.touchPercent || 0) - parseFloat(barcode.product?.baseTouch || 0)).toFixed(2)}% Touch`;
            } else if (model.makingChargeFixed && parseFloat(model.makingChargeFixed) > 0) {
                modelMakingSpec = `₹${model.makingChargeFixed} Fixed`;
            } else if (model.makingChargePercent && parseFloat(model.makingChargePercent) > 0) {
                modelMakingSpec = `${model.makingChargePercent}% Percent`;
            } else {
                modelMakingSpec = `₹${model.makingChargePerGram || 0}/g`;
            }
        }

        const data = {
            barcodeId: barcode.id,
            barcodeNo: barcode.barcodeNo,
            productId: barcode.productId,
            productName: `${barcode.product?.name} (${barcode.purity || barcode.product?.purity || '100'})`,
            productImageUrl: barcode.product?.imageUrl,
            modelImageUrl: model?.imageUrl || barcode.product?.imageUrl,
            categoryName: barcode.product?.category?.name || barcode.product?.categoryName,
            modelName: model?.name,
            designId: barcode.designId,
            product: barcode.product,

            grossWeight: parseFloat(barcode.grossWeight || 0),
            stoneWeight: parseFloat(barcode.stoneWeight || 0),
            netWeight: parseFloat(barcode.netWeight || 0),

            productTouch: baseTouch,
            baseTouch: baseTouch,
            salesTouch: parseFloat(barcode.touch || 0), // SKU Touch

            stoneCharge: parseFloat(barcode.stoneCharge || 0),
            makingCharge: parseFloat(barcode.product?.makingCharge || 0), // Fallback if needed
            gstRate: parseFloat(barcode.product?.taxRate || 0), // GST % from Product Master
            stones: barcode.stones || [],

            // Advanced Pricing Details from Model
            makingChargePercent: parseFloat(model?.makingChargePercent || 0),
            makingChargePerGram: parseFloat(model?.makingChargePerGram || 0),
            makingChargeFixed: parseFloat(model?.makingChargeFixed || 0),
            mrpRate: parseFloat(model?.mrpRate || 0),
            isMrpTaxInclusive: model?.isMrpTaxInclusive !== false,
            useTouchCalculation: model?.useTouchCalculation !== false,
            modelMakingSpec: modelMakingSpec,

            // Fetch specific metal rate for this purity
            specificMetalRate: (await prisma.metalPrice.findFirst({
                where: {
                    purity: barcode.purity || barcode.product?.purity || '100',
                    metalType: barcode.product?.category?.metalType || 'GOLD' // Assuming category has metalType
                },
                orderBy: { updatedAt: 'desc' }
            }))?.rate || null,
            purity: barcode.purity || barcode.product?.purity || '100'
        };

        res.json(data);

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};


// Fetch stock balance for all products in a branch
exports.getNonBarcodeStock = async (req, res) => {
    try {
        const { branchId } = req.query;
        // Robust handling for undefined/null/missing branchId
        let effectiveBranchId = (branchId && branchId !== 'undefined' && branchId !== 'null') ? parseInt(branchId) : null;

        // Fallback to user's branch if query param is invalid or missing
        if (!effectiveBranchId || isNaN(effectiveBranchId)) {
            effectiveBranchId = req.user.branchId;
        }

        if (!effectiveBranchId) {
            return res.status(400).json({ error: "Branch ID required" });
        }

        // Get unified stock data from Service
        const stockBalance = await StockService.getBranchStockBalance(effectiveBranchId);

        // Map to format expected by POS frontend
        const result = stockBalance.map(item => ({
            id: item.productId, // Product ID as unique identifier for the lot
            barcodeNo: 'SKU', // Placeholder for non-barcode identified lots
            productId: item.productId,
            productName: `${item.productName} (${item.purity})`,
            productImageUrl: item.productImageUrl,
            modelImageUrl: item.modelImageUrl,
            categoryName: item.categoryName,
            modelName: item.modelName,
            quantity: item.quantity,
            grossWeight: item.grossWeight,
            stoneWeight: item.stoneWeight,
            netWeight: item.netWeight,
            touch: item.touch,
            makingCharge: item.makingCharge,
            baseTouch: item.baseTouch,
            gstRate: item.gstRate,
            hasBarcode: item.hasBarcode,

            // Advanced Pricing
            makingChargePercent: item.makingChargePercent,
            makingChargePerGram: item.makingChargePerGram,
            makingChargeFixed: item.makingChargeFixed,
            mrpRate: item.mrpRate,
            isMrpTaxInclusive: item.isMrpTaxInclusive,
            useTouchCalculation: item.useTouchCalculation
        }));

        res.json(result);
    } catch (error) {
        res.status(500).json({
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

exports.deleteDraft = async (req, res) => {
    try {
        const { id } = req.params;

        await prisma.$transaction(async (tx) => {
            const sale = await tx.sale.findUnique({
                where: { id: parseInt(id) },
                include: { items: true }
            });

            if (!sale) throw new Error("Sale not found");
            if (sale.status !== 'DRAFT' && sale.status !== 'ESTIMATE' && sale.status !== 'APPROVED') throw new Error("Only Drafts, Estimates or Approved bills can be deleted");

            // Unlock SKUs
            await tx.barcodeMaster.updateMany({
                where: { saleId: sale.id },
                data: {
                    status: 'Approved', // Revert to Approved/Available
                    isLocked: false,
                    salesTouch: 0, // Reset if needed? No, keep master data
                    saleId: null
                }
            });

            // Log History for each barcode
            for (const item of sale.items) {
                if (item.barcodeId) {
                    await recordBarcodeHistory(tx, item.barcodeId, 'Unlocked', `Draft ${sale.invoiceNumber} deleted`, req.user?.id || 1);
                }
            }

            // Delete Sale (Items deleted via Cascade if configured, else manual)
            // Manual delete of items just in case
            await tx.saleItem.deleteMany({ where: { saleId: sale.id } });
            await tx.sale.delete({ where: { id: sale.id } });
        });

        res.json({ message: "Draft deleted and SKUs unlocked" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getEstimates = async (req, res) => {
    try {
        const { branchId } = req.query;
        const isAdmin = req.user.role === 'admin';
        const isHO = req.user.branchType === 'HEAD_OFFICE';
        const effectiveBranchId = (isAdmin || isHO) ? (branchId || req.user.branchId) : req.user.branchId;

        const where = { status: 'ESTIMATE' };
        if (effectiveBranchId && !isNaN(parseInt(effectiveBranchId))) {
            where.branchId = parseInt(effectiveBranchId);
        }

        const estimates = await prisma.sale.findMany({
            where,
            include: {
                customer: true,
                salesman: true,
                branch: true,
                items: {
                    include: {
                        product: {
                            include: {
                                productModels: true,
                                category: true
                            }
                        },
                        stones: {
                            include: { stone: true }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(estimates);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.pushToCashCounter = async (req, res) => {
    try {
        const { id } = req.params;
        const sale = await prisma.sale.update({
            where: { id: parseInt(id) },
            data: { status: 'DRAFT' }
        });
        res.json({ message: "Bill pushed to cash counter", sale });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.reverseToEstimate = async (req, res) => {
    try {
        const { id } = req.params;
        const sale = await prisma.sale.update({
            where: { id: parseInt(id) },
            data: { status: 'ESTIMATE' }
        });
        res.json({ message: "Bill reversed to estimate", sale });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getInvoiceByNumber = async (req, res) => {
    try {
        let { invoiceNumber } = req.params;
        const { branchId, customerId } = req.query;

        // Normalization
        if (!invoiceNumber) return res.status(400).json({ error: "Invoice Number is required" });
        invoiceNumber = invoiceNumber.trim().toUpperCase();

        const where = { invoiceNumber: invoiceNumber };

        // Validation: Must match branch if provided
        if (branchId && branchId !== 'undefined' && branchId !== 'null') {
            where.branchId = parseInt(branchId);
        }

        // Validation: Must match customer if provided
        if (customerId && customerId !== 'undefined' && customerId !== 'null') {
            where.customerId = parseInt(customerId);
        }

        const sale = await prisma.sale.findFirst({
            where,
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                productModels: true,
                                category: true
                            }
                        },
                        stones: {
                            include: { stone: true }
                        }
                    }
                },
                customer: true,
                transactionType: true,
                barcodes: true
            }
        });

        if (!sale) {
            // Check if it exists for different branch/customer to give better message
            const existsAnywhere = await prisma.sale.findFirst({
                where: { invoiceNumber: invoiceNumber },
                include: { branch: true, customer: true }
            });

            if (existsAnywhere) {
                if (branchId && parseInt(branchId) !== existsAnywhere.branchId) {
                    return res.status(404).json({ error: `Invoice found in another branch: ${existsAnywhere.branch?.name || 'Unknown'}` });
                }
                if (customerId && parseInt(customerId) !== existsAnywhere.customerId) {
                    return res.status(404).json({ error: `Invoice found for a different customer: ${existsAnywhere.customer?.name || 'Unknown'}` });
                }
                return res.status(404).json({ error: "Invoice not found for selected branch and customer" });
            }
            return res.status(404).json({ error: "Invoice not found" });
        }

        res.json(sale);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getSaleById = async (req, res) => {
    try {
        const { id } = req.params;
        const sale = await prisma.sale.findUnique({
            where: { id: parseInt(id) },
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                productModels: true,
                                category: true
                            },
                        },
                        stones: { include: { stone: true } }
                    }
                },
                customer: true,
                transactionType: true,
                barcodes: true
            }
        });

        if (!sale) {
            return res.status(404).json({ error: "Sale not found" });
        }

        res.json(sale);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const NodeCache = require('node-cache');
const redemptionOtpStore = new NodeCache({ stdTTL: 600, checkperiod: 60 });
const whatsappUtils = require('../utils/whatsappUtils');

/**
 * Handle redemption of advances and schemes during sale finalization
 */
async function processRedemptions(tx, sale, redemptions, userId) {
    if (!redemptions || !Array.isArray(redemptions)) return;

    for (const v of redemptions) {
        try {
            if (v.type === 'advance') {
                const advance = await tx.customerAdvance.findUnique({ where: { id: parseInt(v.id) } });
                if (!advance) {
                    console.warn(`[Redemption] Advance ID ${v.id} not found`);
                    continue;
                }

                const redemptionAmount = parseFloat(v.amount || 0);
                if (redemptionAmount <= 0) continue;

                // Create a Payment record linked to the advance to track usage
                await tx.payment.create({
                    data: {
                        type: 'DEBIT',
                        amount: redemptionAmount,
                        mode: 'SALE_REDEMPTION',
                        reference: sale.invoiceNumber,
                        paymentDate: new Date(),
                        customerId: sale.customerId,
                        customerAdvanceId: advance.id,
                        branchId: sale.branchId,
                        description: `Redeemed against Sale Invoice #${sale.invoiceNumber}`
                    }
                });

                // Update advance balance
                // balanceAmount represents the redeemable portion
                const newBalanceAmount = parseFloat(advance.balanceAmount || 0) - redemptionAmount;

                await tx.customerAdvance.update({
                    where: { id: advance.id },
                    data: {
                        balanceAmount: newBalanceAmount,
                        status: newBalanceAmount <= 0.01 ? 'CLOSED' : 'OPEN',
                        remarks: (advance.remarks || '') + ` | Redeemed ₹${redemptionAmount} against INV ${sale.invoiceNumber}`
                    }
                });
            } else if (v.type === 'scheme') {
                const reg = await tx.schemeRegistration.findUnique({ where: { id: parseInt(v.id) } });
                if (!reg) {
                    console.warn(`[Redemption] Scheme Registration ID ${v.id} not found`);
                    continue;
                }

                const redemptionAmount = parseFloat(v.amount || 0);

                // Create a Payment record for scheme usage
                await tx.payment.create({
                    data: {
                        type: 'DEBIT',
                        amount: redemptionAmount,
                        mode: 'SCHEME_REDEMPTION',
                        reference: sale.invoiceNumber,
                        paymentDate: new Date(),
                        customerId: sale.customerId,
                        schemeRegistrationId: reg.id,
                        branchId: sale.branchId,
                        description: `Scheme Redemption: ${reg.accountNumber} against INV ${sale.invoiceNumber}`
                    }
                });

                // Close the scheme registration
                await tx.schemeRegistration.update({
                    where: { id: reg.id },
                    data: {
                        status: 'CLOSED',
                        remarks: (reg.remarks || '') + ` | Fully Redeemed against Sale Invoice #${sale.invoiceNumber}`
                    }
                });
            }
        } catch (err) {
            console.error(`[Redemption Error] Failed to process voucher ${v.id}:`, err);
            throw new Error(`Failed to process voucher redemption: ${err.message}`);
        }
    }
}

// Generate OTP for Voucher Redemption
exports.generateRedemptionOtp = async (req, res) => {
    try {
        const { customerId } = req.body;
        
        if (!customerId) return res.status(400).json({ error: 'Customer ID is required' });

        const customer = await prisma.customer.findUnique({
            where: { id: parseInt(customerId) }
        });

        if (!customer) return res.status(404).json({ error: 'Customer not found' });

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
        const branchId = parseInt(req.body.branchId || req.user.branchId || 1); 
        const forceManagementCheck = req.body.forceManagement === true;
        const selectedManagementUserId = req.body.selectedManagementUserId ? parseInt(req.body.selectedManagementUserId) : null;
        
        const key = String(customer.id).trim();
        redemptionOtpStore.set(key, { otp, expiresAt });
        console.log(`[OTP DEBUG] Generated OTP for key: ${key}, OTP: ${otp}, ExpiresAt: ${new Date(expiresAt).toISOString()}`);

        // Create persistent record for history
        const otpRequest = await prisma.voucherOtpRequest.create({
            data: {
                customerId: parseInt(customerId),
                branchId: parseInt(branchId),
                requestedById: req.user.id,
                status: 'PENDING',
                otp: otp,
                expiresAt: new Date(expiresAt),
                amount: req.body.summary?.totalRedeemedAmount ? parseFloat(req.body.summary.totalRedeemedAmount) : null,
                weight: req.body.summary?.totalRedeemedWeight ? parseFloat(req.body.summary.totalRedeemedWeight) : null,
                metalRate: req.body.summary?.metalRate ? parseFloat(req.body.summary.metalRate) : null,
                dueDate: req.body.summary?.dueDate ? new Date(req.body.summary.dueDate) : null,
                planName: req.body.summary?.planName || null,
                identifiers: req.body.summary?.redemptionIdentifiers || null
            }
        });

        if (!customer.phone || forceManagementCheck) {
            let userWhereClause = { branchId: parseInt(branchId) };
            
            let managementUsers = [];
            
            if (selectedManagementUserId) {
                // Fetch specific user if provided
                const specificUser = await prisma.user.findUnique({
                    where: { id: parseInt(selectedManagementUserId) },
                    select: { id: true, name: true, username: true }
                });
                if (specificUser) managementUsers = [specificUser];
            } else {
                // Broad search for HO/Branch Management ONLY
                managementUsers = await prisma.user.findMany({
                    where: {
                        branchId: { in: [parseInt(branchId), 1] },
                        employeeProfile: {
                            department: {
                                name: {
                                    equals: 'Management',
                                    mode: 'insensitive'
                                }
                            }
                        }
                    },
                    select: { id: true, name: true, username: true }
                });
            }

            console.log(`[OTP DEBUG] Found ${managementUsers.length} management users. IDs:`, managementUsers.map(u => u.id));

            if (managementUsers.length === 0) {
                console.log(`[OTP DEBUG] Found 0 potential approvers for branch ${branchId}. selectedManagementUserId: ${selectedManagementUserId}`);
                const reason = forceManagementCheck ? "You chose to send OTP to management, but no Management users exist in this branch." : "Customer has no phone number, and no Management users exist in this branch to receive the OTP."
                return res.status(400).json({ error: reason });
            }

            // Fetch Branch Name
            const branch = await prisma.branch.findUnique({
                where: { id: branchId },
                select: { name: true }
            });

            // Create Internal Chat Messages containing the OTP
            const chatMessages = managementUsers.map(mgmtUser => ({
                senderId: req.user.id,
                receiverId: mgmtUser.id,
                message: JSON.stringify({
                    __type: 'VOUCHER_REDEMPTION_OTP',
                    requestId: otpRequest.id,
                    customerName: customer.name,
                    otp: otp,
                    expiresAt: expiresAt,
                    metalRate: req.body.summary?.metalRate || null,
                    branchName: branch?.name || 'Main Branch',
                    advanceDate: req.body.summary?.advanceDate || null,
                    ...(req.body.summary || {})
                }),
                isRead: false,
                createdAt: new Date()
            }));

            await prisma.chatMessage.createMany({
                data: chatMessages
            });

            console.log(`[OTP DEBUG] Created ${chatMessages.length} chat messages for managers.`);

            // Emit socket events for real-time delivery
            try {
                const io = getIO();
                console.log(`[OTP DEBUG] Found ${managementUsers.length} management users. IDs:`, managementUsers.map(u => u.id));

                // Notify each receiver
                chatMessages.forEach(msg => {
                    io.to(`user_${msg.receiverId}`).emit("receive_message", {
                        ...msg,
                        id: Date.now() + Math.random(), // Temporary ID for UI
                        isRead: false
                    });
                    console.log(`[OTP DEBUG] Emitted socket event to user_${msg.receiverId}`);
                });

                // ALSO notify the sender themselves so their chat window updates immediately
                io.to(`user_${req.user.id}`).emit("receive_message", {
                    ...chatMessages[0], // Use one of the messages as template
                    receiverId: chatMessages[0].receiverId, // Specifically show who it was sent to
                    id: Date.now() + Math.random(),
                    isRead: true // Sender's own sent message is "read" by them
                });
                console.log(`[OTP DEBUG] Emitted socket event back to sender user_${req.user.id}`);
            } catch (socketErr) {
                console.warn("[OTP SOCKET ERROR] Failed to emit socket event:", socketErr.message);
            }

            return res.json({ message: forceManagementCheck ? 'OTP sent internally to Management chat as requested.' : 'Customer has no phone number. OTP sent internally to Management chat.' });
        }

        // Customer has phone, proceed with WhatsApp
        await whatsappUtils.sendTemplateMessage('schemeCloseOtp', customer.phone, {
            customer_name: customer.name,
            account_number: 'Voucher Redemption',
            otp: otp
        }, branchId);

        res.json({ message: 'OTP sent successfully to customer whatsapp' });
    } catch (error) {
        console.error('Generate Redemption OTP Error:', error);
        res.status(500).json({ error: error.message || 'Error executing OTP generation' });
    }
};

// Verify OTP for Voucher Redemption
exports.verifyRedemptionOtp = async (req, res) => {
    try {
        const { customerId, otp } = req.body;
        console.log(`[OTP DEBUG] Verify attempt for customer: ${customerId}, OTP: ${otp}`);

        if (!customerId || !otp) {
            return res.status(400).json({ error: 'Customer ID and OTP are required' });
        }

        const parsedCustomerId = parseInt(customerId);
        if (isNaN(parsedCustomerId)) {
            return res.status(400).json({ error: 'Invalid Customer ID format' });
        }

        const key = String(customerId).trim();
        const record = redemptionOtpStore.get(key);
        
        if (!record) {
            console.log(`[OTP DEBUG] No record found in store for key: ${key}. Keys present:`, redemptionOtpStore.keys());
            return res.status(400).json({ error: 'Invalid or expired OTP' });
        }

        // Safe logging for debugging
        const expiryInfo = record.expiresAt ? new Date(record.expiresAt).toISOString() : 'MISSING';
        console.log(`[OTP DEBUG] Record found: Expected=${record.otp}, Received=${otp}, ExpiresAt=${expiryInfo}`);

        if (!record.expiresAt || Date.now() > record.expiresAt) {
            console.log(`[OTP DEBUG] OTP expired for key: ${key}`);
            redemptionOtpStore.delete(key);
            return res.status(400).json({ error: 'OTP has expired' });
        }

        if (String(record.otp) !== String(otp)) {
            console.log(`[OTP DEBUG] OTP mismatch for key: ${key}`);
            return res.status(400).json({ error: 'Incorrect OTP' });
        }

        // OTP Valid - Persistent mapping
        try {
            const latestRequest = await prisma.voucherOtpRequest.findFirst({
                where: {
                    customerId: parsedCustomerId,
                    otp: String(otp),
                    status: 'PENDING'
                },
                orderBy: { createdAt: 'desc' }
            });

            if (latestRequest) {
                const verifiedById = req.user?.id || null;
                await prisma.voucherOtpRequest.update({
                    where: { id: latestRequest.id },
                    data: {
                        status: 'VERIFIED',
                        verifiedById: verifiedById
                    }
                });
            }
        } catch (dbErr) {
            console.error('[OTP DB ERROR] Failed to update request status:', dbErr);
            // We still proceed since the in-memory check passed
        }

        // Clean up
        console.log(`[OTP DEBUG] Success for key: ${key}`);
        redemptionOtpStore.delete(key);
        res.json({ success: true, message: 'OTP verified successfully' });
    } catch (error) {
        console.error('Verify Redemption OTP Error:', error);
        res.status(500).json({ 
            error: 'Internal Server Error during OTP verification',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined 
        });
    }
};

exports.getManagementUsers = async (req, res) => {
    try {
        const { branchId } = req.params;
        const managementUsers = await prisma.user.findMany({
            where: {
                branchId: { in: [parseInt(branchId), 1] },
                employeeProfile: {
                    department: {
                        name: {
                            equals: 'Management',
                            mode: 'insensitive'
                        }
                    }
                }
            },
            select: { 
                id: true, 
                name: true, 
                username: true, 
                role: true,
                profileImage: true
            }
        });

        res.json(managementUsers);
    } catch (error) {
        console.error("Error fetching management users:", error);
        res.status(500).json({ error: "Failed to fetch management users" });
    }
};

exports.getOtpApprovalHistory = async (req, res) => {
    try {
        const { status, dateFrom, dateTo, search, branchId } = req.query;
        const user = req.user;

        const where = {};

        // Role-based scoping
        if (user.role !== 'admin') {
            where.requestedById = user.id;
        } else if (user.branchId) {
            where.branchId = parseInt(user.branchId);
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        if (status && status !== 'ALL') {
            where.status = status;
        }

        if (dateFrom || dateTo) {
            where.createdAt = {};
            if (dateFrom) where.createdAt.gte = new Date(dateFrom);
            if (dateTo) {
                const end = new Date(dateTo);
                end.setHours(23, 59, 59, 999);
                where.createdAt.lte = end;
            }
        }

        if (search) {
            where.OR = [
                { customer: { name: { contains: search, mode: 'insensitive' } } },
                { identifiers: { contains: search, mode: 'insensitive' } }
            ];
        }

        const records = await prisma.voucherOtpRequest.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                customer: { select: { id: true, name: true } },
                requestedBy: { select: { id: true, name: true, username: true } },
                verifiedBy: { select: { id: true, name: true, username: true } },
                branch: { select: { id: true, name: true } }
            }
        });

        // HIDDEN OTP: EXCLUDE FROM RESPONSE & HANDLE EXPIRED STATUS ON THE FLY
        const now = new Date();
        const safeRecords = records.map(rec => {
            let status = rec.status;
            if (status === 'PENDING' && new Date(rec.expiresAt) < now) {
                status = 'EXPIRED';
            }
            const { otp, ...rest } = rec;
            return { ...rest, status };
        });

        res.json(safeRecords);
    } catch (error) {
        console.error('getOtpApprovalHistory error:', error);
        res.status(500).json({ error: error.message });
    }
};
