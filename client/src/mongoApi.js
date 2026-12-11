import axios from "axios";

const mongoApi = axios.create({
    baseURL: import.meta.env.VITE_MONGO_API_URL || "http://localhost:3001/mongo"
});

// Mongo-API защищено тем же JWT, что и PostgreSQL-API
mongoApi.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

mongoApi.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem("token");
            window.dispatchEvent(new CustomEvent("auth:expired"));
        }

        return Promise.reject(error);
    }
);

// Получить все заказы из MongoDB (с фильтрами ?status=&search=&sort=)
export const fetchMongoOrders = async (params = {}, config = {}) => {
    const response = await mongoApi.get("/orders", { params, ...config });
    return response.data;
};

// Сводная статистика (агрегация MongoDB)
export const fetchMongoStats = async (params = {}, config = {}) => {
    const response = await mongoApi.get("/orders/stats", { params, ...config });
    return response.data;
};

// Получить заказ по ID
export const fetchMongoOrderById = async (id) => {
    const response = await mongoApi.get(`/orders/${id}`);
    return response.data;
};

// Создать заказ
export const addMongoOrder = async (order) => {
    const response = await mongoApi.post("/orders", order);
    return response.data;
};

// Изменить заказ
export const updateMongoOrder = async (id, order) => {
    const response = await mongoApi.put(`/orders/${id}`, order);
    return response.data;
};

// Быстрая смена статуса заказа
export const updateMongoOrderStatus = async (id, status) => {
    const response = await mongoApi.patch(`/orders/${id}/status`, { status });
    return response.data;
};

// Удалить заказ
export const deleteMongoOrder = async (id) => {
    const response = await mongoApi.delete(`/orders/${id}`);
    return response.data;
};

// Изменить количество товара во вложенном массиве
export const updateMongoOrderItem = async (orderId, itemId, quantity) => {
    const response = await mongoApi.patch(
        `/orders/${orderId}/items/${itemId}`,
        { quantity }
    );
    return response.data;
};

// ------------------------- Справочник «Рестораны» -------------------------

export const fetchMongoRestaurants = async (params = {}, config = {}) => {
    const response = await mongoApi.get("/restaurants", { params, ...config });
    return response.data;
};

export const addMongoRestaurant = async (restaurant) => {
    const response = await mongoApi.post("/restaurants", restaurant);
    return response.data;
};

export const updateMongoRestaurant = async (id, restaurant) => {
    const response = await mongoApi.put(`/restaurants/${id}`, restaurant);
    return response.data;
};

export const deleteMongoRestaurant = async (id) => {
    const response = await mongoApi.delete(`/restaurants/${id}`);
    return response.data;
};

// -------------------------- Справочник «Курьеры» --------------------------

export const fetchMongoCouriers = async (params = {}, config = {}) => {
    const response = await mongoApi.get("/couriers", { params, ...config });
    return response.data;
};

export const addMongoCourier = async (courier) => {
    const response = await mongoApi.post("/couriers", courier);
    return response.data;
};

export const updateMongoCourier = async (id, courier) => {
    const response = await mongoApi.put(`/couriers/${id}`, courier);
    return response.data;
};

export const deleteMongoCourier = async (id) => {
    const response = await mongoApi.delete(`/couriers/${id}`);
    return response.data;
};

export default mongoApi;
