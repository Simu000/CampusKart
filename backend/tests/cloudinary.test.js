// tests/cloudinary.test.js — Unit tests for Cloudinary upload service
const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('stream');
const cloudinaryService = require('../src/services/cloudinary');

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('Cloudinary Upload Service', () => {
  test('isCloudinaryConfigured detects missing vs set credentials', () => {
    delete process.env.CLOUDINARY_URL;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    assert.equal(cloudinaryService.isCloudinaryConfigured(), false);

    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = 'demo-key';
    process.env.CLOUDINARY_API_SECRET = 'demo-secret';
    assert.equal(cloudinaryService.isCloudinaryConfigured(), true);
  });

  test('isCloudinaryStorageKey distinguishes Cloudinary public_ids from legacy local/URL keys', () => {
    assert.equal(cloudinaryService.isCloudinaryStorageKey('campuskart/listings/abc123'), true);
    assert.equal(cloudinaryService.isCloudinaryStorageKey('campuskart/profiles/xyz789'), true);
    assert.equal(cloudinaryService.isCloudinaryStorageKey('listings/arduino-uno.svg'), false);
    assert.equal(cloudinaryService.isCloudinaryStorageKey('profiles/old-avatar.jpg'), false);
    assert.equal(cloudinaryService.isCloudinaryStorageKey('/uploads/listings/test.png'), false);
    assert.equal(cloudinaryService.isCloudinaryStorageKey('https://example.com/photo.jpg'), false);
  });

  test('uploadImageBuffer throws clear 500 error when Cloudinary is not configured', async () => {
    delete process.env.CLOUDINARY_URL;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;

    await assert.rejects(
      () => cloudinaryService.uploadImageBuffer(Buffer.from('fake-img'), { subfolder: 'listings' }),
      (err) => err.status === 500 && /Cloudinary is not configured/i.test(err.message)
    );
  });

  test('uploadImageBuffer streams buffer and returns secure_url and public_id', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = 'demo-key';
    process.env.CLOUDINARY_API_SECRET = 'demo-secret';

    const originalUploadStream = cloudinaryService.cloudinary.uploader.upload_stream;
    let capturedOptions = null;

    cloudinaryService.cloudinary.uploader.upload_stream = (options, cb) => {
      capturedOptions = options;
      const stream = new PassThrough();
      stream.on('finish', () => {
        cb(null, {
          secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/campuskart/listings/test123.png',
          public_id: 'campuskart/listings/test123',
        });
      });
      return stream;
    };

    try {
      const result = await cloudinaryService.uploadImageBuffer(Buffer.from('png-bytes'), {
        subfolder: 'listings',
      });
      assert.equal(capturedOptions.folder, 'campuskart/listings');
      assert.equal(capturedOptions.resource_type, 'image');
      assert.equal(
        result.url,
        'https://res.cloudinary.com/demo-cloud/image/upload/v1/campuskart/listings/test123.png'
      );
      assert.equal(result.publicId, 'campuskart/listings/test123');
    } finally {
      cloudinaryService.cloudinary.uploader.upload_stream = originalUploadStream;
    }
  });
});
