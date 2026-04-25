'use strict';

const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class BookImage extends Model {}
  BookImage.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      originalFileName: {
        type: DataTypes.STRING(500),
        allowNull: false,
        field: 'original_file_name',
      },
      storedFileName: {
        type: DataTypes.STRING(500),
        allowNull: false,
        field: 'stored_file_name',
      },
      displayOrder: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'display_order',
      },
      bookId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'book_id',
      },
    },
    {
      sequelize,
      modelName: 'BookImage',
      tableName: 'book_images',
    }
  );
  return BookImage;
};
