'use strict';

const TTL_MS = 60000; // 60 sec
const store = new Map();

function cacheKey(parts) {
  return JSON.stringify(parts);
}

async function getOrSet(key, factory) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }
  const value = await factory();
  store.set(key, { expiresAt: now + TTL_MS, value });
  return value;
}

function invalidateAll() {
  store.clear();
}

module.exports = { getOrSet, invalidateAll, cacheKey };
