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
        stoneAmount = 0
    }) {
        // Validation
        if (netWeight <= 0) netWeight = 0;
        if (touch === 0 || isNaN(touch)) touch = baseTouch;

        // 1. Pure Weight
        // PureWeight = NetWeight * (Touch / 100)
        const pureWeight = this.round(netWeight * (touch / 100), 3);

        // 2. GST Inclusive Rate Conversion
        // Board Rate is GST inclusive.
        // GSTLessRate = (BoardRate / (100 + GST%)) * 100
        const gstLessRate = this.round((boardRate / (100 + gstPercent)) * 100, 2);

        // 3. Conversion to 995 Rate
        // ConversionFactor = 99.5%
        // Rate995 = GSTLessRate / ConversionFactor
        const conversionFactor = 0.995;
        const rate995 = this.round(parseFloat(gstLessRate) / conversionFactor, 2);

        // 4. Final Metal Rate Based on Base Touch
        // FinalRate = Rate995 * (BaseTouch / 100)
        const finalRate = this.round(parseFloat(rate995) * (baseTouch / 100), 2);

        // 5. Metal Amount
        // MetalAmount = FinalRate * NetWeight
        const metalAmount = this.round(parseFloat(finalRate) * netWeight, 2);

        // 6. Touch Difference
        // TouchDifference = Touch - BaseTouch (Do not allow negative)
        const touchDifference = this.round(Math.max(0, touch - baseTouch), 3);

        // 7. Making Amount Calculation (Margin/Making)
        // USER Formula: MakingRate = Rate995 * TouchDifference / 100
        const makingPerGram = this.round(parseFloat(rate995) * (parseFloat(touchDifference) / 100), 2);
        const makingAmount = this.round(parseFloat(makingPerGram) * netWeight, 2);

        // 8. Stone Amount (Manual entry) - already in params

        // 9. Taxable Amount
        // TaxableAmount = MetalAmount + MakingAmount + StoneAmount
        const taxableAmount = this.round(parseFloat(metalAmount) + parseFloat(makingAmount) + stoneAmount, 2);

        // 10. GST Amount
        // GSTAmount = TaxableAmount * (GSTPercent / 100)
        const gstAmount = this.round(parseFloat(taxableAmount) * (gstPercent / 100), 2);

        // 11. Grand Total
        // GrandTotal = TaxableAmount + GSTAmount
        const grandTotal = this.round(parseFloat(taxableAmount) + parseFloat(gstAmount), 2);

        return {
            pureWeight: pureWeight,
            gstLessRate: gstLessRate,
            rate995: rate995,
            finalRate: finalRate,
            metalAmount: metalAmount,
            touchDifference: touchDifference,
            makingPerGram: makingPerGram,
            makingAmount: makingAmount,
            stoneAmount: this.round(stoneAmount, 2),
            taxableAmount: taxableAmount,
            gstAmount: gstAmount,
            grandTotal: grandTotal
        };
    },

    /**
     * Calculate totals for the bottom section.
     * 
     * @param {Array} rows - Array of calculated row objects
     * @returns {Object} Totals
     */
    calculateTotals: function (rows) {
        return rows.reduce((acc, row) => {
            acc.totalNetWeight += parseFloat(row.netWeight) || 0;
            acc.totalPureWeight += parseFloat(row.pureWeight) || 0;
            acc.totalMetalAmount += parseFloat(row.metalAmount) || 0;
            acc.totalMakingAmount += parseFloat(row.makingAmount) || 0;
            acc.totalStoneAmount += parseFloat(row.stoneAmount) || 0;
            acc.totalGST += parseFloat(row.gstAmount) || 0;
            acc.grandTotal += parseFloat(row.grandTotal) || 0;
            return acc;
        }, {
            totalNetWeight: 0,
            totalPureWeight: 0,
            totalMetalAmount: 0,
            totalMakingAmount: 0,
            totalStoneAmount: 0,
            totalGST: 0,
            grandTotal: 0
        });
    },

    round: function (value, decimals) {
        return Number(Math.round(value + 'e' + decimals) + 'e-' + decimals).toFixed(decimals);
    }
};

module.exports = JewelleryPurchaseCalculationEngine;
