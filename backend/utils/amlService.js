const prisma = require('./prismaClient');

class AMLService {
    /**
     * Evaluates a transaction for AML risk and logs it.
     * @param {Object} params - { transactionId, transactionType, customerId, amount, branchId, userId }
     */
    static async runCheck({ transactionId, transactionType, customerId, amount, branchId, userId }) {
        const transactionAmount = parseFloat(amount || 0);
        let riskScore = 0;
        let reasons = [];

        // Rule 1: Cash > 55,000 AED (UAE regulatory threshold for GoAML reporting in Jewellery)
        // We assume transactionType === 'Payment' && paymentMethod === 'Cash' is handled by the caller
        if (transactionAmount > 55000) {
            riskScore += 60;
            reasons.push('High value cash transaction (> 55,000 AED)');
        }

        // Fetch KYC for specific rules
        if (customerId) {
            const kyc = await prisma.customerKYC.findUnique({
                where: { customerId: parseInt(customerId) }
            });

            if (kyc) {
                // Rule 2: PEP
                if (kyc.pepFlag) {
                    riskScore += 50;
                    reasons.push('Politically Exposed Person (PEP)');
                }

                // Rule 3: High Risk Nationality (Mock logic)
                const highRiskNationalities = ['North Korea', 'Iran', 'Myanmar'];
                if (highRiskNationalities.includes(kyc.nationality)) {
                    riskScore += 30;
                    reasons.push('High risk nationality');
                }

                // Rule 4: Manual Risk Level
                if (kyc.riskLevel === 'HIGH') {
                    riskScore += 30;
                    reasons.push('Customer tagged as HIGH risk manually');
                }
            } else {
                // Rule 5: Missing KYC for high value
                if (transactionAmount > 10000) {
                    riskScore += 10;
                    reasons.push('No KYC profile for transaction > 10,000 AED');
                }
            }
        }

        const flagged = riskScore >= 60;

        const check = await prisma.aMLTransactionCheck.create({
            data: {
                transactionId: parseInt(transactionId),
                transactionType,
                customerId: customerId ? parseInt(customerId) : null,
                transactionAmount,
                riskScore,
                flagged,
                reason: reasons.length > 0 ? reasons.join(', ') : 'Routine screening: Clean',
                status: flagged ? 'PENDING' : 'APPROVED'
            }
        });

        // Audit Log
        if (flagged) {
            await prisma.aMLAuditLog.create({
                data: {
                    action: 'AML_FLAGGED',
                    userId: userId || 0,
                    details: `Transaction ${transactionId} flagged: ${reasons.join(', ')}`,
                    ipAddress: 'SYSTEM'
                }
            });
        }

        return check;
    }

    /**
     * Checks if a transaction is currently blocked by AML
     */
    static async isTransactionBlocked(transactionId, transactionType) {
        const check = await prisma.aMLTransactionCheck.findFirst({
            where: {
                transactionId: parseInt(transactionId),
                transactionType,
                flagged: true,
                status: 'PENDING'
            }
        });
        return !!check;
    }
}

module.exports = AMLService;
