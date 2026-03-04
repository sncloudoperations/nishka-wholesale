/**
 * Jewellery Purchase Calculation Engine
 * 
 * Centralised engine to handle all rate, weight, GST, making, and final amount calculations.
 * Follows the EXACT 11-step flow required for jewellery purchase logic.
 */

const JewelleryPurchaseCalculationEngine = {
    /**
     * Calculate all values for a single purchase item/row.
     * 
     * @param {Object} params 
     * @param {number} params.netWeight - Net Weight of the item
     * @param {number} params.baseTouch - Base Touch from Product Master (e.g., 91.6)
     * @param {number} params.touch - Actual Touch entered by user (defaults to baseTouch)
     * @param {number} params.boardRate - 24K Board Rate (GST Inclusive)
     * @param {number} params.gstPercent - GST Percentage (e.g., 3)
     * @param {number} params.stoneAmount - Manual Stone Amount entry
     * @returns {Object} Calculated values
     */
    calculateRow: function ({
        netWeight = 0,
        baseTouch = 0,
        touch = 0,
        boardRate = 0,
        gstPercent = 3,
        tdsPercent = 0,
        stoneAmount = 0,
        otherCharges = 0
    }) {
        // Validation
        const nWt = parseFloat(netWeight) || 0;
        const bT = parseFloat(baseTouch) || 0;
        let t = parseFloat(touch) || 0;
        const bR = parseFloat(boardRate) || 0;
        const gP = parseFloat(gstPercent) || 0;
        const sA = parseFloat(stoneAmount) || 0;
        const oC = parseFloat(otherCharges) || 0;

        if (nWt <= 0) return this.getEmptyResult();
        if (t === 0 || isNaN(t)) t = bT;

        // 1. Pure Weight
        // PureWeight = NetWeight * (Touch / 100)
        const pureWeight = this.round(nWt * (t / 100), 3);

        // 2. GST Inclusive Rate Conversion
        // Board Rate is GST inclusive.
        // GSTLessRate = (BoardRate / (100 + GST%)) * 100
        const gstLessRate = this.round((bR / (100 + gP)) * 100, 2);

        // 3. Conversion to 995 Rate
        // ConversionFactor = 99.5%
        // Rate995 = GSTLessRate / ConversionFactor
        const conversionFactor = 0.995;
        const rate995 = this.round(parseFloat(gstLessRate) / conversionFactor, 2);

        // 4. Final Metal Rate Based on Base Touch
        // FinalRate = Rate995 * (BaseTouch / 100)
        const finalRate = this.round(parseFloat(rate995) * (bT / 100), 2);

        // 5. Metal Amount
        // MetalAmount = FinalRate * NetWeight
        const metalAmount = this.round(parseFloat(finalRate) * nWt, 2);

        // 6. Touch Difference
        // TouchDifference = Touch - BaseTouch (Do not allow negative)
        const touchDifference = this.round(Math.max(0, t - bT), 3);

        // 7. Making Amount Calculation (Margin/Making)
        // USER Formula: MakingRate = Rate995 * TouchDifference / 100
        const makingPerGram = this.round(parseFloat(rate995) * (parseFloat(touchDifference) / 100), 2);
        const makingAmount = this.round(parseFloat(makingPerGram) * nWt, 2);

        // 8. Stone Amount (Manual entry) - already in params

        // 9. Taxable Amount
        // TaxableAmount = MetalAmount + MakingAmount + StoneAmount + OtherCharges
        const taxableAmount = this.round(parseFloat(metalAmount) + parseFloat(makingAmount) + sA + oC, 2);

        // 10. GST Amount
        // GSTAmount = TaxableAmount * (GSTPercent / 100)
        const gstAmount = this.round(parseFloat(taxableAmount) * (gP / 100), 2);

        // 11. TDS Calculation
        // tdsAmount = TaxableAmount * (tdsPercent / 100)
        const tP = parseFloat(tdsPercent) || 0;
        const tdsAmount = this.round(parseFloat(taxableAmount) * (tP / 100), 2);

        // 12. Grand Total & Payable
        const grandTotal = this.round(parseFloat(taxableAmount) + parseFloat(gstAmount), 2);
        const payableAmount = this.round(parseFloat(grandTotal) - parseFloat(tdsAmount), 2);

        return {
            netWeight: this.round(nWt, 3),
            pureWeight: pureWeight,
            gstLessRate: gstLessRate,
            rate995: rate995,
            finalRate: finalRate,
            metalAmount: metalAmount,
            touchDifference: touchDifference,
            makingPerGram: makingPerGram,
            makingAmount: makingAmount,
            stoneAmount: this.round(sA, 2),
            otherCharges: this.round(oC, 2),
            taxableAmount: taxableAmount,
            gstAmount: gstAmount,
            tdsPercent: this.round(tP, 2),
            tdsAmount: tdsAmount,
            grandTotal: grandTotal,
            payableAmount: payableAmount
        };
    },

    getEmptyResult: function () {
        return {
            netWeight: '0.000',
            pureWeight: '0.000',
            gstLessRate: '0.00',
            rate995: '0.00',
            finalRate: '0.00',
            metalAmount: '0.00',
            touchDifference: '0.000',
            makingPerGram: '0.00',
            makingAmount: '0.00',
            stoneAmount: '0.00',
            otherCharges: '0.00',
            taxableAmount: '0.00',
            gstAmount: '0.00',
            tdsPercent: '0.00',
            tdsAmount: '0.00',
            grandTotal: '0.00',
            payableAmount: '0.00'
        };
    },

    round: function (value, decimals) {
        return Number(Math.round(value + 'e' + decimals) + 'e-' + decimals).toFixed(decimals);
    }
};

export default JewelleryPurchaseCalculationEngine;
