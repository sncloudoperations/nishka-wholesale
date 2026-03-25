/**
 * Frontend POS Calculator Utility
 * Mirrors backend logic for preview.
 */
import Decimal from 'decimal.js';
import { evaluateFormula, applyModuleFormulas } from './formulaEvaluator';

// Configure Decimal
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

/**
 * Safely parses a value into a Decimal instance.
 * Handles cases like "." or empty strings which common in live data-binding.
 */
const parseDecimal = (val) => {
    if (val === undefined || val === null || val === '') return new Decimal(0);
    const s = val.toString().trim().replace(/,/g, '');
    if (s === '.' || s === '-' || s === '-.') return new Decimal(0);
    try {
        return new Decimal(s);
    } catch (e) {
        return new Decimal(0);
    }
};

export const calculateLineItem = (item, globalGstRate, isInterState = false, convRate = 99.5) => {
    // Inputs
    const grossWeight = parseDecimal(item.grossWeight);
    const stoneWeight = parseDecimal(item.stoneWeight);
    const productTouch = parseDecimal(item.productTouch);
    const salesTouch = parseDecimal(item.salesTouch);
    const boardRate = parseDecimal(item.boardRate); // User Input (99.5 Rate Inclusive)
    const gstRate = parseDecimal(item.gitRate || item.gstRate || globalGstRate); // Use Item GST or Global

    const stoneCharge = parseDecimal(item.stoneCharge);

    // Platinum Inputs
    const platinumWeight = parseDecimal(item.platinumWeight);
    const platinumRate = parseDecimal(item.platinumRate);
    const platinumValue = platinumWeight.times(platinumRate);

    // Formula 1: NetWeight = GrossWeight - StoneWeight
    const netWeight = grossWeight.minus(stoneWeight);

    // Constants
    const conv = new Decimal(convRate);

    // Formula 2: GSTLS = BoardRate / 103 * 100
    const gstLs = boardRate.div(103).times(100);

    // Formula 3: 995Rate = GSTLS / (Conv/100) -> Equivalent to (GSTLS / Conv) * 100
    const rate995 = gstLs.div(conv).times(100);

    // Formula 4: MetalRate
    let metalRate;
    if (item.specificMetalRate && parseFloat(item.specificMetalRate) > 0) {
        // Direct Metal Rate from Purity Rate Master
        metalRate = parseDecimal(item.specificMetalRate);
    } else {
        // Derived from 995Rate * (ProductTouch / 100)
        metalRate = rate995.times(productTouch).div(100);
    }

    // Formula 5: MetalValue = MetalRate * NetWeight
    const metalValue = metalRate.times(netWeight);

    // Formula 6: Calculate Making Charge Value
    let mcPerGramValue = new Decimal(0);
    let mcPr = new Decimal(0);
    let mcPure = new Decimal(0);

    let currentMetalValue = metalValue;
    let currentFinalAmount = new Decimal(0);

    if (item.mrpRate && parseFloat(item.mrpRate) > 0) {
        // MRP Mode
        const mrp = parseDecimal(item.mrpRate);
        if (item.isMrpTaxInclusive !== false) {
            // MRP is Inclusive of Tax
            // FinalAmount = MRP / (1 + GST/100)
            currentFinalAmount = mrp.div(gstRate.div(100).plus(1));
        } else {
            // MRP is Exclusive of Tax
            currentFinalAmount = mrp;
        }
        // In MRP mode, Making Charge is derived if needed as a residual.
        // It should never be negative. If metalValue + stoneCharge + platinumValue > MRP, we cap MC at 0.
        const residual = currentFinalAmount.minus(metalValue).minus(stoneCharge).minus(platinumValue);
        if (residual.isNegative()) {
            mcPerGramValue = new Decimal(0);
            currentFinalAmount = metalValue.plus(stoneCharge);
        } else {
            mcPerGramValue = residual;
        }
    } else if (item.useTouchCalculation !== false) {
        // Formula 6.1: MCPR = SalesTouch - ProductTouch
        mcPr = salesTouch.minus(productTouch);

        // Formula 6.2: MCPURE = MCPR * NetWeight / 100
        mcPure = mcPr.times(netWeight).div(100);

        // Formula 6.3: MCPERGRAMVALUE = 995Rate * MCPURE
        mcPerGramValue = rate995.times(mcPure);
        currentFinalAmount = metalValue.plus(mcPerGramValue).plus(stoneCharge).plus(platinumValue);
    } else {
        // Manual Making Charge logic
        // Priority: 1. MC per gram, 2. Making %, 3. Fixed price (Only one active at a time)
        if (parseFloat(item.makingChargePerGram || item.makingCharge || 0) > 0) {
            // Case 1: MC per gram
            const mcManual = parseDecimal(item.makingChargePerGram || item.makingCharge);
            mcPerGramValue = mcManual.times(netWeight);
        } else if (item.makingChargePercent && parseFloat(item.makingChargePercent) > 0) {
            // Case 2: Making %
            mcPerGramValue = metalValue.times(item.makingChargePercent).div(100);
        } else if ((item.makingChargeFixed || item.pieceRate) && parseFloat(item.makingChargeFixed || item.pieceRate) > 0) {
            // Case 3: Fixed price
            mcPerGramValue = parseDecimal(item.makingChargeFixed || item.pieceRate);
        } else {
            mcPerGramValue = new Decimal(0);
        }
        currentFinalAmount = metalValue.plus(mcPerGramValue).plus(stoneCharge).plus(platinumValue);
    }

    // Formula 10: FinalAmount (Tax Excl)
    const finalAmount = currentFinalAmount;

    // Formula 11: GSTAmount = FinalAmount * GSTRate / 100
    const gstAmount = finalAmount.times(gstRate).div(100);

    // Formula 12: GrandTotal = FinalAmount + GSTAmount
    const grandTotal = finalAmount.plus(gstAmount);

    // Formula 9: PureWeight = NetWeight * ProductTouch / 100
    const pureWeight = netWeight.times(productTouch).div(100);

    return {
        grossWeight: grossWeight.toNumber(),
        netWeight: netWeight.toNumber(),
        stoneWeight: stoneWeight.toNumber(),
        productTouch: productTouch.toNumber(),
        salesTouch: salesTouch.toNumber(),
        boardRate: boardRate.toNumber(),
        stoneCharge: stoneCharge.toNumber(),

        pureWeight: pureWeight.toDecimalPlaces(3).toNumber(),
        metalRate: metalRate.toDecimalPlaces(2).toNumber(),
        mcPerGramValue: mcPerGramValue.toDecimalPlaces(2).toNumber(),
        finalAmount: finalAmount.toDecimalPlaces(2).toNumber(),
        makingChargeAmount: mcPerGramValue.toDecimalPlaces(2).toNumber(),
        gstAmount: gstAmount.toDecimalPlaces(2).toNumber(),
        grandTotal: grandTotal.toDecimalPlaces(2).toNumber(),

        // Intermediate Steps
        gstLs: gstLs.toDecimalPlaces(2).toNumber(),
        rate995: rate995.toDecimalPlaces(2).toNumber(),
        metalValue: metalValue.toDecimalPlaces(2).toNumber(),
        platinumValue: platinumValue.toDecimalPlaces(2).toNumber(),
        platinumWeight: platinumWeight.toDecimalPlaces(3).toNumber(),
        platinumRate: platinumRate.toDecimalPlaces(2).toNumber(),

        // Making Charge Steps
        mcPr: mcPr.toNumber(),
        mcPure: mcPure.toDecimalPlaces(4).toNumber(),

        // Tax Breakdown
        isInterState: !!isInterState,
        cgstRate: isInterState ? 0 : gstRate.div(2).toNumber(),
        sgstRate: isInterState ? 0 : gstRate.div(2).toNumber(),
        igstRate: isInterState ? gstRate.toNumber() : 0,
        cgstAmount: isInterState ? 0 : gstAmount.div(2).toDecimalPlaces(2).toNumber(),
        sgstAmount: isInterState ? 0 : gstAmount.div(2).toDecimalPlaces(2).toNumber(),
        igstAmount: isInterState ? gstAmount.toDecimalPlaces(2).toNumber() : 0,
        makingPriceSpec: item.modelMakingSpec || (item.mrpRate && parseFloat(item.mrpRate) > 0 ? `₹${item.mrpRate} MRP` :
            (item.useTouchCalculation !== false ? `${Number(item.salesTouch - item.productTouch).toFixed(2)}% Touch` :
                (parseFloat(item.makingChargeFixed) > 0 ? `₹${item.makingChargeFixed} Fixed` :
                    (parseFloat(item.makingChargePercent) > 0 ? `${item.makingChargePercent}% Percent` :
                        `₹${item.makingChargePerGram || item.makingCharge || 0}/g`))))
    };
};

/**
 * Calculates a line item while applying custom formulas from a calculation profile.
 */
export const calculateLineItemWithFormulas = (item, globalGstRate, isInterState = false, convRate = 99.5, moduleFormulas = null) => {
    // 1. Get base calculation
    const baseCalc = calculateLineItem(item, globalGstRate, isInterState, convRate);

    // 2. If no custom formulas, return base
    if (!moduleFormulas || Object.keys(moduleFormulas).length === 0) {
        return baseCalc;
    }

    // 3. Apply custom formulas on top of base calculation
    // We pass the base calculation as globals so formulas can reference standard calculated fields
    return applyModuleFormulas(baseCalc, moduleFormulas, {
        globalGstRate: Number(globalGstRate) || 0,
        convRate: Number(convRate) || 0,
        isInterState: isInterState ? 1 : 0
    });
};
