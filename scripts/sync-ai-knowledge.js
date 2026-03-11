const fs = require('fs');
const path = require('path');

const menuFilePath = path.join(__dirname, '../frontend/src/lib/menuStructure.js');
const outputFilePath = path.join(__dirname, '../backend/data/discoveredModules.json');

try {
    const content = fs.readFileSync(menuFilePath, 'utf8');

    // Simple regex-based extraction since we can't easily execute the ESM file in Node
    const discovered = [];

    // Match groups
    const groupMatches = content.matchAll(/title:\s*'([^']+)'/g);
    const subGroupMatches = content.matchAll(/name:\s*'([^']+)'/g);
    const itemMatches = content.matchAll(/name:\s*'([^']+)',\s*icon:[^,]+,\s*path:\s*'([^']+)'/g);

    // Let's do a more structured parse
    // Find everything between { and } for modules
    const modules = [];
    let currentModule = null;

    const lines = content.split('\n');
    lines.forEach(line => {
        const titleMatch = line.match(/title:\s*'([^']+)'/);
        if (titleMatch) {
            currentModule = { name: titleMatch[1], items: [] };
            modules.push(currentModule);
        }

        const nameMatch = line.match(/name:\s*'([^']+)'/);
        const pathMatch = line.match(/path:\s*'([^']+)'/);

        if (nameMatch && currentModule) {
            currentModule.items.push({
                name: nameMatch[1],
                path: pathMatch ? pathMatch[1] : null
            });
        }
    });

    fs.writeFileSync(outputFilePath, JSON.stringify(modules, null, 2));
    console.log('Successfully synced menu structure to AI knowledge base.');
} catch (error) {
    console.error('Failed to sync menu structure:', error);
}
