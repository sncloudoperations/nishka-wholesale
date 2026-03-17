import { io } from "socket.io-client";
import { getSocketUrl } from "./env";

const SOCKET_URL = getSocketUrl();

let socket;

export const initSocket = (userId) => {
    if (socket) return socket;

    socket = io(SOCKET_URL, {
        transports: ["websocket"],         // Force native WS to bypass HTTP polling proxy drops
        reconnectionAttempts: 7,           // Stop endlessly attempting if completely down
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
        timeout: 20000,
        autoConnect: true,
    });

    socket.on("connect", () => {
        console.log("Connected to Socket.io server");
        socket.emit("join_room", userId);
    });

    return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};
