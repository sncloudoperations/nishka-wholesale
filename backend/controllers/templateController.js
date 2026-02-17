const prisma = require('../utils/prismaClient');

// Save Template
exports.saveTemplate = async (req, res) => {
    try {
        const { name, data, previewUrl } = req.body;

        if (!name || !data) {
            return res.status(400).json({ error: 'Name and data are required' });
        }

        const template = await prisma.posterTemplate.create({
            data: {
                name,
                data, // JSON stored directly
                previewUrl
            }
        });

        res.json(template);
    } catch (error) {
        console.error('Error saving template:', error);
        res.status(500).json({ error: 'Failed to save template' });
    }
};

// Get All Templates
exports.getTemplates = async (req, res) => {
    try {
        const templates = await prisma.posterTemplate.findMany({
            orderBy: { createdAt: 'desc' }
        });
        res.json(templates);
    } catch (error) {
        console.error('Error fetching templates:', error);
        res.status(500).json({ error: 'Failed to fetch templates' });
    }
};

// Delete Template
exports.deleteTemplate = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.posterTemplate.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Template deleted successfully' });
    } catch (error) {
        console.error('Error deleting template:', error);
        res.status(500).json({ error: 'Failed to delete template' });
    }
};
