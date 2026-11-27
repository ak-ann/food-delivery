
import axios from "axios";

const mongoApi = axios.create({
    baseURL: "http://localhost:3001/mongo"
});

// Получить все заказы из MongoDB
export const fetchMongoOrders = async () => {
    const response = await mongoApi.get("/orders");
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
