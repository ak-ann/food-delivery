
const express = require("express");

const router = express.Router();

const {
    getAllOrders,
    getOrderStats,
    getOrderById,
    createOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder,
    updateOrderItem
} = require("../controllers/orderController");

const authMiddleware = require("../../middleware/auth");
const isAdmin = require("../../middleware/isAdmin");

// Клиент может смотреть только свои заказы и создавать новые.
// Аналитика, изменение и удаление — только администратор.
router.use(authMiddleware);

router.get("/", getAllOrders);

router.get("/stats", isAdmin, getOrderStats);

router.get("/:id", getOrderById);

router.post("/", createOrder);

router.put("/:id", isAdmin, updateOrder);

router.patch("/:id/status", isAdmin, updateOrderStatus);

router.delete("/:id", isAdmin, deleteOrder);

router.patch("/:id/items/:itemId", isAdmin, updateOrderItem);

module.exports = router;
