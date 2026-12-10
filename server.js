
const express = require('express');
const http = require('http');
const cors = require('cors');

require('dotenv').config();

const initPostgresSocket = require('./sockets/postgresSocket');
const { getAllowedOrigins } = require('./config/allowedOrigins');

const orderRoutes = require('./routes/orderRoutes');
const restaurantRoutes = require('./routes/restaurantRoutes');
const courierRoutes = require('./routes/courierRoutes');
const authRoutes = require('./routes/auth');

// Создание Express-приложения
const app = express();

// Подключение middleware
app.use(cors({
    origin: getAllowedOrigins(),
    credentials: true
}));
app.use(express.json());

// Создание HTTP-сервера
const server = http.createServer(app);

// Подключение Socket.IO
const io = initPostgresSocket(server);

// Сохранение Socket.IO для использования в контроллерах
app.set('io', io);

// Подключение маршрутов
app.use('/orders', orderRoutes);
app.use('/restaurants', restaurantRoutes);
app.use('/couriers', courierRoutes);
app.use('/auth', authRoutes);

// Проверочный маршрут
app.get('/', (req, res) => {
    res.json({
        message: 'Food Delivery PostgreSQL API is running'
    });
});

// Обработка несуществующих маршрутов
app.use((req, res) => {
    res.status(404).json({
        error: 'Маршрут не найден'
    });
});

// Обработка ошибок
app.use((err, req, res, next) => {
    console.error(err.stack);

    res.status(500).json({
        error: 'Внутренняя ошибка сервера'
    });
});

const PORT = Number(process.env.PORT) || 3000;

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
