const fs = require('fs');
const path = require('path');

function parsePrismaSchema(schemaPath) {
    const content = fs.readFileSync(schemaPath, 'utf8');
    const models = {};
    let currentModel = null;

    const lines = content.split('\n');
    for (let line of lines) {
        line = line.trim();
        if (line.startsWith('model ')) {
            currentModel = line.split(' ')[1]; // Keep original casing
            models[currentModel] = [];
        } else if (line === '}') {
            currentModel = null;
        } else if (currentModel && line && !line.startsWith('//') && !line.startsWith('@@')) {
            const parts = line.split(/\s+/);
            if (parts.length >= 2) {
                const fieldName = parts[0];
                models[currentModel].push(fieldName);
            }
        }
    }
    return models;
}

const schemaModels = parsePrismaSchema(path.join(__dirname, 'prisma/schema.prisma'));
fs.writeFileSync('schema_dump.json', JSON.stringify(schemaModels, null, 2));
