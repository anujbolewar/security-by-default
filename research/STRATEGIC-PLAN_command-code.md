# Palisade: Strategic Plan — From Scaffold to Top 0.1% Tool

> **Status**: Planning | **Date**: 2026-06-25 | **Author**: Analysis from codebase review

---

## Executive Summary

**Current state**: Security-by-Default is a well-designed scaffold with 13 markdown files and 27 empty directories. Zero security code exists beyond CLI stubs.

**Recommended pivot**: Abandon the multi-language RASP vision for v0.1. Ship a single npm package called **`palisade`** that is a unified Express security middleware — one package that replaces helmet + express-rate-limit + csurf + cors + hpp + express-mongo-sanitize + express-validator.

This is **shippable in days**, **production-stable** (wraps mature packages), and **immediately useful** to every Express developer.

---

## Part 1: The Problem

Node.js security is fragmented. To secure an Express app today, you need:

| Package | Downloads (weekly) | What It Does | Missing |
|---|---|---|---|
| helmet | 3M+ | HTTP security headers | Rate limiting, CSRF, validation |
| express-rate-limit | 2M+ | Rate limiting | Headers, CSRF, validation |
| csurf / csrf-csrf | 500K+ | CSRF protection | Headers, rate limiting, validation |
| cors | 5M+ | CORS headers | Everything else |
| express-validator | 1M+ | Input validation | Security threats, CSRF, headers |
| hpp | 100K+ | HTTP param pollution | Everything else |
| express-mongo-sanitize | 100K+ | NoSQL injection | Everything else |

**Result**: Most Express apps install `helmet` and stop. The other 6 packages are "too much effort." The app goes to production with CSRF, rate limiting, and input validation all missing.

**The opportunity**: One install, one import, one config — full coverage.

---

## Part 2: The Vision — What Makes This Top 0.1%

### Core Promise

> *"One `npm install` replaces 7 security packages. Zero config. Production ready. OWASP compliance report included."*

### The "Express Moment" for Security

Express won because it made HTTP **simple and obvious**. Palisade wins because it makes security **simple and obvious** — the same "one thing replaces many" pattern.

### Five Pillars

| Pillar | How Palisade Delivers | Why No One Else Does |
|---|---|---|
| **1. It Just Works** | `app.use(palisade())` — one line, full coverage | All existing tools are single-purpose |
| **2. Safety Net** | Monitor mode logs what *would* block without blocking. Deploy to prod, review logs, flip to protect. | Helmet/rate-limit have no such mode |
| **3. Compliance Artifact** | `palisade.report('html')` generates OWASP Top 10 coverage report. Team leads send this to auditors. | No competitor provides this |
| **4. Local-First** | Zero external calls. No API keys. No accounts. No data leaves your server. | Arcjet (closest competitor) requires cloud SaaS |
| **5. Unified API** | One config object. One documentation page. One vulnerability surface to understand. | 7 packages = 7 docs pages, 7 APIs |

### How Developer Behavior Changes

Before: `npm i helmet` → `app.use(helmet())` → "I'm secure" (wrong — no CSRF, no rate limiting, no validation)

After: `npm i palisade` → `app.use(palisade())` → Actually secure against 7 threat categories + OWASP report to prove it

---

## Part 3: Competitive Analysis

### Direct Competitors

| Competitor | Threat Level | Gap |
|---|---|---|
| **Helmet** (3M+/wk) | Low | Headers only. Not a competitor — a dependency |
| **express-rate-limit** (2M+/wk) | Low | Rate limiting only. Also a dependency |
| **Arcjet** (funded startup) | Medium | Closest to Palisade's vision. BUT: requires cloud account, sends data to their servers, paid tiers. Palisade is local-first, free, open source. |
| **lusca** (deprecated) | None | Was the closest thing (Express security middleware). Last updated 2018. 500 stars. Opportunity to fill this gap. |

### Unfair Advantage

1. **Timing**: The lusca-shaped hole has existed for 7 years. Node.js ecosystem is more security-aware than ever (log4j, SolarWinds, xz). The market is ready.

2. **Positioning**: "Local-first unified security" resonates with every developer tired of SaaS sprawl. Arcjet requires an account and API key — Palisade requires `npm install`.

3. **Honesty**: The compliance report shows what's NOT covered alongside what is. Builds trust. No competitor does this.

---

## Part 4: v0.1 MVP — Ship Now

### Package Identity

- **npm name**: `palisade`
- **Initial version**: `0.1.0`
- **License**: Apache-2.0
- **Node requirement**: `>=18`

### Architecture: Thick Wrapper Pattern

Rather than building a novel detection engine, **wrap 7 battle-tested npm packages** with a unified API:

- **Zero novel vulnerability surface** — all detection code is from packages with 1M+ weekly downloads
- **Shippable in days** — no months of writing detectors
- **Production ready from day one** — these packages power millions of apps

### Files to Create

```
packages/palisade/
├── package.json
├── index.js                    # Main entry — exports palisade() + .report() + .getEvents()
├── lib/
│   ├── config.js               # Unified config with secure defaults for all 7 middleware
│   ├── monitor.js              # Monitor/protect mode wrapper — the secret sauce
│   ├── middleware/
│   │   ├── headers.js          # Wraps helmet
│   │   ├── rate-limit.js       # Wraps express-rate-limit
│   │   ├── csrf.js             # Wraps csrf-csrf
│   │   ├── cors.js             # Wraps cors
│   │   ├── sanitize.js         # Wraps express-mongo-sanitize
│   │   ├── hpp.js              # Wraps hpp
│   │   └── validate.js         # Wraps express-validator
│   └── compliance/
│       ├── reporter.js         # Generates OWASP coverage report (JSON/HTML)
│       └── matrix.js           # Static OWASP → middleware mapping
├── README.md
└── test/
    ├── index.test.js
    └── middleware.test.js
```

### Monitor Wrapper (Secret Sauce)

```javascript
// lib/monitor.js
function wrapWithMonitor(name, middleware, config) {
  const mode = config?.mode || 'protect';
  return (req, res, next) => {
    if (mode === 'monitor') {
      const originalStatus = res.status.bind(res);
      res.status = function(code) {
        if (code === 429 || code === 403) {
          console.log(`[palisade:monitor] WOULD-BLOCK: ${name} — ${req.method} ${req.path}`);
          return originalStatus(200);
        }
        return originalStatus(code);
      };
    }
    middleware(req, res, next);
  };
}
```

The insight: `res.status` intercept at the framework level. Works with ANY middleware that calls `res.status(code).json(...)`.

### Developer Experience

```javascript
// === One line ===
const palisade = require('palisade');
app.use(palisade());

// === With options (most never need this) ===
app.use(palisade({
  mode: 'monitor',  // 'protect' | 'monitor'
  rateLimit: { max: 200 },
  cors: { origin: 'https://myapp.com' }
}));

// === Compliance report ===
app.get('/security/report', (req, res) => {
  res.send(palisade.report('html'));
});
// Shows OWASP coverage: 6 of 10 categories covered, what's missing, recommendations
```

### Package.json

```json
{
  "name": "palisade",
  "version": "0.1.0",
  "description": "Unified security middleware for Express. One package replaces helmet + express-rate-limit + csurf + cors + hpp + mongo-sanitize + express-validator.",
  "main": "index.js",
  "keywords": ["security", "express", "middleware", "helmet", "csrf", "rate-limit", "cors", "owasp"],
  "license": "Apache-2.0",
  "engines": { "node": ">=18" },
  "dependencies": {
    "helmet": "^8.0.0",
    "express-rate-limit": "^7.0.0",
    "csrf-csrf": "^3.0.0",
    "cors": "^2.8.5",
    "hpp": "^0.2.3",
    "express-mongo-sanitize": "^2.2.0",
    "express-validator": "^7.0.0"
  }
}
```

### v0.1 Checklist

| Item | Lines | Real code? |
|---|---|---|
| `package.json` | ~25 | ✅ Config |
| `index.js` | ~30 | ✅ Exports `palisade()`, `.report()`, `.getEvents()` |
| `lib/config.js` | ~60 | ✅ 7-section config with secure defaults |
| `lib/monitor.js` | ~40 | ✅ Monitor/protect mode wrapper |
| `lib/middleware/headers.js` | ~15 | ✅ Wraps helmet |
| `lib/middleware/rate-limit.js` | ~20 | ✅ Wraps express-rate-limit |
| `lib/middleware/csrf.js` | ~20 | ✅ Wraps csrf-csrf |
| `lib/middleware/cors.js` | ~15 | ✅ Wraps cors |
| `lib/middleware/sanitize.js` | ~15 | ✅ Wraps express-mongo-sanitize |
| `lib/middleware/hpp.js` | ~15 | ✅ Wraps hpp |
| `lib/middleware/validate.js` | ~25 | ✅ Wraps express-validator |
| `lib/compliance/reporter.js` | ~60 | ✅ OWASP report generator |
| `lib/compliance/matrix.js` | ~30 | ✅ OWASP→middleware mapping |
| `README.md` | ~200 | ✅ Docs |
| Tests | ~100 | ✅ Integration tests |
| **Total** | **~700 lines** | **All real code, no stubs** |

---

## Part 5: v0.2 — The Compliance Angle

### What Ships

| Feature | Details |
|---|---|
| **OWASP HTML Report** | Interactive page, downloadable/printable for auditors |
| **Framework Expansion** | `@palisade/fastify`, `@palisade/next` |
| **Events Endpoint** | `GET /palisade/events` shows recent blocked/monitored requests |
| **Config Generator** | `palisade.scan(app)` inspects Express routes and recommends config |
| **TypeScript Support** | `@palisade/types` or inline `.d.ts` |

### Why Compliance Matters for Growth

Enterprises need to show OWASP compliance. Most of them can't — because no tool generates this report. Palisade's report turns a 10-second setup into a compliance artifact. This is the feature that gets purchased by engineering leads, not just individual developers.

---

## Part 6: v1.0 — Ecosystem

### Dashboard (Optional)
- No database, no server — reads from in-memory ring buffer
- Single HTML file or `npx palisade-dashboard`
- Real-time events, OWASP gauge, top attack vectors

### CLI Evolution

| Command | What it does |
|---|---|
| `npx palisade init` | Adds palisade to your Express/Fastify app |
| `npx palisade scan` | Inspects all routes for security gaps |
| `npx palisade report` | Generates OWASP compliance PDF/HTML |
| `npx palisade monitor` | Attaches to running app, streams live events |

### Framework Support

| Framework | Phase | Notes |
|---|---|---|
| Express | v0.1 | Core |
| Fastify | v0.2 | ~50 lines — Fastify has native helmet/rate-limit plugins |
| Next.js (App Router) | v0.2 | ~80 lines — middleware.ts pattern |
| Koa | v0.3 | Different middleware signature |
| Hono | v0.3 | Different runtime, wintercg compliant |
| NestJS | v1.0 | Wraps Express/Fastify underneath |

### The "Lovable" Touches

1. **ASCII shield logo** in the console on startup (like Next.js)
2. **Security score badge** for READMEs: `[![Security](https://img.shields.io/badge/security-A%2B-brightgreen)]()`
3. **Failure mode is safe** — if config is invalid, log a warning and use defaults. Never crash the app.

---

## Part 7: Go-to-Market Strategy

### Phase 1: Launch (Week 1)

1. **Ship v0.1 to npm** — `palisade@0.1.0`
2. **"Replace 7 Packages" blog post** on dev.to / HN — Title: *"I replaced 7 security packages with 1. Here's why you should too."* Before/after code comparison, monitor mode demo
3. **Reddit r/node, r/express** — Honest post about what it is and isn't
4. **3 real example repos on GitHub** — `palisade-demo-basic`, `palisade-demo-auth`, `palisade-demo-graphql`

### Phase 2: Growth (Weeks 2-4)

5. **Product Hunt launch** — Target: Top 5 Product of the Day
6. **Twitter/X thread** — Educational: "I didn't know Express was this insecure by default."
7. **First OSS contributors** — Good first issues, welcome PRs

### Phase 3: Adoption (Months 2-6)

8. **v0.2 with compliance report** — Enterprise teams start adopting
9. **Conference talks / meetups** — "Securing Express in 2026: The State of Things"
10. **TypeScript + Fastify + Next.js** — Framework coverage drives adoption

### Positioning vs Arcjet

| Battle | Palisade's Argument |
|---|---|
| **Cloud vs Local** | "Your data stays on your server. No API keys. No accounts." |
| **Pricing** | "Free. Forever. Open source." |
| **Setup** | "npm install + 1 line = 10 seconds." |
| **Transparency** | "Open source. Read every line of every wrapper." |
| **Compliance** | "OWASP report generated locally, ready to email your CISO." |

### The Endgame

Palisade becomes the **default answer** to "How do I secure my Express app?" — just like Helmet is now. But unlike Helmet, it covers everything. It's installed by `create-express-app` generators. It's in every Express tutorial. It's the "why isn't everyone using this?" tool.

---

## Part 8: What to Do With the Existing Codebase

**Do NOT delete it.** The current `Security-by-default` monorepo becomes the long-term v2.0+ vision:

| Current Dir | Future Role |
|---|---|
| `core/` | Becomes Palisade's pluggable detection engine (v2.0) |
| `cli/` | Becomes `palisade` CLI (v1.0+) |
| `sdk/` | Framework adapters (v0.2+) |
| `telemetry/` | Event pipeline (v2.0) |
| `dashboard/` | Web dashboard (v1.0+) |

For v0.1, work in a `packages/palisade/` directory within this monorepo. When ready, publish the single package. The monorepo architecture serves the long-term vision — the single package ships value NOW.

---

## Part 9: Verification & Testing

### Before Publishing v0.1

```bash
# 1. Unit tests for each middleware wrapper
npm test

# 2. Integration test with a real Express app
# Create a test Express server with Palisade, send attack payloads
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "1'\'' OR '\''1'\''='\''1"}'
# Expected: 403 in protect mode, 200 + log message in monitor mode

# 3. Smoke test the compliance report
curl http://localhost:3000/security/report
# Expected: HTML page with OWASP coverage

# 4. Test monitor mode doesn't break anything
curl -X GET http://localhost:3000/api/health
# Expected: 200 OK, no interference

# 5. npm pack && npm publish --dry-run
# Verify package size, dependency list, entry point
```

### Success Criteria for v0.1

- [ ] `npm install palisade` + `app.use(palisade())` works
- [ ] All 7 threat categories actively protected in `protect` mode
- [ ] Monitor mode logs without blocking for all 7 categories
- [ ] `.report()` returns valid OWASP coverage
- [ ] Zero external API calls — 100% local
- [ ] No crash on missing config
- [ ] README has working copy-paste examples

---

## Part 10: Roadmap Summary

| Step | Action | Timeframe |
|---|---|---|
| 1 | Create `packages/palisade/` with 700 lines of real code | Day 1 |
| 2 | Publish `palisade@0.1.0` to npm | Day 1 |
| 3 | Blog post + Reddit + 3 example repos | Day 2-3 |
| 4 | Community engagement, fix issues | Week 2 |
| 5 | v0.2: compliance report, Fastify, Next.js | Week 3-4 |
| 6 | Product Hunt launch | Week 4 |
| 7 | v0.3: TypeScript, Koa, Hono | Month 2 |
| 8 | v1.0: Dashboard, CLI, badge | Month 3 |

**The secret**: Ship the wrapper, not the engine. Mature packages handle detection. Palisade handles unification, monitoring, compliance, and developer experience. That's where the value is.
