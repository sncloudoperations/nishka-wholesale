const prisma = require('./prismaClient');

const toNumber = (value, fallback = 0) => {
    if (value === null || value === undefined || value === '') return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

// Internal helper to find best matching rule based on performance
const findApplicableRule = ({ scheme, categoryId, paidInstallments, elapsedDays }) => {
    if (!scheme || !scheme.agreements) return null;

    // 1. Filter agreements that contain the item's category
    const validAgreements = scheme.agreements.filter(ag => 
        ag.isActive && ag.categories.some(c => c.id === parseInt(categoryId))
    );

    if (validAgreements.length === 0) return null;

    // 2. Find best matching rule across all valid agreements
    let bestRule = null;

    for (const ag of validAgreements) {
        // Sort rules by decreasing installments and days to find the highest threshold reached
        const sortedRules = [...ag.rules].sort((a, b) => {
            if (b.installments !== a.installments) return b.installments - a.installments;
            return b.days - a.days;
        });

        for (const rule of sortedRules) {
            if (paidInstallments >= rule.installments && elapsedDays >= rule.days) {
                // Return immediately if this is the highest threshold (since we sorted desc)
                if (!bestRule || rule.installments > bestRule.installments) {
                    bestRule = rule;
                    break; 
                }
            }
        }
    }

    return bestRule;
};

const getInstallmentCount = (scheme) => {
    return scheme?.durationMonths || 0;
};

const getInstallmentDuration = (scheme) => {
    return {
        value: scheme?.installmentDuration || 1,
        unit: scheme?.installmentDurationUnit || 'MONTHS'
    };
};

const addInstallmentDuration = (date, stepIndex, scheme) => {
    const dueDate = new Date(date);
    const duration = getInstallmentDuration(scheme);
    const amount = duration.value * stepIndex;

    if (duration.unit === 'DAYS') {
        dueDate.setDate(dueDate.getDate() + amount);
    } else {
        dueDate.setMonth(dueDate.getMonth() + amount);
    }

    return dueDate;
};

const getEligibilityStatus = (registration) => {
    const scheme = registration?.scheme;
    const paidInstallments = (registration?.emis || []).filter(e => e.status !== 'CANCELLED').length;
    
    // We can assume eligible for refund of principal anytime, 
    // but bonus eligibility depends on reaching the minimum threshold in ANY agreement rule.
    // If no rules exist, we allow completion after full duration.
    
    const startDate = new Date(registration.startDate);
    const elapsedDays = Math.floor((Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    
    let isEligible = false;
    const missing = [];

    // Check if any rule is met (for any category - broad check for "can close with benefits")
    if (scheme?.agreements) {
        for (const ag of scheme.agreements) {
            if (ag.rules.some(r => paidInstallments >= r.installments && elapsedDays >= r.days)) {
                isEligible = true;
                break;
            }
        }
    }

    if (!isEligible) {
        // Fallback to full duration if no rules or no rules met
        const fullDuration = addInstallmentDuration(startDate, (getInstallmentCount(scheme) || 1) - 1, scheme);
        if (new Date() < fullDuration) {
             missing.push("Minimum installments or duration not reached to qualify for benefits");
        } else if (paidInstallments < getInstallmentCount(scheme)) {
             // If full duration reached but installments missing, 
             // it depends on business logic if they still get bonus.
             // Usually they only get what they paid.
             isEligible = true; 
        } else {
             isEligible = true;
        }
    }

    return { eligible: isEligible || missing.length === 0, paidInstallments, missing };
};

const calculateBonus = ({ registration, categoryId, productMakingPercent, productDiamondAmount, totalGrossValue }) => {
    const scheme = registration?.scheme;
    if (!scheme) return 0;

    const paidInstallments = (registration?.emis || []).filter(e => e.status !== 'CANCELLED').length;
    const startDate = new Date(registration.startDate);
    const elapsedDays = Math.floor((Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const totalPaid = toNumber(registration?.totalPaidAmount);

    const rule = findApplicableRule({ scheme, categoryId, paidInstallments, elapsedDays });

    if (!rule) {
        // Fallback to Scheme Master base bonus if no specific agreement rule found
        if (scheme.bonusType === 'PERCENTAGE') {
            return (totalPaid * toNumber(scheme.bonusValue)) / 100;
        }
        if (scheme.bonusType === 'FIXED') return toNumber(scheme.bonusValue);
        return 0;
    }

    // Rules can define bonus based on MC, VA, Diamond or Fixed
    const bonusValue = toNumber(rule.bonusValue);
    
    switch (rule.bonusType) {
        case 'MC %':
        case 'VA %':
            // Rule: percentage of the making charge
            return (toNumber(productMakingPercent) * bonusValue) / 100;
        case 'Diamond %':
            return (toNumber(productDiamondAmount) * bonusValue) / 100;
        case 'Fixed':
            return bonusValue;
        case 'Total %':
            return (totalPaid * bonusValue) / 100;
        default:
            return 0;
    }
};

module.exports = {
    addInstallmentDuration,
    calculateBonus,
    getEligibilityStatus,
    getInstallmentCount,
    getInstallmentDuration
};
