const XLSX = require('xlsx');
const prisma = require('../utils/prismaClient');
const importSchemas = require('../config/importSchemas');

/**
 * Excel Import Service
 * Handles template generation, parsing, and multi-stage validation.
 */
class ExcelImportService {
    /**
     * Generate an Excel template with headers and sample data
     */
    static generateTemplate(moduleName) {
        const schema = importSchemas[moduleName];
        if (!schema) throw new Error(`Schema for module ${moduleName} not found`);

        // Prepare ordered headers
        const headers = schema.fields.map(f => f.label);
        
        // Prepare sample rows from field names
        const data = (schema.sampleRows || []).map(row => {
            const rowData = {};
            schema.fields.forEach(f => {
                const val = row[f.name];
                rowData[f.label] = val !== undefined ? val : (f.default !== undefined ? f.default : "");
            });
            return rowData;
        });

        // Build Instructions sheet with all metadata
        const notes = schema.fields.map(f => ({
            "Column Name": f.label,
            "Level": f.isItem ? "Item" : "Header",
            "Required": f.required ? "YES ✓" : "no",
            "Data Type": f.type.toUpperCase(),
            "Allowed Values / Options": f.options ? f.options.join(", ") : (f.min !== undefined ? `Min: ${f.min}` : ""),
            "Description / Example": f.description || ""
        }));

        const wb = XLSX.utils.book_new();

        // Data Sheet
        const wsData = XLSX.utils.json_to_sheet(data, { header: headers });
        // Set column widths (approx char width)
        wsData['!cols'] = headers.map(h => ({ wch: Math.max(h.length + 4, 14) }));
        XLSX.utils.book_append_sheet(wb, wsData, "Import Template");

        // Instructions Sheet
        const noteHeaders = ["Column Name", "Level", "Required", "Data Type", "Allowed Values / Options", "Description / Example"];
        const wsNotes = XLSX.utils.json_to_sheet(notes, { header: noteHeaders });
        wsNotes['!cols'] = [
            { wch: 26 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 32 }, { wch: 50 }
        ];
        XLSX.utils.book_append_sheet(wb, wsNotes, "Instructions");

        return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    }


    /**
     * Parse Excel file and return raw rows
     */
    static async parseExcel(buffer) {
        const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        return XLSX.utils.sheet_to_json(ws, { defval: null });
    }

    /**
     * Validate data against schema and resolve lookups
     */
    static async validateData(moduleName, rawRows, branchId) {
        const schema = importSchemas[moduleName];
        if (!schema) throw new Error(`Schema ${moduleName} not found`);

        const report = [];
        const validRows = [];
        let hasErrors = false;

        // Header Mapping (User might have renamed headers, though we prefer exact match)
        const fieldMap = {}; // { ExcelHeader: SchemaField }
        schema.fields.forEach(field => {
            fieldMap[field.label] = field;
        });

        // Perform validations
        for (let i = 0; i < rawRows.length; i++) {
            let rawRow = rawRows[i];
            if (typeof schema.preprocess === 'function') {
                rawRow = schema.preprocess(rawRow);
            }
            const rowNum = i + 2; // 1-indexed + header row
            const errors = [];
            const processedData = { branchId };

            for (const [header, value] of Object.entries(rawRow)) {
                const field = fieldMap[header];
                if (!field) continue; // Ignore unknown columns

                let val = value;

                // 1. Required Check
                if (field.required && (val === null || val === undefined || val === "")) {
                    errors.push({ column: header, message: `${header} is required.` });
                    continue;
                }

                // 2. Type Check & Formatting
                if (val !== null && val !== "") {
                    if (field.type === "number") {
                        val = parseFloat(val);
                        if (isNaN(val)) {
                            errors.push({ column: header, message: `${header} must be a number.` });
                        } else if (field.min !== undefined && val < field.min) {
                            errors.push({ column: header, message: `${header} must be at least ${field.min}.` });
                        }
                    } else if (field.type === "date") {
                        const d = new Date(val);
                        if (isNaN(d.getTime())) {
                            errors.push({ column: header, message: `${header} must be a valid date.` });
                        } else {
                            val = d.toISOString();
                        }
                    }
                }

                processedData[field.alias || field.name] = val;
            }

            // 3. Schema-wide missing fields check (Excel might omit empty end columns)
            schema.fields.forEach(field => {
                if (field.required && processedData[field.alias || field.name] === undefined) {
                    errors.push({ column: field.label, message: `${field.label} is missing.` });
                }
            });

            // 4. Lookup Validations (Suppliers, Products, etc.)
            if (errors.length === 0) {
                for (const field of schema.fields) {
                    if (field.lookup) {
                        const val = processedData[field.alias || field.name];
                        if (!val) continue;

                        try {
                            const result = await prisma[field.lookup.table].findFirst({
                                where: { [field.lookup.field]: val }
                            });

                            if (!result) {
                                errors.push({ column: field.label, message: `${field.lookup.table} "${val}" not found.` });
                            } else {
                                // Specific Business Logic: Supplier KYC
                                if (field.lookup.table === "supplier") {
                                    if (result.kycStatus !== 'Verified' || result.approvalStatus !== 'Approved' || !result.isActive) {
                                        errors.push({ 
                                            column: field.label, 
                                            message: `Supplier "${val}" is not verified or inactive (KYC: ${result.kycStatus}, Onboarding: ${result.approvalStatus}).` 
                                        });
                                    }
                                }
                                processedData[field.lookup.alias || field.name] = result[field.lookup.result];
                            }
                        } catch (err) {
                            errors.push({ column: field.label, message: `Lookup error: ${err.message}` });
                        }
                    }
                }
            }

            if (errors.length > 0) hasErrors = true;

            report.push({
                rowNumber: rowNum,
                data: rawRow,
                errors: errors,
                status: errors.length > 0 ? "ERROR" : "VALID"
            });

            if (errors.length === 0) {
                validRows.push(processedData);
            }
        }

        return {
            hasErrors,
            totalRows: rawRows.length,
            errorCount: report.filter(r => r.status === "ERROR").length,
            report,
            validRows: hasErrors ? [] : validRows // Atomic: return empty if any error
        };
    }
}

module.exports = ExcelImportService;
