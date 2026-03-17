const prisma = require('./prismaClient');
const axios = require('axios');

/**
 * Utility to send WhatsApp messages based on templates and individual toggles
 * @param {string} type - Template type ('sales', 'credit', 'schemeRegistration', 'emiReceipt', 'schemeCloseOtp')
 * @param {string} mobile - Recipient mobile number
 * @param {object} data - Data object for placeholder replacement
 * @param {number} branchId - Branch ID to fetch specific settings
 */
exports.sendTemplateMessage = async (type, mobile, data, branchId = null) => {
    try {
        if (!mobile) {
            console.error('WhatsApp: Mobile number missing');
            return;
        }

        const settings = await prisma.whatsAppSetting.findFirst({
            where: { branchId: branchId ? parseInt(branchId) : null }
        });
        if (!settings || !settings.isActive || !settings.apiKey) {
            console.log('WhatsApp: Global integration is inactive or missing API key');
            return;
        }

        // Check if the specific template is active
        const activeField = `is${type.charAt(0).toUpperCase() + type.slice(1)}Active`;
        const templateField = `${type}Template`;

        if (!settings[activeField]) {
            console.log(`WhatsApp: ${type} template is disabled`);
            return;
        }

        let message = settings[templateField];
        if (!message) {
            console.log(`WhatsApp: ${type} template content is empty`);
            return;
        }

        // Replace placeholders
        Object.keys(data).forEach(key => {
            const placeholder = `[[${key}]]`;
            message = message.replace(new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), data[key]);
        });

        // Add overall company name if not specifically provided
        if (!data.company_name) {
            const company = await prisma.companyProfile.findFirst();
            if (company) {
                message = message.replace(/\[\[company_name\]\]/g, company.companyName);
            }
        }

        const url = `${settings.apiUrl}?apikey=${settings.apiKey}&mobile=${mobile}&msg=${encodeURIComponent(message)}`;

        const response = await axios.get(url);

        // Log the message
        await prisma.whatsAppLog.create({
            data: {
                mobile,
                message,
                status: response.data?.status === 'success' || response.data?.responseCode === '200' ? 'SENT' : 'FAILED'
            }
        });

        console.log(`WhatsApp: ${type} message sent to ${mobile}`);
        return response.data;
    } catch (error) {
        console.error(`WhatsApp: Error sending ${type} message:`, error.message);
    }
};
