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
        otherCharges = 0,
        taxFree = false,
        makingPercentage = 0,
        makingGram = 0,
        pieceRate = 0,
        touchwise = false,
        conversionFactor = 99.5
    }) {
        let rate995;
        const gstLessRate = (parseFloat(boardRate) / (100 + parseFloat(gstPercent))) * 100;

        if (touchwise === true) {
            const conv = parseFloat(conversionFactor);
            if (!conv || conv === 0) {
                rate995 = 0;
            } else {
                rate995 = (parseFloat(boardRate) / conv) * 100;
            }
        } else {
            rate995 = gstLessRate / 0.995;
        }
        const pureWeight = this.getPureWeight(netWeight, touch);
        
        // Final Metal Rate
        let finalRate;
        if (touchwise === false) {
            finalRate = parseFloat(boardRate);
        } else {
            // Enforced same as 995 if touchwise is true (MANDATORY FIX)
            finalRate = rate995;
        }

        // Metal Amount (Based on standard base touch if touchwise=true, else boardRate)
        const metalAmount = this.round(parseFloat(finalRate) * parseFloat(netWeight), 2);

        // Touch Difference (Actual vs Base)
        const touchDiff = Math.max(0, parseFloat(touch) - parseFloat(baseTouch));
        let makingPerGram = this.round(parseFloat(rate995) * (touchDiff / 100), 2);
        
        let calculatedMakingAmount = 0;

        // Custom making logic
        if (parseFloat(makingGram) > 0) {
            makingPerGram = parseFloat(makingGram);
            calculatedMakingAmount = this.round(makingPerGram * parseFloat(netWeight), 2);
        } else if (parseFloat(makingPercentage) > 0) {
            // Priority: Piece > Gram > Percent. If percent, it's % of metal value
            calculatedMakingAmount = this.round(parseFloat(metalAmount) * (parseFloat(makingPercentage) / 100), 2);
        } else if (parseFloat(pieceRate) > 0) {
            calculatedMakingAmount = parseFloat(pieceRate); // Assuming piece rate covers the row making
        } else {
            // Default touch difference making
            if (touchwise !== false) {
                calculatedMakingAmount = this.round(makingPerGram * parseFloat(netWeight), 2);
            } else {
                calculatedMakingAmount = 0;
            }
        }

        let taxableAmount = this.round(parseFloat(metalAmount) + parseFloat(calculatedMakingAmount) + parseFloat(stoneAmount) + parseFloat(otherCharges), 2);
        let gstAmount = this.round(taxableAmount * (parseFloat(gstPercent) / 100), 2);

        // Tax Free Override
        if (taxFree) {
            gstAmount = 0;
        }

        return {
            pureWeight: parseFloat(pureWeight),
            rate995: parseFloat(rate995),
            finalRate: parseFloat(finalRate),
            metalAmount: parseFloat(metalAmount),
            makingAmount: parseFloat(calculatedMakingAmount),
            stoneAmount: parseFloat(stoneAmount),
            otherCharges: parseFloat(otherCharges),
            taxableAmount: parseFloat(taxableAmount),
            gstAmount: parseFloat(gstAmount),
            itemPureWeight: parseFloat(this.round(parseFloat(netWeight) * (parseFloat(baseTouch) / 100), 3)),
            metalValue: parseFloat(metalAmount),
            pureDifference: parseFloat(this.round(parseFloat(pureWeight) - (parseFloat(netWeight) * (parseFloat(baseTouch) / 100)), 3)),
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
