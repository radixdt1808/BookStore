'use strict';
const multer = require('multer');
const path = require('path');
const { AppError } = require('../utils/AppError');


const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { 
    fileSize: 2 * 1024 * 1024, // 2MB
    files: 5 
  },
  fileFilter: (req, file, cb) => {
    // 1. Define allowed types
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    const allowedExts = /jpeg|jpg|png|webp/;

    // 2. Validate MIME type and Extension
    const isMimeValid = allowedMimes.includes(file.mimetype);
    const isExtValid = allowedExts.test(path.extname(file.originalname).toLowerCase());

    if (isMimeValid && isExtValid) {
      return cb(null, true); // Accept file
    }

    // 3. Reject with an error
    return cb(new AppError(400, 'INVALID_IMAGE', 'Each file must be a valid JPEG, PNG, or WebP image'));
  }
});

const uploadBookImages = upload.array('images', 5);


module.exports = { uploadBookImages };
