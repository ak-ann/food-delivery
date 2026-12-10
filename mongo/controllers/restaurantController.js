'use strict';

const Restaurant = require('../models/Restaurant');
const { parseRating } = require('../../config/directoryOptions');
const { createMongoDirectory } = require('./directoryController');

function prepareRestaurant(body = {}) {
    return {
        name: String(body.name || '').trim(),
        cuisine: String(body.cuisine || '').trim(),
        address: String(body.address || '').trim(),
        phone: String(body.phone || '').trim(),
        rating: parseRating(body.rating, 0),
        isActive:
            body.isActive === undefined ? true : Boolean(body.isActive)
    };
}

function validateRestaurant(data) {
    if (!data.name) {
        return 'Укажите название ресторана';
    }

    if (!data.address) {
        return 'Укажите адрес ресторана';
    }

    if (data.rating === null) {
        return 'Рейтинг должен быть числом от 0 до 5';
    }

    return null;
}

module.exports = createMongoDirectory({
    Model: Restaurant,
    searchFields: ['name', 'cuisine', 'address', 'phone'],
    prepare: prepareRestaurant,
    validate: validateRestaurant,
    sort: { name: 1 },
    notFoundMessage: 'Ресторан не найден'
});
