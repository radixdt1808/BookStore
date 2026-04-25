'use strict';

const sanitizeHtml = require('sanitize-html');

function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  return sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

function sanitizeDeep(input) {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') return sanitizeString(input);
  if (Array.isArray(input)) return input.map((item) => sanitizeDeep(item));
  if (typeof input === 'object') {
    const cleaned = {};
    for (const key of Object.keys(input)) {
      cleaned[key] = sanitizeDeep(input[key]);
    }
    return cleaned;
  }
  return input;
}

module.exports = { sanitizeString, sanitizeDeep };
