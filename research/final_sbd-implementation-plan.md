# sbd (Security-by-Default): Master Implementation Plan

> **Status**: Ready for Execution | **Date**: 2026-06-25 | **Version**: 1.0 — Merged Best-of-Both Plan

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [The Problem](#2-the-problem)
3. [Strategy & Positioning](#3-strategy--positioning)
4. [Architecture Decision](#4-architecture-decision)
5. [Package Structure](#5-package-structure)
6. [Core Implementation — v0.1](#6-core-implementation--v01)
7. [Detection Engine Design](#7-detection-engine-design)
8. [Compliance & Reporting](#8-compliance--reporting)
9. [Telemetry Pipeline](#9-telemetry-pipeline)
10. [CLI Tooling](#10-cli-tooling)
11. [Testing Strategy](#11-testing-strategy)
12. [Performance Targets](#12-performance-targets)
13. [Roadmap](#13-roadmap)
14. [Go-to-Market Strategy](#14-go-to-market-strategy)
15. [Risk Register](#15-risk-register)
16. [Success Metrics](#16-success-metrics)

---

## 1. Executive Summary

**Current state**: Empty scaffold. Zero security code beyond CLI stubs.

**The plan**: Ship `sbd` — a unified Express security middleware that takes the fastest path to production value, then evolves into a full RASP engine.

**Two-phase strategy** (best of both plans):

| Phase | Approach | Timeline | Goal |
|---|---|---|---|
| **v0.1 — Wrapper** | Wrap 7 battle-tested packages under one unified API | Day 1–3 | Ship something real. Get downloads. Build community. |
| **v0.2+ — Engine** | Replace wrappers one-by-one with a custom TypeScript RASP detection engine | Month 2+ | True zero-dependency RASP. Sub-5ms overhead. No novel vulnerability surface from wrappers. |

**Core promise**:

> *"One `npm install`. One line of code. OWASP Top 10 coverage. Monitor mode. Compliance report. Zero config. Free forever."*

---

## 2. The Problem

Node.js security is fragmented and incomplete. To secure an Express app today, a developer needs:

| Package | Weekly Downloads | Coverage | Missing |
|---|---|---|---|
| `helmet` | 3M+ | HTTP security headers | Rate limiting, CSRF, validation |
| `express-rate-limit` | 2M+ | Rate limiting | Headers, CSRF, validation |
| `csrf-csrf` | 500K+ | CSRF protection | Headers, rate limiting, validation |
| `cors` | 5M+ | CORS headers | Everything else |
| `express-validator` | 1M+ | Input validation | Security threats, CSRF, headers |
| `hpp` | 100K+ | HTTP param pollution | Everything else |
| `express-mongo-sanitize` | 100K+ | NoSQL injection | Everything else |

**Real-world result**: Most Express apps install `helmet` and stop. The other 6 packages are "too much effort." Apps go to production with CSRF, rate limiting, and input validation all missing.

**The enterprise reality**: Sqreen and Contrast Security solve this — but at $10k–$20k/year. ModSecurity solves it for free but requires complex configuration. There is no free, zero-config, open-source solution that covers the full stack.

**The opportunity**: `sbd` fills the lusca-shaped hole that has existed since 2018 — with the ease of helmet and the coverage of a commercial RASP.

---

## 3. Strategy & Positioning

### Core Differentiators

| Differentiator | How `sbd` Delivers | Why No One Else Does |
|---|---|---|
| **It Just Works** | `app.use(sbd())` — one line, OWASP Top 10 | All existing tools are single-purpose |
| **Monitor Mode** | Logs what *would* block without blocking. Deploy, review, flip to protect. | Helmet/rate-limit have no such mode |
| **OWASP Compliance Report** | `sbd.report('html')` generates printable OWASP Top 10 coverage report for auditors | No competitor provides this locally |
| **Local-First** | Zero external calls. No API keys. No accounts. No data leaves your server. | Arcjet (closest competitor) requires cloud SaaS |
| **True Zero-Config** | Secure-by-default config. No rules to configure. No false positive tuning. | All RASP tools require configuration |
| **Sub-5ms Overhead** | Single-pass precompiled rules engine. No regex backtracking. No GC pressure. | Commercial RASPs add 20–50ms |
| **Free Forever** | Apache 2.0. Core protection never goes paid. | Commercial tools start at $10k/year |

### Positioning vs Competitors

| Tool | Type | Coverage | Price | Config | `sbd` Advantage |
|---|---|---|---|---|---|
| `helmet` | HTTP headers | Headers only | Free | 0 lines | `sbd` includes helmet + 6 more |
| `express-rate-limit` | Rate limiting | Rate only | Free | 0 lines | `sbd` is a superset |
| `Arcjet` | Cloud RASP | OWASP Top 10 | Paid tiers | Account + API key | Local-first, free, open source |
| `Sqreen` | RASP | OWASP Top 10 | $10k+/yr | Agent setup | 100% free forever |
| `ModSecurity + CRS` | WAF | OWASP Top 10 | Free | Complex | Zero config |
| `lusca` | Express middleware | Partial | Free | Manual | Maintained, full coverage |

### The Endgame

`sbd` becomes the **default answer** to "How do I secure my Express app?" — the way `helmet` is the current answer for headers. It ships in `create-express-app` generators, appears in every Express security tutorial, and gets recommended by the Node.js security working group. Unlike helmet, it covers everything.

---

## 4. Architecture Decision

### Two-Phase Architecture (Best of Both Plans)

**Phase 1 (v0.1): Thick Wrapper**

Wrap 7 battle-tested packages with a unified API. Zero novel vulnerability surface. Ship in days.

```
sbd()
  └── wrapWithMonitor(helmet())
  └── wrapWithMonitor(express-rate-limit())
  └── wrapWithMonitor(csrf-csrf())
  └── wrapWithMonitor(cors())
  └── wrapWithMonitor(hpp())
  └── wrapWithMonitor(express-mongo-sanitize())
  └── wrapWithMonitor(express-validator())
```

**Phase 2 (v0.2+): Replace Wrappers with Native Engine**

Replace wrappers one-by-one with a custom TypeScript detection engine. Zero runtime dependencies. Same external API — users notice nothing.

```
sbd()
  └── pipeline: ContextBuilder → RuleEngine → RiskScorer → PolicyEngine
      ├── rules/sql-injection.ts    (replaces express-mongo-sanitize)
      ├── rules/xss.ts              (replaces express-validator XSS rules)
      ├── rules/csrf.ts             (replaces csrf-csrf)
      ├── rules/path-traversal.ts   (new capability)
      ├── rules/command-injection.ts (new capability)
      ├── rules/ssrf.ts             (new capability)
      └── rules/nosql-injection.ts  (replaces express-mongo-sanitize)
```

### Package Identity

- **npm name**: `sbd`
- **Binary**: `sbd`
- **Initial version**: `0.1.0`
- **License**: Apache-2.0
- **Node requirement**: `>=18`
- **TypeScript**: Strict mode, ESM + CJS dual package

### Module System

```
Phase 1 (v0.1–v0.3):  sbd                    — single npm package, everything bundled
Phase 2 (v0.4–v1.0):  @sbd/core, @sbd/express — split into packages when 5+ adapters exist
Phase 3 (v1.0+):      + @sbd/python, @sbd/go  — cross-language SDKs
```

---

## 5. Package Structure

### File Layout

```
packages/sbd/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts                      # Public API: sbd() + .report() + .getEvents()
│   ├── middleware.ts                  # Framework adapters (Express, Fastify, Koa, Hono)
│   ├── core/
│   │   ├── monitor.ts                 # Monitor/protect mode wrapper — the secret sauce
│   │   ├── config.ts                  # Unified config with secure defaults
│   │   ├── pipeline.ts                # Detection pipeline (v0.2+)
│   │   ├── context.ts                 # Request normalization into SbdContext
│   │   ├── policy-engine.ts           # Decision engine (monitor/block/report)
│   │   └── risk-scorer.ts             # Risk score aggregation
│   ├── wrappers/                      # v0.1 thick wrappers (replaced in v0.2+)
│   │   ├── headers.ts                 # Wraps helmet
│   │   ├── rate-limit.ts              # Wraps express-rate-limit
│   │   ├── csrf.ts                    # Wraps csrf-csrf
│   │   ├── cors.ts                    # Wraps cors
│   │   ├── sanitize.ts                # Wraps express-mongo-sanitize
│   │   ├── hpp.ts                     # Wraps hpp
│   │   └── validate.ts                # Wraps express-validator
│   ├── rules/                         # v0.2+ native detection engine
│   │   ├── index.ts                   # Rule registry
│   │   ├── sql-injection.ts
│   │   ├── xss.ts
│   │   ├── path-traversal.ts
│   │   ├── command-injection.ts
│   │   ├── csrf.ts
│   │   ├── ssrf.ts
│   │   ├── nosql-injection.ts
│   │   ├── auth-bypass.ts
│   │   └── insecure-design.ts
│   ├── compliance/
│   │   ├── reporter.ts                # Generates OWASP coverage report (JSON/HTML)
│   │   └── matrix.ts                  # Static OWASP → middleware mapping
│   ├── telemetry/
│   │   ├── collector.ts               # In-memory ring buffer + flush
│   │   ├── event.ts                   # SbdEvent type + serializer
│   │   ├── sanitizer.ts               # PII/sensitive header redaction
│   │   └── exporters/
│   │       ├── console.ts             # Console.table + colorized output
│   │       ├── otel.ts                # OpenTelemetry OTLP HTTP exporter
│   │       └── json.ts                # JSON file/stream exporter
│   ├── cli/
│   │   └── index.ts                   # CLI entry point
│   └── types.ts                       # Public type exports
├── README.md
└── test/
    ├── unit/
    │   ├── wrappers.test.ts
    │   └── monitor.test.ts
    └── integration/
        ├── express.test.ts
        └── attacks.test.ts
```

### `package.json`

```json
{
  "name": "sbd",
  "version": "0.1.0",
  "description": "Unified security middleware for Express. One package. OWASP Top 10. Zero config.",
  "main": "./dist/index.cjs",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.mjs",
      "require": "./dist/index.cjs",
      "types": "./dist/index.d.ts"
    }
  },
  "bin": { "sbd": "./dist/cli.mjs" },
  "files": ["dist/", "README.md", "LICENSE"],
  "engines": { "node": ">=18" },
  "license": "Apache-2.0",
  "keywords": [
    "security", "rasp", "owasp", "express", "middleware",
    "helmet", "csrf", "rate-limit", "cors", "xss", "sql-injection"
  ],
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "lint": "eslint src/ test/",
    "typecheck": "tsc --noEmit",
    "bench": "tsx benchmark/bench.ts",
    "prepublishOnly": "npm run build && npm run test"
  },
  "dependencies": {
    "helmet": "^8.0.0",
    "express-rate-limit": "^7.0.0",
    "csrf-csrf": "^3.0.0",
    "cors": "^2.8.5",
    "hpp": "^0.2.3",
    "express-mongo-sanitize": "^2.2.0",
    "express-validator": "^7.0.0",
    "zod": "^3.22.0"
  },
  "devDependencies": {
    "typescript": "^5.2.0",
    "tsup": "^8.0.0",
    "vitest": "^1.0.0",
    "express": "^4.18.0",
    "supertest": "^6.3.0",
    "autocannon": "^7.14.0"
  }
}
```

---

## 6. Core Implementation — v0.1

### Developer Experience

```javascript
// === Minimum viable usage ===
const sbd = require('sbd');
app.use(sbd());

// === With options ===
app.use(sbd({
  mode: 'monitor',        // 'protect' (default) | 'monitor'
  rateLimit: { max: 200 },
  cors: { origin: 'https://myapp.com' },
  csrf: { enabled: false }  // disable per-category if needed
}));

// === Compliance report endpoint ===
app.get('/security/report', (req, res) => {
  res.send(sbd.report('html'));
});

// === Live event stream (monitor mode) ===
app.get('/security/events', (req, res) => {
  res.json(sbd.getEvents());
});
```

### Monitor Wrapper — The Secret Sauce

The key insight: intercept `res.status` at the framework level. Works with ANY middleware.

```typescript
// src/core/monitor.ts
export function wrapWithMonitor(
  name: string,
  middleware: RequestHandler,
  config: SbdConfig
): RequestHandler {
  const mode = config?.mode ?? 'protect';

  return (req, res, next) => {
    if (mode === 'monitor') {
      const originalStatus = res.status.bind(res);
      res.status = function(code: number) {
        if (code === 429 || code === 403) {
          const event: SbdEvent = {
            timestamp: new Date().toISOString(),
            type: 'WOULD_BLOCK',
            middleware: name,
            method: req.method,
            path: req.path,
            ip: req.ip,
            statusCode: code,
          };
          collector.push(event);
          console.log(`[sbd:monitor] WOULD-BLOCK: ${name} — ${req.method} ${req.path}`);
          return originalStatus(200); // Pass through — don't actually block
        }
        return originalStatus(code);
      };
    }
    middleware(req, res, next);
  };
}
```

### Unified Config

```typescript
// src/core/config.ts
export const DEFAULT_CONFIG: SbdConfig = {
  mode: 'protect',
  headers: {
    enabled: true,
    contentSecurityPolicy: true,
    hsts: true,
    xFrameOptions: true,
  },
  rateLimit: {
    enabled: true,
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    message: 'Too many requests',
  },
  csrf: {
    enabled: true,
    ignoreMethods: ['GET', 'HEAD', 'OPTIONS'],
  },
  cors: {
    enabled: true,
    origin: false,              // Strict: no cross-origin by default
    credentials: false,
  },
  hpp: {
    enabled: true,
  },
  sanitize: {
    enabled: true,
    replaceWith: '',
  },
  validate: {
    enabled: true,
    stripUnknown: true,
  },
  telemetry: {
    enabled: true,
    exporter: 'console',
    bufferSize: 1000,
    redactHeaders: ['authorization', 'cookie', 'x-api-key'],
  },
};
```

### Main Entry Point

```typescript
// src/index.ts
import { mergeConfig } from './core/config';
import { wrapWithMonitor } from './core/monitor';
import { createHeadersMiddleware } from './wrappers/headers';
import { createRateLimitMiddleware } from './wrappers/rate-limit';
import { createCsrfMiddleware } from './wrappers/csrf';
import { createCorsMiddleware } from './wrappers/cors';
import { createSanitizeMiddleware } from './wrappers/sanitize';
import { createHppMiddleware } from './wrappers/hpp';
import { createValidateMiddleware } from './wrappers/validate';
import { generateReport } from './compliance/reporter';
import { collector } from './telemetry/collector';

export function sbd(userConfig: Partial<SbdConfig> = {}): RequestHandler[] {
  const config = mergeConfig(userConfig);

  const middlewares: RequestHandler[] = [];

  if (config.headers.enabled)
    middlewares.push(wrapWithMonitor('headers', createHeadersMiddleware(config), config));
  if (config.cors.enabled)
    middlewares.push(wrapWithMonitor('cors', createCorsMiddleware(config), config));
  if (config.rateLimit.enabled)
    middlewares.push(wrapWithMonitor('rate-limit', createRateLimitMiddleware(config), config));
  if (config.csrf.enabled)
    middlewares.push(wrapWithMonitor('csrf', createCsrfMiddleware(config), config));
  if (config.hpp.enabled)
    middlewares.push(wrapWithMonitor('hpp', createHppMiddleware(config), config));
  if (config.sanitize.enabled)
    middlewares.push(wrapWithMonitor('sanitize', createSanitizeMiddleware(config), config));
  if (config.validate.enabled)
    middlewares.push(wrapWithMonitor('validate', createValidateMiddleware(config), config));

  return middlewares;
}

sbd.report = (format: 'json' | 'html' = 'html') => generateReport(format);
sbd.getEvents = () => collector.getAll();

module.exports = sbd;
```

---

## 7. Detection Engine Design

> **v0.2+ only** — replaces wrappers with a native TypeScript engine. Same external API.

### Pipeline

```
Request
  │
  ▼
ContextBuilder          → Normalizes req into SbdContext (path, query, body, headers)
  │
  ▼
RuleEngine              → Runs all enabled rules in parallel (synchronous, no async/await)
  │                       Returns: Array<RuleMatch>
  ▼
RiskScorer              → Aggregates rule matches into a risk score (0–100)
  │
  ▼
PolicyEngine            → Decides: ALLOW | MONITOR | BLOCK based on config + score
  │
  ▼
Response / next()
```

### Rules (v0.2+)

Each rule follows the same interface:

```typescript
interface SbdRule {
  id: string;
  name: string;
  owasp: string[];       // e.g. ['A03:2021']
  severity: 'low' | 'medium' | 'high' | 'critical';
  check(ctx: SbdContext): RuleMatch | null;
}
```

Rules targeted for v0.2:

| Rule File | Detects | OWASP |
|---|---|---|
| `sql-injection.ts` | Union, Boolean, Error, Time-based, Stacked queries | A03:2021 |
| `xss.ts` | Script injection in body, params, headers | A03:2021 |
| `path-traversal.ts` | `../`, `%2e%2e`, null bytes | A01:2021 |
| `command-injection.ts` | Shell metacharacters: `;`, `\|`, `&&`, backtick | A03:2021 |
| `csrf.ts` | Token validation, origin/referer mismatch | A01:2021 |
| `ssrf.ts` | Internal IPs, 169.254.x.x, DNS rebinding | A10:2021 |
| `nosql-injection.ts` | MongoDB `$where`, `$regex`, `$gt` abuse | A03:2021 |
| `auth-bypass.ts` | JWT `alg:none`, header manipulation | A07:2021 |
| `insecure-design.ts` | Missing headers, CORS wildcard | A04:2021 |

### Performance Design (v0.2+)

1. **Precompiled regex** — All patterns compiled once at module load, reused across requests
2. **Zero-allocation fast path** — If no threats detected, no event object is created
3. **Early termination** — Rules check cheapest patterns first (path, then query, then body)
4. **No `async/await` in hot path** — All detection is synchronous
5. **Ring buffer telemetry** — Fixed-size buffer (default 1000 events), no GC pressure
6. **String scanning only** — No `JSON.stringify` unless body is already an object

---

## 8. Compliance & Reporting

### OWASP Coverage Matrix

```typescript
// src/compliance/matrix.ts
export const OWASP_MATRIX = {
  'A01:2021 - Broken Access Control': {
    covered: true,
    coverage: 'Partial',
    middleware: ['csrf', 'cors', 'auth-bypass'],
    gaps: ['Authorization logic must be implemented in your application'],
  },
  'A02:2021 - Cryptographic Failures': {
    covered: true,
    coverage: 'Partial',
    middleware: ['headers (HSTS, HTTPS enforcement)'],
    gaps: ['Encryption at rest not handled by sbd'],
  },
  'A03:2021 - Injection': {
    covered: true,
    coverage: 'Full',
    middleware: ['sanitize', 'validate', 'sql-injection (v0.2)', 'xss (v0.2)', 'nosql-injection (v0.2)'],
    gaps: [],
  },
  'A05:2021 - Security Misconfiguration': {
    covered: true,
    coverage: 'Full',
    middleware: ['headers', 'cors', 'hpp'],
    gaps: [],
  },
  'A07:2021 - Identification & Auth Failures': {
    covered: true,
    coverage: 'Partial',
    middleware: ['rate-limit (brute force)', 'csrf', 'auth-bypass (v0.2)'],
    gaps: ['Password policies and session management not handled by sbd'],
  },
  // ... full 10-category mapping
};
```

### Report Output

`sbd.report('html')` generates a printable, self-contained HTML page:

- OWASP Top 10 coverage table (green/yellow/red per category)
- What's covered, what middleware covers it, what gaps remain
- Timestamp, version, configuration summary
- "Download as PDF" button (browser print-to-PDF)

This is the feature that makes an engineering lead say yes — it turns a 10-second install into a compliance artifact they can email to their CISO.

---

## 9. Telemetry Pipeline

### Event Schema

```typescript
interface SbdEvent {
  id: string;
  timestamp: string;         // ISO 8601
  type: 'BLOCKED' | 'MONITORED' | 'ALLOWED';
  middleware: string;        // which category fired
  rule?: string;             // specific rule (v0.2+)
  severity?: string;
  method: string;
  path: string;
  ip: string;
  statusCode: number;
  payload?: string;          // redacted snippet of what triggered
}
```

### Exporters

| Exporter | Use Case | Config |
|---|---|---|
| `console` (default) | Development — colorized table output | `telemetry: { exporter: 'console' }` |
| `json` | Log aggregation (Datadog, Elastic) | `telemetry: { exporter: 'json', path: './sbd.log' }` |
| `otel` | OpenTelemetry — Grafana, Jaeger, Honeycomb | `telemetry: { exporter: 'otel', endpoint: '...' }` |
| `custom` | BYO exporter | `telemetry: { exporter: myExporterFn }` |

### PII Redaction

Headers `authorization`, `cookie`, `x-api-key` are redacted to `[REDACTED]` before any logging or export. Body values matching credit card or SSN patterns are also redacted. Configurable via `telemetry.redactHeaders`.

---

## 10. CLI Tooling

### v0.1 CLI

```bash
sbd --version
sbd --help
```

### v1.0 CLI

| Command | What it does |
|---|---|
| `npx sbd init` | Adds sbd to your Express/Fastify app interactively |
| `npx sbd scan` | Inspects all routes in your app for security gaps |
| `npx sbd report` | Generates OWASP compliance PDF/HTML from your running app |
| `npx sbd monitor` | Attaches to running app, streams live events to terminal |

---

## 11. Testing Strategy

### v0.1 Test Plan

```typescript
// test/integration/attacks.test.ts
describe('Protect mode blocks attacks', () => {
  test('SQL injection in query string returns 403', async () => {
    const res = await request(app)
      .get("/api/users?id=1' OR '1'='1");
    expect(res.status).toBe(403);
  });

  test('XSS in body returns 403', async () => {
    const res = await request(app)
      .post('/api/comment')
      .send({ content: '<script>alert(1)</script>' });
    expect(res.status).toBe(403);
  });

  test('Rate limit triggers after max requests', async () => {
    for (let i = 0; i < 100; i++) {
      await request(app).get('/api/data');
    }
    const res = await request(app).get('/api/data');
    expect(res.status).toBe(429);
  });
});

describe('Monitor mode logs but does not block', () => {
  test('SQL injection returns 200 in monitor mode', async () => {
    const monitorApp = createApp({ mode: 'monitor' });
    const res = await request(monitorApp)
      .get("/api/users?id=1' OR '1'='1");
    expect(res.status).toBe(200);
    expect(sbd.getEvents().at(-1)?.type).toBe('MONITORED');
  });
});

describe('Safe requests pass through', () => {
  test('Normal GET returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  test('Normal POST with valid body returns 200', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ name: 'Alice', email: 'alice@example.com' });
    expect(res.status).toBe(200);
  });
});
```

### Pre-Publish Checklist

```bash
# 1. Unit tests
npm test

# 2. Integration attack payloads
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"username": "admin'\'' OR '\''1'\''='\''1"}'
# Expected: 403 in protect, 200 + log in monitor

# 3. Smoke test compliance report
curl http://localhost:3000/security/report
# Expected: HTML with OWASP coverage table

# 4. Confirm monitor mode passes clean requests
curl -X GET http://localhost:3000/api/health
# Expected: 200, no interference

# 5. Dry-run publish
npm pack && npm publish --dry-run
```

---

## 12. Performance Targets

| Metric | Target | How |
|---|---|---|
| p50 overhead | < 1ms | Precompiled rules, no allocations on clean requests |
| p99 overhead | < 5ms | Synchronous detection, zero async in hot path |
| Memory (ring buffer) | < 5MB | Fixed-size buffer, no unbounded growth |
| Package size (unpacked) | < 2MB | Minimal src, no bundling of all deps into dist |

### CI Benchmark Gate

```yaml
# Fail the build if p99 exceeds 5ms
- run: npm run bench
  env:
    SBD_BENCH_FAIL_P99_MS: 5
```

---

## 13. Roadmap

### v0.1 — Ship the Wrapper (Day 1–3)

| Item | Description | Lines |
|---|---|---|
| `package.json` | Full metadata, scripts, deps | ~25 |
| `src/index.ts` | Main export: `sbd()`, `.report()`, `.getEvents()` | ~50 |
| `src/core/config.ts` | Unified config + secure defaults | ~80 |
| `src/core/monitor.ts` | Monitor/protect mode wrapper | ~40 |
| `src/wrappers/*.ts` | 7 middleware wrappers (x ~15 lines each) | ~105 |
| `src/compliance/reporter.ts` | HTML/JSON OWASP report generator | ~80 |
| `src/compliance/matrix.ts` | OWASP → middleware mapping | ~60 |
| `src/telemetry/collector.ts` | Ring buffer event collector | ~50 |
| `README.md` | Quickstart + API reference + examples | ~200 |
| `test/` | Integration + attack payload tests | ~150 |
| **Total** | **All real code, zero stubs** | **~840 lines** |

**v0.1 success criteria:**

- [ ] `npm install sbd` + `app.use(sbd())` works
- [ ] All 7 threat categories actively protected in `protect` mode
- [ ] Monitor mode logs without blocking for all 7 categories
- [ ] `.report()` returns valid OWASP coverage HTML
- [ ] Zero external API calls — 100% local
- [ ] No crash on missing or invalid config — falls back to defaults
- [ ] README has working copy-paste examples

### v0.2 — Native Engine + Compliance Report (Week 3–4)

- Replace `express-mongo-sanitize` wrapper with native NoSQL injection rules
- Replace `express-validator` XSS wrapper with native XSS detection
- Add `path-traversal` and `command-injection` rules (new capabilities, no existing wrapper)
- Interactive OWASP HTML report (downloadable, printable for auditors)
- `@sbd/fastify` adapter (~50 lines)
- `@sbd/next` middleware adapter (~80 lines)
- TypeScript declarations + inline `.d.ts`

### v0.3 — Observability (Month 2)

- OpenTelemetry OTLP exporter (`telemetry: { exporter: 'otel' }`)
- Grafana dashboard template (ship as JSON import)
- `sbd.scan(app)` — inspects Express routes, recommends config
- Koa + Hono adapters

### v1.0 — Ecosystem (Month 3)

- Local dashboard: `npx sbd dashboard` — single HTML file, reads ring buffer, real-time events
- Full CLI: `init`, `scan`, `report`, `monitor`
- AI-powered anomaly detection (behavioral baseline, flag deviations)
- NestJS adapter
- Paid dashboard tier (remote access, multi-app, alerting) — core protection stays free

---

## 14. Go-to-Market Strategy

### Phase 1 — Launch (Day 1–3)

1. Publish `sbd@0.1.0` to npm
2. Blog post on dev.to / HN: *"I replaced 7 security packages with 1. Here's why you should too."* — Before/after code, monitor mode demo, OWASP report screenshot
3. Reddit posts: r/node, r/javascript, r/netsec — honest about what it is and isn't
4. Three demo repos on GitHub: `sbd-demo-basic`, `sbd-demo-auth`, `sbd-demo-graphql`

### Phase 2 — Growth (Week 2–4)

5. Product Hunt launch — Target: Top 5 of the Day
6. Twitter/X thread: *"I didn't know Express was this insecure by default."* Educational thread with real CVE examples
7. Good first issues — label easy bugs for community contributors

### Phase 3 — Adoption (Month 2–6)

8. v0.2 compliance report — enterprise teams start adopting for audit support
9. Conference talks: NodeConf, OWASP AppSec, JSNation
10. TypeScript + Fastify + Next.js coverage drives framework-specific adoption

### Positioning vs Arcjet

| Battle | `sbd` Argument |
|---|---|
| Cloud vs Local | "Your data stays on your server. No API keys. No accounts." |
| Pricing | "Free. Forever. Open source. Apache 2.0." |
| Setup | "npm install + 1 line = 10 seconds." |
| Transparency | "Read every line. No black-box cloud processing." |
| Compliance | "OWASP report generated locally. Ready to email your CISO." |

### The "Lovable" Touches

1. ASCII shield logo printed to console on startup (like Next.js startup banner)
2. Security score badge for READMEs: `[![Security](https://img.shields.io/badge/sbd-protected-green)]()`
3. **Failure mode is always safe** — invalid config logs a warning and uses defaults, never crashes the app

---

## 15. Risk Register

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| High false positive rate drives away users | Critical | Medium | Conservative defaults + monitor mode. Users review logs before enabling protect mode. Fast FP fix loop. |
| Performance overhead exceeds 5ms p99 | High | Low | Continuous benchmarking in CI. Fail build if p99 > 5ms. Precompiled rules only. |
| Wrapper package has a vulnerability | High | Low | Wrappers are all 1M+ download packages with active maintenance. Pin minor versions. Move to native engine in v0.2. |
| Low adoption due to "security fatigue" | High | Medium | Killer demo: 1 line, instant protection, OWASP report. Blog with real CVEs caught. |
| npm name `sbd` is taken | Low | Medium | Verify before publish. Backups: `sbd-security`, `security-by-default`. |
| Competitor launches similar free tool | Medium | Medium | Move faster. Build community moat. OpenTelemetry integration is sticky. |
| Vulnerability in `sbd` itself | Critical | Low | Minimal code surface. Responsible disclosure policy. Security review before launch. |

---

## 16. Success Metrics

### v0.1 Launch (Month 1)

- [ ] 500 npm downloads in first week
- [ ] 100 GitHub stars in first month
- [ ] < 10 open issues at launch (bugs only)
- [ ] p99 overhead < 5ms verified by independent benchmark
- [ ] 0 critical/high severity bugs
- [ ] Featured in at least 1 Node.js weekly newsletter

### v0.2 (Month 2)

- [ ] 5,000 npm downloads/month
- [ ] 500 GitHub stars
- [ ] 3+ community contributors (non-maintainer PRs merged)
- [ ] Line coverage > 85%
- [ ] At least 1 production deployment case study

### v1.0 (Month 6–8)

- [ ] 50,000 npm downloads/month
- [ ] 5,000 GitHub stars
- [ ] 3+ framework adapters live (Express, Fastify, Next.js)
- [ ] Dashboard beta (paid tier, validating monetization)
- [ ] Featured at a conference (NodeConf, OWASP AppSec, or similar)

---

## Appendix: What to Do With the Existing Monorepo

**Do NOT delete the existing scaffold.** It becomes the long-term home for the v0.2+ engine:

| Existing Directory | Future Role |
|---|---|
| `core/` | Native detection engine (v0.2+) |
| `cli/` | `sbd` CLI (v1.0+) |
| `sdk/` | Framework adapters (v0.2+) |
| `telemetry/` | OTEL event pipeline (v0.3+) |
| `dashboard/` | Local web dashboard (v1.0+) |

For v0.1, create and work in `packages/sbd/` within the existing monorepo. Publish the single package to npm. The monorepo architecture serves the long-term vision — the wrapper ships value **now**.

---

**Start here:**

```bash
mkdir -p packages/sbd/src/core packages/sbd/src/wrappers packages/sbd/src/compliance packages/sbd/test
cd packages/sbd
npm init -y
```

*The secret: ship the wrapper, not the engine. Mature packages handle detection in v0.1. `sbd` handles unification, monitoring, compliance, and DX. That's where the value is — and the engine follows once you have users.*

---

*Generated: 2026-06-25 | Merged from: Implementation Plan v1.0 + Strategic Plan v1.0*
