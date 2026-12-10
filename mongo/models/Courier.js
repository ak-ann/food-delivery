'use strict';

const mongoose = require('mongoose');
const {
    COURIER_TRANSPORTS,
    COURIER_STATUSES
} = require('../../config/directoryOptions');

const courierSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        phone: {
            type: String,
            required: true,
            trim: true
        },
        transport: {
            type: String,
            enum: COURIER_TRANSPORTS,
            default: COURIER_TRANSPORTS[0]
        },
        status: {
            type: String,
            enum: COURIER_STATUSES,
            default: COURIER_STATUSES[0]
        },
        rating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model('Courier', courierSchema);
