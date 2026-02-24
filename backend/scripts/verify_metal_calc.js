const Decimal = require('decimal.js');

// Configure Decimal for precision
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

function calculateLineItem(item, globalGstRate, isInterState = false, convRate = 99.5) {
    // Inputs
    const grossWeight = new Decimal(item.grossWeight || 0);
    const stoneWeight = new Decimal(item.stoneWeight || 0);
    const productTouch = new Decimal(item.productTouch || 0);
    const salesTouch = new Decimal(item.salesTouch || 0);
    const boardRate = new Decimal(item.boardRate || 0); // User Input (99.5 Rate Inclusive)
    const gstRate = new Decimal(item.gstRate || globalGstRate || 0);

    // Formula 1: NetWeight = GrossWeight - StoneWeight
    const netWeight = grossWeight.minus(stoneWeight);

    // Constants
    const conv = new Decimal(convRate);

    // Formula 2: GSTLS = BoardRate / 103 * 100
    const gstLs = boardRate.div(103).times(100);

    // Formula 3: 995Rate = GSTLS / (Conv/100)
    const rate995 = gstLs.div(conv).times(100);

    // Formula 4: MetalRate = 995Rate * (ProductTouch / 100)
    const metalRate = rate995.times(productTouch).div(100);

    // Formula 5: MetalValue = MetalRate * NetWeight
    const metalValue = metalRate.times(netWeight);

    return {
        gstLs: gstLs.toDecimalPlaces(2).toNumber(),
        rate995: rate995.toDecimalPlaces(2).toNumber(),
        metalRate: metalRate.toDecimalPlaces(2).toNumber(),
        metalValue: metalValue.toDecimalPlaces(2).toNumber(),
        netWeight: netWeight.toNumber()
    };
}

// Test Case from User
const testItem = {
    grossWeight: 1,
    stoneWeight: 0,
    productTouch: 75,
    boardRate: 11540
};

const result = calculateLineItem(testItem, 3);
console.log("Verification Result for Board Rate 11540, Conv 99.5, Touch 75:");
console.log(JSON.stringify(result, null, 2));

const expectedMetalRate = 8445.14;
if (Math.abs(result.metalRate - expectedMetalRate) < 0.01) {
    console.log("SUCCESS: Metal Rate matches expectation!");
} else {
    console.log(`FAILURE: Metal Rate ${result.metalRate} does not match expected ${expectedMetalRate}`);
}
