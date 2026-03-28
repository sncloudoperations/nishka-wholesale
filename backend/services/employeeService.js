const prisma = require('../utils/prismaClient');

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
    getGradeLabel
};
