'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class Restaurant extends Model {
        static associate() {}
    }

    Restaurant.init(
        {
            name: {
                type: DataTypes.STRING,
                allowNull: false
            },
            cuisine: {
                type: DataTypes.STRING,
                allowNull: false,
                defaultValue: ''
            },
            address: {
                type: DataTypes.STRING,
                allowNull: false
            },
            phone: {
                type: DataTypes.STRING,
                allowNull: true
            },
            rating: {
                type: DataTypes.DECIMAL(2, 1),
                allowNull: false,
                defaultValue: 0
            },
            isActive: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true
            }
        },
        {
            sequelize,
            modelName: 'Restaurant',
            tableName: 'restaurants'
        }
    );

    return Restaurant;
};
