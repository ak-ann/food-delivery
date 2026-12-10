'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('orders', 'userId', {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
                model: 'Users',
                key: 'id'
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL'
        });

        await queryInterface.addIndex('orders', ['userId'], {
            name: 'orders_user_id'
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('orders', 'orders_user_id');
        await queryInterface.removeColumn('orders', 'userId');
    }
};
