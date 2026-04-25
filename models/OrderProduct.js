'use strict';

const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class OrderProduct extends Model {}
  OrderProduct.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      bookTitleSnapshot: {
        type: DataTypes.STRING(500),
        allowNull: false,
        field: 'book_title_snapshot',
      },
      bookAuthorSnapshot: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'book_author_snapshot',
      },
      unitPriceSnapshot: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'unit_price_snapshot',
      },
      quantity: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      lineTotal: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        field: 'line_total',
      },
      orderId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'order_id',
      },
      bookId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'book_id',
      },
    },
    {
      sequelize,
      modelName: 'OrderProduct',
      tableName: 'order_products',
    }
  );
  return OrderProduct;
};
