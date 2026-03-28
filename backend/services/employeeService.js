const prisma = require('../utils/prismaClient');

/**
 * Calculates employee grade based on experience years.
 * @param {number} exp - Years of experience
 * @returns {number} - Grade (1 to 8)
 */
function calculateGrade(exp) {
    if (exp >= 10) return 1;
    if (exp >= 8) return 2;
    if (exp >= 6) return 3;
    if (exp >= 4) return 4;
    if (exp >= 3) return 5;
    if (exp >= 2) return 6;
    if (exp >= 1) return 7;
    return 8;
}

/**
 * Gets grade label/title.
 * @param {number} grade 
 * @returns {string}
 */
function getGradeLabel(grade) {
    if (grade === 1) return 'Senior (Highly Experienced)';
    if (grade === 8) return 'Fresher';
    return `Grade ${grade}`;
}

module.exports = {
    calculateGrade,
    getGradeLabel
};
