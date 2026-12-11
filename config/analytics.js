'use strict';

const { ORDER_STATUSES } = require('./orderStatuses');

const DAY_MS = 24 * 60 * 60 * 1000;

const PERIOD_DAYS = {
    '7d': 7,
    '30d': 30,
    '90d': 90,
    '7': 7,
    '30': 30,
    '90': 90
};

const ACTIVE_STATUSES = ['В обработке', 'Готовится', 'Доставляется'];
const DELIVERED_STATUS = 'Доставлен';
const CANCELLED_STATUS = 'Отменён';

function startOfDay(value) {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
}

function endOfDay(value) {
    const date = new Date(value);
    date.setHours(23, 59, 59, 999);
    return date;
}

function dayKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function monthKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');

    return `${year}-${month}`;
}

function roundMoney(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

function resolveRange(query = {}, now = new Date()) {
    const requested = String(query.period || '30d').toLowerCase();

    if (requested === 'all') {
        return {
            period: 'all',
            days: null,
            from: null,
            to: null,
            previousFrom: null,
            previousTo: null
        };
    }

    const days = PERIOD_DAYS[requested] || 30;
    const to = endOfDay(now);
    const from = startOfDay(new Date(to.getTime() - (days - 1) * DAY_MS));
    const previousTo = new Date(from.getTime() - 1);
    const previousFrom = startOfDay(new Date(from.getTime() - days * DAY_MS));

    return {
        period: `${days}d`,
        days,
        from,
        to,
        previousFrom,
        previousTo
    };
}

function summarize(orders = []) {
    const byStatus = ORDER_STATUSES.reduce((acc, status) => {
        acc[status] = 0;
        return acc;
    }, {});

    const byRestaurant = new Map();
    const byHour = Array.from({ length: 24 }, () => 0);

    let grossRevenue = 0;
    let netRevenue = 0;
    let deliveredCount = 0;
    let cancelledCount = 0;
    let activeCount = 0;

    orders.forEach((order) => {
        const price = Number(order.totalPrice) || 0;
        const status = order.status;
        const isCancelled = status === CANCELLED_STATUS;

        if (byStatus[status] === undefined) {
            byStatus[status] = 0;
        }

        byStatus[status] += 1;
        grossRevenue += price;

        if (isCancelled) {
            cancelledCount += 1;
        } else {
            netRevenue += price;

            if (status === DELIVERED_STATUS) {
                deliveredCount += 1;
            }

            if (ACTIVE_STATUSES.includes(status)) {
                activeCount += 1;
            }

            const restaurant = order.restaurant || 'Без ресторана';
            const current = byRestaurant.get(restaurant) || {
                restaurant,
                orders: 0,
                revenue: 0
            };

            current.orders += 1;
            current.revenue += price;
            byRestaurant.set(restaurant, current);
        }

        const created = new Date(order.createdAt);

        if (!Number.isNaN(created.getTime())) {
            byHour[created.getHours()] += 1;
        }
    });

    const total = orders.length;
    const paidOrders = total - cancelledCount;

    const topRestaurants = [...byRestaurant.values()]
        .map((item) => ({
            ...item,
            revenue: roundMoney(item.revenue),
            averageCheck: item.orders
                ? roundMoney(item.revenue / item.orders)
                : 0
        }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

    return {
        total,
        paidOrders,
        grossRevenue: roundMoney(grossRevenue),
        netRevenue: roundMoney(netRevenue),
        revenue: roundMoney(netRevenue),
        averageCheck: paidOrders ? roundMoney(netRevenue / paidOrders) : 0,
        byStatus,
        topRestaurants,
        byHour,
        deliveredCount,
        cancelledCount,
        activeCount,
        deliveredRate: total ? Math.round((deliveredCount / total) * 100) : 0,
        cancellationRate: total
            ? Math.round((cancelledCount / total) * 100)
            : 0
    };
}

function buildSeries(orders = [], range = {}, now = new Date()) {
    let start;
    let end;

    if (range.from && range.to) {
        start = startOfDay(range.from);
        end = endOfDay(range.to);
    } else {
        const dates = orders
            .map((order) => new Date(order.createdAt))
            .filter((date) => !Number.isNaN(date.getTime()));

        start = dates.length
            ? startOfDay(new Date(Math.min(...dates.map((date) => date.getTime()))))
            : startOfDay(new Date(now.getTime() - 29 * DAY_MS));
        end = endOfDay(now);
    }

    const spanDays =
        Math.round(
            (startOfDay(end).getTime() - startOfDay(start).getTime()) / DAY_MS
        ) + 1;
    const bucket = spanDays > 120 ? 'month' : 'day';
    const points = new Map();

    if (bucket === 'day') {
        const cursor = new Date(start);

        while (cursor.getTime() <= end.getTime()) {
            const key = dayKey(cursor);

            points.set(key, { date: key, orders: 0, revenue: 0 });
            cursor.setDate(cursor.getDate() + 1);
        }
    } else {
        const cursor = new Date(start.getFullYear(), start.getMonth(), 1);

        while (cursor.getTime() <= end.getTime()) {
            const key = monthKey(cursor);

            points.set(key, { date: key, orders: 0, revenue: 0 });
            cursor.setMonth(cursor.getMonth() + 1);
        }
    }

    orders.forEach((order) => {
        const created = new Date(order.createdAt);

        if (Number.isNaN(created.getTime())) {
            return;
        }

        const key = bucket === 'day' ? dayKey(created) : monthKey(created);
        const point = points.get(key);

        if (!point) {
            return;
        }

        point.orders += 1;

        if (order.status !== CANCELLED_STATUS) {
            point.revenue = roundMoney(
                point.revenue + (Number(order.totalPrice) || 0)
            );
        }
    });

    return {
        bucket,
        series: [...points.values()]
    };
}

function buildStatsPayload({
    database,
    orders = [],
    previousOrders = null,
    range,
    now = new Date()
}) {
    const current = summarize(orders);
    const previous = previousOrders ? summarize(previousOrders) : null;
    const { bucket, series } = buildSeries(orders, range, now);

    return {
        database,
        period: range.period,
        range: {
            from: range.from ? range.from.toISOString() : null,
            to: range.to ? range.to.toISOString() : null,
            previousFrom: range.previousFrom
                ? range.previousFrom.toISOString()
                : null,
            previousTo: range.previousTo
                ? range.previousTo.toISOString()
                : null
        },
        ...current,
        series,
        bucket,
        previous: previous
            ? {
                  total: previous.total,
                  netRevenue: previous.netRevenue,
                  averageCheck: previous.averageCheck,
                  deliveredRate: previous.deliveredRate,
                  cancellationRate: previous.cancellationRate,
                  activeCount: previous.activeCount
              }
            : null,
        generatedAt: now.toISOString()
    };
}

module.exports = {
    ACTIVE_STATUSES,
    CANCELLED_STATUS,
    DELIVERED_STATUS,
    resolveRange,
    summarize,
    buildSeries,
    buildStatsPayload
};
