const fs = require('fs');
const path = require('path');

const controllersDir = path.join(__dirname, 'controllers');

function scanDir(dir) {
    const results = {};
    const files = fs.readdirSync(dir);
    
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            Object.assign(results, scanDir(fullPath));
        } else if (fullPath.endsWith('.js')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const regex = /(?:const|let|var)\s*\{([^}]+)\}\s*=\s*req\.body/g;
            let match;
            const fields = new Set();
            while ((match = regex.exec(content)) !== null) {
                const destructured = match[1].split(',')
                    .map(s => s.trim().split('=')[0].split(':')[0].trim()) // Handle aliases like `adminId: bodyAdminId` and defaults `isManual = false`
                    .filter(s => s && !s.startsWith('...'));
                destructured.forEach(f => fields.add(f));
            }
            if (fields.size > 0) {
                results[file] = Array.from(fields).sort();
            }
        }
    }
    return results;
}

const reqBodyFields = scanDir(controllersDir);
fs.writeFileSync(path.join(__dirname, 'audit_backend_fields.json'), JSON.stringify(reqBodyFields, null, 2));
console.log('Saved to audit_backend_fields.json. Total controllers scanned:', Object.keys(reqBodyFields).length);
