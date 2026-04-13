
/**
 * Utility to check if a user has access to a module or specific item within a module.
 * Designed to handle both the old (Array) and new (Object) permission structures.
 * 
 * @param {Array|Object} allowedModules - The permissions object or array from the User model.
 * @param {string} moduleTitle - e.g., 'ACCOUNTING', 'SALES'
 * @param {string} itemName - e.g., 'Journal Entry', 'Retail POS' (optional)
 * @returns {boolean}
 */
export const hasAccess = (allowedModules, moduleTitle, itemName = null) => {
  if (!allowedModules) return false;

  // Role-based shortcuts (usually handled in components, but good as a fallback)
  // if (userRole === 'admin') return true;

  // Handle old array format: ["ACCOUNTING", "HRMS:Departments"]
  if (Array.isArray(allowedModules)) {
    if (!itemName) {
        // Check if ANY permission starts with the moduleTitle or is the moduleTitle itself
        return allowedModules.includes(moduleTitle) || 
               allowedModules.some(p => p.startsWith(`${moduleTitle}:`));
    }
    return allowedModules.includes(moduleTitle) || allowedModules.includes(`${moduleTitle}:${itemName}`);
  }

  // Handle new object format:
  // {
  //   moduleAccess: { "ACCOUNTING": "FULL", "CRM": "CUSTOM" },
  //   customPermissions: ["CRM:Leads"]
  // }
  const { moduleAccess, customPermissions } = allowedModules;
  if (!moduleAccess) return false;

  const accessType = moduleAccess[moduleTitle] || 'NONE';

  if (accessType === 'FULL') return true;
  if (accessType === 'NONE') return false;

  // CUSTOM access
  if (!itemName) {
      // If we are checking for the module itself in CUSTOM mode,
      // it's accessible if there are ANY custom permissions for this module
      return customPermissions?.some(p => p.startsWith(`${moduleTitle}:`));
  }
  
  return customPermissions?.includes(`${moduleTitle}:${itemName}`);
};
