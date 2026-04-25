'use strict';

// books + images endpoints
const fs = require('fs/promises');
const path = require('path');
const { Op } = require('sequelize');
const { Book, BookImage } = require('../models');
const { AppError } = require('../utils/AppError');
const { sanitizeString } = require('../utils/sanitize');
const { getOrSet, invalidateAll, cacheKey } = require('../utils/bookListCache');

const UPLOAD_DIR = path.join(__dirname, '../uploads'); // where files go

function toNum(rawValue) {
    const parsed = Number(rawValue);
    return Number.isFinite(parsed) ? parsed : null;
}

function formatImage(imageRow) {
    const plainImage = imageRow.get ? imageRow.get({ plain: true }) : imageRow;
    const storedName = plainImage.storedFileName;
    return {
        id: plainImage.id,
        originalFileName: plainImage.originalFileName,
        displayOrder: plainImage.displayOrder,
        url: `/uploads/${storedName}`,
    };
}

function formatBook(book) {
    const plainBook = book.get ? book.get({ plain: true }) : book;
    const images = (plainBook.images || [])
        .slice()
        .sort((left, right) => (left.displayOrder || 0) - (right.displayOrder || 0))
        .map((imageRow) => formatImage(imageRow));
    return {
        id: plainBook.id,
        title: plainBook.title,
        author: plainBook.author,
        genre: plainBook.genre,
        price: Number(plainBook.price),
        stockQuantity: plainBook.stockQuantity,
        createdAt: plainBook.createdAt || plainBook.created_at,
        images,
    };
}

function parsePagination(query) {
    let page = parseInt(query.page, 10);
    let limit = parseInt(query.limit, 10);
    if (!Number.isFinite(page) || page < 1) page = 1;
    if (!Number.isFinite(limit) || limit < 1) limit = 20;
    limit = Math.min(100, limit);
    return { page, limit, offset: (page - 1) * limit };
}

async function listBooks(req, res, next) {
    try {
        const queryParams = req.query;
        const { page, limit, offset } = parsePagination(queryParams);
        const includeOutOfStock = !!(req.user && req.user.role === 'admin');

        const genre = queryParams.genre ? String(queryParams.genre) : undefined;
        const author = queryParams.author ? String(queryParams.author) : undefined;
        const minPrice = queryParams.minPrice !== undefined ? toNum(queryParams.minPrice) : null;
        const maxPrice = queryParams.maxPrice !== undefined ? toNum(queryParams.maxPrice) : null;

        const key = cacheKey({
            page,
            limit,
            genre: genre || null,
            author: author || null,
            minPrice,
            maxPrice,
            includeOutOfStock,
        });

        const result = await getOrSet(key, async () => {
            const where = { isDeleted: false };
            if (!includeOutOfStock) {
                where.stockQuantity = { [Op.gt]: 0 };
            }
            if (genre) where.genre = genre;
            if (author) where.author = { [Op.like]: `%${author}%` };
            if (minPrice !== null && maxPrice !== null) {
                where.price = { [Op.between]: [minPrice, maxPrice] };
            } else if (minPrice !== null) {
                where.price = { [Op.gte]: minPrice };
            } else if (maxPrice !== null) {
                where.price = { [Op.lte]: maxPrice };
            }

            const total = await Book.count({ where });

            const books = await Book.findAll({
                where,
                limit,
                offset,
                order: [['id', 'ASC']],
            });

            const bookIds = books.map((book) => book.id);
            let imagesByBookId = new Map();

            if (bookIds.length > 0) {
                const imageRows = await BookImage.findAll({
                    where: { bookId: { [Op.in]: bookIds } },
                    order: [
                        ['bookId', 'ASC'],
                        ['displayOrder', 'ASC'],
                    ],
                });

                for (const imageRow of imageRows) {
                    const targetBookId = imageRow.bookId;
                    if (!imagesByBookId.has(targetBookId)) {
                        imagesByBookId.set(targetBookId, []);
                    }
                    imagesByBookId.get(targetBookId).push(imageRow);
                }
            }

            const rows = books.map((book) => {
                const plainBook = book.get({ plain: true });
                plainBook.images = imagesByBookId.get(book.id) || [];
                return plainBook;
            });

            const payload = {
                data: rows.map((plainBook) => formatBook(plainBook)),
                meta: { page, limit, total },
            };
            return payload;
        });

        return res.json({ success: true, ...result });
    } catch (e) {
        return next(e);
    }
}

async function getBookById(req, res, next) {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
        return next(new AppError(400, 'INVALID_ID', 'Invalid book id'));
    }
    const book = await Book.findOne({
        where: { id, isDeleted: false },
        include: [{ model: BookImage, as: 'images' }],
        order: [[{ model: BookImage, as: 'images' }, 'displayOrder', 'ASC']],
    });
    if (!book) {
        return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found'));
    }
    return res.json({ success: true, data: formatBook(book) });
}

async function createBook(req, res, next) {
    const input = req.body || {};
    const title = sanitizeString(String(input.title || ''));
    const author = sanitizeString(String(input.author || ''));
    const genre = sanitizeString(String(input.genre || ''));
    const price = toNum(input.price);
    const stock = Number.isFinite(Number(input.stock)) ? Number(input.stock) : NaN;

    if (!title || !author || !genre || price === null || price < 0 || !Number.isFinite(stock) || stock < 0) {
        return next(
            new AppError(400, 'VALIDATION_ERROR', 'Title, author, genre, price, and stock are required; price and stock must be non-negative numbers')
        );
    }

    const book = await Book.create({
        title,
        author,
        genre,
        price,
        stockQuantity: stock,
        isDeleted: false,
    });
    invalidateAll();
    const withImages = await Book.findByPk(book.id, {
        include: [{ model: BookImage, as: 'images' }],
    });
    return res.status(201).json({ success: true, data: formatBook(withImages) });
}

async function patchBook(req, res, next) {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
        return next(new AppError(400, 'INVALID_ID', 'Invalid book id'));
    }
    const book = await Book.findOne({ where: { id, isDeleted: false } });
    if (!book) {
        return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found'));
    }

    const patch = {};
    const input = req.body || {};
    if (input.title !== undefined) {
        const sanitizedTitle = sanitizeString(String(input.title));
        if (!sanitizedTitle) {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Title cannot be empty'));
        }
        patch.title = sanitizedTitle;
    }
    if (input.author !== undefined) {
        const sanitizedAuthor = sanitizeString(String(input.author));
        if (!sanitizedAuthor) {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Author cannot be empty'));
        }
        patch.author = sanitizedAuthor;
    }
    if (input.genre !== undefined) {
        const sanitizedGenre = sanitizeString(String(input.genre));
        if (!sanitizedGenre) {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Genre cannot be empty'));
        }
        patch.genre = sanitizedGenre;
    }
    if (input.price !== undefined) {
        const priceValue = toNum(input.price);
        if (priceValue === null || priceValue < 0) {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Price must be a non-negative number'));
        }
        patch.price = priceValue;
    }
    if (input.stock !== undefined) {
        const stockValue = Number(input.stock);
        if (!Number.isFinite(stockValue) || stockValue < 0) {
            return next(new AppError(400, 'VALIDATION_ERROR', 'Stock must be a non-negative number'));
        }
        patch.stockQuantity = stockValue;
    }

    if (Object.keys(patch).length === 0) {
        const reloaded = await Book.findByPk(id, { include: [{ model: BookImage, as: 'images' }] });
        return res.json({ success: true, data: formatBook(reloaded) });
    }

    await book.update(patch);
    invalidateAll();
    const reloaded = await Book.findByPk(id, {
        include: [{ model: BookImage, as: 'images' }],
        order: [[{ model: BookImage, as: 'images' }, 'displayOrder', 'ASC']],
    });
    return res.json({ success: true, data: formatBook(reloaded) });
}

async function softDeleteBook(req, res, next) {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
        return next(new AppError(400, 'INVALID_ID', 'Invalid book id'));
    }
    const book = await Book.findByPk(id);
    if (!book || book.isDeleted) {
        return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found or already deleted'));
    }
    await book.update({ isDeleted: true });
    invalidateAll();
    return res.json({ success: true, message: 'Book deleted successfully' });
}

async function uploadImages(req, res, next) {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
        return next(new AppError(400, 'INVALID_ID', 'Invalid book id'));
    }

    const book = await Book.findOne({ where: { id, isDeleted: false } });
    if (!book) {
        return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found'));
    }

    const files = req.files || [];
    if (!files.length) {
        return next(new AppError(400, 'VALIDATION_ERROR', 'No image files provided'));
    }

    const existingCount = await BookImage.count({ where: { bookId: id } });
    const slotsLeft = 5 - existingCount;

    if (slotsLeft <= 0) {
        return next(new AppError(400, 'IMAGE_LIMIT', 'This book already has the maximum of 5 images'));
    }
    if (files.length > slotsLeft) {
        return next(
            new AppError(400, 'IMAGE_LIMIT', `Only ${slotsLeft} image slot(s) remaining; reduce files and try again`)
        );
    }

    // 1. Prepare staged data using the extension from the original filename
    // Multer's fileFilter has already ensured these are JPG, PNG, or WebP
    const staged = files.map((file) => ({
        file,
        ext: path.extname(file.originalname).toLowerCase(),
    }));

    const createdRows = [];
    const writtenPaths = [];
    let nextOrder = existingCount;

    try {
        for (const { file, ext } of staged) {
            // Use timestamp + index to ensure uniqueness within the loop
            const storedFileName = `${Date.now()}-${nextOrder}${ext}`;
            const dest = path.join(UPLOAD_DIR, storedFileName);

            await fs.writeFile(dest, file.buffer);
            writtenPaths.push(dest);

            const row = await BookImage.create({
                bookId: id,
                originalFileName: sanitizeString(String(file.originalname || 'image')),
                storedFileName,
                displayOrder: nextOrder,
            });

            nextOrder += 1;
            createdRows.push(row);
        }
    } catch (err) {
        for (const row of createdRows) {
            try { await row.destroy(); } catch (e) { console.error('DB Rollback failed', e.message); }
        }
        for (const filePath of writtenPaths) {
            try { await fs.unlink(filePath); } catch (e) { console.error('File Rollback failed', e.message); }
        }
        return next(err);
    }

    // 2. Clear cache and return response
    invalidateAll();

    return res.status(201).json({
        success: true,
        data: createdRows.map((imageRow) => {
            const plainImage = imageRow.get({ plain: true });
            return {
                id: plainImage.id,
                bookId: plainImage.bookId,
                originalFileName: plainImage.originalFileName,
                displayOrder: plainImage.displayOrder,
                uploadDate: plainImage.createdAt || plainImage.created_at,
                url: `/uploads/${plainImage.storedFileName}`,
            };
        }),
    });
}


async function deleteImage(req, res, next) {
    const bookId = Number(req.params.id);
    const imageId = Number(req.params.imageId);
    if (!Number.isFinite(bookId) || !Number.isFinite(imageId)) {
        return next(new AppError(400, 'INVALID_ID', 'Invalid id'));
    }
    const book = await Book.findByPk(bookId);
    if (!book) {
        return next(new AppError(404, 'BOOK_NOT_FOUND', 'Book not found'));
    }
    const image = await BookImage.findOne({ where: { id: imageId, bookId } });
    if (!image) {
        return next(new AppError(404, 'IMAGE_NOT_FOUND', 'Image not found for this book'));
    }
    try {
        await fs.unlink(path.join(UPLOAD_DIR, image.storedFileName));
    } catch (e) {
        // file already gone maybe, still delete row
        void e;
    }
    await image.destroy();
    invalidateAll();
    return res.json({ success: true, message: 'Image deleted' });
}

module.exports = {
    listBooks,
    getBookById,
    createBook,
    patchBook,
    softDeleteBook,
    uploadImages,
    deleteImage,
};
