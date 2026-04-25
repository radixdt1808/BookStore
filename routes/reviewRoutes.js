'use strict';

const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const reviewController = require('../controllers/reviewController');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, asyncHandler(reviewController.listReviewsAdmin));
router.post('/:bookId', requireAuth, asyncHandler(reviewController.createReview));
router.get('/:bookId', asyncHandler(reviewController.listReviewsForBook));
router.delete('/:id', requireAuth, asyncHandler(reviewController.deleteReview));

module.exports = router;
