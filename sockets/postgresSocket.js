
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { getAllowedOrigins } = require('../config/allowedOrigins');

function initPostgresSocket(server) {
    const io = new Server(server, {
        cors: {
            origin: getAllowedOrigins(),
            methods: ['GET', 'POST']
        }
    });

    // Проверка авторизации администратора
    io.use((socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error('Токен отсутствует'));
            }

            const user = jwt.verify(token, process.env.JWT_SECRET);

            if (user.role !== 'admin') {
                return next(
                    new Error('Доступ разрешён только администраторам')
                );
            }

            socket.user = user;
            next();
        } catch (error) {
            next(new Error('Недействительный токен'));
        }
    });

    io.on('connection', (socket) => {
        console.log(
            `Администратор ${socket.user.email} подключился`,
            socket.id
        );

        // Подключение к комнате заказов PostgreSQL
        socket.on('join room', (room) => {
            if (room !== 'postgres-orders') {
                return;
            }

            socket.join(room);

            console.log(
                `${socket.user.email} вошёл в комнату ${room}`
            );

            socket.to(room).emit('user presence', {
                message: 'Администратор подключился',
                email: socket.user.email,
                connected: true
            });
        });

        // Выход из комнаты
        socket.on('leave room', (room) => {
            if (room !== 'postgres-orders') {
                return;
            }

            socket.leave(room);

            socket.to(room).emit('user presence', {
                message: 'Администратор покинул комнату',
                email: socket.user.email,
                connected: false
            });
        });

        // Уведомление об отключении
        socket.on('disconnecting', () => {
            if (socket.rooms.has('postgres-orders')) {
                socket.to('postgres-orders').emit('user presence', {
                    message: 'Администратор отключился',
                    email: socket.user.email,
                    connected: false
                });
            }
        });

        socket.on('disconnect', (reason) => {
            console.log(
                `Администратор ${socket.user.email} отключился`,
                reason
            );
        });
    });

    return io;
}

module.exports = initPostgresSocket;
