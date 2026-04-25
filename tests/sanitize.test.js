'use strict';

const { sanitizeString } = require('../utils/sanitize');

describe('sanitizeString', () => {
  it('strips script tags from titles', () => {
    const out = sanitizeString('<script>alert(1)</script>Hello');
    expect(out).not.toMatch(/<script/i);
    expect(out).toContain('Hello');
  });
});
