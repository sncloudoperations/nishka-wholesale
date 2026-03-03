/**
 * POS Calculator Service
 * Implements exact bullion wholesale formulas.
 * 
 * Precision: 
 * Weights -> 3 decimal places
 * Amounts -> 2 decimal places
 */

const Decimal = require('decimal.js');

// Configure Decimal for precision
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

const PosCalculatorService = {

    /**
     * Calculate a single line item.
     * 
     * @param {Object} item - Input item details
     * @param {number|string} item.grossWeight
     * @param {number|string} item.stoneWeight
     * @param {number|string} item.productTouch
     * @param {number|string} item.salesTouch
     * @param {number|string} item.boardRate - The 99.5 Rate (Inclusive of Tax)
     * @param {number|string} item.makingCharge
     * @param {number|string} globalGstRate - The Tax Percentage (e.g. 3)
     * @returns {Object} Calculated fields
     */
    calculateLineItem: (item, globalGstRate, isInterState = false, convRate = 99.5) => {
        // Inputs
        const grossWeight = new Decimal(item.grossWeight || 0);
        const stoneWeight = new Decimal(item.stoneWeight || 0);
        const productTouch = new Decimal(item.productTouch || 0);
        const salesTouch = new Decimal(item.salesTouch || 0);
        const boardRate = new Decimal(item.boardRate || 0); // User Input (99.5 Rate Inclusive)
        const gstRate = new Decimal(item.gitRate || item.gstRate || globalGstRate || 0);
        const stoneCharge = new Decimal(item.stoneCharge || 0);

        // Formula 1: NetWeight = GrossWeight - StoneWeight
        const netWeight = grossWeight.minus(stoneWeight);

        // Constants
        const conv = new Decimal(convRate);

        // Formula 2: GSTLS = BoardRate / 103 * 100
        // (Tax Excluded 99.5 Rate derived from Board Rate)
        const gstLs = boardRate.div(103).times(100);

        // Formula 3: 995Rate = GSTLS / (Conv/100) -> Equivalent to (GSTLS / Conv) * 100
        const rate995 = gstLs.div(conv).times(100);

        // Formula 4: MetalRate = 995Rate * (ProductTouch / 100)
        const metalRate = rate995.times(productTouch).div(100);

        // Formula 5: MetalValue = MetalRate * NetWeight
        const metalValue = metalRate.times(netWeight);

        // Formula 6: MCPR = SalesTouch - ProductTouch
        const mcPr = salesTouch.minus(productTouch);

        // Formula 7: MCPURE = MCPR * NetWeight / 100
        const mcPure = mcPr.times(netWeight).div(100);

        // Formula 8: MCPERGRAMVALUE = 995Rate * MCPURE
        const mcPerGramValue = rate995.times(mcPure);

        // Formula 9: PureWeight = NetWeight * ProductTouch / 100
        const pureWeight = netWeight.times(productTouch).div(100);

        // Formula 10: FinalAmount = MetalValue + MCPERGRAMVALUE + StoneCharge
        const finalAmount = metalValue.plus(mcPerGramValue).plus(stoneCharge);

        // Formula 11: GSTAmount = FinalAmount * GSTRate / 100
        const gstAmount = finalAmount.times(gstRate).div(100);

        // Formula 12: GrandTotal = FinalAmount + GSTAmount
        const grandTotal = finalAmount.plus(gstAmount);

        // Formatting
        return {
            grossWeight: grossWeight.toNumber(),
            netWeight: netWeight.toNumber(),
            stoneWeight: stoneWeight.toNumber(),
            productTouch: productTouch.toNumber(),
            salesTouch: salesTouch.toNumber(),
            pureWeight: pureWeight.toDecimalPlaces(3).toNumber(),
            metalRate: metalRate.toDecimalPlaces(2).toNumber(),
            mcPerGramValue: mcPerGramValue.toDecimalPlaces(2).toNumber(),
            finalAmount: finalAmount.toDecimalPlaces(2).toNumber(),
            gstAmount: gstAmount.toDecimalPlaces(2).toNumber(),
            grandTotal: grandTotal.toDecimalPlaces(2).toNumber(),
            stoneCharge: stoneCharge.toDecimalPlaces(2).toNumber(),

            // Intermediate Steps
            gstLs: gstLs.toDecimalPlaces(2).toNumber(),
            rate995: rate995.toDecimalPlaces(2).toNumber(),
            metalValue: metalValue.toDecimalPlaces(2).toNumber(),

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
        };
    }
};

module.exports = PosCalculatorService;
