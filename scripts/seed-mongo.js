'use strict';

// Демонстрационные данные для MongoDB: рестораны и курьеры.
// Скрипт идемпотентен: заполняет коллекции только если они пусты.

require('dotenv').config();

const mongoose = require('mongoose');

const connectDB = require('../mongo/config/db');
const Restaurant = require('../mongo/models/Restaurant');
const Courier = require('../mongo/models/Courier');

const restaurants = [
    {
        name: 'Pizza House',
        cuisine: 'Итальянская',
        address: 'г. Минск, ул. Ленина, 10',
        phone: '+375291112233',
        rating: 4.8,
        isActive: true
    },
    {
        name: 'Burger City',
        cuisine: 'Американская',
        address: 'г. Минск, ул. Сурганова, 25',
        phone: '+375331112244',
        rating: 4.6,
        isActive: true
    },
    {
        name: 'Sushi Time',
        cuisine: 'Японская',
        address: 'г. Минск, пр. Победителей, 15',
        phone: '+375441112255',
        rating: 4.9,
        isActive: true
    },
    {
        name: 'Белорусские драники',
        cuisine: 'Белорусская',
        address: 'г. Минск, ул. Куйбышева, 8',
        phone: '+375251112266',
        rating: 4.7,
        isActive: false
    }
];

const couriers = [
    {
        name: 'Алексей Смирнов',
        phone: '+375291234501',
        transport: 'Велосипед',
        status: 'Свободен',
        rating: 4.9,
        isActive: true
    },
    {
        name: 'Дмитрий Козлов',
        phone: '+375331234502',
        transport: 'Автомобиль',
        status: 'На заказе',
        rating: 4.7,
        isActive: true
    },
    {
        name: 'Ольга Морозова',
        phone: '+375441234503',
        transport: 'Пешком',
        status: 'Свободен',
        rating: 4.8,
        isActive: true
    },
    {
        name: 'Сергей Волков',
        phone: '+375251234504',
        transport: 'Велосипед',
        status: 'Неактивен',
        rating: 4.5,
        isActive: false
    }
];

async function main() {
    await connectDB();

    if ((await Restaurant.countDocuments()) === 0) {
        await Restaurant.insertMany(restaurants);
        console.log('MongoDB: добавлены демонстрационные рестораны');
    } else {
        console.log('MongoDB: рестораны уже заполнены, пропуск');
    }

    if ((await Courier.countDocuments()) === 0) {
        await Courier.insertMany(couriers);
        console.log('MongoDB: добавлены демонстрационные курьеры');
    } else {
        console.log('MongoDB: курьеры уже заполнены, пропуск');
    }

    await mongoose.disconnect();
}

main().catch(async (error) => {
    console.error('Не удалось заполнить MongoDB:', error.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
