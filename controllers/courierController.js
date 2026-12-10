'use strict';

const { Courier } = require('../models');
const {
    COURIER_TRANSPORTS,
    COURIER_STATUSES,
    parseRating
} = require('../config/directoryOptions');
const { createSequelizeDirectory } = require('./directoryController');

function prepareCourier(body = {}) {
    return {
        name: String(body.name || '').trim(),
        phone: String(body.phone || '').trim(),
        transport: COURIER_TRANSPORTS.includes(body.transport)
            ? body.transport
            : COURIER_TRANSPORTS[0],
        status: COURIER_STATUSES.includes(body.status)
            ? body.status
            : COURIER_STATUSES[0],
        rating: parseRating(body.rating, 0),
        isActive:
            body.isActive === undefined ? true : Boolean(body.isActive)
    };
}

function validateCourier(data) {
    if (!data.name) {
        return 'Укажите имя курьера';
    }

    if (!data.phone) {
        return 'Укажите телефон курьера';
    }

    if (data.rating === null) {
        return 'Рейтинг должен быть числом от 0 до 5';
    }

    return null;
}

module.exports = createSequelizeDirectory({
    Model: Courier,
    searchable: ['name', 'phone', 'transport', 'status'],
    order: [['name', 'ASC']],
    prepare: prepareCourier,
    validate: validateCourier,
    notFoundMessage: 'Курьер не найден'
});
