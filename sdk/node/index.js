'use strict';

const controls = require('./controls');

const rules = [
  ['xss', /<\s*(?:script\b|(?:svg|img|iframe)\b[^>]*\bon[a-z]+\s*=)/i, 0.9],
  ['sql-injection', /\bunion\s+(?:all\s+)?select\b/i, 0.8],
  ['path-traversal', /(?:^|[\\/])\.\.(?:[\\/]|$)/, 0.9],
];

function inspect(req) {
  // Bound work even on deeply nested or cyclic parsed bodies.
  let remaining = 65536;
  let nodes = 2048;
  const limit = { rule: 'inspection-limit', risk: 1 };
  let best = null;

  function scan(value, depth) {
    if (--nodes < 0 || depth > 32) return limit;
    if (typeof value === 'string') {
      remaining -= value.length;
      if (remaining < 0) return limit;
      for (const [rule, pattern, risk] of rules) {
        if ((!best || risk > best.risk) && pattern.test(value)) best = { rule, risk };
      }
    } else if (value && typeof value === 'object') {
      for (const key in value) {
        if (!Object.hasOwn(value, key)) continue;
        if (scan(key, depth + 1) || scan(value[key], depth + 1)) return limit;
      }
    }
    return null;
  }

  const url = req.originalUrl || req.url || '';
  if (url.length > remaining) return limit;
  let path;
  try {
    path = decodeURIComponent(url.split('?', 1)[0]);
  } catch {
    return { rule: 'malformed-path', risk: 1 };
  }
  return scan(path, 0) || scan(req.query, 0) || scan(req.body, 0) || best;
}

function defaultReporter(event) {
  console.warn('[security-by-default]', event);
}

class SecurityEngine {
  constructor(options = {}) {
    const { mode = 'protect', riskThreshold = 0.7, onEvent = defaultReporter } = options;
    for (const key of Object.keys(options)) {
      if (!['mode', 'riskThreshold', 'onEvent', 'rateLimit', 'csrfOrigins', 'csrfToken'].includes(key)) {
        throw new TypeError('Unknown security option: ' + key);
      }
    }
    if (!['protect', 'monitor'].includes(mode)) throw new TypeError('Invalid mode');
    if (!Number.isFinite(riskThreshold) || riskThreshold < 0 || riskThreshold > 1) {
      throw new RangeError('riskThreshold must be between 0 and 1');
    }
    if (typeof onEvent !== 'function') throw new TypeError('Invalid onEvent');
    this.check = controls(options);
    this.options = Object.freeze({ mode, riskThreshold, onEvent });
  }

  middleware() {
    const { mode, riskThreshold, onEvent } = this.options;
    const check = this.check;
    return function security(req, res, next) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      const finding = check(req) || inspect(req);
      if (!finding) return next();

      const blocked = mode === 'protect' && finding.risk >= riskThreshold;
      const event = Object.freeze({ ...finding, blocked });
      try {
        Promise.resolve(onEvent(event)).catch(() => defaultReporter(event));
      } catch {
        defaultReporter(event);
      }
      if (!blocked) return next();
      if (finding.retryAfter) res.setHeader('Retry-After', String(finding.retryAfter));
      res.statusCode = finding.retryAfter ? 429
        : finding.rule === 'inspection-limit' ? 413
        : finding.rule === 'malformed-path' ? 400 : 403;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.end('{"error":"Request rejected"}');
    };
  }
}

exports.SecurityEngine = SecurityEngine;
