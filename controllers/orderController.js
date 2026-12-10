const { Op } = require('sequelize');

const { Order } = require('../models');
const {
    ORDER_STATUSES,
    DEFAULT_STATUS,
    isValidStatus
} = require('../config/orderStatuses');

// Нормализация списка товаров: принимаем строки (старый формат) и объекты
// с названием, количеством и ценой (единый формат обоих хранилищ)
function normalizeItems(items) {
    if (!Array.isArray(items)) {
        return null;
    }

    const normalized = items
        .map((item) => {
            if (typeof item === 'string') {
                const name = item.trim();

                return name
                    ? { name, quantity: 1, price: 0 }
                    : null;
            }

            if (item && typeof item === 'object') {
                const name = String(item.name || '').trim();

                if (!name) {
                    return null;
                }

                const quantity = Number(item.quantity);
                const price = Number(item.price);

                return {
                    name,
                    quantity:
                        Number.isFinite(quantity) && quantity >= 1
                            ? Math.floor(quantity)
                            : 1,
                    price:
                        Number.isFinite(price) && price >= 0
                            ? Math.round(price * 100) / 100
                            : 0
                };
            }

            return null;
        })
        .filter(Boolean);

    return normalized.length > 0 ? normalized : null;
}

function parsePrice(value) {
    const price = Number(value);

    if (!Number.isFinite(price) || price < 0) {
        return null;
    }

    return Math.round(price * 100) / 100;
}

// Сумма по позициям заказа
function calculateItemsTotal(items) {
    const total = items.reduce(
        (sum, item) =>
            sum + Number(item.quantity || 0) * Number(item.price || 0),
        0
    );

    return Math.round(total * 100) / 100;
}

// Если цены позиций известны — считаем сумму на сервере,
// иначе используем переданную клиентом сумму (старые записи)
function resolveTotal(items, providedTotal) {
    const itemsTotal = calculateItemsTotal(items);

    if (itemsTotal > 0) {
        return itemsTotal;
    }

    const fallback = parsePrice(providedTotal);

    return fallback === null ? 0 : fallback;
}

// Условия выборки из query-параметров: ?status=&search=
// Клиент видит только собственные заказы, администратор — все.
function buildWhere(query, user) {
    const where = {};

    if (user.role !== 'admin') {
        where.userId = Number(user.id);
    }

    if (query.status && query.status !== 'all') {
        where.status = query.status;
    }

    const search = (query.search || '').trim();

    if (search) {
        where[Op.or] = [
            { customerName: { [Op.iLike]: `%${search}%` } },
            { phone: { [Op.iLike]: `%${search}%` } },
            { restaurant: { [Op.iLike]: `%${search}%` } },
            { address: { [Op.iLike]: `%${search}%` } }
        ];
    }

    return where;
}

function buildOrder(sort) {
    switch (sort) {
        case 'oldest':
            return [['createdAt', 'ASC']];
        case 'priceDesc':
            return [['totalPrice', 'DESC']];
        case 'priceAsc':
            return [['totalPrice', 'ASC']];
        case 'customer':
            return [['customerName', 'ASC']];
        default:
            return [['createdAt', 'DESC']];
    }
}

function notify(req, payload) {
    const io = req.app.get('io');

    if (io) {
        io.to('postgres-orders').emit('order notification', {
            timestamp: new Date(),
            ...payload
        });
    }
}

exports.getAllOrders = async (req, res) => {
    try {
        const orders = await Order.findAll({
            where: buildWhere(req.query, req.user),
            order: buildOrder(req.query.sort)
        });

        res.status(200).json(orders);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при получении заказов'
        });
    }
};

// Модуль аналитики: сводка по заказам PostgreSQL
exports.getOrderStats = async (req, res) => {
    try {
        const orders = await Order.findAll({
            attributes: [
                'id',
                'restaurant',
                'status',
                'totalPrice',
                'createdAt'
            ]
        });

        const byStatus = ORDER_STATUSES.reduce((acc, status) => {
            acc[status] = 0;
            return acc;
        }, {});

        const byRestaurant = new Map();

        let revenue = 0;

        orders.forEach((order) => {
            const price = Number(order.totalPrice) || 0;

            revenue += price;

            if (byStatus[order.status] === undefined) {
                byStatus[order.status] = 0;
            }

            byStatus[order.status] += 1;

            const restaurant = order.restaurant || 'Без ресторана';
            const current = byRestaurant.get(restaurant) || {
                restaurant,
                orders: 0,
                revenue: 0
            };

            current.orders += 1;
            current.revenue += price;

            byRestaurant.set(restaurant, current);
        });

        const topRestaurants = [...byRestaurant.values()]
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 5)
            .map((item) => ({
                ...item,
                revenue: Math.round(item.revenue * 100) / 100
            }));

        res.status(200).json({
            database: 'postgres',
            total: orders.length,
            revenue: Math.round(revenue * 100) / 100,
            averageCheck: orders.length
                ? Math.round((revenue / orders.length) * 100) / 100
                : 0,
            byStatus,
            topRestaurants
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при расчёте статистики'
        });
    }
};

exports.getOrderById = async (req, res) => {
    try {
        const id = Number(req.params.id);

        const order = await Order.findByPk(id);

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        if (
            req.user.role !== 'admin' &&
            Number(order.userId) !== Number(req.user.id)
        ) {
            return res.status(403).json({
                error: 'Нет доступа к этому заказу'
            });
        }

        res.status(200).json(order);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при получении заказа'
        });
    }
};

exports.createOrder = async (req, res) => {
    try {
        const {
            customerName,
            phone,
            address,
            deliveryComment,
            restaurant,
            items,
            totalPrice,
            status
        } = req.body;

        if (
            !customerName ||
            !phone ||
            !address ||
            !restaurant ||
            !items ||
            totalPrice === undefined
        ) {
            return res.status(400).json({
                error: 'Необходимо заполнить все обязательные поля'
            });
        }

        const normalizedItems = normalizeItems(items);

        if (!normalizedItems) {
            return res.status(400).json({
                error: 'Поле items должно быть непустым массивом товаров'
            });
        }

        if (totalPrice !== undefined && parsePrice(totalPrice) === null) {
            return res.status(400).json({
                error: 'totalPrice должен быть неотрицательным числом'
            });
        }

        if (
            req.user.role === 'admin' &&
            status &&
            !isValidStatus(status)
        ) {
            return res.status(400).json({
                error: 'Недопустимый статус заказа'
            });
        }

        const newOrder = await Order.create({
            userId:
                req.user.role === 'admin' ? null : Number(req.user.id),
            customerName: String(customerName).trim(),
            phone: String(phone).trim(),
            address: String(address).trim(),
            deliveryComment: deliveryComment
                ? String(deliveryComment).trim()
                : null,
            restaurant: String(restaurant).trim(),
            items: normalizedItems,
            totalPrice: resolveTotal(normalizedItems, totalPrice),
            status:
                req.user.role === 'admin' && status
                    ? status
                    : DEFAULT_STATUS
        });

        notify(req, {
            action: 'created',
            orderId: newOrder.id,
            message: `Создан новый заказ №${newOrder.id}`
        });

        res.status(201).json(newOrder);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при создании заказа'
        });
    }
};

exports.updateOrder = async (req, res) => {
    try {
        const id = Number(req.params.id);

        const order = await Order.findByPk(id);

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        const {
            customerName,
            phone,
            address,
            deliveryComment,
            restaurant,
            items,
            totalPrice,
            status
        } = req.body;

        if (
            !customerName ||
            !phone ||
            !address ||
            !restaurant ||
            !items ||
            totalPrice === undefined ||
            !status
        ) {
            return res.status(400).json({
                error: 'Для полного обновления необходимо указать все поля'
            });
        }

        const normalizedItems = normalizeItems(items);

        if (!normalizedItems) {
            return res.status(400).json({
                error: 'Поле items должно быть непустым массивом товаров'
            });
        }

        if (parsePrice(totalPrice) === null) {
            return res.status(400).json({
                error: 'totalPrice должен быть неотрицательным числом'
            });
        }

        if (!isValidStatus(status)) {
            return res.status(400).json({
                error: 'Недопустимый статус заказа'
            });
        }

        await order.update({
            customerName: String(customerName).trim(),
            phone: String(phone).trim(),
            address: String(address).trim(),
            deliveryComment: deliveryComment
                ? String(deliveryComment).trim()
                : null,
            restaurant: String(restaurant).trim(),
            items: normalizedItems,
            totalPrice: resolveTotal(normalizedItems, totalPrice),
            status
        });

        notify(req, {
            action: 'updated',
            orderId: order.id,
            message: `Заказ №${order.id} был изменён`
        });

        res.status(200).json(order);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при обновлении заказа'
        });
    }
};

// Быстрая смена статуса прямо из карточки заказа
exports.updateOrderStatus = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { status } = req.body;

        if (!isValidStatus(status)) {
            return res.status(400).json({
                error: 'Недопустимый статус заказа'
            });
        }

        const order = await Order.findByPk(id);

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        await order.update({ status });

        notify(req, {
            action: 'updated',
            orderId: order.id,
            message: `Заказ №${order.id}: статус изменён на «${status}»`
        });

        res.status(200).json(order);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при изменении статуса заказа'
        });
    }
};

exports.deleteOrder = async (req, res) => {
    try {
        const id = Number(req.params.id);

        const order = await Order.findByPk(id);

        if (!order) {
            return res.status(404).json({
                error: 'Заказ не найден'
            });
        }

        await order.destroy();

        notify(req, {
            action: 'deleted',
            orderId: order.id,
            message: `Заказ №${order.id} был удалён`
        });

        res.status(200).json({
            message: 'Заказ успешно удалён',
            order
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Ошибка при удалении заказа'
        });
    }
};
