const prisma = require('../utils/prismaClient');
const path = require('path');
const fs = require('fs');

// Get All Product Models
// Get All Product Models
exports.getAllProductModels = async (req, res) => {
    const { branchId } = req.query;
    const isAdmin = req.user.role === 'admin';
    const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

    try {
        let where = {};

        // Robust branch filtering
        if (effectiveBranchId && effectiveBranchId !== 'all') {
            const effectiveBranchIdInt = parseInt(effectiveBranchId);

            if (effectiveBranchId === 'global' || isNaN(effectiveBranchIdInt)) {
                // Global/No Branch filter
                where = { branchId: null };
            } else {
                // Specific branch filter with fallback to global
                where = {
                    OR: [
                        { branchId: effectiveBranchIdInt },
                        { branchId: null },
                        { allowedBranches: { some: { id: effectiveBranchIdInt } } }
                    ]
                };
            }
        }

        const include = {
            category: true,
            subCategory: true,
            brand: true,
            products: true
        };

        try {
            include.allowedBranches = true;
        } catch (e) { }

        const models = await prisma.productModel.findMany({
            where,
            include,
            orderBy: { createdAt: 'desc' }
        });

        // Aggregate stock data for each model using batched queries
        // 1. Gather all product IDs from all models to batch fetch barcodes
        const allProductIds = models.flatMap(model => model.products.map(p => p.id));

        // 2. Batch fetch all relevant barcodes
        const allBarcodes = await prisma.barcodeMaster.findMany({
            where: {
                productId: { in: allProductIds },
                status: { in: ['Approved', 'STOCK'] }
            },
            select: {
                productId: true,
                barcodeNo: true,
                grossWeight: true,
                netWeight: true,
                branchId: true,
                createdAt: true
            }
        });

        // 3. Batch fetch all unique branches mentioned in barcodes
        const uniqueBranchIds = [...new Set(allBarcodes.map(bc => bc.branchId).filter(Boolean))];
        const branches = await prisma.branch.findMany({
            where: { id: { in: uniqueBranchIds } },
            select: { id: true, name: true }
        });

        const branchMap = Object.fromEntries(branches.map(b => [b.id, b.name]));

        // 4. Map barcodes to their products for quick lookup
        const barcodeMap = {};
        allBarcodes.forEach(bc => {
            if (!barcodeMap[bc.productId]) barcodeMap[bc.productId] = [];
            barcodeMap[bc.productId].push(bc);
        });

        // 5. Aggregate stock data for each model in-memory
        const today = new Date();
        const modelsWithStock = models.map(model => {
            const productIds = model.products.map(p => p.id);
            const modelBarcodes = productIds.flatMap(pid => barcodeMap[pid] || []);

            const branchStockMap = {};
            modelBarcodes.forEach(bc => {
                if (!branchStockMap[bc.branchId]) {
                    branchStockMap[bc.branchId] = {
                        branchId: bc.branchId,
                        branchName: branchMap[bc.branchId] || 'Unknown',
                        quantity: 0,
                        items: []
                    };
                }

                // Calculate Aged Days
                const createdDate = new Date(bc.createdAt);
                const diffTime = Math.abs(today - createdDate);
                const agedDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

                branchStockMap[bc.branchId].quantity += 1;
                branchStockMap[bc.branchId].items.push({
                    barcodeNo: bc.barcodeNo,
                    grossWeight: bc.grossWeight,
                    netWeight: bc.netWeight,
                    agedDays
                });
            });

            return {
                ...model,
                totalQuantity: modelBarcodes.length,
                branchStock: Object.values(branchStockMap)
            };
        });

        res.json(modelsWithStock);
    } catch (error) {
        console.error('Error fetching models with stock:', error);
        res.status(500).json({ error: error.message });
    }
}

// Create Product Model
exports.createProductModel = async (req, res) => {
    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
        return res.status(403).json({ error: 'Only administrators or Head Office can create models' });
    }
    try {
        const {
            name, touchPercent, touchCode, categoryId, subCategoryId, branchId, brandId, designCode,
            minTagWeight, maxTagWeight, size,
            makingChargePercent, makingChargePerGram, makingChargeFixed, mrpRate, isMrpTaxInclusive,
            useTouchCalculation,
            allowedBranchIds // Extract allowedBranchIds
        } = req.body;

        let imageUrl = null;
        let imageUrl2 = null;
        let imageUrl3 = null;

        if (req.files) {
            if (req.files['image'] && req.files['image'][0]) {
                imageUrl = `/uploads/models/${req.files['image'][0].filename}`;
            }
            if (req.files['image2'] && req.files['image2'][0]) {
                imageUrl2 = `/uploads/models/${req.files['image2'][0].filename}`;
            }
            if (req.files['image3'] && req.files['image3'][0]) {
                imageUrl3 = `/uploads/models/${req.files['image3'][0].filename}`;
            }
        }

        // Handle allowedBranchIds
        let allowedBranchesConnect = undefined;
        if (allowedBranchIds) {
            let ids = allowedBranchIds;
            if (typeof ids === 'string') {
                try { ids = JSON.parse(ids); } catch (e) { ids = []; }
            }
            if (Array.isArray(ids) && ids.length > 0) {
                allowedBranchesConnect = { connect: ids.map(id => ({ id: parseInt(id) })) };
            }
        }

        const model = await prisma.productModel.create({
            data: {
                name,
                designCode,
                touchPercent: isNaN(parseFloat(touchPercent)) ? 0 : parseFloat(touchPercent),
                touchCode,
                imageUrl,
                imageUrl2,
                imageUrl3,
                size,
                categoryId: isNaN(parseInt(categoryId)) ? 0 : parseInt(categoryId),
                subCategoryId: (subCategoryId && !isNaN(parseInt(subCategoryId))) ? parseInt(subCategoryId) : null,
                branchId: (branchId && !isNaN(parseInt(branchId))) ? parseInt(branchId) : null,
                brandId: (brandId && !isNaN(parseInt(brandId))) ? parseInt(brandId) : null,
                minTagWeight: isNaN(parseFloat(minTagWeight)) ? 0 : parseFloat(minTagWeight),
                maxTagWeight: isNaN(parseFloat(maxTagWeight)) ? 0 : parseFloat(maxTagWeight),
                makingChargePercent: isNaN(parseFloat(makingChargePercent)) ? 0 : parseFloat(makingChargePercent),
                makingChargePerGram: isNaN(parseFloat(makingChargePerGram)) ? 0 : parseFloat(makingChargePerGram),
                makingChargeFixed: isNaN(parseFloat(makingChargeFixed)) ? 0 : parseFloat(makingChargeFixed),
                mrpRate: isNaN(parseFloat(mrpRate)) ? 0 : parseFloat(mrpRate),
                isMrpTaxInclusive: isMrpTaxInclusive !== undefined ? (isMrpTaxInclusive === 'true' || isMrpTaxInclusive === true) : true,
                useTouchCalculation: useTouchCalculation !== undefined ? (useTouchCalculation === 'true' || useTouchCalculation === true) : true,
                products: (req.body.productIds && Array.isArray(JSON.parse(req.body.productIds || '[]'))) ? {
                    connect: JSON.parse(req.body.productIds || '[]').map(id => ({ id: parseInt(id) }))
                } : undefined,
                allowedBranches: allowedBranchesConnect // Connect allowed branches
            },
            include: {
                category: true,
                products: true
            }
        });

        res.status(201).json(model);
    } catch (error) {
        // ... err handling
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Design Code must be unique.' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Update Product Model
exports.updateProductModel = async (req, res) => {
    const { id } = req.params;
    const {
        name, touchPercent, touchCode, categoryId, subCategoryId, branchId, brandId, isActive, designCode,
        minTagWeight, maxTagWeight, size,
        makingChargePercent, makingChargePerGram, makingChargeFixed, mrpRate, isMrpTaxInclusive,
        useTouchCalculation,
        allowedBranchIds // Extract allowedBranchIds
    } = req.body;

    try {
        const existingModel = await prisma.productModel.findUnique({ where: { id: parseInt(id) } });
        if (!existingModel) return res.status(404).json({ error: 'Model not found' });

        let imageUrl = existingModel.imageUrl;
        let imageUrl2 = existingModel.imageUrl2;
        let imageUrl3 = existingModel.imageUrl3;

        if (req.files) {
            // Handle first image
            if (req.files['image'] && req.files['image'][0]) {
                if (existingModel.imageUrl) {
                    const oldPath = path.join(__dirname, '..', existingModel.imageUrl);
                    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
                }
                imageUrl = `/uploads/models/${req.files['image'][0].filename}`;
            }
            // Handle second image
            if (req.files['image2'] && req.files['image2'][0]) {
                if (existingModel.imageUrl2) {
                    const oldPath = path.join(__dirname, '..', existingModel.imageUrl2);
                    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
                }
                imageUrl2 = `/uploads/models/${req.files['image2'][0].filename}`;
            }
            // Handle third image
            if (req.files['image3'] && req.files['image3'][0]) {
                if (existingModel.imageUrl3) {
                    const oldPath = path.join(__dirname, '..', existingModel.imageUrl3);
                    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
                }
                imageUrl3 = `/uploads/models/${req.files['image3'][0].filename}`;
            }
        }

        // Prepare allowedBranches update
        let allowedBranchesUpdate = undefined;
        if (allowedBranchIds !== undefined) {
            let ids = allowedBranchIds;
            if (typeof ids === 'string' && ids.trim() !== '') {
                try { ids = JSON.parse(ids); } catch (e) { ids = []; }
            } else if (typeof ids === 'string') {
                ids = [];
            }
            if (Array.isArray(ids)) {
                allowedBranchesUpdate = { set: ids.filter(id => id != null && id !== '').map(id => ({ id: parseInt(id) })) };
            }
        }

        const updatedModel = await prisma.productModel.update({
            where: { id: parseInt(id) },
            data: {
                name,
                designCode,
                touchPercent: (touchPercent != null && touchPercent !== '') ? parseFloat(touchPercent) : undefined,
                touchCode,
                imageUrl,
                imageUrl2,
                imageUrl3,
                categoryId: (categoryId != null && categoryId !== '') ? parseInt(categoryId) : undefined,
                subCategoryId: (subCategoryId != null && subCategoryId !== '') ? parseInt(subCategoryId) : (subCategoryId === '' ? null : undefined),
                branchId: (branchId != null && branchId !== '') ? parseInt(branchId) : (branchId === '' ? null : undefined),
                brandId: (brandId != null && brandId !== '') ? parseInt(brandId) : (brandId === '' ? null : undefined),
                isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : undefined,
                minTagWeight: (minTagWeight != null && minTagWeight !== '') ? parseFloat(minTagWeight) : undefined,
                maxTagWeight: (maxTagWeight != null && maxTagWeight !== '') ? parseFloat(maxTagWeight) : undefined,
                size: size !== undefined ? size : undefined,
                makingChargePercent: (makingChargePercent != null && makingChargePercent !== '') ? parseFloat(makingChargePercent) : undefined,
                makingChargePerGram: (makingChargePerGram != null && makingChargePerGram !== '') ? parseFloat(makingChargePerGram) : undefined,
                makingChargeFixed: (makingChargeFixed != null && makingChargeFixed !== '') ? parseFloat(makingChargeFixed) : undefined,
                mrpRate: (mrpRate != null && mrpRate !== '') ? parseFloat(mrpRate) : undefined,
                isMrpTaxInclusive: isMrpTaxInclusive !== undefined ? (isMrpTaxInclusive === 'true' || isMrpTaxInclusive === true) : undefined,
                useTouchCalculation: useTouchCalculation !== undefined ? (useTouchCalculation === 'true' || useTouchCalculation === true) : undefined,
                products: (req.body.productIds != null && req.body.productIds !== '') ? {
                    set: (() => {
                        try {
                            const pIds = typeof req.body.productIds === 'string' ? JSON.parse(req.body.productIds) : req.body.productIds;
                            return Array.isArray(pIds) ? pIds.filter(pid => pid != null && pid !== '').map(pid => ({ id: parseInt(pid) })) : [];
                        } catch (e) { return []; }
                    })()
                } : undefined,
                allowedBranches: allowedBranchesUpdate // Update allowed branches
            },
            include: {
                category: true,
                products: true
            }
        });

        res.json(updatedModel);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Design Code must be unique.' });
        }
        res.status(500).json({ error: error.message });
    }
};

// Delete Product Model
exports.deleteProductModel = async (req, res) => {
    const { id } = req.params;
    try {
        const model = await prisma.productModel.findUnique({ where: { id: parseInt(id) } });
        if (model && model.imageUrl) {
            const imgPath = path.join(__dirname, '..', model.imageUrl);
            if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
        }

        await prisma.productModel.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Model deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
