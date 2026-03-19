/**
 * Jewellery Valuation Engine
 * 
 * Centralised engine for professional wholesale jewellery ERP.
 * Handles gold rate, purity, 995 conversion, and stock valuation.
 * 
 * CORE RULE: Stock value is always (Pure Weight * Final Metal Rate).
 */

const JewelleryValuationEngine = {
    /**
     * Calculate pure weight from net weight and touch/purity.
     */
    getPureWeight: function (netWeight, touch) {
        return this.round(parseFloat(netWeight || 0) * (parseFloat(touch || 0) / 100), 3);
    },

    /**
     * Calculate stock value based on pure weight and metal rate.
     * Logic: Valuation = PureWeight * metalRate
     */
    getStockValue: function (pureWeight, metalRate) {
        return this.round(parseFloat(pureWeight || 0) * (parseFloat(metalRate || 0)), 2);
    },

    /**
     * Calculate 995 Rate from GST-inclusive Board Rate.
     * Logic: 
     * 1. GSTLessRate = (BoardRate / (100 + GST%)) * 100
     * 2. Rate995 = GSTLessRate / 0.995
     */
    getRate995: function (boardRate, gstPercent = 3) {
        const gstLessRate = (parseFloat(boardRate) / (100 + parseFloat(gstPercent))) * 100;
        return this.round(gstLessRate / 0.995, 2);
    },

    /**
     * Calculate final metal rate based on 995 rate and base purity (e.g. 91.6).
     */
    getFinalMetalRate: function (rate995, basePurity) {
        return this.round(parseFloat(rate995) * (parseFloat(basePurity) / 100), 2);
    },

    /**
     * Comprehensive Purchase Row Calculation (Wholesale Standard).
     */
    calculatePurchaseRow: function ({
        netWeight = 0,
        touch = 0,      // Actual purity received
        baseTouch = 0,  // Standard purity for product
        boardRate = 0,
        gstPercent = 3,
        stoneAmount = 0,
        otherCharges = 0
    }) {
        const rate995 = this.getRate995(boardRate, gstPercent);
        const pureWeight = this.getPureWeight(netWeight, touch);
        const finalRate = this.getFinalMetalRate(rate995, baseTouch);

        // Metal Amount (Based on standard base touch)
        const metalAmount = this.round(parseFloat(finalRate) * parseFloat(netWeight), 2);

        // Touch Difference (Actual vs Base)
        // If received 92 but product is 91.6, difference is 0.4
        // Making Amount = Rate995 * Difference% * NetWeight
        const touchDiff = Math.max(0, parseFloat(touch) - parseFloat(baseTouch));
        const makingPerGram = this.round(parseFloat(rate995) * (touchDiff / 100), 2);
        const makingAmount = this.round(makingPerGram * parseFloat(netWeight), 2);

        const taxableAmount = this.round(parseFloat(metalAmount) + parseFloat(makingAmount) + parseFloat(stoneAmount) + parseFloat(otherCharges), 2);
        const gstAmount = this.round(taxableAmount * (parseFloat(gstPercent) / 100), 2);

        return {
            pureWeight: parseFloat(pureWeight),
            rate995: parseFloat(rate995),
            finalRate: parseFloat(finalRate),
            metalAmount: parseFloat(metalAmount),
            makingAmount: parseFloat(makingAmount),
            stoneAmount: parseFloat(stoneAmount),
            otherCharges: parseFloat(otherCharges),
            taxableAmount: parseFloat(taxableAmount),
            gstAmount: parseFloat(gstAmount),
            grandTotal: this.round(parseFloat(taxableAmount) + parseFloat(gstAmount), 2)
        };
    },

    /**
     * Sales Valuation Logic.
     */
    calculateSaleRow: function ({
        netWeight = 0,
        purity = 0,     // Touch
        metalRate = 0,  // Selling Metal Rate
        makingCharge = 0,
        makingChargeType = 'fixed', // 'per_gram' or 'fixed'
        stoneCharges = 0,
        gstPercent = 3
    }) {
        const pureWeight = this.getPureWeight(netWeight, purity);
        const metalAmount = this.round(parseFloat(metalRate) * parseFloat(netWeight), 2);

        let calculatedMaking = 0;
        if (makingChargeType === 'per_gram') {
            calculatedMaking = parseFloat(makingCharge) * parseFloat(netWeight);
        } else {
            calculatedMaking = parseFloat(makingCharge);
        }
        calculatedMaking = this.round(calculatedMaking, 2);

        const taxableAmount = this.round(parseFloat(metalAmount) + parseFloat(calculatedMaking) + parseFloat(stoneCharges), 2);
        const gstAmount = this.round(taxableAmount * (parseFloat(gstPercent) / 100), 2);

        return {
            pureWeight: parseFloat(pureWeight),
            metalAmount: parseFloat(metalAmount),
            makingAmount: parseFloat(calculatedMaking),
            taxableAmount: parseFloat(taxableAmount),
            gstAmount: parseFloat(gstAmount),
            grandTotal: this.round(parseFloat(taxableAmount) + parseFloat(gstAmount), 2)
        };
    },

    /**
     * Utility to round numbers to specified decimal places.
     */
    round: function (value, decimals) {
        if (!value || isNaN(value)) return (0).toFixed(decimals);
        return Number(Math.round(value + 'e' + decimals) + 'e-' + decimals).toFixed(decimals);
    }
};

module.exports = JewelleryValuationEngine;
