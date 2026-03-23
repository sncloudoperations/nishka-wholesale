const Decimal = require('decimal.js');

class WholesaleBillingCalculator {
    /**
     * Calculate single line item details
     * @param {Object} item - Input item details
     * @returns {Object} Calculated values
     */
    static calculateLineItem(item) {
        // 1. Weights
        const grossWeight = new Decimal(item.grossWeight || 0);
        const stoneWeightPS = new Decimal(item.stoneWeightPS || 0); // Precious
        const stoneWeightCS = new Decimal(item.stoneWeightCS || 0); // Commercial/Cheap
        const totalStoneWeight = stoneWeightPS.plus(stoneWeightCS);
        const netWeight = grossWeight.minus(totalStoneWeight);

        // 2. Metal Value
        const purity = new Decimal(item.purity || 91.6); // Default touch (Stock Touch)
        const pureWeight = netWeight.times(purity).dividedBy(100);
        
        const touchwise = item.touchwise === true;
        let metalRate;
        
        if (touchwise === false) {
            // Case 2: touchwise = FALSE -> finalRate = boardRate (or metalRate provided)
            metalRate = new Decimal(item.metalRate || item.boardRate || 0);
        } else {
            // Case 1: touchwise = TRUE -> Existing logic
            if (item.rate995 && item.rate995 > 0) {
                // Wholesale Logic: 99.5 Rate * (Touch / 99.5)
                metalRate = new Decimal(item.rate995).times(purity).dividedBy(99.5);
            } else {
                metalRate = new Decimal(item.metalRate || 0);
            }
        }
        
        const metalValue = netWeight.times(metalRate);

        // 3. Wastage (VA)
        // Wastage is usually added as weight, then multiplied by rate
        const wastagePercent = new Decimal(item.wastagePercent || 0);
        const wastageWeight = netWeight.times(wastagePercent).dividedBy(100);
        const wastageValue = wastageWeight.times(metalRate);

        // 4. Making Charges (MC)
        let mcAmount = new Decimal(0);

        if (item.makingPercentage && parseFloat(item.makingPercentage) > 0) {
            mcAmount = metalValue.times(new Decimal(item.makingPercentage).dividedBy(100));
        } else if (item.makingGram && parseFloat(item.makingGram) > 0) {
            mcAmount = netWeight.times(new Decimal(item.makingGram));
        } else if (item.pieceRate && parseFloat(item.pieceRate) > 0) {
            mcAmount = new Decimal(item.pieceRate);
        } else {
            // Default/Fallback logic
            const mcType = item.makingChargeType || 'PER_GRAM';
            const mcRate = new Decimal(item.makingChargeRate || 0);
            if (mcType === 'PER_GRAM') {
                mcAmount = netWeight.times(mcRate);
            } else if (mcType === 'PER_PIECE') {
                const qty = new Decimal(item.qty || 1);
                mcAmount = qty.times(mcRate);
            } else if (mcType === 'FIXED') {
                mcAmount = mcRate;
            }
        }

        // 5. Item Total Before Discount
        // Formula: Metal Value + Wastage Value + MC + (Stone Values if any, assuming implicit in rate or extra?)
        // Prompt says: itemTotalBeforeDiscount = metalValue + wastageValue + makingCharge
        // What about stone value? "stoneWeightPS" might have a rate? 
        // The prompt "calculateLineItem" listing in section 5 implies stoneWeightPS/CS are just deductions for Net Weight.
        // But usually precious stones have price. 
        // "stoneWeightPS (precious)" 
        // Explicitly: "metalValue = netWeight * metalRate".
        // If stones have value, it should be added.
        // However, following the STRICT formula in section 6:
        // "itemTotalBeforeDiscount = metalValue + wastageValue + makingCharge"
        // I will follow the instruction exactly. Stone value might be separate or 0 for this module context.

        let itemTotal = metalValue.plus(wastageValue).plus(mcAmount);

        // 6. Discount
        const discountPercent = new Decimal(item.discountPercent || 0);
        const discountAmount = itemTotal.times(discountPercent).dividedBy(100);

        // 7. Taxable
        const taxableAmount = itemTotal.minus(discountAmount);

        // 8. Tax
        const taxPercent = new Decimal(item.taxPercent || 0);
        const taxAmount = taxableAmount.times(taxPercent).dividedBy(100);

        // 9. Final
        const finalAmount = taxableAmount.plus(taxAmount);

        return {
            grossWeight: parseFloat(grossWeight.toFixed(3)),
            stoneWeightPS: parseFloat(stoneWeightPS.toFixed(3)),
            stoneWeightCS: parseFloat(stoneWeightCS.toFixed(3)),
            netWeight: parseFloat(netWeight.toFixed(3)),
            pureWeight: parseFloat(pureWeight.toFixed(3)),
            wastageWeight: parseFloat(wastageWeight.toFixed(3)),
            metalValue: parseFloat(metalValue.toFixed(2)),
            wastageValue: parseFloat(wastageValue.toFixed(2)),
            makingChargeAmount: parseFloat(mcAmount.toFixed(2)),
            itemTotalBeforeDiscount: parseFloat(itemTotal.toFixed(2)),
            discountAmount: parseFloat(discountAmount.toFixed(2)),
            taxableAmount: parseFloat(taxableAmount.toFixed(2)),
            taxAmount: parseFloat(taxAmount.toFixed(2)),
            finalAmount: parseFloat(finalAmount.toFixed(2))
        };
    }

    /**
     * Calculate Invoice Totals
     * @param {Array} items - Calculated items
     * @param {Object} extras - Bill discount, round off
     */
    static calculateInvoiceTotals(items, extras = {}) {
        let totalGrossWeight = new Decimal(0);
        let totalNetWeight = new Decimal(0);
        let subTotal = new Decimal(0); // Sum of Item Totals (before or after item discount? Plan says sum(itemTotalBeforeDiscount))
        // Wait, plan says:
        // subTotal = sum(itemTotalBeforeDiscount)
        // totalDiscount = sum(discountAmount) + billDiscount
        // totalTax = sum(taxAmount)
        // grandTotal = subTotal - totalDiscount + totalTax + roundOff
        // Effectively: (ItemTotals) - (ItemDiscounts + BillDisable) + Taxes + RoundOff

        let totalItemDiscount = new Decimal(0);
        let totalTax = new Decimal(0);
        let totalPureWeight = new Decimal(0);

        items.forEach(item => {
            totalGrossWeight = totalGrossWeight.plus(item.grossWeight);
            totalNetWeight = totalNetWeight.plus(item.netWeight);
            totalPureWeight = totalPureWeight.plus(item.pureWeight || 0);
            subTotal = subTotal.plus(item.itemTotalBeforeDiscount);
            totalItemDiscount = totalItemDiscount.plus(item.discountAmount);
            totalTax = totalTax.plus(item.taxAmount);
        });

        const billDiscount = new Decimal(extras.billDiscount || 0);
        const roundOff = new Decimal(extras.roundOff || 0);

        const totalDiscount = totalItemDiscount.plus(billDiscount);

        // Grand Total
        // Formula check:
        // Taxable = SubTotal - ItemDiscounts
        // Final = Taxable - BillDiscount + Tax + RoundOff?
        // Or is BillDiscount applied before tax?
        // Prompt says: "grandTotal = subTotal - totalDiscount + totalTax + roundOff"
        // This implies Tax is calculated on line items (pre-bill-discount).
        // If Bill Discount affects Tax, then Tax should be recalculated.
        // But the prompt specified "taxAmount = taxable * taxPercent / 100" at line level.
        // So Bill Discount is likely a post-tax discount or specific deduction.
        // complying with prompt formula:
        const grandTotal = subTotal.minus(totalDiscount).plus(totalTax).plus(roundOff);

        return {
            totalGrossWeight: parseFloat(totalGrossWeight.toFixed(3)),
            totalNetWeight: parseFloat(totalNetWeight.toFixed(3)),
            totalPureWeight: parseFloat(totalPureWeight.toFixed(3)),
            subTotal: parseFloat(subTotal.toFixed(2)),
            totalDiscount: parseFloat(totalDiscount.toFixed(2)),
            totalTax: parseFloat(totalTax.toFixed(2)),
            grandTotal: parseFloat(grandTotal.toFixed(2)),
            totalItems: items.length
        };
    }
}

module.exports = WholesaleBillingCalculator;
