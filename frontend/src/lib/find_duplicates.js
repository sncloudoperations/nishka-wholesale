
const fs = require('fs');
const content = fs.readFileSync('d:/jewellery-/frontend/src/lib/menuStructure.js', 'utf8');
const lines = content.split('\n');
const items = [];

let currentGroup = '';
let currentSubGroup = '';

lines.forEach((line, index) => {
    const groupMatch = line.match(/title:\s*'([^']+)'/);
    if (groupMatch) currentGroup = groupMatch[1];

    const subGroupMatch = line.match(/name:\s*'([^']+)'/);
    if (subGroupMatch && !line.includes('path:')) currentSubGroup = subGroupMatch[1];

    const match = line.match(/name:\s*['"]([^'"]+)['"],.*path:\s*['"]([^'"]+)['"]/);
    if (match) {
        items.push({ name: match[1], path: match[2], line: index + 1, group: currentGroup, subGroup: currentSubGroup });
    }
});

const seenNames = {};
const duplicates = [];

items.forEach(item => {
    const key = item.name.toLowerCase();
    if (seenNames[key]) {
        duplicates.push({
            name: item.name,
            first: seenNames[key],
            second: item
        });
    } else {
        seenNames[key] = item;
    }
});

console.log(JSON.stringify(duplicates, null, 2));
