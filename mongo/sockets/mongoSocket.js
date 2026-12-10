
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { getAllowedOrigins } = require('../../config/allowedOrigins');

function initMongoSocket(server) {
    const io = new Server(server, {
        cors: {
            origin: getAllowedOrigins(),
            methods: ['GET', 'POST']
        }
    });

    io.use((socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error('Токен отсутствует'));
            }

            const user = jwt.verify(token, process.env.JWT_SECRET);

            if (user.role !== 'admin') {
                return next(new Error('Доступ только для администратора'));
            }

            socket.user = user;
            next();
        } catch (error) {
            next(new Error('Недействительный токен'));
        }
    });

    io.on('connection', (socket) => {
        console.log(
            `MongoDB: администратор ${socket.user.email} подключился`,
            socket.id
        );

        socket.on('join room', (room) => {
            if (room !== 'mongo-orders') {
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

        socket.on('leave room', (room) => {
            if (room !== 'mongo-orders') {
                return;
            }

            socket.leave(room);

            socket.to(room).emit('user presence', {
                message: 'Администратор покинул комнату',
                email: socket.user.email,
                connected: false
            });
        });

        socket.on('disconnecting', () => {
            for (const room of socket.rooms) {
                if (room === 'mongo-orders') {
                    socket.to(room).emit('user presence', {
                        message: 'Администратор отключился',
                        email: socket.user.email,
                        connected: false
                    });
                }
            }
        });

        socket.on('disconnect', (reason) => {
            console.log(
                `MongoDB: администратор ${socket.user.email} отключился`,
                reason
            );
        });
    });

    return io;
}

module.exports = initMongoSocket;
