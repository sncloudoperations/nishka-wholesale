const prisma = require('../utils/prismaClient');
const { getIO } = require('../utils/socket');

// ──────────────────────────────────────────────────────────────────────
// Helper: find the branch admin for a given branchId
// ──────────────────────────────────────────────────────────────────────
async function findBranchAdmin(branchId) {
    return prisma.user.findFirst({
        where: { branchId: parseInt(branchId), role: 'admin' },
        select: { id: true, name: true, username: true }
    });
}

// ──────────────────────────────────────────────────────────────────────
// POST /api/sales/:id/edit-request
// Creates a SaleEditRequest and sends an internal chat message to admin
// ──────────────────────────────────────────────────────────────────────
exports.requestEdit = async (req, res) => {
    const { id } = req.params;
    const { reason, adminId: bodyAdminId } = req.body;
    const requestedBy = req.user;

    try {
        const sale = await prisma.sale.findUnique({
            where: { id: parseInt(id) },
            include: { customer: true, branch: true }
        });
        if (!sale) return res.status(404).json({ error: 'Invoice not found' });
        if (sale.status === 'cancelled') return res.status(400).json({ error: 'Cancelled invoices cannot be edited' });

        // Check for existing PENDING request
        const existing = await prisma.saleEditRequest.findFirst({
            where: { saleId: parseInt(id), status: 'PENDING' }
        });
        if (existing) return res.status(409).json({ error: 'An edit request is already pending for this invoice', requestId: existing.id });

        // Find admin — use selected adminId if provided, else auto-find
        let admin;
        if (bodyAdminId) {
            admin = await prisma.user.findFirst({
                where: { id: parseInt(bodyAdminId), role: 'admin' },
                select: { id: true, name: true, username: true }
            });
        }
        if (!admin) {
            admin = await findBranchAdmin(sale.branchId);
        }
        if (!admin) return res.status(422).json({ error: 'No admin found for this branch. Cannot send edit request.' });

        // Create the edit request record
        const editRequest = await prisma.saleEditRequest.create({
            data: {
                saleId: parseInt(id),
                requestedById: requestedBy.id,
                adminId: admin.id,
                status: 'PENDING',
                reason: reason || null
            }
        });

        // Build JSON payload that ChatSidebar will parse as a special card
        const finalPayload = JSON.stringify({
            __type: 'EDIT_REQUEST',
            requestId: editRequest.id,
            saleId: sale.id,
            invoiceNumber: sale.invoiceNumber,
            customerName: sale.customer?.name || 'Walk-in',
            requestedBy: requestedBy.name || requestedBy.username,
            reason: reason || 'No reason provided'
        });

        // Send internal chat message to admin
        const chatMessage = await prisma.chatMessage.create({
            data: {
                senderId: requestedBy.id,
                receiverId: admin.id,
                message: finalPayload,
                isRead: false
            },
            include: {
                sender: { select: { id: true, name: true, username: true, profileImage: true } }
            }
        });

        // Emit via socket so admin sees it in real-time
        try {
            const io = getIO();
            // 1. Deliver into the open chat conversation
            io.to(`user_${admin.id}`).emit('receive_message', {
                ...chatMessage,
                senderId: requestedBy.id,
                receiverId: admin.id
            });
            // 2. Also send a notification badge so admin notices even without chat open
            io.to(`user_${admin.id}`).emit('new_notification', {
                type: 'EDIT_REQUEST',
                title: '📝 Invoice Edit Request',
                message: `${requestedBy.name || requestedBy.username} wants to edit Invoice #${sale.invoiceNumber}`,
                senderId: requestedBy.id,
                senderName: requestedBy.name || requestedBy.username
            });
        } catch (socketErr) {
            console.warn('Socket emit failed (non-fatal):', socketErr.message);
        }

        res.json({ message: 'Edit request sent to admin', requestId: editRequest.id, adminName: admin.name, adminId: admin.id });
    } catch (err) {
        console.error('requestEdit error:', err);
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// PUT /api/sales/edit-request/:reqId
// Admin approves or rejects.  Body: { decision: 'APPROVED'|'REJECTED', adminNote? }
// ──────────────────────────────────────────────────────────────────────
exports.respondToRequest = async (req, res) => {
    const { reqId } = req.params;
    const { decision, adminNote } = req.body;
    const admin = req.user;

    if (!['APPROVED', 'REJECTED'].includes(decision)) {
        return res.status(400).json({ error: 'decision must be APPROVED or REJECTED' });
    }
    if (admin.role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can approve/reject edit requests' });
    }

    try {
        const editReq = await prisma.saleEditRequest.findUnique({
            where: { id: parseInt(reqId) },
            include: { sale: true, requestedBy: { select: { id: true, name: true } } }
        });
        if (!editReq) return res.status(404).json({ error: 'Edit request not found' });
        if (editReq.status !== 'PENDING') return res.status(409).json({ error: `Request is already ${editReq.status}` });

        // Update request status
        const updated = await prisma.saleEditRequest.update({
            where: { id: parseInt(reqId) },
            data: { status: decision, adminNote: adminNote || null }
        });

        // Notify the requester via socket
        try {
            const io = getIO();
            io.to(`user_${editReq.requestedById}`).emit('edit_request_response', {
                requestId: updated.id,
                saleId: editReq.saleId,
                invoiceNumber: editReq.sale.invoiceNumber,
                status: decision,
                adminNote: adminNote || null
            });
        } catch (socketErr) {
            console.warn('Socket emit failed (non-fatal):', socketErr.message);
        }

        res.json({ message: `Edit request ${decision.toLowerCase()}`, requestId: updated.id, status: decision });
    } catch (err) {
        console.error('respondToRequest error:', err);
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// GET /api/sales/:id/edit-request/status
// Returns the latest edit request status for a given sale (polling endpoint)
// ──────────────────────────────────────────────────────────────────────
exports.getRequestStatus = async (req, res) => {
    const { id } = req.params;
    try {
        const latest = await prisma.saleEditRequest.findFirst({
            where: { saleId: parseInt(id) },
            orderBy: { createdAt: 'desc' },
            select: { id: true, status: true, reason: true, adminNote: true, createdAt: true, admin: { select: { name: true } } }
        });
        res.json(latest || { status: 'NONE' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// GET /api/sales/edit-request/:reqId/status
// Returns the status of a SPECIFIC edit request
// ──────────────────────────────────────────────────────────────────────
exports.getSpecificRequestStatus = async (req, res) => {
    const { reqId } = req.params;
    try {
        const sr = await prisma.saleEditRequest.findUnique({
            where: { id: parseInt(reqId) },
            select: { id: true, status: true, adminNote: true }
        });
        if (!sr) return res.status(404).json({ error: 'Request not found' });
        res.json(sr);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// GET /api/sales/branch-admins  — list all admins in the logged-in user's branch
// ──────────────────────────────────────────────────────────────────────
exports.getBranchAdmins = async (req, res) => {
    const branchId = req.user?.branchId;
    if (!branchId) return res.status(400).json({ error: 'User has no branch assigned' });
    try {
        const admins = await prisma.user.findMany({
            where: { branchId: parseInt(branchId), role: 'admin' },
            select: { id: true, name: true, username: true }
        });
        res.json(admins);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// GET /api/sales/approval-history
// Lists all SaleEditRequests with sale, requester and admin info.
// Admins see all requests for their branch; other roles see only their own.
// Query params: status, dateFrom, dateTo, search (invoice number)
// ──────────────────────────────────────────────────────────────────────
exports.getApprovalHistory = async (req, res) => {
    const { status, dateFrom, dateTo, search } = req.query;
    const user = req.user;

    try {
        const where = {};

        // Role-based scoping
        if (user.role !== 'admin') {
            where.requestedById = user.id;
        } else if (user.branchId) {
            // Admin: filter by branch via the sale's branchId
            where.sale = { branchId: parseInt(user.branchId) };
        }

        // Status filter
        if (status && status !== 'ALL') {
            where.status = status;
        }

        // Date range filter
        if (dateFrom || dateTo) {
            where.createdAt = {};
            if (dateFrom) where.createdAt.gte = new Date(dateFrom);
            if (dateTo) {
                const end = new Date(dateTo);
                end.setHours(23, 59, 59, 999);
                where.createdAt.lte = end;
            }
        }

        // Invoice number search
        if (search) {
            where.sale = {
                ...(where.sale || {}),
                invoiceNumber: { contains: search, mode: 'insensitive' }
            };
        }

        const records = await prisma.saleEditRequest.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                sale: { select: { id: true, invoiceNumber: true, customer: { select: { name: true } } } },
                requestedBy: { select: { id: true, name: true, username: true } },
                admin: { select: { id: true, name: true, username: true } }
            }
        });

        res.json(records);
    } catch (err) {
        console.error('getApprovalHistory error:', err);
        res.status(500).json({ error: err.message });
    }
};

exports.getSaleById = async (req, res) => {
    const { id } = req.params;
    try {
        const sale = await prisma.sale.findUnique({
            where: { id: parseInt(id) },
            include: {
                customer: true,
                salesman: { select: { id: true, name: true } },
                items: {
                    include: {
                        product: true,
                        stones: { include: { stone: true } }
                    }
                },
                branch: { select: { id: true, name: true, users: { select: { id: true, name: true, role: true } } } }
            }
        });
        if (!sale) return res.status(404).json({ error: 'Sale not found' });
        res.json(sale);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ──────────────────────────────────────────────────────────────────────
// PUT /api/sales/:id  — update editable fields after APPROVED request
// Editable: customerId, salesmanId, items (quantity, makingCharge, stoneCharges, metalRate)
// Non-editable: invoiceNumber, saleDate
// ──────────────────────────────────────────────────────────────────────
exports.updateSale = async (req, res) => {
    const { id } = req.params;
    const { customerId, salesmanId, items, requestId } = req.body;

    try {
        // Verify there's an APPROVED request for this sale
        const approvedReq = requestId
            ? await prisma.saleEditRequest.findFirst({ where: { id: parseInt(requestId), saleId: parseInt(id), status: 'APPROVED' } })
            : await prisma.saleEditRequest.findFirst({ where: { saleId: parseInt(id), status: 'APPROVED' } });

        if (!approvedReq) {
            return res.status(403).json({ error: 'No approved edit request found. Cannot update invoice.' });
        }

        // Build update data for the Sale record
        const saleUpdate = {};
        if (customerId !== undefined) saleUpdate.customerId = customerId ? parseInt(customerId) : null;
        if (salesmanId !== undefined) saleUpdate.salesmanId = salesmanId ? parseInt(salesmanId) : null;

        await prisma.$transaction(async (tx) => {
            // Update sale header
            await tx.sale.update({ where: { id: parseInt(id) }, data: saleUpdate });

            // Update line items
            if (items && Array.isArray(items)) {
                for (const item of items) {
                    if (!item.id) continue;
                    const itemUpdate = {};
                    if (item.quantity !== undefined) itemUpdate.quantity = parseInt(item.quantity);
                    if (item.makingCharge !== undefined) itemUpdate.makingCharge = parseFloat(item.makingCharge);
                    if (item.stoneCharges !== undefined) itemUpdate.stoneCharges = parseFloat(item.stoneCharges);
                    if (item.metalRate !== undefined) itemUpdate.metalRate = parseFloat(item.metalRate);
                    if (Object.keys(itemUpdate).length > 0) {
                        await tx.saleItem.update({ where: { id: parseInt(item.id) }, data: itemUpdate });
                    }
                }
            }

            // Mark the request as consumed (so it can't be reused)
            await tx.saleEditRequest.update({
                where: { id: approvedReq.id },
                data: { status: 'CONSUMED' }
            });
        });

        // Return the updated sale
        const updated = await prisma.sale.findUnique({
            where: { id: parseInt(id) },
            include: {
                customer: true,
                salesman: { select: { id: true, name: true } },
                items: {
                    include: {
                        product: true,
                        stones: { include: { stone: true } }
                    }
                }
            }
        });

        res.json({ message: 'Invoice updated successfully', sale: updated });
    } catch (err) {
        console.error('updateSale error:', err);
        res.status(500).json({ error: err.message });
    }
};
