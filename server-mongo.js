
const http = require('http');
const initMongoSocket = require('./mongo/sockets/mongoSocket');
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./mongo/config/db");
const orderRoutes = require("./mongo/routes/orderRoutes");

const app = express();

const server = http.createServer(app);

const io = initMongoSocket(server);

app.set('io', io);

const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Маршруты MongoDB
app.use("/mongo/orders", orderRoutes);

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
