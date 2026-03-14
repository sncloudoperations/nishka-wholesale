const prisma = require('../utils/prismaClient');

// Get all integrations by branch
exports.getAll = async (req, res) => {
    try {
        const { branchId } = req.query;
        const where = branchId ? { branchId: parseInt(branchId) } : {};
        
        const integrations = await prisma.externalIntegration.findMany({
            where,
            orderBy: { title: 'asc' }
        });
        res.json(integrations);
    } catch (error) {
        console.error('Error fetching integrations:', error);
        res.status(500).json({ message: 'Failed to fetch integrations' });
    }
};

// Get single integration by provider and branch
exports.getByProvider = async (req, res) => {
    try {
        const { provider } = req.params;
        const { branchId } = req.query;
        
        if (!branchId) {
            return res.status(400).json({ message: 'branchId is required' });
        }

        const integration = await prisma.externalIntegration.findUnique({
            where: { 
                provider_branchId: { 
                    provider, 
                    branchId: parseInt(branchId) 
                } 
            }
        });
        if (!integration) {
            return res.status(404).json({ message: 'Integration not found' });
        }
        res.json(integration);
    } catch (error) {
        console.error('Error fetching integration:', error);
        res.status(500).json({ message: 'Failed to fetch integration' });
    }
};

// Update or Create integration
exports.upsert = async (req, res) => {
    try {
        const {
            provider,
            branchId,
            title,
            iconUrl,
            clientId,
            clientSecret,
            terminalCode,
            merchandiseCode,
            isSandbox,
            isActive,
            config
        } = req.body;

        if (!branchId) {
            return res.status(400).json({ message: 'branchId is required' });
        }

        const data = {
            title,
            iconUrl,
            clientId,
            clientSecret,
            terminalCode,
            merchandiseCode,
            isSandbox,
            isActive,
            config: config || {}
        };

        const integration = await prisma.externalIntegration.upsert({
            where: { 
                provider_branchId: { 
                    provider, 
                    branchId: parseInt(branchId) 
                } 
            },
            update: data,
            create: {
                provider,
                branchId: parseInt(branchId),
                ...data
            }
        });

        res.json(integration);
    } catch (error) {
        console.error('Error upserting integration:', error);
        res.status(500).json({ message: 'Failed to save integration settings' });
    }
};

// Handle Icon Upload
exports.uploadIcon = async (req, res) => {
    try {
        const { provider } = req.params;
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const iconUrl = `/uploads/${req.file.filename}`;

        const integration = await prisma.externalIntegration.update({
            where: { provider },
            data: { iconUrl }
        });

        res.json({ message: 'Icon uploaded successfully', iconUrl, integration });
    } catch (error) {
        console.error('Error uploading icon:', error);
        res.status(500).json({ message: 'Failed to upload icon' });
    }
};

// Seed initial integrations if they don't exist for the branch
exports.seedIntegrations = async (req, res) => {
    try {
        const { branchId } = req.query;
        if (!branchId) {
            return res.status(400).json({ message: 'branchId is required for seeding' });
        }

        const initialProviders = [
            { provider: 'rapnet', title: 'RapNet' },
            { provider: 'planetpayment', title: 'PlanetPayment' },
            { provider: 'aml', title: 'Crowe Mak (Cygnus Scan)' },
            { provider: 'tally', title: 'Tally' },
            { provider: 'quickbook', title: 'QuickBook' },
            { provider: 'einvoice', title: 'E-Invoice' },
            { provider: 'certification', title: 'Certification' },
        ];

        for (const p of initialProviders) {
            await prisma.externalIntegration.upsert({
                where: { 
                    provider_branchId: { 
                        provider: p.provider, 
                        branchId: parseInt(branchId) 
                    } 
                },
                update: { title: p.title },
                create: {
                    provider: p.provider,
                    branchId: parseInt(branchId),
                    title: p.title,
                }
            });
        }

        const all = await prisma.externalIntegration.findMany({
            where: { branchId: parseInt(branchId) }
        });
        res.json({ message: 'Integrations seeded', data: all });
    } catch (error) {
        console.error('Error seeding integrations:', error);
        res.status(500).json({ message: 'Failed to seed integrations' });
    }
};
// Remove integration
exports.remove = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.externalIntegration.delete({
            where: { id: parseInt(id) }
        });
        res.json({ message: 'Integration removed successfully' });
    } catch (error) {
        console.error('Error removing integration:', error);
        res.status(500).json({ message: 'Failed to remove integration' });
    }
};
