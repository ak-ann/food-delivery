'use strict';

// Единый словарь статусов заказа для обоих backend (PostgreSQL и MongoDB)
const ORDER_STATUSES = [
    'В обработке',
    'Готовится',
    'Доставляется',
    'Доставлен',
    'Отменён'
];

const DEFAULT_STATUS = 'В обработке';

function isValidStatus(status) {
    return ORDER_STATUSES.includes(status);
}

module.exports = {
    ORDER_STATUSES,
    DEFAULT_STATUS,
    isValidStatus
};
