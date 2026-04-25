'use strict';

// reviews: one per user per book enforced with a unique index in mysql
const { UniqueConstraintError } = require('sequelize');
const { Review, Book, User } = require('../models');
const { AppError } = require('../utils/AppError');
const { sanitizeString } = require('../utils/sanitize');

function formatReviewAdmin(row) {
  const plainRow = row.get ? row.get({ plain: true }) : row;
  return {
    id: plainRow.id,
    rating: plainRow.rating,
    comment: plainRow.comment,
    createdAt: plainRow.createdAt || plainRow.created_at,
    reviewerName: plainRow.user ? plainRow.user.name : null,
    bookTitle: plainRow.book ? plainRow.book.title : null,
    bookAuthor: plainRow.book ? plainRow.book.author : null,
    bookId: plainRow.bookId,
    userId: plainRow.userId,
  };
}

function formatReviewPublic(row) {
  const plainRow = row.get ? row.get({ plain: true }) : row;
  return {
    id: plainRow.id,
    rating: plainRow.rating,
    comment: plainRow.comment,
    createdAt: plainRow.createdAt || plainRow.created_at,
    reviewerName: plainRow.user ? plainRow.user.name : null,
  };
}

async function listReviewsAdmin(req, res, next) {
  const where = {};
  if (req.query.bookId !== undefined && req.query.bookId !== '') {
    const filterBookId = Number(req.query.bookId);
    if (!Number.isFinite(filterBookId)) {
      return next(new AppError(400, 'INVALID_ID', 'Invalid bookId'));
    }
    where.bookId = filterBookId;
  }
  const rows = await Review.findAll({
    where,
    include: [
      { model: User, as: 'user', attributes: ['id', 'name'] },
      { model: Book, as: 'book', attributes: ['id', 'title', 'author'] },
    ],
    order: [['id', 'DESC']],
  });
  return res.json({ success: true, data: rows.map(formatReviewAdmin) });
}

async function createReview(req, res, next) {
  const bookId = Number(req.params.bookId);
  if (!Number.isFinite(bookId)) {
    return next(new AppError(400, 'INVALID_ID', 'Invalid book id'));
  }
  const book = await Book.findOne({ where: { id: bookId, isDeleted: false } });
  if (!book) {
    return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found'));
  }

  const rating = Number(req.body && req.body.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return next(new AppError(400, 'VALIDATION_ERROR', 'Rating is required and must be between 1 and 5'));
  }

  const commentRaw = req.body && req.body.comment;
  const comment =
    commentRaw === undefined || commentRaw === null || commentRaw === ''
      ? null
      : sanitizeString(String(commentRaw));

  try {
    const review = await Review.create({
      userId: req.user.id,
      bookId,
      rating,
      comment,
    });
    const withUser = await Review.findByPk(review.id, {
      include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    });
    const savedReview = withUser.get({ plain: true });
    return res.status(201).json({
      success: true,
      data: {
        id: savedReview.id,
        rating: savedReview.rating,
        comment: savedReview.comment,
        createdAt: savedReview.createdAt || savedReview.created_at,
        reviewerName: savedReview.user ? savedReview.user.name : null,
        bookId: savedReview.bookId,
      },
    });
  } catch (e) {
    if (e instanceof UniqueConstraintError) {
      return next(
        new AppError(409, 'DUPLICATE_REVIEW', 'You have already reviewed this book')
      );
    }
    return next(e);
  }
}

async function listReviewsForBook(req, res, next) {
  const bookId = Number(req.params.bookId);
  if (!Number.isFinite(bookId)) {
    return next(new AppError(400, 'INVALID_ID', 'Invalid book id'));
  }
  const book = await Book.findOne({ where: { id: bookId, isDeleted: false } });
  if (!book) {
    return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found'));
  }
  const rows = await Review.findAll({
    where: { bookId },
    include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    order: [['id', 'DESC']],
  });
  return res.json({ success: true, data: rows.map(formatReviewPublic) });
}

async function deleteReview(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return next(new AppError(400, 'INVALID_ID', 'Invalid review id'));
  }
  const review = await Review.findByPk(id);
  if (!review) {
    return next(new AppError(404, 'REVIEW_NOT_FOUND', 'Review not found'));
  }
  if (req.user.role === 'customer' && review.userId !== req.user.id) {
    return next(new AppError(403, 'FORBIDDEN', 'You can only delete your own review'));
  }
  await review.destroy();
  return res.json({ success: true, message: 'Review deleted' });
}

module.exports = {
  listReviewsAdmin,
  createReview,
  listReviewsForBook,
  deleteReview,
};
