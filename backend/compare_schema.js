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
            currentModel = line.split(' ')[1].toLowerCase();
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

function compare() {
    const schemaModels = parsePrismaSchema(path.join(__dirname, 'prisma/schema.prisma'));
    const expectedFieldsList = require('./audit_backend_fields.json');
    const missingMismatches = {};

    for (const [controllerFile, fields] of Object.entries(expectedFieldsList)) {
        let baseModelName = controllerFile.replace('Controller.js', '').toLowerCase();
        
        // mappings
        if (baseModelName === 'product') baseModelName = 'productmodel';
        if (baseModelName === 'auth') baseModelName = 'user';
        if (baseModelName === 'newpos') baseModelName = 'sale';
        
        let matchingModelKey = Object.keys(schemaModels).find(key => key === baseModelName || key.includes(baseModelName));
        
        if (matchingModelKey && schemaModels[matchingModelKey]) {
            const dbFields = schemaModels[matchingModelKey];
            const missing = fields.filter(f => !dbFields.includes(f));
            
            const trueMissing = missing.filter(f => {
                const ignored = ['items', 'password', 'newPassword', 'currentPassword', 'target', 'date', 'fromDate', 'toDate', 'query', 'filters', 'branchBalances', 'ledgers', 'transactionTypes', 'entries', 'names', 'verifiedItems', 'userIds', 'payments'];
                if (ignored.includes(f)) return false;
                if (f.startsWith('//')) return false;
                if (f.includes('_')) return false; 
                if (f.toLowerCase().includes('token')) return false;
                if (f === 'id') return false; // often generated or param
                return true;
            });

            if (trueMissing.length > 0) {
                missingMismatches[controllerFile] = {
                    modelGuessed: matchingModelKey,
                    missingFromPrismaSchema: trueMissing
                };
            }
        }
    }

    fs.writeFileSync('schema_disparities.json', JSON.stringify(missingMismatches, null, 2));
    console.log('Schema comparison complete. Found mappings for', Object.keys(missingMismatches).length, 'controllers.');
}

compare();
