
const mongoose = require("mongoose");
const Order = require("../models/Order");

// Получение всех заказов
const getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 });

        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при получении заказов",
            error: error.message
        });
    }
};

// Получение заказа по ID
const getOrderById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Некорректный ID заказа"
            });
        }

        const order = await Order.findById(id);

        if (!order) {
            return res.status(404).json({
                message: "Заказ не найден"
            });
        }

        res.status(200).json(order);
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при получении заказа",
            error: error.message
        });
    }
};

// Создание заказа
const createOrder = async (req, res) => {
    try {
        const order = await Order.create(req.body);

        // Отправка WebSocket-уведомления
        const io = req.app.get("io");

        if (io) {
            io.to("mongo-orders").emit("order notification", {
                action: "created",
                orderId: order._id.toString(),
                message: `Создан новый заказ №${order._id}`,
                timestamp: new Date()
            });
        }

        res.status(201).json({
            message: "Заказ успешно создан",
            order
        });
    } catch (error) {
        res.status(400).json({
            message: "Ошибка при создании заказа",
            error: error.message
        });
    }
};

// Обновление заказа
const updateOrder = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Некорректный ID заказа"
            });
        }

        const order = await Order.findByIdAndUpdate(
            id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!order) {
            return res.status(404).json({
                message: "Заказ не найден"
            });
        }

        // Отправка WebSocket-уведомления
        const io = req.app.get("io");

        if (io) {
            io.to("mongo-orders").emit("order notification", {
                action: "updated",
                orderId: order._id.toString(),
                message: `Заказ №${order._id} был изменён`,
                timestamp: new Date()
            });
        }

        res.status(200).json({
            message: "Заказ успешно обновлён",
            order
        });
    } catch (error) {
        res.status(400).json({
            message: "Ошибка при обновлении заказа",
            error: error.message
        });
    }
};

// Удаление заказа
const deleteOrder = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Некорректный ID заказа"
            });
        }

        const order = await Order.findByIdAndDelete(id);

        if (!order) {
            return res.status(404).json({
                message: "Заказ не найден"
            });
        }

        // Отправка WebSocket-уведомления
        const io = req.app.get("io");

        if (io) {
            io.to("mongo-orders").emit("order notification", {
                action: "deleted",
                orderId: order._id.toString(),
                message: `Заказ №${order._id} был удалён`,
                timestamp: new Date()
            });
        }

        res.status(200).json({
            message: "Заказ успешно удалён",
            order
        });
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при удалении заказа",
            error: error.message
        });
    }
};

// Изменение количества товара в заказе
const updateOrderItem = async (req, res) => {
    try {
        const { id, itemId } = req.params;
        const { quantity } = req.body;

        if (
            !mongoose.isValidObjectId(id) ||
            !mongoose.isValidObjectId(itemId)
        ) {
            return res.status(400).json({
                message: "Некорректный ID заказа или товара"
            });
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: "Количество должно быть целым числом больше нуля"
            });
        }

        const order = await Order.findOneAndUpdate(
            {
                _id: id,
                "items._id": itemId
            },
            {
                $set: {
                    "items.$.quantity": quantity
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!order) {
            return res.status(404).json({
                message: "Заказ или товар не найден"
            });
        }

        // Отправка WebSocket-уведомления
        const io = req.app.get("io");

        if (io) {
            io.to("mongo-orders").emit("order notification", {
                action: "updated",
                orderId: order._id.toString(),
                message: `Изменено количество товара в заказе №${order._id}`,
                timestamp: new Date()
            });
        }

        res.status(200).json({
            message: "Количество товара успешно изменено",
            order
        });
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при изменении товара",
            error: error.message
        });
    }
};

module.exports = {
    getAllOrders,
    getOrderById,
    createOrder,
    updateOrder,
    deleteOrder,
    updateOrderItem
};
