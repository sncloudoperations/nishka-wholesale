const prisma = require('../utils/prismaClient');

// Get weighing scale settings for a specific branch
exports.getSettings = async (req, res) => {
    const { branchId } = req.params;
    console.log(`[DEBUG] WeighingScaleSetting: Fetching for branchId ${branchId}`);

    if (!branchId || isNaN(parseInt(branchId))) {
        return res.status(400).json({ error: "Invalid branch ID" });
    }

    try {
        console.log(`[DEBUG] WeighingScaleSetting: Running findUnique for branchId ${branchId}`);
        let settings = await prisma.weighingScaleSetting.findUnique({
            where: { branchId: parseInt(branchId) }
        });
        console.log(`[DEBUG] WeighingScaleSetting: Found settings:`, settings ? 'YES' : 'NO');

        // Create default settings if not found
        if (!settings) {
            settings = await prisma.weighingScaleSetting.create({
                data: { branchId: parseInt(branchId) }
            });
        }

        res.json(settings);
    } catch (error) {
        console.error('Error fetching weighing scale settings:', error);
        res.status(500).json({ error: error.message });
    }
};

// Update or create weighing scale settings for a branch
exports.updateSettings = async (req, res) => {
    const { branchId } = req.params;
    const updateData = req.body;

    if (!branchId || isNaN(parseInt(branchId))) {
        return res.status(400).json({ error: "Invalid branch ID" });
    }

    // Remove read-only fields
    delete updateData.id;
    delete updateData.branchId;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    // Sanitize numeric fields
    if (updateData.baudRate) updateData.baudRate = parseInt(updateData.baudRate);
    if (updateData.dataBits) updateData.dataBits = parseInt(updateData.dataBits);
    if (updateData.stopBits) updateData.stopBits = parseInt(updateData.stopBits);
    if (updateData.decimalPlaces !== undefined) updateData.decimalPlaces = parseInt(updateData.decimalPlaces);
    if (updateData.stabilityDelay !== undefined) updateData.stabilityDelay = parseInt(updateData.stabilityDelay);

    try {
        const settings = await prisma.weighingScaleSetting.upsert({
            where: { branchId: parseInt(branchId) },
            update: updateData,
            create: {
                ...updateData,
                branchId: parseInt(branchId)
            }
        });
        res.json(settings);
    } catch (error) {
        console.error('Error updating weighing scale settings:', error);
        res.status(500).json({ error: error.message });
    }
};
