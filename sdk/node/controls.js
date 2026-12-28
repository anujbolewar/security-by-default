'use strict';

const { timingSafeEqual } = require('node:crypto');

function controls({ rateLimit = {}, csrfOrigins, csrfToken }) {
  const origins = new Set();
  if (csrfOrigins !== undefined) {
    if (!Array.isArray(csrfOrigins) || !csrfOrigins.length) throw new TypeError('Expected csrfOrigins');
    for (const value of csrfOrigins) {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value) {
        throw new TypeError('Use canonical HTTP origins without paths');
      }
      origins.add(value);
    }
  }
  if (csrfToken !== undefined && (typeof csrfToken !== 'function' || !origins.size)) {
    throw new TypeError('csrfToken needs a function and csrfOrigins');
  }
  if (rateLimit !== false && (!rateLimit || typeof rateLimit !== 'object'
    || Array.isArray(rateLimit) || Object.keys(rateLimit).some(k => !['max', 'windowMs'].includes(k)))) {
    throw new TypeError('Invalid rateLimit');
  }
  const { max = 100, windowMs = 60000 } = rateLimit;
  if (![max, windowMs].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new RangeError('Expected positive integer limits');
  }

  const counts = new Map();
  let reset = 0;
  return function check(req) {
    if (rateLimit !== false) {
      const now = Date.now();
      if (now >= reset) {
        counts.clear();
        reset = now + windowMs;
      }
      const key = req.ip || req.socket?.remoteAddress || 'unknown';
      const count = counts.get(key) || 0;
      if (count >= max || (!count && counts.size >= 10000)) {
        return { rule: 'rate-limit', risk: 1, retryAfter: Math.ceil((reset - now) / 1000) };
      }
      counts.set(key, count + 1);
    }
    if (!origins.size || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return null;
    const denied = { rule: 'csrf', risk: 1 };
    if (!origins.has(req.headers?.origin)) return denied;
    if (csrfToken) {
      const expected = csrfToken(req);
      const actual = req.headers['x-csrf-token'];
      if (!expected || typeof expected !== 'string' || typeof actual !== 'string'
        || Buffer.byteLength(expected) !== Buffer.byteLength(actual)
        || !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) return denied;
    }
    return null;
  };
}

module.exports = controls;
