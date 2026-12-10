'use strict';

module.exports = {
    async up(queryInterface) {
        const now = new Date();

        await queryInterface.bulkInsert('restaurants', [
            {
                name: 'Pizza House',
                cuisine: 'Итальянская',
                address: 'г. Минск, ул. Ленина, 10',
                phone: '+375291112233',
                rating: 4.8,
                isActive: true,
                createdAt: now,
                updatedAt: now
            },
            {
                name: 'Burger City',
                cuisine: 'Американская',
                address: 'г. Минск, ул. Сурганова, 25',
                phone: '+375331112244',
                rating: 4.6,
                isActive: true,
                createdAt: now,
                updatedAt: now
            },
            {
                name: 'Sushi Time',
                cuisine: 'Японская',
                address: 'г. Минск, пр. Победителей, 15',
                phone: '+375441112255',
                rating: 4.9,
                isActive: true,
                createdAt: now,
                updatedAt: now
            },
            {
                name: 'Белорусские драники',
                cuisine: 'Белорусская',
                address: 'г. Минск, ул. Куйбышева, 8',
                phone: '+375251112266',
                rating: 4.7,
                isActive: false,
                createdAt: now,
                updatedAt: now
            }
        ]);

        await queryInterface.bulkInsert('couriers', [
            {
                name: 'Алексей Смирнов',
                phone: '+375291234501',
                transport: 'Велосипед',
                status: 'Свободен',
                rating: 4.9,
                isActive: true,
                createdAt: now,
                updatedAt: now
            },
            {
                name: 'Дмитрий Козлов',
                phone: '+375331234502',
                transport: 'Автомобиль',
                status: 'На заказе',
                rating: 4.7,
                isActive: true,
                createdAt: now,
                updatedAt: now
            },
            {
                name: 'Ольга Морозова',
                phone: '+375441234503',
                transport: 'Пешком',
                status: 'Свободен',
                rating: 4.8,
                isActive: true,
                createdAt: now,
                updatedAt: now
            },
            {
                name: 'Сергей Волков',
                phone: '+375251234504',
                transport: 'Велосипед',
                status: 'Неактивен',
                rating: 4.5,
                isActive: false,
                createdAt: now,
                updatedAt: now
            }
        ]);
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('couriers', null, {});
        await queryInterface.bulkDelete('restaurants', null, {});
    }
};
