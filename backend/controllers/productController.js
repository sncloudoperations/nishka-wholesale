const prisma = require('../utils/prismaClient');

// Get All Products
exports.getAllProducts = async (req, res) => {
  const { branchId } = req.query;
  const isAdmin = req.user.role === 'admin';
  const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

  try {
    const where = effectiveBranchId ? {
      OR: [
        { branchId: parseInt(effectiveBranchId) },
        { branchId: null } // Show global products to all branches
      ]
    } : {};

    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
        stocks: effectiveBranchId ? {
          where: { branchId: parseInt(effectiveBranchId) }
        } : true
      },
      orderBy: { createdAt: 'desc' }
    });

    // Map stock to a flat structure for frontend compatibility
    const formattedProducts = products.map(p => ({
      ...p,
      stock: effectiveBranchId ? (p.stocks[0]?.quantity || 0) : p.stocks.reduce((acc, s) => acc + s.quantity, 0)
    }));

    res.json(formattedProducts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Create Product
exports.createProduct = async (req, res) => {
  try {
    const { name, price, taxRate, taxType, taxPercent, hsnCode, warranty, description, barcode, hasBarcode, categoryName, categoryId, minDiscount, maxDiscount, isTaxInclusive, grossWeight, netWeight, stoneWeight, purity, makingCharge, makingChargeType, stoneCharges, huid, baseTouch, unitQuantity, branchId, minTagWeight, maxTagWeight, isTagWeightMandatory } = req.body;

    // Handle Image Upload
    let imageUrl = null;
    if (req.file) {
      imageUrl = '/uploads/' + req.file.filename;
    }

    // Auto-generate barcode if missing and enabled (Check 'true' string because multipart/form-data sends strings)
    if ((hasBarcode === 'true' || hasBarcode === true) && !barcode) {
      barcode = 'BC' + Date.now().toString().slice(-10) + Math.floor(Math.random() * 1000).toString();
    }

    const priceDecimal = parseFloat(price) || 0;
    const taxRateDecimal = parseFloat(taxPercent || taxRate) || 0;

    const product = await prisma.product.create({
      data: {
        name,
        categoryName,
        price: priceDecimal,
        taxType,
        taxRate: taxRateDecimal,
        taxPercent: taxRateDecimal,
        hsnCode,
        warranty: parseInt(warranty) || 0,
        description,
        barcode,
        hasBarcode: (hasBarcode === 'true' || hasBarcode === true) || false,
        minDiscount: minDiscount ? parseFloat(minDiscount) : null,
        maxDiscount: maxDiscount ? parseFloat(maxDiscount) : null,
        isTaxInclusive: (isTaxInclusive === 'true' || isTaxInclusive === true) || false,
        imageUrl: imageUrl,
        categoryId: categoryId ? parseInt(categoryId) : null, // Link to Category model

        // Jewellery Specific Fields
        grossWeight: grossWeight ? parseFloat(grossWeight) : null,
        netWeight: netWeight ? parseFloat(netWeight) : null,
        stoneWeight: stoneWeight ? parseFloat(stoneWeight) : null,
        purity,
        baseTouch: baseTouch ? parseFloat(baseTouch) : 0,
        unitQuantity: parseInt(unitQuantity) || 1,
        makingCharge: makingCharge ? parseFloat(makingCharge) : null,
        makingChargeType,
        stoneCharges: stoneCharges ? parseFloat(stoneCharges) : null,
        minTagWeight: minTagWeight ? parseFloat(minTagWeight) : 0,
        maxTagWeight: maxTagWeight ? parseFloat(maxTagWeight) : 0,
        isTagWeightMandatory: (isTagWeightMandatory === 'true' || isTagWeightMandatory === true) || false,
        huid,
        branchId: branchId ? parseInt(branchId) : null
      }
    });
    res.status(201).json(product);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Barcode already exists' });
    }
    res.status(500).json({ error: error.message });
  }
};

// Update Product
exports.updateProduct = async (req, res) => {
  const { id } = req.params;
  const { name, price, taxRate, taxPercent, taxType, hsnCode, warranty, description, barcode, categoryName, categoryId, minDiscount, maxDiscount, isTaxInclusive, grossWeight, netWeight, stoneWeight, purity, makingCharge, makingChargeType, stoneCharges, huid, baseTouch, unitQuantity, branchId, minTagWeight, maxTagWeight, isTagWeightMandatory } = req.body;

  try {
    const dataToUpdate = {
      name,
      categoryName,
      categoryId: categoryId ? parseInt(categoryId) : null,
      price: parseFloat(price) || 0,
      taxRate: parseFloat(taxRate !== undefined ? taxRate : taxPercent) || 0,
      taxPercent: parseFloat(taxRate !== undefined ? taxRate : taxPercent) || 0,
      taxType,
      hsnCode,
      warranty: parseInt(warranty) || 0,
      description,
      barcode,
      minDiscount: minDiscount ? parseFloat(minDiscount) : null,
      maxDiscount: maxDiscount ? parseFloat(maxDiscount) : null,
      isTaxInclusive: (isTaxInclusive === 'true' || isTaxInclusive === true) || false,

      // Jewellery Specific Fields
      grossWeight: grossWeight ? parseFloat(grossWeight) : null,
      netWeight: netWeight ? parseFloat(netWeight) : null,
      stoneWeight: stoneWeight ? parseFloat(stoneWeight) : null,
      purity,
      baseTouch: baseTouch ? parseFloat(baseTouch) : 0,
      unitQuantity: parseInt(unitQuantity) || 1,
      makingCharge: makingCharge ? parseFloat(makingCharge) : null,
      makingChargeType,
      stoneCharges: stoneCharges ? parseFloat(stoneCharges) : null,
      minTagWeight: minTagWeight ? parseFloat(minTagWeight) : undefined,
      maxTagWeight: maxTagWeight ? parseFloat(maxTagWeight) : undefined,
      isTagWeightMandatory: isTagWeightMandatory !== undefined ? (isTagWeightMandatory === 'true' || isTagWeightMandatory === true) : undefined,
      huid,
      branchId: branchId ? parseInt(branchId) : null
    };

    if (req.file) {
      dataToUpdate.imageUrl = '/uploads/' + req.file.filename;
    }

    const product = await prisma.product.update({
      where: { id: parseInt(id) },
      data: dataToUpdate
    });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete Product
exports.deleteProduct = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.product.delete({ where: { id: parseInt(id) } });
    res.json({ message: 'Product deleted' });
  } catch (error) {
    if (error.code === 'P2003') {
      return res.status(400).json({
        message: 'Cannot delete product because it has associated records (stock, sales, or barcodes).'
      });
    }
    res.status(500).json({ error: error.message });
  }
};

// Get products with pending tag weight
exports.getPendingTagWeightProducts = async (req, res) => {
  try {
    const { branchId } = req.query;
    const isAdmin = req.user.role === 'admin';
    const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

    const where = effectiveBranchId ? {
      OR: [
        { branchId: parseInt(effectiveBranchId) },
        { branchId: null }
      ]
    } : {};

    // Add condition for pending tag weight (minTagWeight or maxTagWeight is 0)
    where.OR = where.OR ? [
      ...where.OR,
      { minTagWeight: 0 },
      { maxTagWeight: 0 }
    ] : [
      { minTagWeight: 0 },
      { maxTagWeight: 0 }
    ];

    const products = await prisma.product.findMany({
      where,
      include: {
        category: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update product tag weight
exports.updateProductTagWeight = async (req, res) => {
  try {
    const { id } = req.params;
    const { minTagWeight, maxTagWeight } = req.body;

    const product = await prisma.product.update({
      where: { id: parseInt(id) },
      data: {
        minTagWeight: parseFloat(minTagWeight),
        maxTagWeight: parseFloat(maxTagWeight)
      }
    });

    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};