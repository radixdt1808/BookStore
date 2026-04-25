'use strict';

const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { optionalAuth, requireAuth, requireAdmin } = require('../middleware/auth');
const { uploadBookImages } = require('../middleware/uploadBookImages');
const bookController = require('../controllers/bookController');

const router = express.Router();

router.get('/', optionalAuth, asyncHandler(bookController.listBooks));
router.get('/:id', asyncHandler(bookController.getBookById));
router.post('/', requireAuth, requireAdmin, asyncHandler(bookController.createBook));
router.patch('/:id', requireAuth, requireAdmin, asyncHandler(bookController.patchBook));
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(bookController.softDeleteBook));
router.post('/:id/images', requireAuth, requireAdmin, uploadBookImages, asyncHandler(bookController.uploadImages));
router.delete('/:id/images/:imageId', requireAuth, requireAdmin, asyncHandler(bookController.deleteImage));

module.exports = router;
