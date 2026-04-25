'use strict';

const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireAuth, requireAdmin, requireCustomer } = require('../middleware/auth');
const orderController = require('../controllers/orderController');

const router = express.Router();

router.post('/', requireAuth, requireCustomer, asyncHandler(orderController.createOrder));
router.get('/', requireAuth, requireAdmin, asyncHandler(orderController.listAllOrders));
router.get('/my', requireAuth, requireCustomer, asyncHandler(orderController.listMyOrders));
router.get('/:id', requireAuth, asyncHandler(orderController.getOrderById));
router.patch('/:id/status', requireAuth, requireAdmin, asyncHandler(orderController.patchOrderStatus));

module.exports = router;
