'use strict';

/* orders: create uses a transaction so stock stays consistent */
const { sequelize, Book, Order, OrderProduct, OrderAddress, User } = require('../models');
const { AppError } = require('../utils/AppError');
const { sanitizeDeep } = require('../utils/sanitize');

function formatAddress(addressRow) {
  const plainAddress = addressRow.get ? addressRow.get({ plain: true }) : addressRow;
  return {
    id: plainAddress.id,
    fullName: plainAddress.fullName,
    phone: plainAddress.phone,
    addressLine1: plainAddress.addressLine1,
    addressLine2: plainAddress.addressLine2,
    city: plainAddress.city,
    state: plainAddress.state,
    postalCode: plainAddress.postalCode,
    country: plainAddress.country,
    addressType: plainAddress.addressType,
  };
}

function formatLine(lineItem) {
  const plainLine = lineItem.get ? lineItem.get({ plain: true }) : lineItem;
  return {
    id: plainLine.id,
    bookId: plainLine.bookId,
    bookTitle: plainLine.bookTitleSnapshot,
    bookAuthor: plainLine.bookAuthorSnapshot,
    unitPrice: Number(plainLine.unitPriceSnapshot),
    quantity: plainLine.quantity,
    lineTotal: Number(plainLine.lineTotal),
  };
}

function formatOrder(order) {
  const plainOrder = order.get ? order.get({ plain: true }) : order;
  const products = (plainOrder.products || []).map(formatLine);
  const addresses = (plainOrder.addresses || []).map(formatAddress);
  const base = {
    id: plainOrder.id,
    userId: plainOrder.userId,
    status: plainOrder.status,
    totalPrice: Number(plainOrder.totalPrice),
    createdAt: plainOrder.createdAt || plainOrder.created_at,
    products,
    addresses,
  };
  if (plainOrder.user) {
    base.user = {
      id: plainOrder.user.id,
      name: plainOrder.user.name,
      email: plainOrder.user.email,
    };
  }
  return base;
}

function normalizeAddress(raw, label) {
  const sanitized = sanitizeDeep(raw || {});
  if (!sanitized.fullName || !sanitized.phone || !sanitized.addressLine1 || !sanitized.city || !sanitized.state || !sanitized.postalCode || !sanitized.country) {
    throw new AppError(400, 'VALIDATION_ERROR', `${label} is missing required fields`);
  }
  return {
    fullName: String(sanitized.fullName),
    phone: String(sanitized.phone),
    addressLine1: String(sanitized.addressLine1),
    addressLine2: sanitized.addressLine2 ? String(sanitized.addressLine2) : null,
    city: String(sanitized.city),
    state: String(sanitized.state),
    postalCode: String(sanitized.postalCode),
    country: String(sanitized.country),
  };
}

async function createOrder(req, res, next) {
  const body = req.body || {};
  const items = Array.isArray(body.items) ? body.items : null;
  if (!items || items.length === 0) {
    return next(new AppError(400, 'VALIDATION_ERROR', 'Order must include at least one line item'));
  }

  let shipping;
  try {
    shipping = normalizeAddress(body.shippingAddress, 'Shipping address');
  } catch (e) {
    return next(e);
  }

  let billing;
  if (body.billingAddress) {
    try {
      billing = normalizeAddress(body.billingAddress, 'Billing address');
    } catch (e) {
      return next(e);
    }
  } else {
    billing = { ...shipping };
  }

  const userId = req.user.id;

  try {
    const result = await sequelize.transaction(async (t) => {
      let total = 0;
      const prepared = [];

      for (const item of items) {
        const bookId = Number(item.bookId);
        const qty = Number(item.quantity);
        if (!Number.isFinite(bookId) || !Number.isFinite(qty) || qty < 1) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Each item needs a valid bookId and a positive quantity');
        }

        const book = await Book.findByPk(bookId, { transaction: t, lock: t.LOCK.UPDATE });
        if (!book || book.isDeleted) {
          throw new AppError(400, 'ORDER_ITEM_INVALID', `Book ${bookId} is not available`);
        }
        if (book.stockQuantity < qty) {
          throw new AppError(
            400,
            'INSUFFICIENT_STOCK',
            `Not enough stock for book "${book.title}" (requested ${qty}, available ${book.stockQuantity})`
          );
        }

        const unit = Number(book.price);
        const lineTotal = Math.round(unit * qty * 100) / 100;
        total += lineTotal;
        prepared.push({ book, qty, unit, lineTotal });
      }

      total = Math.round(total * 100) / 100;

      const order = await Order.create(
        { userId, status: 'pending', totalPrice: total },
        { transaction: t }
      );

      for (const row of prepared) {
        await OrderProduct.create(
          {
            orderId: order.id,
            bookId: row.book.id,
            bookTitleSnapshot: row.book.title,
            bookAuthorSnapshot: row.book.author,
            unitPriceSnapshot: row.unit,
            quantity: row.qty,
            lineTotal: row.lineTotal,
          },
          { transaction: t }
        );
        await row.book.update(
          { stockQuantity: row.book.stockQuantity - row.qty },
          { transaction: t }
        );
      }

      await OrderAddress.create(
        {
          orderId: order.id,
          addressType: 'shipping',
          ...shipping,
        },
        { transaction: t }
      );
      await OrderAddress.create(
        {
          orderId: order.id,
          addressType: 'billing',
          ...billing,
        },
        { transaction: t }
      );

      return order.id;
    });

    const full = await Order.findByPk(result, {
      include: [
        { model: OrderProduct, as: 'products' },
        { model: OrderAddress, as: 'addresses' },
      ],
    });
    return res.status(201).json({ success: true, data: formatOrder(full) });
  } catch (e) {
    return next(e);
  }
}

async function listAllOrders(req, res, next) {
  const rows = await Order.findAll({
    include: [
      { model: OrderProduct, as: 'products' },
      { model: OrderAddress, as: 'addresses' },
      { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
    ],
    order: [['id', 'DESC']],
  });
  return res.json({ success: true, data: rows.map(formatOrder) });
}

async function listMyOrders(req, res, next) {
  const rows = await Order.findAll({
    where: { userId: req.user.id },
    include: [
      { model: OrderProduct, as: 'products' },
      { model: OrderAddress, as: 'addresses' },
    ],
    order: [['id', 'DESC']],
  });
  return res.json({ success: true, data: rows.map(formatOrder) });
}

async function getOrderById(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return next(new AppError(400, 'INVALID_ID', 'Invalid order id'));
  }
  const order = await Order.findByPk(id, {
    include: [
      { model: OrderProduct, as: 'products' },
      { model: OrderAddress, as: 'addresses' },
      { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
    ],
  });
  if (!order) {
    return next(new AppError(404, 'ORDER_NOT_FOUND', 'Order not found'));
  }
  if (req.user.role === 'customer' && order.userId !== req.user.id) {
    return next(new AppError(403, 'FORBIDDEN', 'You cannot access this order'));
  }
  return res.json({ success: true, data: formatOrder(order) });
}

async function patchOrderStatus(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return next(new AppError(400, 'INVALID_ID', 'Invalid order id'));
  }
  const status = req.body && req.body.status;
  const allowed = ['pending', 'confirmed', 'shipped', 'delivered'];
  if (!allowed.includes(status)) {
    return next(new AppError(400, 'VALIDATION_ERROR', `Status must be one of: ${allowed.join(', ')}`));
  }
  const order = await Order.findByPk(id);
  if (!order) {
    return next(new AppError(404, 'ORDER_NOT_FOUND', 'Order not found'));
  }
  await order.update({ status });
  const full = await Order.findByPk(id, {
    include: [
      { model: OrderProduct, as: 'products' },
      { model: OrderAddress, as: 'addresses' },
    ],
  });
  return res.json({ success: true, data: formatOrder(full) });
}

module.exports = {
  createOrder,
  listAllOrders,
  listMyOrders,
  getOrderById,
  patchOrderStatus,
};
