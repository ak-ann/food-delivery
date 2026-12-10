
const mongoose = require("mongoose");

const {
    ORDER_STATUSES,
    DEFAULT_STATUS
} = require("../../config/orderStatuses");

const itemSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 }
});

const orderSchema = new mongoose.Schema({
    userId: {
        type: Number,
        default: null,
        index: true
    },
    customerName: {
        type: String,
        required: true,
        trim: true
    },
    phone: {
        type: String,
        required: true,
        trim: true
    },
    address: {
        type: String,
        required: true,
        trim: true
    },
    deliveryComment: {
        type: String,
        default: ""
    },
    restaurant: {
        type: String,
        required: true,
        trim: true
    },
    items: {
        type: [itemSchema],
        required: true,
        validate: {
            validator: function (items) {
                return items.length > 0;
            },
            message: "Заказ должен содержать хотя бы один товар"
        }
    },
    totalPrice: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: ORDER_STATUSES,
        default: DEFAULT_STATUS
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

const Order = mongoose.model("Order", orderSchema);

module.exports = Order;
