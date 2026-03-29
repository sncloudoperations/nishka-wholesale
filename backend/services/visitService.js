const prisma = require('../utils/prismaClient');

/**
 * Fetches employees for a branch, grouped by grade, with their current status.
 * @param {number} branchId 
 * @returns {Promise<Object>} - Grouped employees
 */
async function getGroupedStaffForAssignment(branchId) {
    const staff = await prisma.user.findMany({
        where: {
            branchId: branchId,
            isActive: true,
            role: { in: ['staff', 'manager', 'admin', 'user'] } // Adjust based on roles that can attend visits
        },
        include: {
            employeeProfile: true,
            crmVisits: {
                where: {
                    status: { in: ['IN_PROGRESS', 'ATTENDING'] }
                }
            }
        },
        orderBy: {
            employeeProfile: {
                grade: 'asc'
            }
        }
    });

    const groups = {};
    for (let i = 1; i <= 8; i++) groups[`Grade ${i}`] = [];

    staff.forEach(s => {
        const grade = s.employeeProfile?.grade || 8;
        const gradeKey = `Grade ${grade}`;
        const activeVisits = s.crmVisits || [];
        
        // Determine status: If assigned to non-completed visit, they are ATTENDING
        const isAttending = activeVisits.length > 0;
        
        groups[gradeKey].push({
            id: s.id,
            name: s.name,
            username: s.username,
            profileImage: s.profileImage,
            grade: grade,
            experienceYears: s.employeeProfile?.experienceYears || 0,
            status: isAttending ? 'ATTENDING' : 'AVAILABLE',
            isBusy: s.isBusy
        });
    });

    return groups;
}

/**
 * Updates employee busy status based on their active visits.
 * @param {number} userId 
 */
async function updateEmployeeBusyStatus(userId) {
    const activeVisits = await prisma.cRMVisit.count({
        where: {
            assignedTo: userId,
            status: { in: ['IN_PROGRESS', 'ATTENDING'] }
        }
    });

    await prisma.user.update({
        where: { id: userId },
        data: { isBusy: activeVisits > 0 }
    });
}

module.exports = {
    getGroupedStaffForAssignment,
    updateEmployeeBusyStatus
};
