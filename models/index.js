'use strict';

const { sequelize } = require('../config/database');
const User = require('./User')(sequelize);
const Book = require('./Book')(sequelize);
const BookImage = require('./BookImage')(sequelize);
const Order = require('./Order')(sequelize);
const OrderProduct = require('./OrderProduct')(sequelize);
const OrderAddress = require('./OrderAddress')(sequelize);
const Review = require('./Review')(sequelize);

User.hasMany(Order, { foreignKey: 'userId', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Review, { foreignKey: 'userId', as: 'reviews' });
Review.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Book.hasMany(BookImage, { foreignKey: 'bookId', as: 'images' });
BookImage.belongsTo(Book, { foreignKey: 'bookId', as: 'book' });

Book.hasMany(Review, { foreignKey: 'bookId', as: 'reviews' });
Review.belongsTo(Book, { foreignKey: 'bookId', as: 'book' });

Book.hasMany(OrderProduct, { foreignKey: 'bookId', as: 'orderProducts' });
OrderProduct.belongsTo(Book, { foreignKey: 'bookId', as: 'book' });

Order.hasMany(OrderProduct, { foreignKey: 'orderId', as: 'products' });
OrderProduct.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

Order.hasMany(OrderAddress, { foreignKey: 'orderId', as: 'addresses' });
OrderAddress.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

module.exports = {
  sequelize,
  User,
  Book,
  BookImage,
  Order,
  OrderProduct,
  OrderAddress,
  Review,
};
