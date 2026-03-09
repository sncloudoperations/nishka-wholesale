const fs = require('fs');
const path = require('path');

const menuPath = path.join(__dirname, 'frontend/src/lib/menuStructure.js');
let content = fs.readFileSync(menuPath, 'utf8');

// The mapping of subgroup names to icons
const iconMap = {
    'Transactions': 'FiActivity',
    'Master': 'FiDatabase',
    'Reports': 'FiPieChart',
    'Tools': 'FiTool',
    'Hallmarking': 'FiCheckCircle',
    'Customer Repairs': 'FiTool',
    'Vouchers': 'FiFileText',
    'Products & Items': 'FiBox',
    'Stones & Materials': 'FiHexagon',
    'Finance & Rates': 'FiDollarSign',
    'Organization': 'FiUsers',
    'System Configuration': 'FiSettings',
    'Stock Reports': 'FiPackage',
    'Sales Reports': 'FiTrendingUp',
    'Statutory Reports': 'FiClipboard'
};

// Replace all name: '...', with name: '...', icon: ...,
for (const [name, icon] of Object.entries(iconMap)) {
    const regex = new RegExp(`name:\\s*'${name}',(?:\\s*icon:\\s*[A-Za-z0-9]+,)?`, 'g');
    content = content.replace(regex, `name: '${name}', icon: ${icon},`);
}

fs.writeFileSync(menuPath, content);
console.log('Successfully injected icons into menuStructure.js');
