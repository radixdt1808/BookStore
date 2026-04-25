'use strict';

const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class OrderAddress extends Model {}
  OrderAddress.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      fullName: { type: DataTypes.STRING(255), allowNull: false, field: 'full_name' },
      phone: { type: DataTypes.STRING(50), allowNull: false },
      addressLine1: {
        type: DataTypes.STRING(500),
        allowNull: false,
        field: 'address_line1',
      },
      addressLine2: {
        type: DataTypes.STRING(500),
        allowNull: true,
        field: 'address_line2',
      },
      city: { type: DataTypes.STRING(100), allowNull: false },
      state: { type: DataTypes.STRING(100), allowNull: false },
      postalCode: {
        type: DataTypes.STRING(30),
        allowNull: false,
        field: 'postal_code',
      },
      country: { type: DataTypes.STRING(100), allowNull: false },
      addressType: {
        type: DataTypes.ENUM('billing', 'shipping'),
        allowNull: false,
        field: 'address_type',
      },
      orderId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'order_id',
      },
    },
    {
      sequelize,
      modelName: 'OrderAddress',
      tableName: 'order_addresses',
    }
  );
  return OrderAddress;
};
