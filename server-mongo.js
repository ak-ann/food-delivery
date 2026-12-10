
const http = require('http');
const initMongoSocket = require('./mongo/sockets/mongoSocket');
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./mongo/config/db");
const orderRoutes = require("./mongo/routes/orderRoutes");
const restaurantRoutes = require("./mongo/routes/restaurantRoutes");
const courierRoutes = require("./mongo/routes/courierRoutes");
const { getAllowedOrigins } = require("./config/allowedOrigins");

const app = express();

const server = http.createServer(app);

const io = initMongoSocket(server);

app.set('io', io);

const PORT = Number(process.env.MONGO_PORT || process.env.PORT) || 3001;

// Middleware
app.use(cors({
    origin: getAllowedOrigins(),
    credentials: true
}));
app.use(express.json());

// Маршруты MongoDB
app.use("/mongo/orders", orderRoutes);
app.use("/mongo/restaurants", restaurantRoutes);
app.use("/mongo/couriers", courierRoutes);

// Проверочный маршрут
app.get("/", (req, res) => {
    res.json({
        message: "Food Delivery MongoDB API is running"
    });
});

// Подключение к базе и запуск сервера
const startServer = async () => {
    try {
        await connectDB();

        server.listen(PORT, () => {
            console.log(`MongoDB server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Server startup error:", error.message);
        process.exit(1);
    }
};

startServer();
