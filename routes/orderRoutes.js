const express = require('express');
const router = express.Router();

const orderController = require('../controllers/orderController');
const authMiddleware = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// Список и создание доступны клиенту; изменение статусов и удаление — админу.
// Контроллер сам ограничивает клиента его собственными заказами.
router.use(authMiddleware);

router.get('/', orderController.getAllOrders);

router.get('/stats', isAdmin, orderController.getOrderStats);

router.get('/:id', orderController.getOrderById);

router.post('/', orderController.createOrder);

router.put('/:id', isAdmin, orderController.updateOrder);

router.patch('/:id/status', isAdmin, orderController.updateOrderStatus);

router.delete('/:id', isAdmin, orderController.deleteOrder);

module.exports = router;
