const Decimal = require('decimal.js');
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

function calculateLineItem(item, globalGstRate, isInterState = false, convRate = 99.5) {
    const grossWeight = new Decimal(item.grossWeight || 0);
    const stoneWeight = new Decimal(item.stoneWeight || 0);
    const productTouch = new Decimal(item.productTouch || 0);
    const salesTouch = new Decimal(item.salesTouch || 0);
    const boardRate = new Decimal(item.boardRate || 0);
    const gstRate = new Decimal(globalGstRate || 0);

    const netWeight = grossWeight.minus(stoneWeight);
    const conv = new Decimal(convRate);
    const gstLs = boardRate.div(103).times(100);
    const rate995 = gstLs.div(conv).times(100);
    const metalRate = rate995.times(productTouch).div(100);
    const metalValue = metalRate.times(netWeight);

    const mcPr = salesTouch.minus(productTouch);
    const mcPure = mcPr.times(netWeight).div(100);
    const mcPerGramValue = rate995.times(mcPure);

    return {
        mcPr: mcPr.toNumber(),
        mcPure: mcPure.toDecimalPlaces(4).toNumber(),
        mcPerGramValue: mcPerGramValue.toDecimalPlaces(2).toNumber(),
        rate995: rate995.toDecimalPlaces(2).toNumber()
    };
}

const testItem = {
    grossWeight: 4.06,
    stoneWeight: 0,
    productTouch: 74.98,
    salesTouch: 98.5,
    boardRate: 11540
};

const res = calculateLineItem(testItem, 3);
console.log(JSON.stringify(res, null, 2));
