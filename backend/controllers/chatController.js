const prisma = require('../utils/prismaClient');

// Get message history between two users with pagination
exports.getMessages = async (req, res) => {
    const { otherUserId } = req.params;
    const userId = req.user.id;
    const { page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    try {
        const messages = await prisma.chatMessage.findMany({
            where: {
                OR: [
                    { senderId: userId, receiverId: parseInt(otherUserId) },
                    { senderId: parseInt(otherUserId), receiverId: userId }
                ]
            },
            orderBy: { createdAt: 'desc' }, // Latest first for pagination
            skip: skip,
            take: parseInt(limit)
        });

        // Return in chronological order
        res.json(messages.reverse());
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Send a new message (persisting to DB) with attachment support
exports.sendMessage = async (req, res) => {
    const { receiverId, message, attachmentType, attachmentName } = req.body;
    const senderId = req.user.id;

    let attachmentUrl = null;
    if (req.file) {
        attachmentUrl = `/uploads/chat/${req.file.filename}`;
    }

    // Security check: Prevent regular users from spoofing system message cards
    if (message) {
        try {
            const parsed = JSON.parse(message);
            if (parsed && typeof parsed === 'object' && parsed.__type) {
                const blockedTypes = ['VOUCHER_REDEMPTION_OTP', 'EDIT_REQUEST', 'BARCODE_EDIT_REQUEST'];
                if (blockedTypes.includes(parsed.__type)) {
                    return res.status(403).json({ error: 'Forbidden: Cannot send reserved system message payloads manually.' });
                }
            }
        } catch (e) {
            // Not a JSON message, let it pass normally as plain text
        }
    }

    try {
        const chatMessage = await prisma.chatMessage.create({
            data: {
                senderId,
                receiverId: parseInt(receiverId),
                message: message || null,
                attachmentUrl,
                attachmentType: attachmentType || (req.file ? req.file.mimetype.startsWith('image/') ? 'IMAGE' : 'FILE' : null),
                attachmentName: attachmentName || (req.file ? req.file.originalname : null)
            }
        });
        res.status(201).json(chatMessage);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Search messages in a conversation
exports.searchMessages = async (req, res) => {
    const { otherUserId } = req.params;
    const { query } = req.query;
    const userId = req.user.id;

    if (!query) return res.json([]);

    try {
        const messages = await prisma.chatMessage.findMany({
            where: {
                AND: [
                    {
                        OR: [
                            { senderId: userId, receiverId: parseInt(otherUserId) },
                            { senderId: parseInt(otherUserId), receiverId: userId }
                        ]
                    },
                    {
                        OR: [
                            { message: { contains: query, mode: 'insensitive' } },
                            { attachmentName: { contains: query, mode: 'insensitive' } }
                        ]
                    }
                ]
            },
            orderBy: { createdAt: 'desc' },
            take: 20
        });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get list of active conversations for a user
exports.getConversations = async (req, res) => {
    const userId = req.user.id;

    try {
        // Run essential queries in parallel for performance
        const [users, lastMessages, unreadCounts] = await Promise.all([
            // 1. Get all users (except current)
            prisma.user.findMany({
                where: { id: { not: userId }, isActive: true },
                select: {
                    id: true,
                    username: true,
                    name: true,
                    role: true,
                    profileImage: true,
                    isOnline: true,
                    lastSeen: true,
                    branch: { select: { name: true } }
                }
            }),
            // 2. Get last message timestamps for sorting
            prisma.chatMessage.groupBy({
                by: ['senderId', 'receiverId'],
                where: {
                    OR: [{ senderId: userId }, { receiverId: userId }]
                },
                _max: {
                    createdAt: true
                }
            }),
            // 3. Get unread counts
            prisma.chatMessage.groupBy({
                by: ['senderId'],
                where: {
                    receiverId: userId,
                    isRead: false
                },
                _count: {
                    id: true
                }
            })
        ]);

        const lastMessageMap = {};
        lastMessages.forEach(m => {
            const otherPeer = m.senderId === userId ? m.receiverId : m.senderId;
            const currentMax = lastMessageMap[otherPeer];
            const candidateMax = m._max.createdAt;
            if (!currentMax || candidateMax > currentMax) {
                lastMessageMap[otherPeer] = candidateMax;
            }
        });

        const countsMap = unreadCounts.reduce((acc, curr) => {
            acc[curr.senderId] = curr._count.id;
            return acc;
        }, {});

        const result = users.map(user => ({
            ...user,
            unreadCount: countsMap[user.id] || 0,
            lastMessageAt: lastMessageMap[user.id] || null
        }));

        // Sort: Unread first, then by last message timestamp
        result.sort((a, b) => {
            if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
            if (a.unreadCount === 0 && b.unreadCount > 0) return 1;

            const timeA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
            const timeB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
            return timeB - timeA;
        });

        res.json(result);
    } catch (error) {
        console.error('Chat Conversations Error:', error);
        res.status(500).json({ error: 'Failed to load conversations', details: error.message });
    }
};

// Mark messages as read
exports.markAsRead = async (req, res) => {
    const { senderId } = req.params;
    const userId = req.user.id;

    if (!senderId || isNaN(parseInt(senderId))) {
        return res.status(400).json({ error: 'Invalid sender ID' });
    }

    try {
        await prisma.chatMessage.updateMany({
            where: {
                senderId: parseInt(senderId),
                receiverId: userId,
                isRead: false
            },
            data: { isRead: true }
        });
        res.json({ message: 'Messages marked as read' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
