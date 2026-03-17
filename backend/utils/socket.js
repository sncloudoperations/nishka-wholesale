const { Server } = require("socket.io");
const prisma = require('./prismaClient');

let io;

const initSocket = (server) => {
    io = new Server(server, {
        cors: {
            origin: (origin, callback) => {
                const allowedOrigins = [
                    'http://localhost:3000',
                    'http://127.0.0.1:3000',
                    process.env.FRONTEND_URL || ''
                ].filter(Boolean);

                if (!origin || allowedOrigins.includes(origin)) {
                    callback(null, true);
                } else if (!process.env.FRONTEND_URL) {
                     // Development Fallback
                     callback(null, true);
                } else {
                    console.error(`Socket CORS rejected origin: ${origin}`);
                    callback(new Error('Not allowed by CORS'));
                }
            },
            methods: ["GET", "POST"],
            credentials: true
        },
        pingTimeout: 60000,
        pingInterval: 25000,
        // DevOps Parity: Force websockets first to prevent Nginx 502/Drop polling errors 
        transports: ['websocket', 'polling']
    });

    io.on("connection", (socket) => {
        console.log(`User connected: ${socket.id}`);

        socket.on("join_room", async (userId) => {
            socket.join(`user_${userId}`);
            socket.userId = userId; // Store userId in socket session
            console.log(`User ${userId} joined room user_${userId}`);

            // Update Online Status to ONLINE
            try {
                await prisma.user.update({
                    where: { id: parseInt(userId) },
                    data: { isOnline: true }
                });
                io.emit("user_status_update", { userId: parseInt(userId), isOnline: true });
            } catch (error) {
                console.error("Error updating online status:", error);
            }
        });

        socket.on("send_message", (data) => {
            // Data: { senderId, receiverId, message, createdAt }
            const { receiverId } = data;
            io.to(`user_${receiverId}`).emit("receive_message", data);

            // Also notify the receiver about a new notification if needed
            io.to(`user_${receiverId}`).emit("new_notification", {
                type: "MESSAGE",
                title: "New Message",
                message: data.message,
                senderId: data.senderId
            });
        });

        socket.on("disconnect", async () => {
            console.log("User disconnected", socket.id);

            if (socket.userId) {
                // Update Online Status to OFFLINE
                try {
                    const lastSeen = new Date();
                    await prisma.user.update({
                        where: { id: parseInt(socket.userId) },
                        data: { isOnline: false, lastSeen: lastSeen }
                    });
                    io.emit("user_status_update", { userId: parseInt(socket.userId), isOnline: false, lastSeen: lastSeen });
                } catch (error) {
                    console.error("Error updating offline status:", error);
                }
            }
        });
    });

    return io;
};

const getIO = () => {
    if (!io) {
        throw new Error("Socket.io not initialized!");
    }
    return io;
};

module.exports = { initSocket, getIO };
