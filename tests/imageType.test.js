'use strict';

const { detectImageType } = require('../utils/imageType');

describe('detectImageType', () => {
  it('detects minimal JPEG', () => {
    const buf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    expect(detectImageType(buf).ext).toBe('.jpg');
  });

  it('detects PNG signature', () => {
    const buf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(detectImageType(buf).ext).toBe('.png');
  });

  it('rejects random bytes', () => {
    expect(detectImageType(Buffer.from('hello'))).toBeNull();
  });
});
