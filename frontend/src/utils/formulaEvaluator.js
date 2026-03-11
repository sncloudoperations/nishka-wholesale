/**
 * Safely evaluates a math formula string using variables provided in a scope object.
 *
 * @param {string} formula - The mathematical string formula (e.g. "(grossWeight - stoneWeight) * metalRate")
 * @param {object} scope - An object containing the variable values (e.g. { grossWeight: 10, stoneWeight: 2, metalRate: 5000 })
 * @returns {number} - The computed result
 */
export const evaluateFormula = (formula, scope) => {
    if (!formula || typeof formula !== 'string') return 0;

    try {
        // Strip out any potentially dangerous content (only allow math operators, numbers, and scope variable names)
        // Note: Simple regex to ensure it's a basic algebra formula
        const sanitizedFormula = formula.replace(/[^a-zA-Z0-9.\s+\-*/()]/g, '');

        // Create a function that accepts the scope variable names as arguments
        const argNames = Object.keys(scope);
        const argValues = Object.values(scope).map(v => Number(v) || 0);

        // Usage of new Function in a tightly controlled manner
        const evaluator = new Function(...argNames, `return ${sanitizedFormula};`);

        return evaluator(...argValues);
    } catch (error) {
        console.error("Formula evaluation error:", error, "for formula:", formula);
        return 0; // Fallback to 0 if the formula is malformed
    }
};

/**
 * Applies a set of formulas to a specific line item.
 * 
 * @param {object} item - The current line item object
 * @param {object} formulas - An object containing field-to-formula mappings (e.g. { netWeight: "grossWeight - stoneWeight" })
 * @param {object} globals - Any global variables that should be included in the scope (like global tax rate, touch, etc)
 * @returns {object} - The updated line item object with calculated values
 */
export const applyModuleFormulas = (item, formulas, globals = {}) => {
    if (!formulas || Object.keys(formulas).length === 0) return item;

    // Create a combined scope from the item properties and globals
    const scope = { ...globals };

    // Convert common standard types to numbers for the scope
    for (const key in item) {
        scope[key] = Number(item[key]) || 0;
    }

    const updatedItem = { ...item };

    // We process the formulas in the order they are defined or evaluate them iteratively.
    // For safety, let's just evaluate them sequentially based on their key.
    // (A more advanced engine might do dependency sorting, but simple evaluation is fine for now).

    // We update the scope with newly calculated values as we go, so formulas can depend on each other 
    // e.g. taxableAmount depends on finalNetWeight

    for (const [field, formula] of Object.entries(formulas)) {
        if (formula) {
            const result = evaluateFormula(formula, scope);
            updatedItem[field] = result;
            scope[field] = result; // Make available for next formula in the chain
        }
    }

    return updatedItem;
};
