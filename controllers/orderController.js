const { Op } = require('sequelize');

const { Order } = require('../models');
const {
    DEFAULT_STATUS,
    isValidStatus
} = require('../config/orderStatuses');
const {
    resolveRange,
    buildStatsPayload
} = require('../config/analytics');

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

// Модуль аналитики: сводка по заказам PostgreSQL за выбранный период
exports.getOrderStats = async (req, res) => {
    try {
        const range = resolveRange(req.query);
        const where = {};

        if (range.from || range.to) {
            where.createdAt = {};

            if (range.from) {
                where.createdAt[Op.gte] = range.from;
            }

            if (range.to) {
                where.createdAt[Op.lte] = range.to;
            }
        }

        const attributes = [
            'id',
            'customerName',
            'restaurant',
            'status',
            'totalPrice',
            'createdAt',
            'updatedAt'
        ];

        const orders = await Order.findAll({ where, attributes });

        let previousOrders = null;

        if (range.previousFrom && range.previousTo) {
            previousOrders = await Order.findAll({
                where: {
                    createdAt: {
                        [Op.gte]: range.previousFrom,
                        [Op.lte]: range.previousTo
                    }
                },
                attributes
            });
        }

        res.status(200).json(
            buildStatsPayload({
                database: 'postgres',
                orders,
                previousOrders,
                range
            })
        );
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
