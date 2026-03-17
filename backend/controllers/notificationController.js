const prisma = require('../utils/prismaClient');

// Get user notifications
exports.getNotifications = async (req, res) => {
    const userId = req.user.id;

    try {
        const notifications = await prisma.notification.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 20 // Last 20 notifications
        });
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    try {
        const numericId = parseInt(id);
        if (isNaN(numericId)) {
            return res.status(400).json({ error: 'Invalid notification ID' });
        }

        // Use updateMany to avoid throwing if record doesn't exist (e.g. already deleted)
        const result = await prisma.notification.updateMany({
            where: { id: numericId, userId },
            data: { isRead: true }
        });

        res.json({ 
            message: 'Notification marked as read',
            count: result.count 
        });
    } catch (error) {
        console.error('Error marking notification as read:', error);
        res.status(500).json({ error: 'Failed to mark notification as read' });
    }
};

// Create a new notification (Utility function for subsequent use)
exports.createNotification = async (userId, title, message, type = 'INFO', link = null) => {
    try {
        const notification = await prisma.notification.create({
            data: {
                userId,
                title,
                message,
                type,
                link
            }
        });

        // Trigger socket alert (Fire and Forget)
        try {
            const { getIO } = require('../utils/socket');
            const io = getIO();
            if (io) {
                io.to(`user_${userId}`).emit('new_notification', notification);
            }
        } catch (socketError) {
            console.warn('Socket emission failed:', socketError.message);
            // Non-critical, continue
        }

        return notification;
    } catch (error) {
        console.error('Error creating notification:', error);
        throw error; // Re-throw to caller if DB insert fails
    }
};
