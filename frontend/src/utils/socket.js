import { io } from "socket.io-client";
import { getSocketUrl } from "./env";

const SOCKET_URL = getSocketUrl();

let socket;

export const initSocket = (userId) => {
    if (socket) return socket;

    socket = io(SOCKET_URL);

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
