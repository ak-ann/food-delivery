'use strict';

// Справочники для модулей «Рестораны» и «Курьеры».
// Используются обоими backend и совпадают с вариантами в интерфейсе.
const COURIER_TRANSPORTS = ['Пешком', 'Велосипед', 'Автомобиль'];
const COURIER_STATUSES = [
    'Свободен',
    'На заказе',
    'Неактивен'
];

function parseRating(value, fallback = 0) {
    if (value === undefined || value === null || value === '') {
        return fallback;
    }

    const rating = Number(value);

    if (!Number.isFinite(rating)) {
        return null;
    }

    return Math.round(Math.min(5, Math.max(0, rating)) * 10) / 10;
}

module.exports = {
    COURIER_TRANSPORTS,
    COURIER_STATUSES,
    parseRating
};
