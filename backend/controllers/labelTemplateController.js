const prisma = require('../utils/prismaClient');

// Get all templates
exports.getAllTemplates = async (req, res) => {
    try {
        const templates = await prisma.labelTemplate.findMany({
            include: { elements: true },
            orderBy: { updatedAt: 'desc' }
        });
        res.json(templates);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get single template
exports.getTemplateById = async (req, res) => {
    const { id } = req.params;
    try {
        const template = await prisma.labelTemplate.findUnique({
            where: { id: parseInt(id) },
            include: { elements: true }
        });
        if (!template) return res.status(404).json({ error: 'Template not found' });
        res.json(template);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create template
exports.createTemplate = async (req, res) => {
    const { name, widthMm, heightMm, gapMm, printerDpi, elements, zplCode } = req.body;
    try {
        const result = await prisma.$transaction(async (tx) => {
            const template = await tx.labelTemplate.create({
                data: {
                    name,
                    widthMm: parseFloat(widthMm),
                    heightMm: parseFloat(heightMm),
                    gapMm: parseFloat(gapMm || 2),
                    printerDpi: parseInt(printerDpi || 203),
                    zplCode: zplCode || null
                }
            });

            if (elements && elements.length > 0) {
                await tx.labelElement.createMany({
                    data: elements.map(el => ({
                        templateId: template.id,
                        type: el.type,
                        fieldName: el.fieldName,
                        staticText: el.staticText,
                        xPosition: parseFloat(el.xPosition),
                        yPosition: parseFloat(el.yPosition),
                        width: el.width ? parseFloat(el.width) : null,
                        height: el.height ? parseFloat(el.height) : null,
                        fontSize: parseInt(el.fontSize || 12),
                        isBold: !!el.isBold,
                        fontFamily: el.fontFamily,
                        barcodeType: el.barcodeType,
                        rotation: parseInt(el.rotation || 0)
                    }))
                });
            }
            return template;
        });

        // Fetch full object to return
        const fullTemplate = await prisma.labelTemplate.findUnique({
            where: { id: result.id },
            include: { elements: true }
        });

        res.status(201).json(fullTemplate);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Update template
exports.updateTemplate = async (req, res) => {
    const { id } = req.params;
    const { name, widthMm, heightMm, gapMm, printerDpi, elements, zplCode } = req.body;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // Update master
            await tx.labelTemplate.update({
                where: { id: parseInt(id) },
                data: {
                    name,
                    widthMm: parseFloat(widthMm),
                    heightMm: parseFloat(heightMm),
                    gapMm: parseFloat(gapMm),
                    printerDpi: parseInt(printerDpi),
                    zplCode: zplCode || null
                }
            });

            // Replace elements (Delete all, then create new)
            await tx.labelElement.deleteMany({ where: { templateId: parseInt(id) } });

            if (elements && elements.length > 0) {
                await tx.labelElement.createMany({
                    data: elements.map(el => ({
                        templateId: parseInt(id),
                        type: el.type,
                        fieldName: el.fieldName,
                        staticText: el.staticText,
                        xPosition: parseFloat(el.xPosition),
                        yPosition: parseFloat(el.yPosition),
                        width: el.width ? parseFloat(el.width) : null,
                        height: el.height ? parseFloat(el.height) : null,
                        fontSize: parseInt(el.fontSize || 12),
                        isBold: !!el.isBold,
                        fontFamily: el.fontFamily,
                        barcodeType: el.barcodeType,
                        rotation: parseInt(el.rotation || 0)
                    }))
                });
            }
        });

        const fullTemplate = await prisma.labelTemplate.findUnique({
            where: { id: parseInt(id) },
            include: { elements: true }
        });
        res.json(fullTemplate);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Delete template
exports.deleteTemplate = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.labelTemplate.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Template deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Generate ZPL (Preview)
exports.previewZPL = async (req, res) => {
    const { id } = req.params;
    // Mock data for preview
    const sampleData = {
        productName: "Gold Ring 22K",
        barcode: "G12345678",
        grossWeight: "10.500",
        netWeight: "10.000",
        stoneWeight: "0.500",
        purity: "916",
        huid: "XY1234",
        touch: "91.60",
        touchCode: "#091600",
        price: "55000.00",
        purchaseCost: "48000.00",
        makingCharge: "1500.00",
        stoneCharges: "500.00",
        category: "Rings",
        supplier: "ABC Jewellers"
    };

    try {
        const template = await prisma.labelTemplate.findUnique({
            where: { id: parseInt(id) },
            include: { elements: true }
        });

        if (!template) return res.status(404).json({ error: 'Template not found' });

        let zpl;
        if (template.zplCode) {
            zpl = template.zplCode;
        } else {
            zpl = generateZPLFromTemplate(template, sampleData);
        }
        res.json({ zpl });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Helper: ZPL Generator logic
// Generate Custom ZPL (Preview without saving)
exports.previewCustomZPL = async (req, res) => {
    const { widthMm, heightMm, gapMm, printerDpi, elements, zplCode } = req.body;

    // Mock data for preview
    const sampleData = {
        productName: "Gold Ring 22K",
        barcode: "G12345678",
        grossWeight: "10.500",
        netWeight: "10.000",
        stoneWeight: "0.500",
        purity: "916",
        huid: "XY1234",
        touch: "91.60",
        touchCode: "#091600",
        price: "55000.00",
        purchaseCost: "48000.00",
        makingCharge: "1500.00",
        stoneCharges: "500.00",
        category: "Rings",
        supplier: "ABC Jewellers"
    };

    try {
        let zpl;
        if (zplCode && zplCode.trim().length > 0) {
            zpl = zplCode;
        } else {
            const templateMock = {
                widthMm: parseFloat(widthMm),
                heightMm: parseFloat(heightMm),
                printerDpi: parseInt(printerDpi),
                elements: elements.map(el => ({
                    ...el,
                    xPosition: parseFloat(el.xPosition),
                    yPosition: parseFloat(el.yPosition),
                    width: el.width ? parseFloat(el.width) : null,
                    height: el.height ? parseFloat(el.height) : null,
                    fontSize: parseInt(el.fontSize || 12),
                    isBold: !!el.isBold,
                    rotation: parseInt(el.rotation || 0)
                }))
            };
            zpl = generateZPLFromTemplate(templateMock, sampleData);
        }

        res.json({ zpl });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};


// Generate Batch ZPL (for multiple items)
exports.previewBatchZPL = async (req, res) => {
    const { templateId, batchData } = req.body;

    try {
        // Optimization: Fetch all needed templates in one go
        const neededTemplateIds = new Set();
        if (templateId) neededTemplateIds.add(parseInt(templateId));
        batchData.forEach(item => {
            if (item.templateId) neededTemplateIds.add(parseInt(item.templateId));
        });

        const templates = await prisma.labelTemplate.findMany({
            where: { id: { in: Array.from(neededTemplateIds) } },
            include: { elements: true }
        });

        const templateMap = {};
        templates.forEach(t => templateMap[t.id] = t);

        const defaultTemplate = templateId ? templateMap[parseInt(templateId)] : null;

        let fullZpl = '';

        for (const item of batchData) {
            const itemTemplateId = item.templateId ? parseInt(item.templateId) : (defaultTemplate ? defaultTemplate.id : null);
            const template = templateMap[itemTemplateId];

            if (template) {
                if (template.zplCode) {
                    fullZpl += template.zplCode + '\n';
                } else {
                    fullZpl += generateZPLFromTemplate(template, item) + '\n';
                }
            }
        }

        res.json({ zpl: fullZpl });
    } catch (error) {
        console.error('Error generating batch ZPL:', error);
        res.status(500).json({ error: error.message });
    }
};

// Helper: ZPL Generator logic
function generateZPLFromTemplate(template, data) {
    const is300Dpi = template.printerDpi === 300;
    const factor = is300Dpi ? 11.8 : 8; // Dots per mm approx (203dpi = 8dots/mm)

    let zpl = `^XA\n^PW${Math.round(template.widthMm * factor)}\n^LL${Math.round(template.heightMm * factor)}\n`;

    // Set encoding to UTF-8
    zpl += `^CI28\n`;

    template.elements.forEach(el => {
        let content = el.staticText || '';
        if (el.fieldName && data[el.fieldName]) {
            content = data[el.fieldName];
        }

        const x = Math.round(el.xPosition * factor);
        const y = Math.round(el.yPosition * factor);

        // Rotation: 0=N, 90=R, 180=I, 270=B
        let orient = 'N';
        if (el.rotation === 90) orient = 'R';
        if (el.rotation === 180) orient = 'I';
        if (el.rotation === 270) orient = 'B';

        if (el.type === 'TEXT') {
            const font = el.fontFamily || '0'; // Zebra font 0 is scalable
            // If scalable font 0, height/width are font size
            // Typically font size in pts ~ dots? 
            // Let's assume fontSize stored is in points. 1pt = 1.33 dots at 203dpi?
            // Simplified: Use fontSize as height in dots directly or scaled.
            const h = Math.round(el.fontSize * (is300Dpi ? 4 : 3)); // Approximate scaling
            const w = Math.round(h * 0.8);

            zpl += `^FO${x},${y}^A${font}${orient},${h},${w}^FD${content}^FS\n`;
        } else if (el.type === 'BARCODE') {
            const h = Math.round((el.height || 10) * factor); // Height in dots
            const moduleWidth = 2; // Thin bar width

            if (el.barcodeType === 'CODE128' || !el.barcodeType) {
                zpl += `^FO${x},${y}^BC${orient},${h},Y,N,N^FD${content}^FS\n`;
            } else if (el.barcodeType === 'QR') {
                zpl += `^FO${x},${y}^BQ${orient},2,${Math.round(el.height || 4)}^FDQA,${content}^FS\n`;
            } else if (el.barcodeType === 'DATAMATRIX') {
                zpl += `^FO${x},${y}^BX${orient},${Math.round(el.height || 4)},200^FD${content}^FS\n`;
            }
        } else if (el.type === 'LINE') {
            const w = Math.round(el.width * factor);
            const h = Math.round(el.height * factor); // Thickness
            zpl += `^FO${x},${y}^GB${w},${h},${h}^FS\n`;
        } else if (el.type === 'RECTANGLE') {
            const w = Math.round(el.width * factor);
            const h = Math.round(el.height * factor);
            const thickness = 2;
            zpl += `^FO${x},${y}^GB${w},${h},${thickness}^FS\n`;
        }
    });

    zpl += `^XZ`;
    return zpl;
}
