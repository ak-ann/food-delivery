
import { io } from 'socket.io-client';

const SOCKET_URLS = {
    postgres: 'http://localhost:3000',
    mongo: 'http://localhost:3001'
};

export function createSocket(database, token) {
    const socket = io(SOCKET_URLS[database], {
        autoConnect: false,
        auth: {
            token
        },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
    });

    return socket;
}
