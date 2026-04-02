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
        touchwise = false,
        conversionFactor = 99.5,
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
            tdsPercent: tP,
            touchwise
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
        let rate995;
        if (touchwise === true) {
            const conv = parseFloat(conversionFactor);
            if (!conv || conv === 0) {
                rate995 = 0;
            } else {
                rate995 = (bR / conv) * 100;
                console.log("rate:", bR);
                console.log("conv:", conv);
                console.log("995:", rate995);
            }
        } else {
            const defaultConv = 0.995;
            rate995 = gstLessRate / defaultConv;
        }

        // 4. Final Metal Rate (Enforced same as 995 if touchwise is true)
        let finalRate;
        if (touchwise === false) {
            // Case 2: touchwise = FALSE -> finalRate = boardRate (or Rate entered)
            finalRate = bR;
        } else {
            // Case 1: touchwise = TRUE -> finalRate = rate995 (MANDATORY FIX)
            finalRate = rate995;
        }

        // 5. Metal Amount
        const metalAmount = touchwise ? (finalRate * nWt) : (scope.pureWeight * finalRate);

        // 6. Touch Difference
        const touchDifference = Math.max(0, t - bT);

        // 7. Making Amount Calculation (Margin/Making)
        if (formulas?.makingCharge) {
            scope.makingPerGram = evaluateFormula(formulas.makingCharge, scope);
            scope.makingAmount = scope.makingPerGram * nWt;
        } else {
            // Custom Making Logic
             let calculatedMakingAmount = 0;
             let makingPerGram = 0;
     
             if (parseFloat(makingPercentage) > 0) {
                 // Case 1: If makingPercentage is provided
                 calculatedMakingAmount = metalAmount * (parseFloat(makingPercentage) / 100);
                 makingPerGram = nWt > 0 ? calculatedMakingAmount / nWt : 0;
             } else if (parseFloat(makingGram) > 0) {
                 // Case 2: If makingGram is provided
                 makingPerGram = parseFloat(makingGram);
                 calculatedMakingAmount = nWt * makingPerGram;
             } else if (parseFloat(pieceRate) > 0) {
                 // Case 3: If pieceRate is provided
                 calculatedMakingAmount = parseFloat(pieceRate);
                 makingPerGram = nWt > 0 ? calculatedMakingAmount / nWt : 0;
             } else {
                 // Case 4: Default (existing touch diff logic ONLY IF touchwise is true, otherwise 0)
                 if (touchwise !== false) {
                    makingPerGram = rate995 * (touchDifference / 100);
                    calculatedMakingAmount = makingPerGram * nWt;
                 } else {
                    calculatedMakingAmount = 0;
                    makingPerGram = 0;
                 }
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
            scope.gstAmount = scope.taxableAmount * (gP / 100);
        }
        
        // Tax Free Override
        if (taxFree) {
            scope.gstAmount = 0;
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
        
        // New calculation fields
        const itemPureWeight = nWt * (bT / 100);
        const pureDifference = scope.pureWeight - itemPureWeight;
        const metalValue = touchwise ? metalAmount : (scope.pureWeight * finalRate); 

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
            itemPureWeight: this.round(itemPureWeight, 3),
            pureDifference: this.round(pureDifference, 3),
            metalValue: this.round(metalValue, 2),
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
            itemPureWeight: '0.000',
            pureDifference: '0.000',
            metalValue: '0.00',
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

