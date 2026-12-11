import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Просроченный или недействительный токен — сразу завершаем сессию
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';

    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('token');
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }

    return Promise.reject(error);
  }
);

export const fetchOrders = (params = {}, config = {}) =>
  api.get('/orders', { params, ...config });


export const fetchOrderStats = (params = {}, config = {}) =>
  api.get('/orders/stats', { params, ...config });


export const addOrder = (order) =>
  api.post('/orders', order);


export const updateOrder = (id, order) =>
  api.put(`/orders/${id}`, order);


export const updateOrderStatus = (id, status) =>
  api.patch(`/orders/${id}/status`, { status });


export const deleteOrder = (id) =>
  api.delete(`/orders/${id}`);


export const fetchRestaurants = (params = {}, config = {}) =>
  api.get('/restaurants', { params, ...config });


export const addRestaurant = (restaurant) =>
  api.post('/restaurants', restaurant);


export const updateRestaurant = (id, restaurant) =>
  api.put(`/restaurants/${id}`, restaurant);


export const deleteRestaurant = (id) =>
  api.delete(`/restaurants/${id}`);


export const fetchCouriers = (params = {}, config = {}) =>
  api.get('/couriers', { params, ...config });


export const addCourier = (courier) =>
  api.post('/couriers', courier);


export const updateCourier = (id, courier) =>
  api.put(`/couriers/${id}`, courier);


export const deleteCourier = (id) =>
  api.delete(`/couriers/${id}`);


export const loginUser = (data) =>
  api.post('/auth/login', data);


export const registerUser = (data) =>
  api.post('/auth/register', data);


export const fetchProfile = () =>
  api.get('/auth/profile');

export default api;
