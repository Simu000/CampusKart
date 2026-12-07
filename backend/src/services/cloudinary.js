// src/services/cloudinary.js — Shared Cloudinary upload & Multer memory storage helpers
const path = require('path');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const { BadRequestError, ApiError } = require('../middleware/errors');

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const CLOUDINARY_BASE_FOLDER = process.env.CLOUDINARY_FOLDER || 'campuskart';

function isCloudinaryConfigured() {
  if (process.env.CLOUDINARY_URL) return true;
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      500,
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  if (process.env.CLOUDINARY_URL) {
    cloudinary.config({ secure: true });
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
}

/**
 * Creates a Multer middleware storing uploaded image bytes in memory for Cloudinary streaming.
 */
function createImageUpload(fieldName) {
  const maxMb = parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10);
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const validExt = ALLOWED_EXTENSIONS.includes(ext);
      const validMime = ALLOWED_MIME_TYPES.includes(file.mimetype);
      if (validExt || (!ext && validMime)) {
        cb(null, true);
      } else {
        cb(new BadRequestError('Invalid image format. Allowed formats: JPG, JPEG, PNG, WEBP'));
      }
    },
  }).single(fieldName);
}

/**
 * Uploads an image Buffer to Cloudinary and returns its permanent HTTPS URL and public_id.
 */
function uploadImageBuffer(buffer, { subfolder = 'listings' } = {}) {
  return new Promise((resolve, reject) => {
    try {
      configureCloudinary();
    } catch (err) {
      return reject(err);
    }

    const folder = `${CLOUDINARY_BASE_FOLDER}/${subfolder}`;
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) {
          return reject(new ApiError(502, `Image upload failed: ${error.message}`));
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(buffer);
  });
}

function isCloudinaryStorageKey(storageKey) {
  return Boolean(
    storageKey &&
      !storageKey.startsWith('http://') &&
      !storageKey.startsWith('https://') &&
      !storageKey.startsWith('listings/') &&
      !storageKey.startsWith('profiles/') &&
      !storageKey.startsWith('/uploads/')
  );
}

/**
 * Deletes an image from Cloudinary by public_id. Ignores unconfigured or missing assets.
 */
async function deleteCloudinaryImage(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return;
  configureCloudinary();
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    console.warn(`Cloudinary delete failed for ${publicId}:`, err.message);
  }
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  createImageUpload,
  uploadImageBuffer,
  isCloudinaryStorageKey,
  deleteCloudinaryImage,
};
