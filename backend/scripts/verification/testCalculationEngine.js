const JewelleryPurchaseCalculationEngine = require('../utils/jewelleryPurchaseCalculationEngine');

function runTests() {
    console.log('Testing Jewellery Purchase Calculation Engine...');

    const testCases = [
        {
            name: 'Standard 22K Purchase',
            input: {
                netWeight: 10.000,
                baseTouch: 91.6,
                touch: 92.000,
                boardRate: 8000,
                gstPercent: 3,
                stoneAmount: 0
            },
            expected: {
                gstLessRate: '7766.99',
                rate995: '7806.02',
                finalRate: '7150.31',
                metalAmount: '71503.10',
                touchDifference: '0.400',
                makingAmount: '312.24',
                taxableAmount: '71815.34',
                gstAmount: '2154.46',
                grandTotal: '73969.80'
            }
        }
    ];

    testCases.forEach(tc => {
        console.log(`\nTest Case: ${tc.name}`);
        const result = JewelleryPurchaseCalculationEngine.calculateRow(tc.input);

        console.log('Input:', tc.input);
        console.log('Result:', result);

        let allPassed = true;
        for (const key in tc.expected) {
            if (result[key] !== tc.expected[key]) {
                console.error(`  [FAIL] ${key}: Expected ${tc.expected[key]}, got ${result[key]}`);
                allPassed = false;
            } else {
                console.log(`  [PASS] ${key}: ${result[key]}`);
            }
        }

        if (allPassed) {
            console.log('--- ALL PASSED ---');
        } else {
            console.error('--- SOME TESTS FAILED ---');
        }
    });
}

runTests();
