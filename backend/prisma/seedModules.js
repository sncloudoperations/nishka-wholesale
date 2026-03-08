const prisma = require('../utils/prismaClient');
const fs = require('fs');
const path = require('path');

async function main() {
    console.log('Seeding Application Modules...');

    // Note: We'll extract modules from the hardcoded list in menuStructure.js
    // Since we are in the backend, we'll read the file directly and use regex or simple parsing
    const menuStructurePath = path.join(__dirname, '../../frontend/src/lib/menuStructure.js');
    let menuContent = '';

    try {
        menuContent = fs.readFileSync(menuStructurePath, 'utf8');
    } catch (err) {
        console.error('Could not read menuStructure.js, falling back to basic modules');
        // Fallback if frontend is not accessible or path is wrong
    }

    const modules = [];

    // Add DASHBOARD as it's often special
    modules.push({ key: 'DASHBOARD', name: 'Dashboard', group: 'DASHBOARD' });

    if (menuContent) {
        // Basic extraction logic for MENU_STRUCTURE groups and items
        // This is a simplified parser for the specific structure of menuStructure.js
        const groupMatches = menuContent.matchAll(/title:\s*['"](.+?)['"]/g);
        for (const match of groupMatches) {
            const groupTitle = match[1];
            modules.push({ key: groupTitle, name: groupTitle, group: groupTitle });

            // Find the section for this group to extract items/subGroups
            const groupStartIndex = match.index;
            const nextGroupMatch = menuContent.slice(groupStartIndex + 1).match(/title:\s*['"](.+?)['"]/);
            const groupEndIndex = nextGroupMatch ? groupStartIndex + nextGroupMatch.index : menuContent.length;
            const groupSection = menuContent.slice(groupStartIndex, groupEndIndex);

            // Extract items: { name: '...', ... }
            const itemMatches = groupSection.matchAll(/name:\s*['"](.+?)['"]/g);
            for (const iMatch of itemMatches) {
                const itemName = iMatch[1];
                if (itemName !== groupTitle) { // Avoid duplication if group name matches item name
                    modules.push({
                        key: `${groupTitle}:${itemName}`,
                        name: itemName,
                        group: groupTitle
                    });
                }
            }
        }
    } else {
        // Hardcoded fallback if file read fails
        const fallbackGroups = ["DASHBOARD", "MASTER", "PURCHASE", "SALES", "ACCOUNTING", "REPORTS", "USERS", "SETTINGS", "INVENTORY", "CRM", "HRMS", "OMS", "PRODUCTION", "SCHEMES"];
        fallbackGroups.forEach(g => modules.push({ key: g, name: g, group: g }));
    }

    // Remove duplicates
    const uniqueModules = Array.from(new Set(modules.map(m => m.key)))
        .map(key => modules.find(m => m.key === key));

    console.log(`Found ${uniqueModules.length} modules to seed.`);

    for (const mod of uniqueModules) {
        await prisma.module.upsert({
            where: { key: mod.key },
            update: { name: mod.name, group: mod.group },
            create: mod
        });
    }

    console.log('Seeding Modules Completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
