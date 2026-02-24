const posCalculator = require('../services/posCalculatorService');

console.log("--- POS Calculator Verification ---");

// Test Case 1: Standard Sale
// Item: Gross 10g, Stone 0, Product Touch 90%, Sales Touch 92%
// Rates: Board Rate (99.5) = 7000, Tax = 3%
const item1 = {
    grossWeight: 10,
    stoneWeight: 0,
    productTouch: 90,
    salesTouch: 92,
    boardRate: 7000,
    makingCharge: 0
};
const gstRate = 3;

console.log("\nTest Case 1: 10g @ 90% Touch, Board Rate 7000 (Tax Inc), Tax 3%");
const result1 = posCalculator.calculateLineItem(item1, gstRate);

console.log("Result:", JSON.stringify(result1, null, 2));

// verification logic
// GSTLS = 7000 / 103 * 100 = 6796.116...
// 995Rate (Rate/Unit) = 6796.116 / 99.5 = 68.3026...
// MetalRate = 68.3026 * 90 = 6147.24
// PureWeight = 10 * 90 / 100 = 9.000
// MetalValue = 9.000 * 6147.24 = 55325.16
// MCPR = 92 - 90 = 2
// MCPure = 2 * 10 = 20 ?? No. Formula 6: MCPURE = MCPR * NetWeight.
// Wait. MCPR is Difference in Touch? 2.
// MCPURE = 2 * 10 = 20 (units of pure weight diff?).
// If MCPR is % diff, then 2% of 10g is 0.2g.
// BUT Formula 5 says "MCPR = SalesTouch - ProductTouch". (92 - 90 = 2).
// Formula 6 says "MCPURE = MCPR * NetWeight". (2 * 10 = 20).
// Is MCPR a percentage 0.02? Or flat 2?
// If inputs are 90 and 92 (not 0.90), then 2 is correct.
// Formula 7: "MCPERGRAMVALUE = 995Rate * MCPURE".
// 995Rate was ~68.3.
// MCValue = 68.3 * 20 = 1366.
// This effectively charges for 20 GRAMS of pure gold? For a 10g item?
// THAT SEEMS WRONG.
//
// Analysis of "Formula 6: MCPURE = MCPR * NetWeight":
// If MCPR is touch difference (e.g. 2).
// And NetWeight is grams (10).
// MCPURE = 20.
// Then Value = UnitRate * 20.
// UnitRate is "Rate per 1 Touch".
// So we are charging for "20 Touch-Grams".
// 20 Touch-Grams / 100 = 0.2 Pure Grams.
// But UnitRate IS "Rate per 1 Touch". (Derived as Rate995 / 99.5).
// So UnitRate * 20 = Price of 0.2g of Pure Gold?
//
// Let's check UnitRate * 100.
// UnitRate * 100 = Price of 100 Touch (Pure Gold).
// UnitRate * 20 = Price of 20 Touch.
//
// 2 Touch * 10 Grams = 20 Touch-Grams.
// Yes.
// 20 Touch-Grams is 0.2 Grams of 100% Gold.
// (20 / 100 = 0.2).
//
// Since UnitRate is Rate per 1 Touch.
// UnitRate * 20 IS the price of 0.2g of Pure Gold.
//
// So the formula is CORRECT.
//
// Example:
// Rate for 10g of 92% gold vs 90% gold.
// 92% = 9.2g pure.
// 90% = 9.0g pure.
// Difference = 0.2g pure.
//
// My calc:
// MCPURE = 20 (Touch-Grams).
// Value = UnitRate * 20.
//
// Check: UnitRate * 100 = Price of 1g Pure.
// UnitRate * 20 = Price of 0.2g Pure.
//
// IT MATCHES.
//
// So `MCPURE` in the user formula likely means "Touch-Grams difference", not "Pure Grams".
// BUT the variable name `MCPURE` is slightly misleading if interpreted as grams.
// However, the math holds up.

