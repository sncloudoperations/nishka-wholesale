const prisma = require('../utils/prismaClient');
const JewelleryValuationEngine = require('../utils/jewelleryValuationEngine');
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');
const sequenceUtils = require('../utils/sequenceUtils');
const { ensureLedger, processRetailPurchasePosting } = require('../utils/accountingHelper');

/**
 * Retail Purchase Service
 * Reusable logic for creating retail purchases from Controller or Importer.
 */
class RetailPurchaseService {
    /**
     * Execute a Retail Purchase creation within a transaction
     */
    static async createPurchase(tx, { 
        supplierId, 
        items, 
        paymentMethod, 
        branchId, 
        roundOffAmount = 0, 
        otherCharges = 0, 
        otherChargeDetails = [], 
        purchaseTypeId = null,
        invoiceNumber: manualInvoiceNumber = null,
        purchaseDate = null,
        boardRate = 0,
        taxFree = false,
        touchwise = false,
        userId,
        prnId = null
    }) {
        // 1. Resolve Company and effective date
        const branch = await tx.branch.findUnique({ where: { id: branchId } });
        const effectiveDate = purchaseDate ? new Date(purchaseDate) : (branch?.billDate || new Date());

        // 2. Resolve Supplier
        const supplier = await tx.supplier.findUnique({
            where: { id: parseInt(supplierId) },
            include: { tds: true }
        });

        if (!supplier) throw new Error('Supplier not found.');

        // 2.1 Vendor Compliance
        if (supplier.kycStatus !== 'Verified') throw new Error(`Supplier "${supplier.name}" KYC is ${supplier.kycStatus}.`);
        if (supplier.approvalStatus !== 'Approved') throw new Error(`Supplier "${supplier.name}" onboarding is ${supplier.approvalStatus}.`);

        // 3. Process Items with Valuation Engine
        let totals = { metal: 0, making: 0, stone: 0, tax: 0, taxable: 0, pureWt: 0, itemOtherCharges: 0, grossWt: 0, netWt: 0, stoneWt: 0 };
        
        // Fetch products for category mapping
        const productIds = items.map(i => parseInt(i.productId));
        const productsFromDb = await tx.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, categoryId: true, category: { select: { name: true } } }
        });
        const productCategoryMap = productsFromDb.reduce((acc, p) => {
            acc[p.id] = { id: p.categoryId, name: p.category?.name || 'Uncategorized' };
            return acc;
        }, {});

        const processedItems = items.map(item => {
            const productId = parseInt(item.productId);
            
            // Valuation
            const row = JewelleryValuationEngine.calculatePurchaseRow({
                netWeight: item.netWeight,
                touch: item.purity,
                baseTouch: item.baseTouch || 0,
                boardRate: boardRate || item.boardRate,
                gstPercent: item.taxPercent || 3,
                stoneAmount: item.stoneAmount || 0,
                otherCharges: item.otherOtherCharges || 0,
                taxFree: taxFree,
                makingPercentage: item.makingPercentage,
                makingGram: item.makingGram,
                pieceRate: item.pieceRate,
                touchwise: touchwise,
                conversionFactor: item.conversionFactor || 99.5
            });

            totals.metal += row.metalAmount;
            totals.making += row.makingAmount;
            totals.stone += row.stoneAmount;
            totals.itemOtherCharges += row.otherCharges;
            totals.tax += row.gstAmount;
            totals.taxable += row.taxableAmount;
            totals.pureWt += row.pureWeight;
            totals.grossWt += parseFloat(item.grossWeight || 0);
            totals.netWt += parseFloat(item.netWeight || 0);
            totals.stoneWt += parseFloat(item.stoneWeight || 0);

            return {
                productId,
                quantity: parseInt(item.quantity) || 1,
                grossWeight: item.grossWeight,
                stoneWeight: item.stoneWeight,
                platinumWeight: item.platinumWeight || 0,
                netWeight: item.netWeight,
                purity: item.purity,
                pureWeight: row.pureWeight,
                makingCharges: row.makingAmount,
                stoneValue: row.stoneAmount,
                otherCharges: row.otherCharges,
                taxPercent: item.taxPercent || 3,
                taxAmount: row.gstAmount,
                unitCost: row.finalRate,
                boardRate: parseFloat(boardRate || item.boardRate) || 0,
                hsn: item.hsn || null,
                totalCost: row.taxableAmount,
                metalValue: row.metalValue,
                itemPureWeight: row.itemPureWeight,
                pureDifference: row.pureDifference,
                makingPercentage: item.makingPercentage ? parseFloat(item.makingPercentage) : null,
                makingGram: item.makingGram ? parseFloat(item.makingGram) : null,
                pieceRate: item.pieceRate ? parseFloat(item.pieceRate) : null,
                mrpRateType: item.mrpRateType || null,
                baseTouch: item.baseTouch || 0,
                stones: {
                    create: (item.stones || []).map(s => ({
                        stoneId: parseInt(s.stoneId),
                        pieces: parseInt(s.pieces) || 0,
                        weight: parseFloat(s.weight) || 0,
                        unit: s.unit || 'ct',
                        rate: parseFloat(s.rate) || 0,
                        amount: parseFloat(s.amount) || 0,
                        description: s.description
                    }))
                },
                platinum: {
                    create: (item.platinum || []).map(p => ({
                        pieces: parseInt(p.pieces) || 0,
                        weight: parseFloat(p.weight) || 0,
                        purity: p.purity || 'PT950',
                        rate: parseFloat(p.rate) || 0,
                        amount: parseFloat(p.amount) || 0,
                        description: p.description
                    }))
                }
            };
        });

        // 4. Calculate Totals
        let tdsAmount = 0;
        if (supplier?.tds) {
            const panAvailable = !!supplier.panNumber;
            const tdsRate = panAvailable ? parseFloat(supplier.tds.rateWithPan) : parseFloat(supplier.tds.rateWithoutPan);
            if (tdsRate > 0) {
                tdsAmount = parseFloat((totals.taxable * (tdsRate / 100)).toFixed(2));
            }
        }

        const grandTotal = parseFloat((totals.taxable + totals.tax + parseFloat(otherCharges) + (parseFloat(roundOffAmount) || 0)).toFixed(2));
        const payableAmount = parseFloat((grandTotal - tdsAmount).toFixed(2));

        // 5. Generate Voucher Number if needed
        const finalInvoiceNumber = manualInvoiceNumber || await sequenceUtils.getNextVoucherNumber(tx, branchId, 'RETAIL_PURCHASE', effectiveDate);

        // 6. Create Purchase Record
        const purchase = await tx.retailPurchase.create({
            data: {
                supplierId: supplier.id,
                invoiceNumber: finalInvoiceNumber,
                purchaseDate: effectiveDate,
                subTotal: totals.taxable,
                taxAmount: totals.tax,
                totalAmount: grandTotal,
                tdsAmount: tdsAmount,
                roundOffAmount: parseFloat(roundOffAmount) || 0,
                paidAmount: paymentMethod === 'Credit' ? 0 : payableAmount,
                balanceAmount: paymentMethod === 'Credit' ? payableAmount : 0,
                paymentMethod: paymentMethod || 'Cash',
                boardRate: parseFloat(boardRate) || 0,
                branchId,
                purchaseTypeId: purchaseTypeId ? parseInt(purchaseTypeId) : null,
                otherCharges: parseFloat(otherCharges) || 0,
                otherChargeDetails: otherChargeDetails || [],
                touchwise: touchwise === true,
                taxFree: taxFree === true,
                items: { create: processedItems },
                prnId: prnId ? parseInt(prnId) : null
            },
            include: { supplier: { include: { tds: true } }, items: { include: { product: true } } }
        });

        // 6.1 Update PRN Status if linked
        if (prnId) {
            await tx.prn.update({
                where: { id: parseInt(prnId) },
                data: { status: 'CONVERTED' }
            });
        }

        // 7. Update Inventory & Unit Cost
        for (const item of processedItems) {
            await tx.productStock.upsert({
                where: { branchId_productId: { branchId, productId: item.productId } },
                update: { 
                    quantity: { increment: item.quantity },
                    grossWeight: { increment: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1) },
                    netWeight: { increment: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1) }
                },
                create: { 
                    branchId, 
                    productId: item.productId, 
                    quantity: item.quantity,
                    grossWeight: parseFloat(item.grossWeight || 0) * (parseInt(item.quantity) || 1),
                    netWeight: parseFloat(item.netWeight || 0) * (parseInt(item.quantity) || 1)
                }
            });

            await tx.product.update({
                where: { id: item.productId },
                data: { costPrice: item.unitCost }
            });
        }

        // 8. Financial Posting
        const voucher = await processRetailPurchasePosting(tx, { 
            ...purchase, 
            metalAmt: totals.metal, 
            makingAmt: totals.making, 
            stoneAmt: totals.stone,
            taxAmt: totals.tax,
            grossWeight: totals.grossWt,
            netWeight: totals.netWt,
            pureWeight: totals.pureWt,
            stoneWeight: totals.stoneWt
        }, userId, {});

        if (voucher && voucher.id) {
            await tx.retailPurchase.update({
                where: { id: purchase.id },
                data: { voucherId: voucher.id }
            });
        }

        return { ...purchase, voucherId: voucher?.id, voucherNumber: voucher?.voucherNumber };
    }
}

module.exports = RetailPurchaseService;
