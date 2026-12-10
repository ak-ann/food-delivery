'use strict';

// Список origin, которым разрешены CORS-запросы и Socket.IO handshake.
// Значения можно переопределить переменной окружения CLIENT_ORIGINS
// (список через запятую), например:
// CLIENT_ORIGINS=http://localhost:5173,https://food.example.com
const DEFAULT_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://localhost'
];

function getAllowedOrigins() {
    const fromEnv = (process.env.CLIENT_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    return fromEnv.length > 0 ? fromEnv : DEFAULT_ORIGINS;
}

module.exports = {
    getAllowedOrigins
};
