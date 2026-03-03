const express = require('express');
const app = express();
const fs = require('fs');
const path = require('path');

// Mock prisma and other things if needed, or just require the server
// Actually, it's easier to just read server.js and the routes files.

const serverContent = fs.readFileSync('server.js', 'utf8');
const routesDir = 'routes';
const routeFiles = fs.readdirSync(routesDir);

console.log('--- Routes Summary ---');
routeFiles.forEach(file => {
    if (file.endsWith('.js')) {
        const content = fs.readFileSync(path.join(routesDir, file), 'utf8');
        const mountMatch = serverContent.match(new RegExp(`app\\.use\\(['"]([^'"]+)['"]\\s*,\\s*require\\(['"]\\.?/routes/${file.replace('.js', '')}['"]\\)`));
        if (mountMatch) {
            const mountPath = mountMatch[1];
            console.log(`\nFile: ${file} (Mounted at: ${mountPath})`);
            const routes = content.match(/router\.(get|post|put|delete)\(['"]([^'"]+)['"]/g);
            if (routes) {
                routes.forEach(r => {
                    const match = r.match(/router\.(get|post|put|delete)\(['"]([^'"]+)['"]/);
                    console.log(`  ${match[1].toUpperCase()} ${mountPath}${match[2]}`);
                });
            }
        }
    }
});
