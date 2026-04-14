const prisma = require('../utils/prismaClient');

// Get barcodes pending tag weight configuration (only mandatory ones)
exports.getPendingTagWeightBarcodes = async (req, res) => {
    try {
        const { branchId, categoryId, productId, includeOptional, fromDate, toDate } = req.query;
        const isAdmin = req.user.role === 'admin';
        const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

        const where = {
            isTagWeightSet: false,
            status: 'Approved'
        };

        // Date Filter
        if (fromDate || toDate) {
            where.createdAt = {};
            if (fromDate) where.createdAt.gte = new Date(fromDate);
            if (toDate) {
                const end = new Date(toDate);
                end.setHours(23, 59, 59, 999);
                where.createdAt.lte = end;
            }
        }

        // If includeOptional is not 'true', only fetch barcodes for products where tag weight is mandatory
        if (includeOptional !== 'true') {
            where.product = {
                isTagWeightMandatory: true
            };
        }

        // Add Category filter
        if (categoryId) {
            where.product = {
                ...where.product,
                categoryId: parseInt(categoryId)
            };
        }

        // Add Product filter
        if (productId) {
            where.productId = parseInt(productId);
        }

        // Add branch filter if applicable
        if (effectiveBranchId) {
            where.branchId = parseInt(effectiveBranchId);
        }

        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            include: {
                product: {
                    select: {
                        id: true,
                        name: true,
                        barcode: true,
                        minTagWeight: true,
                        maxTagWeight: true,
                        isTagWeightMandatory: true,
                        category: {
                            select: {
                                name: true
                            }
                        }
                    }
                },
                purchase: {
                    select: {
                        invoiceNumber: true,
                        supplier: {
                            select: {
                                name: true
                            }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(barcodes);
    } catch (error) {
        console.error('Error fetching pending tag weight barcodes:', error);
        res.status(500).json({ error: error.message });
    }
};

// Update barcode tag weight
exports.updateBarcodeTagWeight = async (req, res) => {
    try {
        const { id } = req.params;
        const { tagWeight } = req.body;

        // Validate tag weight
        const weight = parseFloat(tagWeight);
        if (isNaN(weight) || weight <= 0) {
            return res.status(400).json({ error: 'Invalid tag weight value' });
        }

        // Fetch barcode with product details
        const barcode = await prisma.barcodeMaster.findUnique({
            where: { id: parseInt(id) },
            include: {
                product: {
                    select: {
                        minTagWeight: true,
                        maxTagWeight: true,
                        isTagWeightMandatory: true
                    }
                }
            }
        });

        if (!barcode) {
            return res.status(404).json({ error: 'Barcode not found' });
        }

        const { totalWeight } = req.body;
        const total = parseFloat(totalWeight);
        const gross = parseFloat(barcode.grossWeight);

        if (isNaN(total) || total < gross) {
            return res.status(400).json({ error: `Total weight must be greater than or equal to gross weight (${gross}g)` });
        }

        // Calculate tag weight
        const weight = parseFloat((total - gross).toFixed(3));

        // Update barcode
        const updatedBarcode = await prisma.barcodeMaster.update({
            where: { id: parseInt(id) },
            data: {
                tagWeight: weight,
                totalWeight: total,
                isTagWeightSet: true
            }
        });

        res.json(updatedBarcode);
    } catch (error) {
        console.error('Error updating barcode tag weight:', error);
        res.status(500).json({ error: error.message });
    }
};

// Get verified barcodes
exports.getVerifiedTagWeightBarcodes = async (req, res) => {
    try {
        const { branchId, categoryId, productId, fromDate, toDate } = req.query;
        const isAdmin = req.user.role === 'admin';
        const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

        const where = {
            isTagWeightSet: true,
            status: 'Approved'
        };

        // Date Filter (for verified list, filtering by updatedAt makes more sense)
        if (fromDate || toDate) {
            where.updatedAt = {};
            if (fromDate) where.updatedAt.gte = new Date(fromDate);
            if (toDate) {
                const end = new Date(toDate);
                end.setHours(23, 59, 59, 999);
                where.updatedAt.lte = end;
            }
        }

        if (categoryId) {
            where.product = {
                categoryId: parseInt(categoryId)
            };
        }

        if (productId) {
            where.productId = parseInt(productId);
        }

        if (effectiveBranchId) {
            where.branchId = parseInt(effectiveBranchId);
        }

        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            include: {
                product: {
                    select: {
                        id: true,
                        name: true,
                        barcode: true,
                        minTagWeight: true,
                        maxTagWeight: true,
                        isTagWeightMandatory: true,
                        category: {
                            select: {
                                name: true
                            }
                        }
                    }
                }
            },
            orderBy: { updatedAt: 'desc' }
        });

        res.json(barcodes);
    } catch (error) {
        console.error('Error fetching verified tag weight barcodes:', error);
        res.status(500).json({ error: error.message });
    }
};

// Reverse barcode tag weight
exports.reverseBarcodeTagWeight = async (req, res) => {
    try {
        const { id } = req.params;

        const updatedBarcode = await prisma.barcodeMaster.update({
            where: { id: parseInt(id) },
            data: {
                tagWeight: 0,
                isTagWeightSet: false
            }
        });

        res.json(updatedBarcode);
    } catch (error) {
        console.error('Error reversing barcode tag weight:', error);
        res.status(500).json({ error: error.message });
    }
};

// Get all barcodes without tag weight (for reports/warnings)
exports.getBarcodesWithoutTagWeight = async (req, res) => {
    try {
        const { branchId, includeOptional } = req.query;
        const isAdmin = req.user.role === 'admin';
        const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

        const where = {
            isTagWeightSet: false,
            status: 'Approved'
        };

        // If includeOptional is false, only show mandatory ones
        if (includeOptional !== 'true') {
            where.product = {
                isTagWeightMandatory: true
            };
        }

        // Add branch filter
        if (effectiveBranchId) {
            where.purchase = {
                branchId: parseInt(effectiveBranchId)
            };
        }

        const barcodes = await prisma.barcodeMaster.findMany({
            where,
            include: {
                product: {
                    select: {
                        name: true,
                        isTagWeightMandatory: true
                    }
                }
            },
            select: {
                id: true,
                barcodeNo: true,
                product: true,
                createdAt: true
            }
        });

        res.json(barcodes);
    } catch (error) {
        console.error('Error fetching barcodes without tag weight:', error);
        res.status(500).json({ error: error.message });
    }
};
