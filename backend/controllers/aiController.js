const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

// Load Detailed Knowledge
const knowledgePath = path.join(__dirname, '../data/moduleKnowledge.json');
let knowledge = { modules: [] };
try {
    knowledge = JSON.parse(fs.readFileSync(knowledgePath, 'utf8'));
} catch (error) {
    logger.error('Failed to load module knowledge:', error);
}

// Load Discovered Modules (from Navigation Menu Sync)
const discoveredPath = path.join(__dirname, '../data/discoveredModules.json');
let discoveredModules = [];
try {
    if (fs.existsSync(discoveredPath)) {
        discoveredModules = JSON.parse(fs.readFileSync(discoveredPath, 'utf8'));
    }
} catch (error) {
    logger.error('Failed to load discovered modules:', error);
}

exports.chat = async (req, res) => {
    const { message } = req.body;

    if (!message) {
        return res.status(400).json({ error: 'Message is required' });
    }

    const query = message.toLowerCase();
    let response = "";
    let matchedStepModule = null;
    let matchedStepKey = null;

    // 1. Search for specific steps across ALL modules
    knowledge.modules.forEach(m => {
        if (m.steps) {
            const stepKey = Object.keys(m.steps).find(k => {
                const kLower = k.toLowerCase();
                // Match if the exact step key is in the query (e.g. "record purchase")
                if (query.includes(kLower)) return true;

                // Match if "how to" + a specific action word from the key is present
                // e.g. "how to create" should match "Create Sale" only if "sale" is also in the query
                const keyWords = kLower.split(' ');
                const actionWord = keyWords[0]; // e.g. "create", "record"
                const objectWord = keyWords.slice(1).join(' '); // e.g. "sale", "purchase"

                if (query.includes('how to') && query.includes(actionWord) && objectWord && query.includes(objectWord)) {
                    return true;
                }

                return false;
            });

            if (stepKey) {
                matchedStepModule = m;
                matchedStepKey = stepKey;
            }
        }
    });

    let matchedModule = null;
    if (matchedStepKey) {
        matchedModule = matchedStepModule;
        response = `### How to ${matchedStepKey} in ${matchedStepModule.name}:\n\n` +
            matchedStepModule.steps[matchedStepKey].map(s => `- ${s}`).join('\n');
    }

    // 2. If no step matched, search for module names or keywords
    if (!response) {
        matchedModule = knowledge.modules.find(m =>
            query.includes(m.name.toLowerCase()) ||
            (m.name.toLowerCase().includes('pos') && query.includes('sale')) ||
            (m.description && query.includes(m.description.toLowerCase().split(' ')[0]))
        );

        if (matchedModule) {
            response = `## ${matchedModule.name}\n${matchedModule.description}\n\n`;

            if (matchedModule.features) {
                response += `**Key Features:**\n` + matchedModule.features.map(f => `- ${f}`).join('\n') + `\n\n`;
            }

            if (matchedModule.steps) {
                response += `**Available Procedures:**\n` + Object.keys(matchedModule.steps).map(k => `- ${k}`).join('\n') + `\n\n`;
            }

            if (matchedModule.concepts) {
                response += `**Core Concepts:**\n` + matchedModule.concepts.map(c => `- ${c}`).join('\n') + `\n\n`;
            }
        }
    }

    // 3. Fallback: Check Dynamic Discovered Modules
    if (!response) {
        const foundDiscovery = discoveredModules.find(dm =>
            query.includes(dm.name.toLowerCase()) ||
            dm.items?.some(it => query.includes(it.name.toLowerCase()))
        );

        if (foundDiscovery) {
            const matchedItem = foundDiscovery.items?.find(it => query.includes(it.name.toLowerCase()));
            if (matchedItem) {
                response = `### ${matchedItem.name} (Discovered)\n\n` +
                    `I found this module in your system's **${foundDiscovery.name}** section.\n\n` +
                    `**Location:** [${matchedItem.path}](${matchedItem.path})\n\n` +
                    `*Note: Detailed step-by-step guides aren't available for this new module yet, but you can access it at the path above.*`;
            } else {
                response = `### ${foundDiscovery.name} Section\n\n` +
                    `This is a main section in your navigation menu. It contains modules like:\n\n` +
                    foundDiscovery.items.slice(0, 5).map(it => `- **${it.name}**`).join('\n') +
                    `\n\nIs there a specific task you want to perform in this section?`;
            }
        }
    }

    // 4. Last fallback
    if (!response) {
        response = `I'm here to help with the Jewellery Management System! I can provide info on:\n\n` +
            knowledge.modules.map(m => `- **${m.name}**`).join('\n') +
            `\n\nTry asking "How to create a sale" or "Tell me about Inventory".`;
    }

    res.json({
        response: response,
        image: matchedModule ? matchedModule.image : null,
        message: "Success (Local Engine)"
    });
};
