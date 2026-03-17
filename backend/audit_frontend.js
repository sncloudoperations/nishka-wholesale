const fs = require('fs');
const path = require('path');

const frontendDir = path.join(__dirname, '../frontend/src');

function scanDir(dir) {
    const results = {};
    if (!fs.existsSync(dir)) return Object.keys(results).length ? results : { error: 'Dir not found' };
    
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            Object.assign(results, scanDir(fullPath));
        } else if (fullPath.endsWith('.js') || fullPath.endsWith('.jsx')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            // Look for api.post('/path', payload) or api.put('/path', payload)
            const regex = /api\.(post|put)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*([a-zA-Z0-9_{}]+)/g;
            let match;
            const endpoints = {};
            while ((match = regex.exec(content)) !== null) {
                const endpoint = match[2];
                const variableRaw = match[3];
                // Extract State fields just preceding the API call if it's a known identifier (like 'formData' or 'payload')
                // This is a rough static estimation.
                endpoints[endpoint] = variableRaw;
            }
            if (Object.keys(endpoints).length > 0) {
                results[file] = endpoints;
            }
        }
    }
    return results;
}

const reqBodyFields = scanDir(frontendDir);
fs.writeFileSync(path.join(__dirname, 'audit_frontend_payloads.json'), JSON.stringify(reqBodyFields, null, 2));
console.log('Saved to audit_frontend_payloads.json. Files scanned:', Object.keys(reqBodyFields).length);
