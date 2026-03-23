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
        stoneAmount = 0,
        makingPercentage = 0,
        makingGram = 0,
        pieceRate = 0,
        touchwise = false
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
        const gstLessRate = (boardRate / (100 + gstPercent)) * 100;

        // 3. Conversion to 995 Rate
        // ConversionFactor = 99.5%
        // Rate995 = GSTLessRate / ConversionFactor
        const conversionFactor = 0.995;
        const rate995 = gstLessRate / conversionFactor;

        // 4. Final Metal Rate
        let finalRate;
        if (touchwise === false) {
             finalRate = boardRate;
        } else {
             finalRate = rate995 * (baseTouch / 100);
        }

        // 5. Metal Amount
        // MetalAmount = FinalRate * NetWeight
        const metalAmount = finalRate * netWeight;

        // 6. Touch Difference
        // TouchDifference = Touch - BaseTouch (Do not allow negative)
        const touchDifference = Math.max(0, touch - baseTouch);

        // 7. Making Amount Calculation (Margin/Making)
        let makingAmount = 0;
        let makingPerGram = 0;

        if (parseFloat(makingPercentage) > 0) {
            makingAmount = metalAmount * (parseFloat(makingPercentage) / 100);
            makingPerGram = netWeight > 0 ? makingAmount / netWeight : 0;
        } else if (parseFloat(makingGram) > 0) {
            makingPerGram = parseFloat(makingGram);
            makingAmount = netWeight * makingPerGram;
        } else if (parseFloat(pieceRate) > 0) {
            makingAmount = parseFloat(pieceRate);
            makingPerGram = netWeight > 0 ? makingAmount / netWeight : 0;
        } else {
            if (touchwise !== false) {
                makingPerGram = rate995 * (touchDifference / 100);
                makingAmount = makingPerGram * netWeight;
            }
        }

        // 8. Stone Amount (Manual entry) - already in params

        // 9. Taxable Amount
        // TaxableAmount = MetalAmount + MakingAmount + StoneAmount
        const taxableAmount = metalAmount + makingAmount + stoneAmount;

        // 10. GST Amount
        // GSTAmount = TaxableAmount * (GSTPercent / 100)
        const gstAmount = taxableAmount * (gstPercent / 100);

        // 11. Grand Total
        // GrandTotal = TaxableAmount + GSTAmount
        const grandTotal = taxableAmount + gstAmount;

        return {
            pureWeight: this.round(pureWeight, 3),
            gstLessRate: this.round(gstLessRate, 2),
            rate995: this.round(rate995, 2),
            finalRate: this.round(finalRate, 2),
            metalAmount: this.round(metalAmount, 2),
            touchDifference: this.round(touchDifference, 3),
            makingPerGram: this.round(makingPerGram, 2),
            makingAmount: this.round(makingAmount, 2),
            stoneAmount: this.round(stoneAmount, 2),
            taxableAmount: this.round(taxableAmount, 2),
            gstAmount: this.round(gstAmount, 2),
            grandTotal: this.round(grandTotal, 2)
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
