const prisma = require('../utils/prismaClient');

// 1. Customer KYC CRUD
exports.upsertKYC = async (req, res) => {
    try {
        const { customerId, fullName, nationality, emiratesId, passportNumber, dateOfBirth, riskLevel, pepFlag, sanctionsStatus, verified } = req.body;
        
        const kyc = await prisma.customerKYC.upsert({
            where: { customerId: parseInt(customerId) },
            update: {
                fullName,
                nationality,
                emiratesId,
                passportNumber,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                riskLevel,
                pepFlag,
                sanctionsStatus,
                verified,
                verifiedAt: verified ? new Date() : null
            },
            create: {
                customerId: parseInt(customerId),
                fullName,
                nationality,
                emiratesId,
                passportNumber,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                riskLevel: riskLevel || 'LOW',
                pepFlag: pepFlag || false,
                sanctionsStatus: sanctionsStatus || 'CLEAN',
                verified: verified || false,
                verifiedAt: verified ? new Date() : null
            }
        });

        // Audit Log
        await prisma.aMLAuditLog.create({
            data: {
                action: 'KYC_UPDATE',
                userId: req.user?.id || 0,
                details: `KYC updated for customer ID ${customerId}`,
                ipAddress: req.ip
            }
        });

        res.json(kyc);
    } catch (error) {
        console.error('Error saving KYC:', error);
        res.status(500).json({ message: 'Failed to save KYC details' });
    }
};

exports.getKYCByCustomerId = async (req, res) => {
    try {
        const { customerId } = req.params;
        const kyc = await prisma.customerKYC.findUnique({
            where: { customerId: parseInt(customerId) }
        });
        res.json(kyc);
    } catch (error) {
        console.error('Error fetching KYC:', error);
        res.status(500).json({ message: 'Failed to fetch KYC details' });
    }
};

// 2. Risk Scoring Engine
exports.checkTransactionRisk = async (req, res) => {
    try {
        const { transactionId, transactionType, customerId, amount } = req.body;
        const transactionAmount = parseFloat(amount);
        let riskScore = 0;
        let reasons = [];

        // Rule 1: Cash > 55,000 AED (Threshold for Jewellery in UAE)
        if (transactionAmount > 55000) {
            riskScore += 40;
            reasons.push('High value cash transaction (> 55,000 AED)');
        }

        // Fetch KYC for more rules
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

                // Rule 4: Risk Level
                if (kyc.riskLevel === 'HIGH') {
                    riskScore += 30;
                    reasons.push('Customer tagged as HIGH risk');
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
                reason: reasons.join(', '),
                status: flagged ? 'PENDING' : 'APPROVED'
            }
        });

        res.json(check);
    } catch (error) {
        console.error('Error checking AML risk:', error);
        res.status(500).json({ message: 'Failed to run AML check' });
    }
};

// 3. Suspicious Transaction Reporting
exports.createSTR = async (req, res) => {
    try {
        const { transactionId, customerId, reportReason } = req.body;
        const str = await prisma.suspiciousTransactionReport.create({
            data: {
                transactionId: parseInt(transactionId),
                customerId: customerId ? parseInt(customerId) : null,
                reportReason,
                status: 'DRAFT'
            }
        });

        await prisma.aMLAuditLog.create({
            data: {
                action: 'STR_CREATED',
                userId: req.user?.id || 0,
                details: `STR created for transaction ${transactionId}`,
                ipAddress: req.ip
            }
        });

        res.json(str);
    } catch (error) {
        console.error('Error creating STR:', error);
        res.status(500).json({ message: 'Failed to create STR' });
    }
};

// 4. goAML Reporting (XML Export)
exports.generateGoAMLReport = async (req, res) => {
    try {
        const { strId } = req.body;
        const str = await prisma.suspiciousTransactionReport.findUnique({
            where: { id: parseInt(strId) }
        });

        if (!str) return res.status(404).json({ message: 'STR not found' });

        // Build Mock goAML XML
        const xml = `
            <goAMLReport>
                <Header>
                    <ReportType>STR</ReportType>
                    <ReportingEntity>Jewellery ERP</ReportingEntity>
                </Header>
                <Transaction>
                    <ID>${str.transactionId}</ID>
                    <Reason>${str.reportReason}</Reason>
                </Transaction>
                <Indicators>
                  <Indicator>High Value Cash</Indicator>
                </Indicators>
            </goAMLReport>
        `;

        await prisma.suspiciousTransactionReport.update({
            where: { id: parseInt(strId) },
            data: { reported: true, reportedAt: new Date(), status: 'REPORTED' }
        });

        res.set('Content-Type', 'text/xml');
        res.send(xml);
    } catch (error) {
        console.error('Error generating goAML report:', error);
        res.status(500).json({ message: 'Failed to generate report' });
    }
};

// 5. Dashboard Data
exports.getAMLDashboard = async (req, res) => {
    try {
        const flaggedTransactions = await prisma.aMLTransactionCheck.findMany({
            where: { flagged: true, status: 'PENDING' },
            orderBy: { createdAt: 'desc' },
            take: 10
        });

        const highRiskCustomers = await prisma.customerKYC.findMany({
            where: { riskLevel: 'HIGH' },
            take: 10
        });

        const strStats = await prisma.suspiciousTransactionReport.groupBy({
            by: ['status'],
            _count: { id: true }
        });

        res.json({
            flaggedTransactions,
            highRiskCustomers,
            strStats
        });
    } catch (error) {
        console.error('Error fetching AML dashboard:', error);
        res.status(500).json({ message: 'Failed to fetch dashboard' });
    }
};

// 6. Approval Action
exports.approveFlaggedTransaction = async (req, res) => {
    try {
        const { checkId, action, notes } = req.body; // action: APPROVED or REJECTED
        
        const existingCheck = await prisma.aMLTransactionCheck.findUnique({
            where: { id: parseInt(checkId) }
        });

        if (!existingCheck) return res.status(404).json({ message: 'Check not found' });

        const check = await prisma.aMLTransactionCheck.update({
            where: { id: parseInt(checkId) },
            data: {
                status: action,
                approvedBy: req.user?.id || 0,
                approvedAt: new Date(),
                reason: notes ? `${existingCheck.reason} | Note: ${notes}` : existingCheck.reason
            }
        });

        await prisma.aMLAuditLog.create({
            data: {
                action: 'AML_DECISION',
                userId: req.user?.id || 0,
                details: `Transaction ${check.transactionId} ${action}: ${notes}`,
                ipAddress: req.ip
            }
        });

        res.json(check);
    } catch (error) {
        console.error('Error approving transaction:', error);
        res.status(500).json({ message: 'Failed to process decision' });
    }
};

// 7. Fetch Audit Logs
exports.getAuditLogs = async (req, res) => {
    try {
        const { search, page = 1, limit = 50 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const where = search ? {
            OR: [
                { action: { contains: search, mode: 'insensitive' } },
                { details: { contains: search, mode: 'insensitive' } }
            ]
        } : {};

        const [logs, total] = await Promise.all([
            prisma.aMLAuditLog.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: parseInt(limit)
            }),
            prisma.aMLAuditLog.count({ where })
        ]);

        // Enrich with user data (manual join since relation might be missing in some versions)
        const userIds = [...new Set(logs.map(l => l.userId))];
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, username: true, name: true }
        });

        const userMap = users.reduce((acc, u) => ({ ...acc, [u.id]: u }), {});
        const enrichedLogs = logs.map(log => ({
            ...log,
            user: userMap[log.userId] || { username: 'Unknown', name: 'System' }
        }));

        res.json({
            logs: enrichedLogs,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Error fetching audit logs:', error);
        res.status(500).json({ message: 'Failed to fetch audit logs' });
    }
};
