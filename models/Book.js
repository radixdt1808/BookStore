'use strict';

const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class Book extends Model {}
  Book.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      title: { type: DataTypes.STRING(500), allowNull: false },
      author: { type: DataTypes.STRING(255), allowNull: false },
      genre: { type: DataTypes.STRING(100), allowNull: false },
      price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
      stockQuantity: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'stock_quantity',
      },
      isDeleted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'is_deleted',
      },
    },
    {
      sequelize,
      modelName: 'Book',
      tableName: 'books',
    }
  );
  return Book;
};
