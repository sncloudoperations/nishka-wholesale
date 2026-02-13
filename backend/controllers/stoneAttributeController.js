const prisma = require('../utils/prismaClient');

// Generic helper for getting attributes
const getAttributes = async (model, res) => {
    try {
        const items = await prisma[model].findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(items);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Generic helper for creating attributes
const createAttribute = async (model, req, res) => {
    const { name } = req.body;
    try {
        const existing = await prisma[model].findUnique({ where: { name } });
        if (existing) return res.status(400).json({ error: 'Name already exists' });

        const item = await prisma[model].create({
            data: { name }
        });
        res.status(201).json(item);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Generic helper for deleting attributes
const deleteAttribute = async (model, req, res) => {
    const { id } = req.params;
    try {
        await prisma[model].update({
            where: { id: parseInt(id) },
            data: { isActive: false }
        });
        res.json({ message: 'Deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getTypes = (req, res) => getAttributes('stoneType', res);
exports.createType = (req, res) => createAttribute('stoneType', req, res);
exports.deleteType = (req, res) => deleteAttribute('stoneType', req, res);

exports.getCuts = (req, res) => getAttributes('stoneCut', res);
exports.createCut = (req, res) => createAttribute('stoneCut', req, res);
exports.deleteCut = (req, res) => deleteAttribute('stoneCut', req, res);

exports.getColors = (req, res) => getAttributes('stoneColor', res);
exports.createColor = (req, res) => createAttribute('stoneColor', req, res);
exports.deleteColor = (req, res) => deleteAttribute('stoneColor', req, res);

exports.getClarities = (req, res) => getAttributes('stoneClarity', res);
exports.createClarity = (req, res) => createAttribute('stoneClarity', req, res);
exports.deleteClarity = (req, res) => deleteAttribute('stoneClarity', req, res);
