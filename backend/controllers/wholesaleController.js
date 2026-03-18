const prisma = require('../utils/prismaClient');
const WholesaleBillingCalculator = require('../services/wholesaleBillingCalculator');
const { ensureLedger, postVoucher } = require('../utils/accountingHelper');
const FinancePostingEngine = require('../utils/financePostingEngine');
const sequenceUtils = require('../utils/sequenceUtils');

// Helper to generate Invoice Number
async function generateInvoiceNumber(tx) {
    const startOfFinancialYear = new Date(new Date().getFullYear(), 3, 1); // April 1st
    // This is a simplified logic. In real world, use FinancialYear model.
    // For now, simple incrementing string with FY logic or just counter.

    const count = await tx.wholesaleInvoice.count();
    const nextFn = count + 1;
    return `WS-${new Date().getFullYear()}-${nextFn.toString().padStart(4, '0')}`;
}

exports.previewCalculation = async (req, res) => {
    try {
        const { items, rate995, ...extras } = req.body;
        const calculatedItems = items.map(item => WholesaleBillingCalculator.calculateLineItem({ ...item, rate995 }));
        const totals = WholesaleBillingCalculator.calculateInvoiceTotals(calculatedItems, extras);

        res.json({
            items: calculatedItems,
            totals
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createInvoice = async (req, res) => {
    try {
        const {
            partyId,
            salesmanId,
            priceLevelId,
            rateMasterId,
            creditDays,
            dueDate,
            remarks,
            items, // Array of raw items
            rate995,
            billDiscount,
            roundOff,
            branchId,
            oldGoldData,
            oldGoldAmount
        } = req.body;

        const userId = req.user.id;
        const effectiveBranchId = branchId ? parseInt(branchId) : req.user.branchId;

        if (!items || items.length === 0) {
            return res.status(400).json({ error: 'No items in invoice' });
        }

        const result = await prisma.$transaction(async (tx) => {
            // 1. Generate Invoice Number
            const invoiceNo = await generateInvoiceNumber(tx);

            const { items, rate995, billDiscount, roundOff } = req.body;
            const calculatedItems = items.map(item => ({
                ...WholesaleBillingCalculator.calculateLineItem({ ...item, rate995 }),
                originalItemId: item.itemId,
                designCode: item.designCode,
                barcode: item.barcode,
                purity: item.purity,
                qty: item.qty || 1,
                metalRate: item.metalRate || 0,
                makingChargeType: item.makingChargeType,
                makingChargeRate: item.makingChargeRate,
                wastagePercent: item.wastagePercent,
                discountPercent: item.discountPercent,
                taxPercent: item.taxPercent
            }));

            // 3. Calculate Totals
            const totals = WholesaleBillingCalculator.calculateInvoiceTotals(calculatedItems, { billDiscount, roundOff });

            // 4. Create Invoice Header
            const invoice = await tx.wholesaleInvoice.create({
                data: {
                    invoiceNo,
                    partyId: parseInt(partyId),
                    salesmanId: salesmanId ? parseInt(salesmanId) : userId, // Default to creator if not set
                    priceLevelId: priceLevelId ? parseInt(priceLevelId) : null,
                    rateMasterId: rateMasterId ? parseInt(rateMasterId) : null,
                    creditDays: parseInt(creditDays || 0),
                    dueDate: dueDate ? new Date(dueDate) : null,
                    remarks,
                    branchId: effectiveBranchId,
                    createdById: userId,
                    totalGrossWeight: totals.totalGrossWeight,
                    totalNetWeight: totals.totalNetWeight,
                    totalItems: totals.totalItems,
                    subTotal: totals.subTotal, // Sum of Item Totals
                    billDiscount: totals.totalDiscount, // Storing Total Discount (Item + Bill)
                    totalTax: totals.totalTax,
                    roundOff: parseFloat(roundOff || 0),
                    grandTotal: totals.grandTotal,
                    rate995: rate995 ? parseFloat(rate995) : 0,
                    oldGoldAmount: oldGoldAmount ? parseFloat(oldGoldAmount) : 0,
                    status: 'SAVED'
                },
                include: { party: true }
            });

            // 5. Create Invoice Items
            for (const item of calculatedItems) {
                await tx.wholesaleInvoiceItem.create({
                    data: {
                        invoiceId: invoice.id,
                        itemId: item.originalItemId ? parseInt(item.originalItemId) : null,
                        designCode: item.designCode,
                        barcode: item.barcode,
                        qty: item.qty,
                        grossWeight: item.grossWeight,
                        stoneWeightPS: item.stoneWeightPS,
                        stoneWeightCS: item.stoneWeightCS,
                        netWeight: item.netWeight,
                        purity: item.purity,
                        metalRate: item.metalRate,

                        wastagePercent: item.wastagePercent,
                        wastageWeight: item.wastageWeight,
                        makingChargeType: item.makingChargeType,
                        makingChargeRate: item.makingChargeRate,
                        makingChargeAmount: item.makingChargeAmount,
                        metalValue: item.metalValue,
                        discountPercent: item.discountPercent,
                        discountAmount: item.discountAmount,

                        taxPercent: item.taxPercent,
                        taxAmount: item.taxAmount,
                        finalAmount: item.finalAmount,
                        taxableAmount: item.taxableAmount,
                        rate995: rate995 ? parseFloat(rate995) : 0
                    }
                });

                // 6. Stock Update (Deduction)
                if (item.barcode) {
                    // Start by checking if barcode exists in THIS branch
                    const barcodeRecord = await tx.barcodeMaster.findUnique({
                        where: {
                            barcodeNo_branchId: {
                                barcodeNo: item.barcode,
                                branchId: effectiveBranchId
                            }
                        }
                    });

                    if (barcodeRecord && (barcodeRecord.status === 'Draft' || barcodeRecord.status === 'Approved')) {
                        await tx.barcodeMaster.update({
                            where: { id: barcodeRecord.id },
                            data: { status: 'Sold' },
                            include: { product: true } // Assuming link exists
                        });

                        // Create StockLedger Entry
                        await tx.stockLedger.create({
                            data: {
                                barcodeId: barcodeRecord.id,
                                barcodeNo: item.barcode,
                                outwardWt: item.grossWeight,
                                balanceWt: 0
                            }
                        });
                    }
                }
            }

            // 7. Ledger Postings
            // A. Sales Ledger (Credit)
            const salesLedger = await ensureLedger(tx, 'Wholesale Sales', 'Sales Accounts');

            // B. Party Ledger (Debit)
            const partyLedger = await ensureLedger(tx, invoice.party.name, 'Sundry Debtors');

            // C. Tax Ledgers (Credit)
            // Determine Interstate based on company state vs party state?
            // For now, assuming local (Intrastate) or implement checking logic
            const company = await tx.companyProfile.findFirst();
            const companyState = company?.state || 'KERALA';
            const isInterstate = false; // logic to be added if needed based on party details

            const gstLedgers = await FinancePostingEngine.resolveGSTLedgers(tx, 'SALES', isInterstate);

            const entries = [];

            // Debit Party (Total Receivable)
            entries.push({
                ledgerId: partyLedger.id,
                type: 'DEBIT',
                amount: totals.grandTotal - (oldGoldAmount ? parseFloat(oldGoldAmount) : 0)
            });

            // Credit Sales (Taxable Amount aka SubTotal in this context)
            entries.push({
                ledgerId: salesLedger.id,
                type: 'CREDIT',
                amount: totals.subTotal
            });

            // Debit Discount (if any)
            if (totals.totalDiscount > 0) {
                const discountLedger = await ensureLedger(tx, 'Discount Allowed', 'Indirect Expenses');
                entries.push({
                    ledgerId: discountLedger.id,
                    type: 'DEBIT',
                    amount: totals.totalDiscount
                });
            }

            // Credit Tax
            if (totals.totalTax > 0) {
                for (const gstLedger of gstLedgers) {
                    const isIgst = gstLedger.name.includes('IGST');
                    const shareAmount = isIgst ? totals.totalTax : totals.totalTax / 2;
                    entries.push({
                        ledgerId: gstLedger.id,
                        type: 'CREDIT',
                        amount: shareAmount
                    });
                }
            }

            // Round Off
            // Calculation: Dr Party + Dr Discount = GT + Discount.
            // Cr Sales + Cr Tax = SubTotal + Tax.
            // GT = SubTotal - Discount + Tax + RoundOff.
            // So GT + Discount = SubTotal + Tax + RoundOff.
            // (Dr Side) = (Cr Side) + RoundOff.
            // If RoundOff > 0, we need Cr RoundOff. (Gain)
            // If RoundOff < 0, we need Dr RoundOff. (Loss)

            const expectedCrSide = totals.subTotal + totals.totalTax;
            const currentDrSide = totals.grandTotal + totals.totalDiscount;
            const diff = currentDrSide - expectedCrSide; // Should equal RoundOff

            if (Math.abs(diff) > 0.001) {
                const roundOffLedger = await ensureLedger(tx, 'Round Off', 'Indirect Expenses');
                entries.push({
                    ledgerId: roundOffLedger.id,
                    type: diff > 0 ? 'CREDIT' : 'DEBIT', // If Diff > 0, Dr > Cr, so we need Cr to balance
                    amount: Math.abs(diff)
                });
            }

            const branch = await tx.branch.findUnique({ where: { id: effectiveBranchId } });
            const effectiveDate = branch?.billDate || new Date();

            await postVoucher(tx, {
                type: 'SALES',
                date: effectiveDate,
                amount: totals.grandTotal - (oldGoldAmount ? parseFloat(oldGoldAmount) : 0),
                narration: `Wholesale Invoice #${invoiceNo}${oldGoldAmount ? ` (Net of Old Gold Exchange: ₹${oldGoldAmount})` : ''}`,
                reference: invoiceNo,
                createdBy: userId
            }, entries);

            // 8. Create Old Gold Purchase record if old gold data was provided
            if (oldGoldData && Array.isArray(oldGoldData) && oldGoldData.length > 0) {
                const branch = await tx.branch.findUnique({ where: { id: effectiveBranchId } });
                const effectiveDateOg = branch?.billDate || new Date();

                const processedOgItems = oldGoldData
                    .filter(i => parseFloat(i.amount) > 0)
                    .map(item => {
                        const nWt = parseFloat(item.netWeight || 0);
                        const touch = parseFloat(item.touch || 0);
                        const pureWt = (nWt * touch) / 100;
                        return {
                            description: item.description || 'Old Gold Item (Wholesale)',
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

                    const ogInvoiceNumber = await sequenceUtils.getNextVoucherNumber(tx, effectiveBranchId, 'OLDGOLD', effectiveDateOg);
                    await tx.oldGoldPurchase.create({
                        data: {
                            invoiceNumber: ogInvoiceNumber,
                            customerId: parseInt(partyId),
                            purchaseDate: effectiveDateOg,
                            totalAmount: ogTotalAmount,
                            pureWeight: parseFloat(ogTotalPureWt.toFixed(3)),
                            remarks: `Exchange against Wholesale Invoice #${invoice.invoiceNo}`,
                            branchId: effectiveBranchId,
                            items: { create: processedOgItems }
                        }
                    });
                }
            }

            return invoice;
        });

        res.json(result);
    } catch (error) {
        console.error("Wholesale Create Error:", error);
        res.status(500).json({ error: error.message });
    }
};

exports.getInvoices = async (req, res) => {
    try {
        const invoices = await prisma.wholesaleInvoice.findMany({
            include: { party: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(invoices);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getInvoice = async (req, res) => {
    try {
        const { id } = req.params;
        const invoice = await prisma.wholesaleInvoice.findUnique({
            where: { id: parseInt(id) },
            include: { party: true, items: true, salesman: true }
        });
        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
        res.json(invoice);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
