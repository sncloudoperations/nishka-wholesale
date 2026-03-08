const prisma = require('../utils/prismaClient');
const { getIO } = require('../utils/socket');

// Helper: find the branch admin for a given branchId
async function findBranchAdmin(branchId) {
    return prisma.user.findFirst({
        where: { branchId: parseInt(branchId), role: 'admin' },
        select: { id: true, name: true, username: true }
    });
}

// ──────────────────────────────────────────────────────────────────────
// POST /api/schemes/registrations/emi/:id/cancel-request
// Creates a SchemeCancellationRequest
// ──────────────────────────────────────────────────────────────────────
exports.requestCancellation = async (req, res) => {
    const { id } = req.params;
    const { reason, adminId: bodyAdminId } = req.body;
    const requestedBy = req.user;

    try {
        const emi = await prisma.schemeEMI.findUnique({
            where: { id: parseInt(id) },
            include: {
                registration: {
                    include: { customer: true, branch: true }
                }
            }
        });

        if (!emi) return res.status(404).json({ error: 'Receipt not found' });
        if (emi.status === 'CANCELLED') return res.status(400).json({ error: 'Receipt is already cancelled' });

        // Check for existing PENDING request
        const existing = await prisma.schemeCancellationRequest.findFirst({
            where: { emiId: parseInt(id), status: 'PENDING' }
        });
        if (existing) return res.status(409).json({ error: 'A cancellation request is already pending for this receipt' });

        // Find admin
        let admin;
        if (bodyAdminId) {
            admin = await prisma.user.findFirst({
                where: { id: parseInt(bodyAdminId), role: 'admin' },
                select: { id: true, name: true, username: true }
            });
        }
        if (!admin) {
            admin = await findBranchAdmin(emi.registration.branchId);
        }
        if (!admin) return res.status(422).json({ error: 'No admin found for this branch. Cannot send cancellation request.' });

        // Create the cancellation request record
        const cancelRequest = await prisma.schemeCancellationRequest.create({
            data: {
                emiId: parseInt(id),
                requestedById: requestedBy.id,
                adminId: admin.id,
                status: 'PENDING',
                reason: reason || null
            }
        });

        // Build JSON payload for chat notification
        const finalPayload = JSON.stringify({
            __type: 'SCHEME_CANCEL_REQUEST',
            requestId: cancelRequest.id,
            emiId: emi.id,
            receiptNumber: emi.receiptNumber,
            customerName: emi.registration.customer.name,
            amount: emi.amount,
            requestedBy: requestedBy.name || requestedBy.username,
            reason: reason || 'No reason provided'
        });

        // Send internal chat message to admin
        await prisma.chatMessage.create({
            data: {
                senderId: requestedBy.id,
                receiverId: admin.id,
                message: finalPayload,
                isRead: false
            }
        });

        // Emit via socket
        try {
            const io = getIO();
            io.to(`user_${admin.id}`).emit('new_notification', {
                type: 'SCHEME_CANCEL_REQUEST',
                title: '🚫 Scheme Receipt Cancellation',
                message: `${requestedBy.name || requestedBy.username} wants to cancel Receipt #${emi.receiptNumber}`,
                senderId: requestedBy.id,
                senderName: requestedBy.name || requestedBy.username
            });
        } catch (socketErr) {
            console.warn('Socket emit failed (non-fatal):', socketErr.message);
        }

        res.json({ message: 'Cancellation request sent to admin', requestId: cancelRequest.id });
    } catch (err) {
        console.error('requestCancellation error:', err);
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// PUT /api/schemes/registrations/emi/cancel-request/:reqId
// Admin approves or rejects. Body: { decision: 'APPROVED'|'REJECTED', adminNote? }
// ──────────────────────────────────────────────────────────────────────
exports.respondToCancellation = async (req, res) => {
    const { reqId } = req.params;
    const { decision, adminNote } = req.body;
    const admin = req.user;

    if (!['APPROVED', 'REJECTED'].includes(decision)) {
        return res.status(400).json({ error: 'decision must be APPROVED or REJECTED' });
    }
    if (admin.role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can approve/reject cancellation requests' });
    }

    try {
        const cancelReq = await prisma.schemeCancellationRequest.findUnique({
            where: { id: parseInt(reqId) },
            include: { emi: { include: { registration: true } } }
        });
        if (!cancelReq) return res.status(404).json({ error: 'Cancellation request not found' });
        if (cancelReq.status !== 'PENDING') return res.status(409).json({ error: `Request is already ${cancelReq.status}` });

        if (decision === 'REJECTED') {
            await prisma.schemeCancellationRequest.update({
                where: { id: parseInt(reqId) },
                data: { status: 'REJECTED', adminNote: adminNote || null }
            });
            return res.json({ message: 'Cancellation request rejected' });
        }

        // APPROVED: Perform the reversal
        await prisma.$transaction(async (tx) => {
            // 1. Update EMI status
            await tx.schemeEMI.update({
                where: { id: cancelReq.emiId },
                data: { status: 'CANCELLED' }
            });

            // 2. Reverse parent registration totals
            await tx.schemeRegistration.update({
                where: { id: cancelReq.emi.registrationId },
                data: {
                    totalPaidAmount: { decrement: cancelReq.emi.amount },
                    totalGoldWeight: cancelReq.emi.goldWeight ? { decrement: cancelReq.emi.goldWeight } : undefined
                }
            });

            // 3. Mark the associated payment reversed (optional audit log in description)
            if (cancelReq.emi.paymentId) {
                await tx.payment.update({
                    where: { id: cancelReq.emi.paymentId },
                    data: {
                        description: `[REVERSED] ${cancelReq.reason || 'Cancellation'} | Original: ${cancelReq.emi.remarks || ''}`
                    }
                });
            }

            // 4. Update request status
            await tx.schemeCancellationRequest.update({
                where: { id: parseInt(reqId) },
                data: { status: 'APPROVED', adminNote: adminNote || null }
            });
        });

        // Notify requester via socket
        try {
            const io = getIO();
            io.to(`user_${cancelReq.requestedById}`).emit('scheme_cancel_response', {
                requestId: cancelReq.id,
                emiId: cancelReq.emiId,
                status: decision,
                adminNote: adminNote || null
            });
        } catch (socketErr) { }

        res.json({ message: `Cancellation approved and reversed`, requestId: cancelReq.id, status: decision });
    } catch (err) {
        console.error('respondToCancellation error:', err);
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// GET /api/schemes/registrations/emi/:id/cancel-status
// ──────────────────────────────────────────────────────────────────────
exports.getCancellationStatus = async (req, res) => {
    const { id } = req.params;
    try {
        const latest = await prisma.schemeCancellationRequest.findFirst({
            where: { emiId: parseInt(id) },
            orderBy: { createdAt: 'desc' },
            select: { id: true, status: true, reason: true, adminNote: true, createdAt: true, admin: { select: { name: true } } }
        });
        res.json(latest || { status: 'NONE' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
