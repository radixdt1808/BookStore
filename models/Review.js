'use strict';

const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class Review extends Model {}
  Review.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      rating: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
      comment: { type: DataTypes.TEXT, allowNull: true },
      userId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'user_id',
      },
      bookId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'book_id',
      },
    },
    {
      sequelize,
      modelName: 'Review',
      tableName: 'reviews',
      indexes: [
        {
          unique: true,
          name: 'reviews_user_book_unique',
          // mysql needs actual column names here or sync blows up
          fields: ['user_id', 'book_id'],
        },
      ],
    }
  );
  return Review;
};
