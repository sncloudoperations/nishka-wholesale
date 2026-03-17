const { evaluateFormula } = require('../utils/accountingUtils');
console.log('Test 1 (CASH === CASH):', evaluateFormula('mode === "CASH"', { mode: 'CASH' }));
console.log('Test 2 (CARD === CASH):', evaluateFormula('mode === "CASH"', { mode: 'CARD' }));
console.log('Test 3 (CARD !== CASH):', evaluateFormula('mode !== "CASH"', { mode: 'CARD' }));
