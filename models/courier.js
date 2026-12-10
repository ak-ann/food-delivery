'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class Courier extends Model {
        static associate() {}
    }

    Courier.init(
        {
            name: {
                type: DataTypes.STRING,
                allowNull: false
            },
            phone: {
                type: DataTypes.STRING,
                allowNull: false
            },
            transport: {
                type: DataTypes.STRING,
                allowNull: false,
                defaultValue: 'Велосипед'
            },
            status: {
                type: DataTypes.STRING,
                allowNull: false,
                defaultValue: 'Свободен'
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
            modelName: 'Courier',
            tableName: 'couriers'
        }
    );

    return Courier;
};
