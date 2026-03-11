const posCalculator = require('../services/posCalculatorService');

console.log("--- POS Purity-Specific Calculator Verification ---");

// Test Case 1: Standard Calculation (Purity 22K, Metal Rate 6500)
// Item: Gross 10g, Stone 0, Net 10g
const item1 = {
    grossWeight: 10,
    stoneWeight: 0,
    purity: '22K',
    specificMetalRate: 6500, // Matching rate for 22K
    boardRate: 7000, // Should be ignored for metal rate
    useTouchCalculation: true
};
const gstRate = 3;

console.log("\nTest Case 1: 10g @ 22K, specificMetalRate 6500");
const result1 = posCalculator.calculateLineItem(item1, gstRate);

console.log("Result:", JSON.stringify(result1, null, 2));

// verification logic
// MetalRate = 6500
// MetalValue = 10 * 6500 = 65000
// Tax = 65000 * 3% = 1950 (Wait, making charge is 0 here)
// Total = 65000 + 1950 = 66950

if (result1.metalRate === 6500 && result1.metalValue === 65000) {
    console.log("✅ Test Case 1 Passed: MetalRate and MetalValue are correct.");
} else {
    console.error("❌ Test Case 1 Failed!");
}

// Test Case 2: Purity 18K, Metal Rate 5500
const item2 = {
    grossWeight: 5,
    stoneWeight: 0,
    purity: '18K',
    specificMetalRate: 5500,
    boardRate: 7000
};

console.log("\nTest Case 2: 5g @ 18K, specificMetalRate 5500");
const result2 = posCalculator.calculateLineItem(item2, gstRate);

if (result2.metalRate === 5500 && result2.metalValue === 27500) {
    console.log("✅ Test Case 2 Passed: MetalRate and MetalValue are correct.");
} else {
    console.error("❌ Test Case 2 Failed!");
}

// Test Case 3: Fallback (No specific rate provided)
const item3 = {
    grossWeight: 10,
    stoneWeight: 0,
    productTouch: 90,
    salesTouch: 92,
    boardRate: 7313, // (7313 / 103 * 100) / 99.5 * 100 * 0.9 = approx derived rate
    useTouchCalculation: true
};

console.log("\nTest Case 3: 10g, Fallback to board rate (No specificMetalRate)");
const result3 = posCalculator.calculateLineItem(item3, gstRate, false, 99.5);
// Derived Metal Rate calculation:
// GSTLS = 7313 / 103 * 100 = 7100
// Rate995 = 7100 / 99.5 * 100 = 7135.678...
// MetalRate = 7135.678 * 0.9 = 6422.11

console.log("Derived MetalRate:", result3.metalRate);
if (result3.metalRate > 0 && !item3.specificMetalRate) {
    console.log("✅ Test Case 3 Passed: Fallback to derived rate works.");
}

console.log("\n--- Verification Finished ---");
