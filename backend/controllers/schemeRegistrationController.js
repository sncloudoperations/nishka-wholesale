const prisma = require('../utils/prismaClient');
const SequenceUtils = require('../utils/sequenceUtils');
const whatsappUtils = require('../utils/whatsappUtils');
const {
    addInstallmentDuration,
    calculateBonus,
    getEligibilityStatus,
    getInstallmentCount
} = require('../utils/schemeAgreementUtils');

// Enrollment
exports.enrollCustomer = async (req, res) => {
    try {
        const {
            customerId, schemeId, salesmanId, startDate, remarks,
            nomineeName, nomineeRelation, nomineePhone,
            isMinor, guardianName, guardianRelation,
            idProofType, idProofNumber, idProofUrl, customerPhotoUrl,
            bankName, bankAccountNo, bankIfsc, bankBranch
        } = req.body;
        const branchId = req.body.branchId || req.user.branchId;

        if (!branchId) {
            return res.status(400).json({ error: 'Branch information is missing. Please log in again.' });
        }

        const parsedBranchId = parseInt(branchId);
        if (isNaN(parsedBranchId)) {
            return res.status(400).json({ error: 'Invalid Branch ID provided.' });
        }

        const scheme = await prisma.schemeMaster.findUnique({
            where: { id: parseInt(schemeId) },
            include: { agreements: true }
        });
        if (!scheme) return res.status(404).json({ error: 'Scheme not found' });

        const branch = await prisma.branch.findUnique({ where: { id: parsedBranchId } });
        const storeCode = branch?.storeNumber ? `${branch.storeNumber}/` : '';

        const result = await prisma.$transaction(async (tx) => {
            // Get current count for this scheme in this branch
            const count = await tx.schemeRegistration.count({
                where: {
                    schemeId: parseInt(schemeId),
                    branchId: parsedBranchId
                }
            });

            const startingNumber = scheme.appNumberStarting || 1;
            const sequence = startingNumber + count;
            const paddedSequence = sequence.toString().padStart(4, '0');

            let fyPart = '';
            if (scheme.includeFYInAppNumber !== false) {
                const now = new Date();
                const year = now.getFullYear();
                const month = now.getMonth();
                const fy = month >= 3 ? `${year}-${(year + 1).toString().slice(-2)}` : `${year - 1}-${year.toString().slice(-2)}`;
                fyPart = fy + '/';
            }

            const prefix = scheme.appNumberPrefix || 'SCH';
            const accountNumber = `${storeCode}${prefix}/${fyPart}${paddedSequence}`;

            const createdRegistration = await tx.schemeRegistration.create({
                data: {
                    accountNumber,
                    customerId: parseInt(customerId),
                    schemeId: parseInt(schemeId),
                    salesmanId: salesmanId ? parseInt(salesmanId) : null,
                    startDate: startDate ? new Date(startDate) : new Date(),
                    remarks,
                    branchId: parsedBranchId,
                    status: 'ACTIVE',
                    nomineeName,
                    nomineeRelation,
                    nomineePhone,
                    isMinor: isMinor === true || isMinor === 'true',
                    guardianName,
                    guardianRelation,
                    idProofType,
                    idProofNumber,
                    idProofUrl,
                    customerPhotoUrl,
                    bankName,
                    bankAccountNo,
                    bankIfsc,
                    bankBranch
                },
                include: { customer: true, scheme: true }
            });
            return createdRegistration;
        });

        // Trigger WhatsApp Message for Registration asynchronously
        if (result && result.customer && result.customer.phone) {
            whatsappUtils.sendTemplateMessage('schemeRegistration', result.customer.phone, {
                customer_name: result.customer.name,
                account_number: result.accountNumber,
                scheme_name: result.scheme.name,
                emi_amount: result.scheme.emiAmount.toString(),
                start_date: new Date(result.startDate).toLocaleDateString()
            }, result.branchId).catch(err => console.error("WhatsApp registration message failed:", err));
        }

        res.status(201).json(result);
    } catch (error) {
        console.error("ENROLLMENT FAILED:", error);
        require('fs').appendFileSync(require('path').join(__dirname, '../enrollment_errors.log'), `[${new Date().toISOString()}] ${error.stack}\n`);
        res.status(500).json({ error: error.message });
    }
};

// Get Registrations
exports.getAllRegistrations = async (req, res) => {
    try {
        const { branchId, status, search, id, customerId } = req.query;
        const where = {};
        if (id) where.id = parseInt(id);
        if (status) where.status = status;
        if (customerId) where.customerId = parseInt(customerId);

        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            where.branchId = req.user.branchId;
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        if (search) {
            where.OR = [
                { accountNumber: { contains: search, mode: 'insensitive' } },
                { customer: { name: { contains: search, mode: 'insensitive' } } },
                { customer: { phone: { contains: search, mode: 'insensitive' } } }
            ];
        }

        const registrations = await prisma.schemeRegistration.findMany({
            where,
            include: {
                customer: true,
                scheme: { include: { agreements: true } },
                salesman: { select: { name: true } },
                emis: {
                    include: { payment: true },
                    orderBy: { emiNumber: 'desc' }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(registrations);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Receive EMI
exports.receiveEMI = async (req, res) => {
    try {
        const { registrationId, goldWeight, goldRate, remarks, payments } = req.body;

        const reg = await prisma.schemeRegistration.findUnique({
            where: { id: parseInt(registrationId) },
            include: { scheme: { include: { agreements: true } }, emis: true, customer: true }
        });

        if (!reg) return res.status(404).json({ error: 'Registration not found' });

        // Use the branch ID from the registration record as the source of truth
        const effectiveBranchId = reg.branchId;
        if (reg.status !== 'ACTIVE') return res.status(400).json({ error: 'Scheme is not active' });

        const emiNumber = reg.emis.length + 1;
        const maxInstallments = getInstallmentCount(reg.scheme);
        if (maxInstallments && emiNumber > maxInstallments) {
            return res.status(400).json({ error: `All ${maxInstallments} installments are already completed for this scheme` });
        }

        // Ensure payments array exists and has entries
        const paymentList = Array.isArray(payments) && payments.length > 0 ? payments : [];
        if (paymentList.length === 0) {
            return res.status(400).json({ error: 'At least one payment method is required' });
        }

        const paidAmount = paymentList.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

        // Validation for MULTIPLIER type
        if (reg.scheme.emiType === 'MULTIPLIER') {
            const baseEMI = parseFloat(reg.scheme.emiAmount);
            if (paidAmount % baseEMI !== 0 || paidAmount <= 0) {
                return res.status(400).json({ error: `Total Amount must be a multiple of ₹${baseEMI} (e.g., ${baseEMI}, ${baseEMI * 2}, ${baseEMI * 3}...)` });
            }
        }

        const branch = await prisma.branch.findUnique({ where: { id: effectiveBranchId } });
        const storeCode = branch?.storeNumber ? `${branch.storeNumber}/` : '';

        // Use a transaction to ensure payment and EMI are created together
        const result = await prisma.$transaction(async (tx) => {
            // ... (original transaction logic) ...
            // Generate EMI Receipt Number
            let receiptNumber;
            if (reg.scheme.emiReceiptPrefix || reg.scheme.emiReceiptStarting) {
                const prefix = reg.scheme.emiReceiptPrefix || '';
                const startingNumber = reg.scheme.emiReceiptStarting || 1;

                // Count total EMIs for this scheme in this branch to determine sequence
                const emiCount = await tx.schemeEMI.count({
                    where: {
                        registration: { schemeId: reg.schemeId, branchId: reg.branchId }
                    }
                });

                let sequence = startingNumber + emiCount;
                let formattedSequence = sequence.toString().padStart(4, '0');

                let fyPart = '';
                if (reg.scheme.includeFYInEMIReceipt) {
                    const now = new Date();
                    const year = now.getFullYear();
                    const month = now.getMonth();
                    const fy = month >= 3 ? `${year}-${(year + 1).toString().slice(-2)}` : `${year - 1}-${year.toString().slice(-2)}`;
                    fyPart = fy + '/';
                }

                receiptNumber = `${storeCode}${prefix}${prefix ? '/' : ''}${fyPart}${formattedSequence}`;
            } else {
                // Fallback to voucher sequence if no specific config
                receiptNumber = await SequenceUtils.getNextVoucherNumber(tx, effectiveBranchId, 'SCHEME_EMI');
            }

            // Create detailed narrative for payments
            const paymentDescription = `Scheme EMI Payment - ${reg.scheme.name} | ${reg.customer.name} (${reg.customer.phone || ''}) | A/C: ${reg.accountNumber} | EMI #${emiNumber} | Receipt: ${receiptNumber}`;

            // 1. Create Payment records for accounting
            const createdPayments = [];
            for (const p of paymentList) {
                const amt = parseFloat(p.amount);
                if (amt <= 0) continue;

                let specificDescription = paymentDescription;
                if (p.bankId) {
                    try {
                        const bank = await tx.bank.findUnique({ where: { id: parseInt(p.bankId) } });
                        if (bank) {
                            specificDescription += ` | Bank: ${bank.name}`;
                        }
                    } catch (e) {
                        console.error("Error fetching bank name:", e);
                    }
                }

                const payment = await tx.payment.create({
                    data: {
                        type: 'RECEIPT',
                        amount: amt,
                        mode: p.mode || 'CASH',
                        reference: p.reference || null,
                        description: specificDescription,
                        customerId: reg.customerId,
                        branchId: effectiveBranchId,
                        paymentDate: new Date()
                    }
                });
                createdPayments.push(payment);
            }

            const primaryPaymentId = createdPayments.length > 0 ? createdPayments[0].id : null;

            // 2. Create EMI record
            const emi = await tx.schemeEMI.create({
                data: {
                    registrationId: reg.id,
                    emiNumber,
                    receiptNumber,
                    amount: paidAmount,
                    goldWeight: goldWeight ? parseFloat(goldWeight) : null,
                    goldRate: goldRate ? parseFloat(goldRate) : null,
                    paymentId: primaryPaymentId,
                    remarks
                }
            });

            // 3. Update Registration totals
            const updatedReg = await tx.schemeRegistration.update({
                where: { id: reg.id },
                data: {
                    totalPaidAmount: { increment: paidAmount },
                    totalGoldWeight: goldWeight ? { increment: parseFloat(goldWeight) } : undefined
                }
            });

            return { emi, updatedReg, payments: createdPayments };
        });

        // Trigger WhatsApp Message for EMI Receipt asynchronously
        if (reg.customer.phone) {
            whatsappUtils.sendTemplateMessage('emiReceipt', reg.customer.phone, {
                customer_name: reg.customer.name,
                amount: paidAmount.toString(),
                total_amount: paidAmount.toString(), // Support both placeholders
                receipt_no: result.emi.receiptNumber,
                bill_no: result.emi.receiptNumber, // Support [[bill_no]]
                account_number: reg.accountNumber,
                emi_no: result.emi.emiNumber.toString(),
                gold_weight: goldWeight ? goldWeight.toString() : '0',
                gold_rate: goldRate ? goldRate.toString() : '0'
            }, reg.branchId).catch(err => console.error("WhatsApp EMI message failed:", err));
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Update Registration details (general edit)
exports.updateRegistration = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            schemeId, salesmanId, startDate, remarks,
            nomineeName, nomineeRelation, nomineePhone,
            isMinor, guardianName, guardianRelation,
            idProofType, idProofNumber, idProofUrl, customerPhotoUrl,
            bankName, bankAccountNo, bankIfsc, bankBranch,
            status
        } = req.body;

        const data = {};
        if (schemeId) data.schemeId = parseInt(schemeId);
        if (salesmanId) data.salesmanId = parseInt(salesmanId);
        if (startDate) data.startDate = new Date(startDate);
        if (remarks !== undefined) data.remarks = remarks;
        if (nomineeName !== undefined) data.nomineeName = nomineeName;
        if (nomineeRelation !== undefined) data.nomineeRelation = nomineeRelation;
        if (nomineePhone !== undefined) data.nomineePhone = nomineePhone;
        if (isMinor !== undefined) data.isMinor = isMinor === true || isMinor === 'true';
        if (guardianName !== undefined) data.guardianName = guardianName;
        if (guardianRelation !== undefined) data.guardianRelation = guardianRelation;
        if (idProofType !== undefined) data.idProofType = idProofType;
        if (idProofNumber !== undefined) data.idProofNumber = idProofNumber;
        if (idProofUrl !== undefined) data.idProofUrl = idProofUrl;
        if (customerPhotoUrl !== undefined) data.customerPhotoUrl = customerPhotoUrl;
        if (bankName !== undefined) data.bankName = bankName;
        if (bankAccountNo !== undefined) data.bankAccountNo = bankAccountNo;
        if (bankIfsc !== undefined) data.bankIfsc = bankIfsc;
        if (bankBranch !== undefined) data.bankBranch = bankBranch;
        if (status) data.status = status;

        const updated = await prisma.schemeRegistration.update({
            where: { id: parseInt(id) },
            data,
            include: { customer: true, scheme: true }
        });

        res.json(updated);
    } catch (error) {
        console.error("UPDATE REGISTRATION FAILED:", error);
        res.status(500).json({ error: error.message });
    }
};

// Close Scheme
exports.closeScheme = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, remarks, otp } = req.body; // COMPLETED, CLOSED, CANCELLED

        const reg = await prisma.schemeRegistration.findUnique({
            where: { id: parseInt(id) },
            include: { scheme: { include: { agreements: true } }, emis: true }
        });

        if (!reg) return res.status(404).json({ error: 'Registration not found' });

        // OTP Validation (Require OTP to close unless specifically bypassed or not set)
        if (reg.closeOtp) {
            if (!otp) {
                return res.status(400).json({ error: 'OTP is required to close this scheme' });
            }
            if (reg.closeOtp !== otp.trim()) {
                return res.status(400).json({ error: 'Invalid OTP' });
            }
            if (reg.closeOtpExpiresAt && new Date() > new Date(reg.closeOtpExpiresAt)) {
                return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
            }
        }

        let bonusCalculated = 0;
        if (status === 'COMPLETED') {
            const eligibility = getEligibilityStatus(reg);
            if (!eligibility.eligible) {
                return res.status(400).json({ error: `Scheme benefits cannot be applied yet: ${eligibility.missing.join(', ')}` });
            }
            bonusCalculated = calculateBonus({ registration: reg });
        }

        const registration = await prisma.schemeRegistration.update({
            where: { id: parseInt(id) },
            data: {
                status,
                remarks: (remarks || '') + (bonusCalculated > 0 ? ` (Bonus: ₹${bonusCalculated})` : ''),
                closeOtp: null,
                closeOtpExpiresAt: null,
                updatedAt: new Date()
            }
        });

        res.json({ ...registration, bonusCalculated });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Generate and Send OTP for Scheme Closure
exports.generateCloseOtp = async (req, res) => {
    try {
        const { id } = req.params;
        const { target } = req.body; // 'customer' or 'management'

        const reg = await prisma.schemeRegistration.findUnique({
            where: { id: parseInt(id) },
            include: { customer: true, scheme: true }
        });

        if (!reg) return res.status(404).json({ error: 'Registration not found' });

        const settings = await prisma.whatsAppSetting.findFirst({
            where: { branchId: reg.branchId }
        });

        if (!settings || !settings.isActive || !settings.isSchemeCloseOtpActive) {
            return res.status(400).json({ error: 'WhatsApp OTP integration is not configured or active for this branch' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        await prisma.schemeRegistration.update({
            where: { id: reg.id },
            data: { closeOtp: otp, closeOtpExpiresAt: expiresAt }
        });

        const mobile = target === 'management' ? settings.managementPhone : reg.customer.phone;

        if (!mobile) {
            return res.status(400).json({ error: `No mobile number found for ${target}` });
        }

        await whatsappUtils.sendTemplateMessage('schemeCloseOtp', mobile, {
            customer_name: reg.customer.name,
            account_number: reg.accountNumber,
            otp: otp
        }, reg.branchId);

        res.json({ message: 'OTP sent successfully', target_type: target });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get EMI Receipt Details for printing
exports.getEmiReceiptDetails = async (req, res) => {
    try {
        const { id } = req.params; // emiId

        const emi = await prisma.schemeEMI.findUnique({
            where: { id: parseInt(id) },
            include: {
                registration: {
                    include: {
                        customer: true,
                scheme: { include: { agreements: true } }
                    }
                },
                payment: true
            }
        });

        if (!emi) return res.status(404).json({ error: 'EMI record not found' });

        // Fetch ALL payments associated with this receipt number
        // This handles cases where split payments were made
        const payments = await prisma.payment.findMany({
            where: {
                reference: emi.receiptNumber,
                branchId: emi.registration.branchId,
                customerId: emi.registration.customerId
            }
        });

        res.json({
            emi,
            updatedReg: emi.registration,
            payments: payments.length > 0 ? payments : (emi.payment ? [emi.payment] : [])
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// GET /due?from=...&to=...&branchId=...
exports.getPaymentsDue = async (req, res) => {
    try {
        const { from, to, branchId } = req.query;
        if (!from || !to) {
            return res.status(400).json({ error: 'Date range (from, to) is required' });
        }

        const dateFrom = new Date(from);
        const dateTo = new Date(to);

        // Normalize to start/end of day
        dateFrom.setHours(0, 0, 0, 0);
        dateTo.setHours(23, 59, 59, 999);

        const where = { status: 'ACTIVE' };
        if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
            where.branchId = req.user.branchId;
        } else if (branchId) {
            where.branchId = parseInt(branchId);
        }

        const registrations = await prisma.schemeRegistration.findMany({
            where,
            include: {
                customer: true,
                scheme: { include: { agreements: true } },
                emis: {
                    select: { emiNumber: true }
                }
            }
        });

        const dueList = [];

        registrations.forEach(reg => {
            const startDate = new Date(reg.startDate);
            const duration = getInstallmentCount(reg.scheme);
            const paidEmiNumbers = new Set(reg.emis.map(e => e.emiNumber));

            for (let i = 1; i <= duration; i++) {
                if (!paidEmiNumbers.has(i)) {
                    // Calculate due date for installment i
                    // Installment 1 is typically due at start, 2 after 1 month, etc.
                    const dueDate = addInstallmentDuration(startDate, i - 1, reg.scheme);

                    if (dueDate >= dateFrom && dueDate <= dateTo) {
                        dueList.push({
                            registrationId: reg.id,
                            accountNumber: reg.accountNumber,
                            customerName: reg.customer.name,
                            customerPhone: reg.customer.phone,
                            schemeName: reg.scheme.name,
                            emiNumber: i,
                            amountDue: reg.scheme.emiAmount || 0,
                            dueDate: dueDate,
                            emiType: reg.scheme.emiType,
                            agreementName: reg.scheme.agreements?.[0]?.name || null
                        });
                    }
                }
            }
        });

        // Sort by due date
        dueList.sort((a, b) => a.dueDate - b.dueDate);

        res.json(dueList);
    } catch (error) {
        console.error("GET DUE FAILED:", error);
        res.status(500).json({ error: error.message });
    }
};

exports.getSchemeCollectionHistory = async (req, res) => {
    try {
        const { startDate, endDate, branchId, schemeId, salesmanId, customerId, search } = req.query;

        const parseId = (id) => {
            if (!id || id === 'all' || id === 'undefined') return undefined;
            const parsed = parseInt(id);
            return isNaN(parsed) ? undefined : parsed;
        };

        const branchFilter = req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE'
            ? req.user.branchId
            : parseId(branchId);

        const where = {
            registration: {
                branchId: branchFilter,
                schemeId: parseId(schemeId),
                salesmanId: parseId(salesmanId),
                customerId: parseId(customerId),
            }
        };

        if (startDate && endDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            
            where.paymentDate = {
                gte: start,
                lte: end
            };
        }

        if (search) {
            const searchFilters = {
                OR: [
                    { receiptNumber: { contains: search, mode: 'insensitive' } },
                    { registration: { customer: { name: { contains: search, mode: 'insensitive' } } } },
                    { registration: { customer: { phone: { contains: search, mode: 'insensitive' } } } },
                    { registration: { accountNumber: { contains: search, mode: 'insensitive' } } },
                    { remarks: { contains: search, mode: 'insensitive' } },
                ]
            };

            // Combine existing where filters with the search filters using AND
            const baseWhere = { ...where };
            where.AND = [baseWhere, searchFilters];
            // Clear the original filters as they are now encapsulated in AND
            delete where.registration;
            delete where.paymentDate;
        }

        const history = await prisma.schemeEMI.findMany({
            where,
            include: {
                payment: true,
                registration: {
                    include: {
                        customer: { select: { name: true, phone: true, customerPhotoUrl: true } },
                        scheme: { select: { name: true, emiType: true } },
                        branch: { select: { name: true } },
                        salesman: { select: { name: true, profileImage: true } }
                    }
                }
            },
            orderBy: { paymentDate: 'desc' }
        });

        res.json(history);
    } catch (error) {
        console.error("GET COLLECTION HISTORY FAILED:", error);
        res.status(500).json({ error: error.message });
    }
};
