
const mongoose = require("mongoose");
const Order = require("../models/Order");
const {
    ORDER_STATUSES,
    DEFAULT_STATUS,
    isValidStatus
} = require("../../config/orderStatuses");

// Сумма заказа всегда считается на сервере по составу заказа
function calculateTotal(items = []) {
    const total = items.reduce(
        (sum, item) =>
            sum + Number(item.quantity || 0) * Number(item.price || 0),
        0
    );

    return Math.round(total * 100) / 100;
}

function normalizeItems(items) {
    if (!Array.isArray(items) || items.length === 0) {
        return null;
    }

    const normalized = items.map((item) => ({
        ...(item && item._id ? { _id: item._id } : {}),
        name: String(item?.name || "").trim(),
        quantity: Number(item?.quantity),
        price: Number(item?.price)
    }));

    const invalid = normalized.some(
        (item) =>
            !item.name ||
            !Number.isFinite(item.quantity) ||
            item.quantity < 1 ||
            !Number.isFinite(item.price) ||
            item.price < 0
    );

    return invalid ? null : normalized;
}

function buildFilter(query) {
    const filter = {};

    if (query.status && query.status !== "all") {
        filter.status = query.status;
    }

    const search = (query.search || "").trim();

    if (search) {
        const regex = new RegExp(
            search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "i"
        );

        filter.$or = [
            { customerName: regex },
            { phone: regex },
            { restaurant: regex },
            { address: regex },
            { "items.name": regex }
        ];
    }

    return filter;
}

function buildSort(sort) {
    switch (sort) {
        case "oldest":
            return { createdAt: 1 };
        case "priceDesc":
            return { totalPrice: -1 };
        case "priceAsc":
            return { totalPrice: 1 };
        case "customer":
            return { customerName: 1 };
        default:
            return { createdAt: -1 };
    }
}

function notify(req, payload) {
    const io = req.app.get("io");

    if (io) {
        io.to("mongo-orders").emit("order notification", {
            timestamp: new Date(),
            ...payload
        });
    }
}

function shortId(id) {
    return String(id).slice(-6).toUpperCase();
}

// Получение всех заказов с фильтрацией и сортировкой
const getAllOrders = async (req, res) => {
    try {
        const filter = buildFilter(req.query);

        if (req.user.role !== "admin") {
            filter.userId = Number(req.user.id);
        }

        const orders = await Order.find(filter).sort(
            buildSort(req.query.sort)
        );

        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при получении заказов",
            error: error.message
        });
    }
};

// Модуль аналитики: агрегация MongoDB по статусам и ресторанам
const getOrderStats = async (req, res) => {
    try {
        const [summary] = await Order.aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    revenue: { $sum: "$totalPrice" },
                    averageCheck: { $avg: "$totalPrice" }
                }
            }
        ]);

        const statusGroups = await Order.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]);

        const topRestaurants = await Order.aggregate([
            {
                $group: {
                    _id: "$restaurant",
                    orders: { $sum: 1 },
                    revenue: { $sum: "$totalPrice" }
                }
            },
            { $sort: { revenue: -1 } },
            { $limit: 5 },
            {
                $project: {
                    _id: 0,
                    restaurant: { $ifNull: ["$_id", "Без ресторана"] },
                    orders: 1,
                    revenue: { $round: ["$revenue", 2] }
                }
            }
        ]);

        const byStatus = ORDER_STATUSES.reduce((acc, status) => {
            acc[status] = 0;
            return acc;
        }, {});

        statusGroups.forEach((group) => {
            byStatus[group._id] = group.count;
        });

        res.status(200).json({
            database: "mongo",
            total: summary?.total || 0,
            revenue: Math.round((summary?.revenue || 0) * 100) / 100,
            averageCheck:
                Math.round((summary?.averageCheck || 0) * 100) / 100,
            byStatus,
            topRestaurants
        });
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при расчёте статистики",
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

        if (
            req.user.role !== "admin" &&
            Number(order.userId) !== Number(req.user.id)
        ) {
            return res.status(403).json({
                message: "Нет доступа к этому заказу"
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
        const items = normalizeItems(req.body.items);

        if (!items) {
            return res.status(400).json({
                message:
                    "Проверьте товары: нужны название, количество (от 1) и цена"
            });
        }

        if (
            req.user.role === "admin" &&
            req.body.status &&
            !isValidStatus(req.body.status)
        ) {
            return res.status(400).json({
                message: "Недопустимый статус заказа"
            });
        }

        const order = await Order.create({
            userId:
                req.user.role === "admin" ? null : Number(req.user.id),
            customerName: String(req.body.customerName || "").trim(),
            phone: String(req.body.phone || "").trim(),
            address: String(req.body.address || "").trim(),
            deliveryComment: String(req.body.deliveryComment || "").trim(),
            restaurant: String(req.body.restaurant || "").trim(),
            status:
                req.user.role === "admin" && req.body.status
                    ? req.body.status
                    : DEFAULT_STATUS,
            items,
            totalPrice: calculateTotal(items)
        });

        notify(req, {
            action: "created",
            orderId: order._id.toString(),
            message: `Создан новый заказ №${shortId(order._id)}`
        });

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

        const items = normalizeItems(req.body.items);

        if (!items) {
            return res.status(400).json({
                message:
                    "Проверьте товары: нужны название, количество (от 1) и цена"
            });
        }

        if (req.body.status && !isValidStatus(req.body.status)) {
            return res.status(400).json({
                message: "Недопустимый статус заказа"
            });
        }

        const order = await Order.findByIdAndUpdate(
            id,
            {
                customerName: String(req.body.customerName || "").trim(),
                phone: String(req.body.phone || "").trim(),
                address: String(req.body.address || "").trim(),
                deliveryComment: String(
                    req.body.deliveryComment || ""
                ).trim(),
                restaurant: String(req.body.restaurant || "").trim(),
                status: req.body.status || DEFAULT_STATUS,
                items,
                totalPrice: calculateTotal(items),
                updatedAt: new Date()
            },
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

        notify(req, {
            action: "updated",
            orderId: order._id.toString(),
            message: `Заказ №${shortId(order._id)} был изменён`
        });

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

// Быстрая смена статуса заказа
const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Некорректный ID заказа"
            });
        }

        if (!isValidStatus(status)) {
            return res.status(400).json({
                message: "Недопустимый статус заказа"
            });
        }

        const order = await Order.findByIdAndUpdate(
            id,
            { status, updatedAt: new Date() },
            { new: true, runValidators: true }
        );

        if (!order) {
            return res.status(404).json({
                message: "Заказ не найден"
            });
        }

        notify(req, {
            action: "updated",
            orderId: order._id.toString(),
            message: `Заказ №${shortId(order._id)}: статус изменён на «${status}»`
        });

        res.status(200).json({
            message: "Статус заказа обновлён",
            order
        });
    } catch (error) {
        res.status(500).json({
            message: "Ошибка при изменении статуса",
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

        notify(req, {
            action: "deleted",
            orderId: order._id.toString(),
            message: `Заказ №${shortId(order._id)} был удалён`
        });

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

// Изменение количества товара во вложенном массиве
const updateOrderItem = async (req, res) => {
    try {
        const { id, itemId } = req.params;
        const quantity = Number(req.body.quantity);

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

        const order = await Order.findOne({
            _id: id,
            "items._id": itemId
        });

        if (!order) {
            return res.status(404).json({
                message: "Заказ или товар не найден"
            });
        }

        const item = order.items.id(itemId);

        item.quantity = quantity;

        // Пересчёт итоговой суммы после изменения количества
        order.totalPrice = calculateTotal(order.items);
        order.updatedAt = new Date();

        await order.save();

        notify(req, {
            action: "updated",
            orderId: order._id.toString(),
            message: `Заказ №${shortId(order._id)}: «${item.name}» × ${quantity}`
        });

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
    getOrderStats,
    getOrderById,
    createOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder,
    updateOrderItem
};
