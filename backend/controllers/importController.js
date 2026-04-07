const ExcelImportService = require('../services/excelImportService');
const ImportExecutionService = require('../services/importExecutionService');

/**
 * Import Controller
 * Generic controller to handle Excel template generation, validation, and execution.
 */
const getTemplate = async (req, res) => {
    const { module: moduleName } = req.params;
    try {
        const buffer = ExcelImportService.generateTemplate(moduleName);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=template_${moduleName}.xlsx`);
        res.send(buffer);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

const validateImport = async (req, res) => {
    const { module: moduleName } = req.params;
    const file = req.file;
    const user = req.user;

    if (!file) return res.status(400).json({ error: "No file uploaded." });

    try {
        const rawRows = await ExcelImportService.parseExcel(file.buffer);
        const report = await ExcelImportService.validateData(moduleName, rawRows, user.branchId);
        res.json(report);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const executeImport = async (req, res) => {
    const { module: moduleName } = req.params;
    const { rows } = req.body;
    const user = req.user;

    if (!rows || !Array.isArray(rows)) {
        return res.status(400).json({ error: "Invalid data format. Expected array of valid rows." });
    }

    try {
        const result = await ImportExecutionService.execute(moduleName, rows, user);
        res.status(201).json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getTemplate,
    validateImport,
    executeImport
};
