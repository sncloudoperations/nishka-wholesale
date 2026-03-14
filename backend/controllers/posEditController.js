const { PrismaClient } = require('../generated/client_v3');
const prisma = new PrismaClient();
const { getIO } = require('../utils/socket');

// POST /api/pos/edit-request/create
exports.createRequest = async (req, res) => {
    const { barcodeNo, reason, adminId, proposedRate, proposedMaking } = req.body;
    const requestedById = req.user.id;
    const branchId = req.user.branchId;

    if (!branchId) {
        return res.status(400).json({ error: 'User is not assigned to any branch.' });
    }

    try {
        // Check for existing PENDING request for this barcode in this branch
        const existing = await prisma.posEditRequest.findFirst({
            where: { barcodeNo, branchId, status: 'PENDING' }
        });

        if (existing) {
            return res.status(409).json({ error: 'An edit request is already pending for this item.' });
        }

        // Resolve admin: use provided adminId or find a branch admin
        let resolvedAdminId = adminId ? parseInt(adminId) : null;
        if (!resolvedAdminId) {
            const admin = await prisma.user.findFirst({
                where: { role: 'admin', branchId, isActive: true }
            });
            if (!admin) return res.status(400).json({ error: 'No admin found to send request to.' });
            resolvedAdminId = admin.id;
        }

        const editReq = await prisma.posEditRequest.create({
            data: {
                barcodeNo,
                requestedById,
                adminId: resolvedAdminId,
                branchId,
                reason: reason || null,
                proposedRate: proposedRate ? parseFloat(proposedRate) : null,
                proposedMaking: proposedMaking || null,
                status: 'PENDING'
            },
            include: { admin: { select: { id: true, name: true, username: true } } }
        });

        // Send chat message
        const payload = JSON.stringify({
            __type: 'POS_EDIT_REQUEST',
            requestId: editReq.id,
            barcodeNo,
            requestedBy: req.user.name || req.user.username,
            reason: reason || 'No reason provided',
            proposedRate: proposedRate,
            proposedMaking: proposedMaking
        });

        const chatMsg = await prisma.chatMessage.create({
            data: {
                senderId: requestedById,
                receiverId: resolvedAdminId,
                message: payload,
                isRead: false
            }
        });

        // Emit via socket
        try {
            const io = getIO();
            io.to(`user_${resolvedAdminId}`).emit('receive_message', { ...chatMsg, senderId: requestedById, receiverId: resolvedAdminId });
            io.to(`user_${resolvedAdminId}`).emit('new_notification', {
                type: 'POS_EDIT_REQUEST',
                title: '🛒 POS Edit Request',
                message: `${req.user.name || req.user.username} wants to edit POS item ${barcodeNo}`
            });
        } catch (socketErr) {
            console.error('Socket emission failed:', socketErr);
        }

        res.json({ message: 'Request sent successfully', requestId: editReq.id });
    } catch (error) {
        console.error('Create POS Edit Request Error:', error);
        res.status(500).json({ error: error.message });
    }
};

// POST /api/pos/edit-request/:id/respond
exports.respondToRequest = async (req, res) => {
    const { id } = req.params;
    const { decision } = req.body; // 'APPROVED' or 'REJECTED'
    const adminId = req.user.id;

    if (!['APPROVED', 'REJECTED'].includes(decision)) {
        return res.status(400).json({ error: 'Invalid decision' });
    }

    try {
        const editReq = await prisma.posEditRequest.findUnique({
            where: { id: parseInt(id) }
        });

        if (!editReq) return res.status(404).json({ error: 'Request not found' });
        if (editReq.status !== 'PENDING') return res.status(400).json({ error: 'Request is already processed' });

        const updated = await prisma.posEditRequest.update({
            where: { id: parseInt(id) },
            data: {
                status: decision,
                updatedAt: new Date()
            }
        });

        // Notify requester via socket (or they might be polling)
        try {
            const io = getIO();
            io.to(`user_${updated.requestedById}`).emit('pos_edit_response', {
                requestId: updated.id,
                barcodeNo: updated.barcodeNo,
                status: updated.status
            });
            
            io.to(`user_${updated.requestedById}`).emit('new_notification', {
                type: 'POS_EDIT_RESPONSE',
                title: updated.status === 'APPROVED' ? '✅ Request Approved' : '❌ Request Rejected',
                message: `Your request to edit item ${updated.barcodeNo} has been ${updated.status.toLowerCase()}.`
            });
        } catch (socketErr) {
            console.error('Socket emission failed:', socketErr);
        }

        res.json({ message: `Request ${decision.toLowerCase()} successfully`, status: updated.status });
    } catch (error) {
        console.error('Respond to POS Edit Request Error:', error);
        res.status(500).json({ error: error.message });
    }
};

// GET /api/pos/edit-request/status/:barcodeNo
exports.getRequestStatus = async (req, res) => {
    const { barcodeNo } = req.params;
    const branchId = req.user.branchId;

    try {
        const lastRequest = await prisma.posEditRequest.findFirst({
            where: {
                barcodeNo,
                branchId,
                requestedById: req.user.id
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(lastRequest || { status: 'NONE' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
