// Единый контракт для двух хранилищ: PostgreSQL и MongoDB.
// Компоненты интерфейса работают с заказами через эти адаптеры,
// поэтому экраны и сценарии полностью совпадают.

import {
    fetchOrders,
    fetchOrderStats,
    addOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder
} from '../api';
import {
    fetchMongoOrders,
    fetchMongoStats,
    addMongoOrder,
    updateMongoOrder,
    updateMongoOrderStatus,
    deleteMongoOrder
} from '../mongoApi';

const postgresAdapter = {
    id: 'postgres',
    label: 'PostgreSQL',
    shortLabel: 'PG',
    storage: 'Реляционное хранилище',
    description: 'Заказы в таблицах Sequelize',
    async list(params = {}, config = {}) {
        const response = await fetchOrders(params, config);
        return response.data;
    },
    async stats(params = {}, config = {}) {
        const response = await fetchOrderStats(params, config);
        return response.data;
    },
    create(payload) {
        return addOrder(payload);
    },
    update(id, payload) {
        return updateOrder(id, payload);
    },
    setStatus(id, status) {
        return updateOrderStatus(id, status);
    },
    remove(id) {
        return deleteOrder(id);
    }
};

const mongoAdapter = {
    id: 'mongo',
    label: 'MongoDB',
    shortLabel: 'Mongo',
    storage: 'Документное хранилище',
    description: 'Заказы в коллекциях Mongoose',
    list(params, config) {
        return fetchMongoOrders(params, config);
    },
    stats(params = {}, config = {}) {
        return fetchMongoStats(params, config);
    },
    create(payload) {
        return addMongoOrder(payload);
    },
    update(id, payload) {
        return updateMongoOrder(id, payload);
    },
    setStatus(id, status) {
        return updateMongoOrderStatus(id, status);
    },
    remove(id) {
        return deleteMongoOrder(id);
    }
};

export const ADAPTERS = {
    postgres: postgresAdapter,
    mongo: mongoAdapter
};

export function getAdapter(database) {
    return ADAPTERS[database] || postgresAdapter;
}
