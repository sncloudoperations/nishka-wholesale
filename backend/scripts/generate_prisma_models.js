const fs = require('fs');
const path = require('path');

const accessSchemaPath = path.join(__dirname, 'access_schema.txt');
const billDetailsSchemaPath = path.join(__dirname, 'billdetails_schema.txt');

function parseSchemaFile(filePath) {
    if (!fs.existsSync(filePath)) return [];
    const content = fs.readFileSync(filePath, 'utf-8');
    const tables = [];
    let currentTable = null;

    content.split('\n').forEach(line => {
        line = line.trim();
        if (line.startsWith('================ TABLE:')) {
            const tableName = line.replace('================ TABLE:', '').replace('================', '').trim();
            currentTable = { name: tableName, columns: [] };
            tables.push(currentTable);
        } else if (line.startsWith('Column:')) {
            // Column: ColumnName | Type: TypeName | Size: Size
            const parts = line.split('|');
            const colNameParts = parts[0].split(':');
            const typeParts = parts[1].split(':');

            const colName = colNameParts[1].trim();
            const typeRaw = typeParts[1].trim();

            currentTable.columns.push({ name: colName, type: typeRaw });
        }
    });
    return tables;
}

function mapToPrismaType(accessType, colName) {
    colName = colName.toLowerCase();
    const typeLower = accessType.toLowerCase();

    if (typeLower.includes('integer') || typeLower.includes('long')) return 'Int'; // Be careful with Long
    if (typeLower.includes('currency') || typeLower.includes('decimal') || typeLower.includes('numeric')) return 'Decimal';
    if (typeLower.includes('double') || typeLower.includes('single') || typeLower.includes('float')) return 'Float'; // or Decimal for precision
    if (typeLower.includes('date') || typeLower.includes('time')) return 'DateTime';
    if (typeLower.includes('boolean')) return 'Boolean';
    if (typeLower.includes('memo')) return 'String'; // Text
    if (typeLower.includes('text') || typeLower.includes('char') || typeLower.includes('varchar')) return 'String';

    // Default fallback
    return 'String';
}

function generatePrismaModel(table, modelName) {
    let output = `model ${modelName} {\n`;
    const seenFields = new Set();

    // Check for ID
    const hasId = table.columns.some(c => c.name.toLowerCase() === 'id');
    const hasCustomerId = table.columns.some(c => c.name.toLowerCase() === 'customerid');

    // If no ID column, we might need @id on something else or @default(uuid)
    // Access tables usually have an ID or key.

    // Special handling for Customer table which has CustomerID
    if (table.name === 'Customer' && !hasId && hasCustomerId) {
        // We'll treat customerID as ID if ID is missing
    }

    let idDefined = false;

    table.columns.forEach((col, index) => {
        let fieldName = col.name;

        // Sanitize field name 
        fieldName = fieldName.replace(/\W/g, '_'); // Replace non-alphanumeric with _

        // Prisma fields must start with a letter
        if (!/^[a-zA-Z]/.test(fieldName)) fieldName = 'f_' + fieldName;

        // Dedup
        if (seenFields.has(fieldName.toLowerCase())) {
            fieldName = fieldName + '_dup';
        }
        seenFields.add(fieldName.toLowerCase());

        let prismaType = mapToPrismaType(col.type, col.name);

        let attributes = '';

        // Primary and unique keys logic
        if (fieldName.toLowerCase() === 'id' || (modelName === 'PosLegacySale' && fieldName.toLowerCase() === 'customerid')) {
            if (!idDefined) {
                attributes += ' @id';
                // If it's Int, maybe autoincrement, strictly speaking we should probably NOT autoincrement if migrating existing data
                // but if it's a legacy table we might not write to it? 
                // Let's assume user wants to write new data too? 
                // The prompt says "using POS Sale table", implying active use.
                // But for imported tables, better not to enforce autoincrement if we import IDs.
                // However, Prisma needs a unique ID.
                if (prismaType === 'Int') {
                    // Only add default if it's the primary ID
                    // attributes += ' @default(autoincrement())'; 
                    // Use @map to keep DB column correct if strictly needed, but here we are creating NEW tables.
                }
                idDefined = true;
            }
        }

        // make everything optional (?) to avoid import errors, or strictly check?
        // Access allows nulls often.
        if (!attributes.includes('@id')) {
            prismaType += '?';
        }

        // Decimal precision
        if (prismaType === 'Decimal') {
            attributes += ' @db.Decimal(15, 2)'; // Safe default
        }

        // Map exact column name?
        // The user asked for exact fields. 
        // Prisma field names usually camelCase, but to be "exact variables", maybe PascalCase is okay?
        // Let's keep the exact name from Access as the field name.

        output += `  ${fieldName} ${prismaType}${attributes}\n`;
    });

    if (!idDefined) {
        // Fallback ID if none found
        output += `  prisma_id String @id @default(uuid())\n`;
    }

    output += `}\n`;
    return output;
}

const tables1 = parseSchemaFile(accessSchemaPath);
const tables2 = parseSchemaFile(billDetailsSchemaPath);
const allTables = [...tables1, ...tables2];

// Mappings from Implementation Plan
// Customer -> PosLegacySale
// Billpayment -> PosLegacyPayment
// Billdetails -> PosLegacySaleItem

const prismaModels = [];

allTables.forEach(t => {
    if (t.name === 'Customer') {
        prismaModels.push(generatePrismaModel(t, 'PosLegacySale'));
    } else if (t.name === 'Billpayment') {
        prismaModels.push(generatePrismaModel(t, 'PosLegacyPayment'));
    } else if (t.name === 'Billdetails') {
        prismaModels.push(generatePrismaModel(t, 'PosLegacySaleItem'));
    }
});

console.log(prismaModels.join('\n'));
