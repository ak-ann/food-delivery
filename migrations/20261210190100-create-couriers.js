'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('couriers', {
            id: {
                allowNull: false,
                autoIncrement: true,
                primaryKey: true,
                type: Sequelize.INTEGER
            },
            name: {
                type: Sequelize.STRING,
                allowNull: false
            },
            phone: {
                type: Sequelize.STRING,
                allowNull: false
            },
            transport: {
                type: Sequelize.STRING,
                allowNull: false,
                defaultValue: 'Велосипед'
            },
            status: {
                type: Sequelize.STRING,
                allowNull: false,
                defaultValue: 'Свободен'
            },
            rating: {
                type: Sequelize.DECIMAL(2, 1),
                allowNull: false,
                defaultValue: 0
            },
            isActive: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true
            },
            createdAt: {
                allowNull: false,
                type: Sequelize.DATE
            },
            updatedAt: {
                allowNull: false,
                type: Sequelize.DATE
            }
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('couriers');
    }
};
