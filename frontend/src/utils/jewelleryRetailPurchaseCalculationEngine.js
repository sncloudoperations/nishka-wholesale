/**
 * Jewellery Purchase Calculation Engine
 * 
 * Centralised engine to handle all rate, weight, GST, making, and final amount calculations.
 * Follows the EXACT 11-step flow required for jewellery purchase logic.
 */

import { evaluateFormula } from './formulaEvaluator';

const JewelleryRetailPurchaseCalculationEngine = {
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
        platinumWeight = 0,
        platinumAmount = 0,
        otherCharges = 0,
        taxFree = false,
        makingPercentage = 0,
        makingGram = 0,
        pieceRate = 0,
        mrpRateType = null,
        formulas = null
    }) {
        // Validation
        const nWt = parseFloat(netWeight) || 0;
        const bT = parseFloat(baseTouch) || 0;
        let t = parseFloat(touch) || 0;
        const bR = parseFloat(boardRate) || 0;
        const gP = parseFloat(gstPercent) || 0;
        const tP = parseFloat(tdsPercent) || 0;
        const sA = parseFloat(stoneAmount) || 0;
        const pWt = parseFloat(platinumWeight) || 0;
        const pA = parseFloat(platinumAmount) || 0;
        const oC = parseFloat(otherCharges) || 0;

        if (nWt <= 0) return this.getEmptyResult();
        if (t === 0 || isNaN(t)) t = bT;

        // Base Scope Setup for Dynamic Formulas
        const scope = {
            netWeight: nWt,
            baseTouch: bT,
            touch: t,
            productTouch: t, // Alias for pos compatibility
            salesTouch: t,   // Alias
            boardRate: bR,
            gstRate: gP,
            stoneCharge: sA, // Alias
            stoneAmount: sA,
            platinumWeight: pWt,
            platinumAmount: pA,
            otherCharges: oC,
            tdsPercent: tP
        };

        // 1. Pure Weight
        if (formulas?.pureWeight) {
            scope.pureWeight = evaluateFormula(formulas.pureWeight, scope);
        } else {
            scope.pureWeight = nWt * (t / 100);
        }

        // 2. GST Inclusive Rate Conversion
        const gstLessRate = (bR / (100 + gP)) * 100;

        // 3. Conversion to 995 Rate
        const conversionFactor = 0.995;
        const rate995 = gstLessRate / conversionFactor;

        // 4. Final Metal Rate Based on Base Touch
        const finalRate = rate995 * (bT / 100);

        // 5. Metal Amount
        const metalAmount = finalRate * nWt;

        // 6. Touch Difference
        const touchDifference = Math.max(0, t - bT);

        // 7. Making Amount Calculation (Margin/Making)
        if (formulas?.makingCharge) {
            scope.makingPerGram = evaluateFormula(formulas.makingCharge, scope);
            scope.makingAmount = scope.makingPerGram * nWt;
        } else {
            // Custom Making Logic
             let calculatedMakingAmount = 0;
             let makingPerGram = rate995 * (touchDifference / 100);
     
             if (parseFloat(makingGram) > 0) {
                 makingPerGram = parseFloat(makingGram);
                 calculatedMakingAmount = makingPerGram * nWt;
             } else if (parseFloat(makingPercentage) > 0) {
                 makingPerGram = finalRate * (parseFloat(makingPercentage) / 100);
                 calculatedMakingAmount = makingPerGram * nWt;
             } else if (parseFloat(pieceRate) > 0) {
                 calculatedMakingAmount = parseFloat(pieceRate);
             } else {
                 calculatedMakingAmount = makingPerGram * nWt;
             }

            scope.makingPerGram = makingPerGram;
            scope.makingAmount = calculatedMakingAmount;
        }

        // 8. Stone Amount 
        if (formulas?.stoneValue) {
            scope.stoneAmount = evaluateFormula(formulas.stoneValue, scope);
        } else {
            scope.stoneAmount = sA;
        }

        // 9. Taxable Amount
        if (formulas?.taxableAmount) {
            scope.taxableAmount = evaluateFormula(formulas.taxableAmount, scope);
        } else {
            scope.taxableAmount = metalAmount + scope.makingAmount + scope.stoneAmount + pA + oC;
        }

        // 10. GST Amount
        if (formulas?.taxAmount) {
            scope.gstAmount = evaluateFormula(formulas.taxAmount, scope);
        } else {
            if (mrpRateType === 'INCLUSIVE') {
                const grossAmount = scope.taxableAmount;
                scope.taxableAmount = grossAmount / (1 + (gP / 100));
                scope.gstAmount = grossAmount - scope.taxableAmount;
            } else {
                scope.gstAmount = scope.taxableAmount * (gP / 100);
            }
        }
        
        // Tax Free Override
        if (taxFree) {
            scope.gstAmount = 0;
            if (mrpRateType === 'INCLUSIVE' && !formulas?.taxAmount) {
                scope.taxableAmount = metalAmount + scope.makingAmount + scope.stoneAmount + pA + oC;
            }
        }

        // 11. TDS Calculation
        scope.tdsAmount = scope.taxableAmount * (tP / 100);

        // 12. Grand Total & Payable
        if (formulas?.totalAmount) {
            scope.grandTotal = evaluateFormula(formulas.totalAmount, scope);
        } else {
            scope.grandTotal = scope.taxableAmount + scope.gstAmount;
        }
        const payableAmount = scope.grandTotal - scope.tdsAmount;

        return {
            netWeight: this.round(nWt, 3),
            pureWeight: this.round(scope.pureWeight, 3),
            gstLessRate: this.round(gstLessRate, 2),
            rate995: this.round(rate995, 2),
            finalRate: this.round(finalRate, 2),
            metalAmount: this.round(metalAmount, 2),
            touchDifference: this.round(touchDifference, 3),
            makingPerGram: this.round(scope.makingPerGram, 2),
            makingAmount: this.round(scope.makingAmount, 2),
            stoneAmount: this.round(scope.stoneAmount, 2),
            platinumWeight: this.round(pWt, 3),
            platinumAmount: this.round(pA, 2),
            otherCharges: this.round(oC, 2),
            taxableAmount: this.round(scope.taxableAmount, 2),
            gstAmount: this.round(scope.gstAmount, 2),
            tdsPercent: this.round(tP, 2),
            tdsAmount: this.round(scope.tdsAmount, 2),
            grandTotal: this.round(scope.grandTotal, 2),
            payableAmount: this.round(payableAmount, 2)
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
            platinumWeight: '0.000',
            platinumAmount: '0.00',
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

export default JewelleryRetailPurchaseCalculationEngine;
