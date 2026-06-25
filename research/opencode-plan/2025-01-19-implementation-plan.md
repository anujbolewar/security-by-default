# Security-by-Default: Implementation Plan

**Date:** 2026-01-19  
**Status:** Ready for execution  
**Target:** v0.1.0 — First npm publishable release

---

## Table of Contents

1. [Strategy & Differentiation](#1-strategy--differentiation)
2. [Architecture Decision](#2-architecture-decision)
3. [Package Structure](#3-package-structure)
4. [Core Engine Design](#4-core-engine-design)
5. [Detection Rules](#5-detection-rules)
6. [Framework Adapters](#6-framework-adapters)
7. [Telemetry Pipeline](#7-telemetry-pipeline)
8. [CLI Tooling](#8-cli-tooling)
9. [Implementation Phases](#9-implementation-phases)
10. [Testing Strategy](#10-testing-strategy)
11. [Performance Targets](#11-performance-targets)
12. [Release & Distribution Plan](#12-release--distribution-plan)

---

## 1. Strategy & Differentiation

### The Core Bet

**One line. Real protection. No false positives.**

Developers don't install security tools because they're:
1. Hard to configure ("which rules do I enable?")
2. Noisy ("100 alerts, 98 false positives")
3. Slow ("my p99 went from 5ms to 55ms")
4. Expensive ("contact sales for pricing")

`sbd` wins by being the first RASP framework that has:
- **True zero-config defaults** — `app.use(sbd())` is all you need. OWASP Top 10 covered. Monitor mode by default. Console logging only.
- **No false positives by default** — conservative defaults that only flag what's clearly malicious. Aggressive mode available for high-security environments.
- **Sub-5ms overhead** — the detection engine is a single-pass, precompiled rules engine with no regex backtracking. No allocations per request beyond the event object (if telemetry enabled).
- **Open-source, free forever (Apache 2.0)** — no "contact sales" button. Enterprise features (dashboard, ML detection) will be paid, but core protection is free.

### Positioning vs Competitors

| Tool | Type | Install | Config | Coverage | Price |
|------|------|---------|--------|----------|-------|
| **helmet** | HTTP headers | 1 line | 0 lines | Headers only | Free |
| **express-rate-limit** | Rate limiting | 1 line | 0 lines | Rate only | Free |
| **express-validator** | Input validation | Per-route | Manual rules | Whatever you write | Free |
| **Sqreen** | RASP | 1 line | Auto | OWASP Top 10 | $10k+/yr |
| **Contrast** | RASP/IABT | Agent | Auto | Full | $20k+/yr |
| **ModSecurity + CRS** | WAF | Complex | High | OWASP Top 10 | Free |
| **sbd (us)** | RASP | 1 line | 0 lines | OWASP Top 10 + API | Free |

**sbd's unique position:** The ease of helmet with the coverage of Sqreen, open-source like ModSecurity but without the config hell.

### Phased Differentiation Rollout

| Phase | Differentiator | Timeline |
|-------|---------------|----------|
| v0.1-v0.2 | Zero-config + no false positives | Month 1-2 |
| v0.3-v0.4 | OpenTelemetry-native observability | Month 3-4 |
| v0.5-v0.6 | AI-powered anomaly detection | Month 5-6 |
| v1.0 | Self-hosted dashboard (paid) | Month 7-8 |

---

## 2. Architecture Decision

### Approach: Middleware-First, Single NPM Package

**Decision:** Ship a SINGLE npm package (`security-by-default`) for v0.1, not a monorepo of 7 packages.

**Rationale:**
- Monorepo with 7 workspaces before any code exists is premature abstraction
- Express won with `npm install express`. React won with `npm install react`. sbd wins with `npm install security-by-default`
- A single package means one install, one import, one version
- Framework adapters are thin (~50 lines each) — bundling them together is better DX than separate installs
- Can split into `@sbd/core`, `@sbd/express`, `@sbd/fastify` etc. at v1.0 when there are 10+ adapters

**Package name:** `security-by-default` (available on npm)
**Binary:** `sbd`

**Monorepo strategy for future:**

```
Phase 1 (v0.1-v0.4):  security-by-default          — single npm package, everything bundled
Phase 2 (v0.5-v1.0):  @sbd/core, @sbd/express,     — split into packages, monorepo with workspaces
                       @sbd/fastify, etc.
Phase 3 (v1.0+):      + @sbd/python, @sbd/go       — cross-language SDKs
```

### Module System

- **Source:** TypeScript (strict mode)
- **Build target:** ESM + CJS dual package (via tsup)
- **Node.js:** >= 18 (LTS)
- **Dependencies:** Minimal. Zero runtime dependencies beyond Node.js core APIs.

### File Layout (v0.1 in `src/`)

```
src/
├── index.ts                    # Public API: createSbd() factory
├── middleware.ts                # Framework adapters (Express, Fastify, Koa, Hono)
├── engine/
│   ├── pipeline.ts             # Main detection pipeline (ContextBuilder → Rules → Risk → Decision)
│   ├── context.ts              # Request/response normalization into unified SbdContext
│   ├── detector.ts             # Rule runner (parallel execution of all enabled rules)
│   ├── policy-engine.ts        # Decision engine (monitor/block/report based on config + risk)
│   └── risk-scorer.ts          # Risk score aggregation + threshold logic
├── rules/
│   ├── index.ts                # Rule registry (all rules, enabled/disabled, metadata)
│   ├── sql-injection.ts        # SQLi patterns (Union, Boolean, Error, Time, Stacked, Out-of-band)
│   ├── xss.ts                  # XSS patterns (Reflected, Stored via request body/params)
│   ├── path-traversal.ts       # File/path traversal vectors
│   ├── command-injection.ts    # OS command injection (shell metacharacters)
│   ├── csrf.ts                 # CSRF token validation
│   ├── ssrf.ts                 # SSRF (internal IPs, DNS rebinding signatures)
│   ├── nosql-injection.ts      # NoSQL injection (MongoDB $where, $regex, etc.)
│   ├── auth-bypass.ts          # Auth bypass patterns (JWT none alg, header manipulation)
│   ├── crypto-failures.ts      # Weak crypto usage detection
│   ├── data-exposure.ts        # PII/sensitive data in responses
│   └── insecure-design.ts      # Missing security headers, CORS misconfig, etc.
├── telemetry/
│   ├── collector.ts            # In-memory event buffer + flush
│   ├── event.ts                # SbdEvent type + serializer
│   ├── exporters/
│   │   ├── console.ts          # Console.table + colorized output
│   │   ├── otel.ts             # OpenTelemetry OTLP HTTP exporter
│   │   ├── json.ts             # JSON file/stream exporter
│   │   └── custom.ts           # Custom exporter interface
│   └── sanitizer.ts            # PII/sensitive header redaction
├── config/
│   ├── defaults.ts             # Secure-by-default configuration preset
│   ├── schema.ts               # Zod schema for .sbdrc.json + SbdOptions
│   ├── loader.ts               # Config loader (.sbdrc.json, env vars, programmatic)
│   └── modes.ts                # Mode definitions (monitor, block, report, adaptive)
└── types.ts                    # Public type exports (SbdOptions, SbdContext, SbdEvent, etc.)
```

---

## 3. Package Structure

### `package.json` (v0.1)

```json
{
  "name": "security-by-default",
  "version": "0.1.0",
  "description": "Runtime Application Self-Protection (RASP) for Node.js. OWASP Top 10 coverage in one line.",
  "license": "Apache-2.0",
  "type": "module",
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
  "bin": {
    "sbd": "./dist/cli.mjs"
  },
  "files": ["dist/", "README.md", "LICENSE"],
  "engines": { "node": ">=18" },
  "keywords": [
    "security", "rasp", "owasp", "express-security", "fastify-security",
    "sql-injection", "xss-protection", "csrf", "runtime-protection",
    "application-security", "api-security", "middleware", "node-security"
  ],
  "repository": "github:security-by-default/security-by-default",
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "lint": "eslint src/ tests/",
    "format": "prettier --write 'src/**/*.ts' 'tests/**/*.ts'",
    "typecheck": "tsc --noEmit",
    "bench": "tsx benchmark/bench.ts",
    "prepublishOnly": "npm run build && npm run test"
  }
}
```

### Key Dependencies (minimal)

**Runtime:**
- None. Zero dependencies. Rules are compiled regex + string matching. Telemetry exporters are optional peer dependencies.

**Dev:**
- `typescript` — ^5.2
- `tsup` — fast bundler (esbuild-based, handles ESM+CJS+types)
- `vitest` — test runner (fast, Vite-native, ESM-first)
- `zod` — config schema validation (bundled into runtime, ~5KB gzipped)

**Optional peer dependencies:**
- `@opentelemetry/api` — if using OTEL exporter
- `@opentelemetry/exporter-trace-otlp-http` — for OTLP export

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist/",
    "rootDir": "src/",
    "types": ["node"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

### tsup.config.ts

```ts
import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  treeshake: true,
  target: 'node18',
})
```

---

## 4. Core Engine Design

### 4.1 Detection Pipeline

The pipeline runs synchronously on every request. No promises, no I/O, no allocations beyond the event object.

```
HTTP Request
     │
     ▼
┌─────────────────────────────────────────────────┐
│ ContextBuilder                                  │
│   Extracts: method, path, query, body, headers, │
│   cookies, ip, userAgent                        │
│   Normalizes into SbdContext                    │
│   Framework adapters handle the mapping         │
└─────────────────────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────────────┐
│ Detector (RuleRunner)                           │
│   For each enabled rule:                        │
│     rule.detect(ctx) → ThreatMatch[]            │
│   Rules run in array order, no parallelism      │
│   (parallelism overhead > detection overhead)   │
│   Returns: ThreatMatch[] (empty if clean)       │
└─────────────────────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────────────┐
│ RiskScorer                                      │
│   Aggregates ThreatMatch[] into riskScore       │
│   Score = weighted confidence sum / rule count  │
│   Clamps to 0.0 - 1.0                          │
│   Adds anomaly signals (if enabled)             │
└─────────────────────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────────────┐
│ PolicyEngine                                    │
│   mode=monitor → always allow, fire event       │
│   mode=block    → if riskScore > threshold → 403│
│   mode=report   → allow, fire event + metrics   │
│   Returns: Decision { action, event, riskScore }│
└─────────────────────────────────────────────────┘
     │
     ▼
  Allow (next())
  or
  Block (403 + JSON error body)
```

### 4.2 Key Types

```typescript
// config/types.ts

type ProtectionMode = 'monitor' | 'block' | 'report' | 'adaptive'
type RiskLevel = 'low' | 'medium' | 'high' | 'critical'
type RuleId = string

interface SbdOptions {
  mode?: ProtectionMode                               // default: 'monitor'
  rules?: Partial<Record<RuleId, boolean | RuleConfig>>
  riskThreshold?: RiskLevel                           // default: 'medium'
  telemetry?: TelemetryConfig
  excludePaths?: string[]                             // default: ['/health', '/metrics']
  excludeHeaders?: string[]                           // headers to strip before logging
  bodySizeLimit?: number                              // default: 64KB
  failOpen?: boolean                                  // default: true
}

interface SbdContext {
  requestId: string
  method: string
  path: string
  query: Record<string, string | string[]>
  body: unknown
  headers: Record<string, string | string[]>
  cookies: Record<string, string>
  ip: string
  userAgent: string
  timestamp: number
}

interface ThreatMatch {
  ruleId: RuleId
  ruleName: string
  category: string
  confidence: number        // 0.0 - 1.0
  severity: RiskLevel
  location: string          // e.g. 'body.username', 'query.id', 'header.cookie'
  matched: string           // the matched payload (truncated to 100 chars)
  message: string           // human-readable explanation
}

interface Decision {
  action: 'allow' | 'block'
  riskScore: number
  threats: ThreatMatch[]
  event: SbdEvent | null    // null if no threats and mode=monitor (reduce allocations)
}

interface SbdEvent {
  requestId: string
  timestamp: number
  method: string
  path: string
  ip: string
  userAgent: string
  threats: ThreatMatch[]
  riskScore: number
  decision: 'allow' | 'block'
  duration: number           // detection overhead in microseconds
  mode: ProtectionMode
  sbdVersion: string
}
```

### 4.3 Pipeline Implementation

```typescript
// engine/pipeline.ts

import { createContext } from './context'
import { runRules } from './detector'
import { scoreRisks } from './risk-scorer'
import { evaluatePolicy } from './policy-engine'
import type { SbdOptions, SbdContext } from '../types'
import type { FrameworkRequest, FrameworkResponse } from '../middleware/types'

export function createPipeline(options: SbdOptions) {
  return function processRequest(
    req: FrameworkRequest,
    res: FrameworkResponse
  ): Decision {
    const start = performance.now()  // or process.hrtime.bigint()

    // Step 1: Build normalized context
    const ctx: SbdContext = createContext(req)

    // Step 2: Run all enabled rules
    const threats = runRules(ctx, options.rules)

    // Step 3: Score risks
    const riskScore = scoreRisks(threats)

    // Step 4: Policy decision
    const decision = evaluatePolicy(threats, riskScore, options)

    // Step 5: Build event (only if threats found or mode=report)
    if (decision.action === 'block' || threats.length > 0) {
      decision.event = {
        ...buildEvent(ctx, threats, riskScore, decision, options),
        duration: performance.now() - start,
      }
    }

    return decision
  }
}
```

### 4.4 Per-Rule Performance Contract

Every rule must:
- Be a pure function: `(ctx: SbdContext) => ThreatMatch[]`
- Complete in <0.5ms for worst-case input (10KB body with no matches)
- Allocate zero objects if no threats found (return frozen empty array)
- Use precompiled patterns (no `new RegExp()` per request)
- Never throw — return empty array on any failure

```typescript
// rules/sql-injection.ts

// Precompiled at module load time — NOT per request
const SQLI_PATTERNS: Array<{ pattern: RegExp; name: string; confidence: number }> = [
  { pattern: /(\bUNION\b.*\bSELECT\b)/ims, name: 'UNION SELECT', confidence: 0.95 },
  { pattern: /(\bSELECT\b.*\bFROM\b)/ims, name: 'SELECT FROM', confidence: 0.70 },
  { pattern: /(')\s*(OR|AND)\s*('?\d*'?\s*=\s*'?\d*'?)/ims, name: 'OR/AND injection', confidence: 0.85 },
  { pattern: /(;\s*(DROP|ALTER|CREATE|TRUNCATE|INSERT|UPDATE|DELETE)\s)/ims, name: 'Dangerous statement', confidence: 0.98 },
  { pattern: /--[\s\r\n]/, name: 'SQL comment injection', confidence: 0.60 },
  { pattern: /(\bEXEC\b|\bEXECUTE\b)\s*\(/ims, name: 'EXEC call', confidence: 0.90 },
  { pattern: /SLEEP\s*\(/ims, name: 'Time-based injection', confidence: 0.95 },
  { pattern: /BENCHMARK\s*\(/ims, name: 'Time-based MySQL', confidence: 0.95 },
  { pattern: /WAITFOR\s+DELAY/ims, name: 'Time-based MSSQL', confidence: 0.95 },
  { pattern: /pg_sleep\s*\(/ims, name: 'Time-based PostgreSQL', confidence: 0.95 },
]

export function detectSqlInjection(ctx: SbdContext): ThreatMatch[] {
  const matches: ThreatMatch[] = []
  const targets = [
    { value: ctx.query, location: 'query' },
    { value: ctx.body, location: 'body' },
    { value: ctx.headers, location: 'headers' },
    { value: ctx.cookies, location: 'cookies' },
  ]

  for (const target of targets) {
    if (!target.value) continue
    const text = typeof target.value === 'string'
      ? target.value
      : JSON.stringify(target.value)

    for (const { pattern, name, confidence } of SQLI_PATTERNS) {
      pattern.lastIndex = 0  // Reset regex state (global flag safety)
      const match = pattern.exec(text)
      if (match) {
        matches.push({
          ruleId: 'sql-injection',
          ruleName: name,
          category: 'injection',
          confidence,
          severity: confidence > 0.8 ? 'high' : 'medium',
          location: target.location,
          matched: match[0].slice(0, 100),
          message: `SQL injection detected: ${name}`,
        })
        break  // One match per target is sufficient
      }
    }
  }

  return matches
}
```

---

## 5. Detection Rules

### 5.1 Rule Registry

```typescript
// rules/index.ts — Rule registry

import { detectSqlInjection } from './sql-injection'
import { detectXss } from './xss'
import { detectPathTraversal } from './path-traversal'
import { detectCommandInjection } from './command-injection'
import { detectCsrf } from './csrf'
import { detectSsrf } from './ssrf'
import { detectNoSqlInjection } from './nosql-injection'
import { detectAuthBypass } from './auth-bypass'
import { detectCryptoFailures } from './crypto-failures'
import { detectDataExposure } from './data-exposure'
import { detectInsecureDesign } from './insecure-design'
import type { SbdContext, ThreatMatch } from '../types'

export interface RuleDefinition {
  id: string
  name: string
  category: string
  owasp: string                    // OWASP category (e.g. 'A03:2021-Injection')
  enabled: boolean
  detect: (ctx: SbdContext) => ThreatMatch[]
  defaultMode: 'monitor' | 'block'
}

export const ALL_RULES: RuleDefinition[] = [
  { id: 'sql-injection',       name: 'SQL Injection',           category: 'injection',             owasp: 'A03:2021-Injection',               enabled: true, detect: detectSqlInjection,       defaultMode: 'block' },
  { id: 'xss',                 name: 'Cross-Site Scripting',    category: 'injection',             owasp: 'A03:2021-Injection',               enabled: true, detect: detectXss,                defaultMode: 'block' },
  { id: 'path-traversal',      name: 'Path Traversal',          category: 'broken-access',         owasp: 'A01:2021-Broken Access Control',   enabled: true, detect: detectPathTraversal,     defaultMode: 'block' },
  { id: 'command-injection',   name: 'Command Injection',       category: 'injection',             owasp: 'A03:2021-Injection',               enabled: true, detect: detectCommandInjection,  defaultMode: 'block' },
  { id: 'csrf',                name: 'CSRF Protection',         category: 'broken-access',         owasp: 'A01:2021-Broken Access Control',   enabled: true, detect: detectCsrf,              defaultMode: 'block' },
  { id: 'ssrf',                name: 'Server-Side Request Forgery', category: 'broken-access',     owasp: 'A10:2021-SSRF',                    enabled: true, detect: detectSsrf,              defaultMode: 'block' },
  { id: 'nosql-injection',     name: 'NoSQL Injection',         category: 'injection',             owasp: 'A03:2021-Injection',               enabled: true, detect: detectNoSqlInjection,    defaultMode: 'block' },
  { id: 'auth-bypass',         name: 'Authentication Bypass',   category: 'auth',                  owasp: 'A07:2021-Authentication Failures', enabled: true, detect: detectAuthBypass,       defaultMode: 'block' },
  { id: 'crypto-failures',     name: 'Cryptographic Failures',  category: 'crypto',               owasp: 'A02:2021-Crypto Failures',         enabled: false, detect: detectCryptoFailures,   defaultMode: 'monitor' },
  { id: 'data-exposure',       name: 'Sensitive Data Exposure', category: 'data',                 owasp: 'A04:2021-Insecure Design',         enabled: false, detect: detectDataExposure,     defaultMode: 'monitor' },
  { id: 'insecure-design',     name: 'Insecure Design',         category: 'config',               owasp: 'A04:2021-Insecure Design',         enabled: true, detect: detectInsecureDesign,   defaultMode: 'monitor' },
]

export function getEnabledRules(enabled: Record<string, boolean> = {}): RuleDefinition[] {
  return ALL_RULES.filter(rule =>
    // User overrides take precedence, fall back to rule defaults
    Object.prototype.hasOwnProperty.call(enabled, rule.id)
      ? enabled[rule.id]
      : rule.enabled
  )
}
```

### 5.2 Rule Implementation Priorities

| Priority | Rule | Difficulty | False Positive Risk | v0.1 |
|----------|------|------------|---------------------|------|
| P0 | SQL Injection | Medium | Low | Required |
| P0 | XSS | Medium | Medium | Required |
| P0 | Path Traversal | Easy | Low | Required |
| P0 | Command Injection | Easy | Low | Required |
| P1 | CSRF | Hard | High | Required |
| P1 | SSRF | Medium | Low | Required |
| P1 | NoSQL Injection | Easy | Low | Required |
| P2 | Auth Bypass | Medium | Medium | Stretch |
| P2 | Crypto Failures | Easy | High | v0.2 |
| P2 | Data Exposure | Hard | Very High | v0.2 |
| P2 | Insecure Design | Medium | Medium | v0.2 |

**v0.1 ships with 8 rules** (P0 + P1). The remaining 3 ship in v0.2 after false positive tuning.

---

## 6. Framework Adapters

### 6.1 Unified Adapter Interface

```typescript
// middleware/types.ts

export interface FrameworkRequest {
  method: string
  url: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
  query?: Record<string, string | string[]>
  cookies?: Record<string, string>
  ip?: string
  socket?: { remoteAddress?: string }
  connection?: { remoteAddress?: string }
}

export interface FrameworkResponse {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body?: string): void
  getHeader?(name: string): string | string[] | undefined
}

export type NextFunction = (err?: Error) => void

export type MiddlewareFn<TReq = unknown, TRes = unknown> = (
  req: TReq,
  res: TRes,
  next: NextFunction
) => void | Promise<void>
```

### 6.2 Express Adapter

```typescript
// middleware/express.ts

import type { Request, Response, NextFunction } from 'express'
import { createSbd, type SbdOptions } from '../index'

export function sbdExpress(options?: SbdOptions) {
  const pipeline = createSbd(options)

  return function sbdMiddleware(req: Request, res: Response, next: NextFunction) {
    const decision = pipeline.process({
      method: req.method,
      url: req.originalUrl || req.url,
      headers: req.headers as Record<string, string | string[] | undefined>,
      body: req.body,
      query: req.query as Record<string, string | string[]>,
      cookies: req.cookies,
      ip: req.ip || req.socket?.remoteAddress,
    }, {
      statusCode: res.statusCode,
      setHeader: (name, value) => res.setHeader(name, value),
      end: (body) => res.status(403).json(JSON.parse(body)),
      getHeader: (name) => res.getHeader(name) as string | undefined,
    })

    if (decision.action === 'block') {
      res.status(403).json({
        error: 'Request blocked by security policy',
        requestId: decision.event?.requestId,
        threats: decision.threats.map(t => ({
          category: t.category,
          message: t.message,
        })),
      })
      return  // Do NOT call next()
    }

    // Fire telemetry asynchronously (don't block the request)
    if (decision.event) {
      pipeline.emit(decision.event)  // non-blocking
    }

    next()
  }
}
```

### 6.3 Fastify Adapter

```typescript
// middleware/fastify.ts

import type { FastifyRequest, FastifyReply } from 'fastify'
import type { preHandlerHookHandler } from 'fastify'
import { createSbd, type SbdOptions } from '../index'

export function sbdFastify(options?: SbdOptions): preHandlerHookHandler {
  const pipeline = createSbd(options)

  return async function sbdHook(request: FastifyRequest, reply: FastifyReply) {
    const decision = pipeline.process({
      method: request.method,
      url: request.url,
      headers: request.headers as Record<string, string | string[] | undefined>,
      body: request.body,
      query: request.query as Record<string, string | string[]>,
      cookies: request.cookies as Record<string, string>,
      ip: request.ip,
    }, {
      statusCode: reply.statusCode,
      setHeader: (name, value) => reply.header(name, value),
      end: (body) => reply.status(403).send(JSON.parse(body)),
    })

    if (decision.action === 'block') {
      reply.status(403).send({
        error: 'Request blocked by security policy',
        requestId: decision.event?.requestId,
        threats: decision.threats.map(t => ({
          category: t.category,
          message: t.message,
        })),
      })
      return  // Fastify preHandler hooks return void to halt
    }

    if (decision.event) {
      pipeline.emit(decision.event)
    }
  }
}
```

### 6.4 Koa Adapter, Hono Adapter, Generic Adapter

Same pattern — 30-50 lines each. Map framework semantics → unified `FrameworkRequest`/`FrameworkResponse` interface.

---

## 7. Telemetry Pipeline

### 7.1 Architecture

```
SbdEvent created ──→ In-memory ring buffer (10K events) ──→ Async flush every 5s or at 1K batch
                                   │
                                   ├──→ Console exporter
                                   ├──→ OTEL OTLP exporter
                                   ├──→ JSON file exporter
                                   └──→ Custom (user-provided function)
```

Key design decisions:
- **Non-blocking**: Events are pushed to buffer, never block the request
- **Ring buffer**: Fixed 10K event capacity. Oldest dropped if full (no memory leak)
- **Batch flush**: 5s interval or 1K event trigger
- **Default: console only**: No network calls unless user configures OTEL

### 7.2 Event Schema

```typescript
// telemetry/event.ts

interface SbdEvent {
  // Request context
  requestId: string
  timestamp: number           // unix ms
  method: string
  path: string                // sanitized (no query params in path)
  ip: string                  // hashed if PII mode enabled
  userAgent: string

  // Threats
  threats: Array<{
    ruleId: string
    ruleName: string
    category: string
    owasp: string
    confidence: number
    severity: string
    location: string
    matched: string           // truncated to 100 chars
    message: string
  }>

  // Decision
  riskScore: number
  decision: 'allow' | 'block'

  // Performance
  duration: number            // microseconds

  // Metadata
  mode: string
  sbdVersion: string

  // Response (if available)
  statusCode?: number
  responseSize?: number
}
```

---

## 8. CLI Tooling

All commands share the core engine. CLI is bundled in the same package at `dist/cli.mjs`.

### Commands

```bash
# Initialize: generates .sbdrc.json with defaults
sbd init [--framework express|fastify|koa|hono]

# Inspect: scan running app, show active protections, check for missing headers
sbd inspect [--url http://localhost:3000]

# Test: simulate attacks against your app
sbd test [--url http://localhost:3000] [--attacks sql-injection,xss,csrf]

# Analyze: read telemetry JSON log, show threat summary
sbd analyze [--file ./sbd-events.json] [--format table|json]

# Version
sbd --version
```

### Configuration File (`.sbdrc.json`)

```json
{
  "$schema": "https://security-by-default.dev/schemas/v0.1.json",
  "mode": "monitor",
  "riskThreshold": "medium",
  "rules": {
    "sql-injection": true,
    "xss": true,
    "path-traversal": true,
    "command-injection": true,
    "csrf": false,
    "ssrf": true,
    "nosql-injection": true
  },
  "telemetry": {
    "exporter": "console",
    "otlpEndpoint": "",
    "batchSize": 1000,
    "flushInterval": 5000
  },
  "exclude": {
    "paths": ["/health", "/metrics", "/favicon.ico"],
    "headers": ["authorization", "cookie", "x-api-key"]
  },
  "bodySizeLimit": 65536
}
```

---

## 9. Implementation Phases

### Phase 1: Scaffold & Core Pipeline (Week 1-2)

**Goal:** TypeScript project setup, core pipeline running, 4 P0 rules passing tests.

| Day | Task | Output |
|-----|------|--------|
| 1-2 | Set up project: `package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest`, eslint, prettier | Buildable project with 1 passing test |
| 3-4 | Core types (`types.ts`, `SbdOptions`, `SbdContext`, `ThreatMatch`, `Decision`). Context builder. | `src/types.ts`, `src/engine/context.ts` |
| 5-6 | Pipeline orchestration (`pipeline.ts`, `detector.ts`, `risk-scorer.ts`, `policy-engine.ts`). Rule registry. | Full pipeline with mock rules |
| 7-8 | SQL Injection rule + tests. XSS rule + tests. | 2 rules, 20+ test cases each |
| 9-10 | Path Traversal rule + tests. Command Injection rule + tests. | 4 P0 rules complete |
| 11-12 | `createSbd()` factory. Express adapter. Integration test (real Express app under attack). | Working `app.use(sbd())` demo |
| 13-14 | Buffer, fix, document. Phase 1 review. | Phase 1 complete review |

**Deliverable:** `app.use(sbd())` blocks SQLi, XSS, path traversal, command injection on Express.

### Phase 2: Remaining Rules & Telemetry (Week 3-4)

| Day | Task |
|-----|------|
| 15-17 | CSRF rule + tests. SSRF rule + tests. NoSQL Injection rule + tests. |
| 18-20 | Config system (`defaults.ts`, `schema.ts`, `loader.ts`, `.sbdrc.json` support). |
| 21-22 | Telemetry pipeline (`collector.ts`, `event.ts`, console exporter). |
| 23-24 | OTEL exporter. JSON file exporter. |
| 25-26 | PII sanitizer (`sanitizer.ts`). Header redaction. |
| 27-28 | Fastify adapter. Koa adapter. Hono adapter. Generic adapter. |

**Deliverable:** 7 rules + telemetry console export + all 4 framework adapters.

### Phase 3: CLI & Polish (Week 5-6)

| Day | Task |
|-----|------|
| 29-31 | CLI: `sbd init`, `sbd inspect`, `sbd test`, `sbd analyze`. |
| 32-34 | Benchmark suite. Performance optimization (p99 < 5ms target). |
| 35-36 | Helm comparison testing. Coverage targets (aiming >85%). |
| 37-38 | Examples: `simple-api/`, `auth-api/` (Express apps with real protection). |
| 39-40 | README polish. API docs. Quickstart guide. npm metadata. |

**Deliverable:** Ready for npm publish. All tests passing. Benchmarks published.

### Phase 4: Pre-Publish (Week 7-8)

| Day | Task |
|-----|------|
| 41-44 | False positive tuning. Run against real apps. Community test invites. |
| 45-48 | Security review. npm audit. Dependency cleanup. |
| 49-52 | Fix bugs from community feedback. Performance regression tests. |
| 53-54 | Final review. TypeDoc generation. Changelog. |
| 55-56 | **Publish v0.1.0 to npm.** Blog post. Share on HN, Reddit, Dev.to. |

---

## 10. Testing Strategy

### Test Structure

```
tests/
├── unit/
│   ├── rules/
│   │   ├── sql-injection.test.ts
│   │   ├── xss.test.ts
│   │   ├── path-traversal.test.ts
│   │   ├── command-injection.test.ts
│   │   ├── csrf.test.ts
│   │   ├── ssrf.test.ts
│   │   └── nosql-injection.test.ts
│   ├── engine/
│   │   ├── pipeline.test.ts
│   │   ├── context.test.ts
│   │   ├── detector.test.ts
│   │   ├── risk-scorer.test.ts
│   │   └── policy-engine.test.ts
│   ├── config/
│   │   ├── defaults.test.ts
│   │   ├── schema.test.ts
│   │   └── loader.test.ts
│   └── telemetry/
│       ├── collector.test.ts
│       ├── event.test.ts
│       └── sanitizer.test.ts
├── integration/
│   ├── express.test.ts
│   ├── fastify.test.ts
│   ├── middleware.test.ts
│   └── cli.test.ts
└── fixtures/
    ├── sql-injection-payloads.json
    ├── xss-payloads.json
    └── benign-payloads.json
```

### Test Categories

1. **Unit tests (per rule):**
   - Known attack payloads must be detected (true positives)
   - Benign payloads must NOT be detected (true negatives)
   - Edge cases: empty body, null values, huge payloads, binary data, Unicode

2. **Pipeline tests:**
   - Mode transitions (monitor → block, block → monitor)
   - Rule toggling (enable/disable individual rules)
   - Custom threshold behavior
   - Multiple threats in single request

3. **Integration tests:**
   - Express app with sbd middleware → send attack → verify 403
   - Express app with sbd middleware → send clean request → verify 200
   - Fastify app with sbd hook → same
   - CLI `sbd test --attacks sql-injection` against running app

4. **Performance tests:**
   - 10K benign requests → p99 < 5ms overhead
   - 10K attack requests → p99 < 5ms overhead
   - Long-running test (1M requests) → no memory leak

5. **False positive regression suite:**
   - JSON with `{ "bio": "I SELECT my friends FROM the group" }` → NOT flagged
   - URL with `/search?q=select+from+where` → NOT flagged (this is a tricky one)
   - HTML content in JSON body → NOT flagged as XSS if it's legitimate content
   - Code snippets in API payloads → NOT flagged as injection

### Test Fixtures

Each rule has a JSON fixture file with known-good and known-bad payloads:

```json
{
  "true_positives": [
    { "payload": "' OR '1'='1", "confidence": 0.85, "rule": "OR/AND injection" },
    { "payload": "1; DROP TABLE users--", "confidence": 0.98, "rule": "Dangerous statement" }
  ],
  "true_negatives": [
    "My name is O'Brian",
    "I prefer select grade coffee from Colombia",
    "The user's ID is 12345"
  ]
}
```

---

## 11. Performance Targets

| Metric | Target | Measurement Method |
|--------|--------|--------------------|
| p50 overhead | < 2ms | `autocannon` benchmark against Express app |
| p95 overhead | < 4ms | Same, 95th percentile |
| p99 overhead | < 5ms | Same, 99th percentile |
| Memory baseline | < 20MB | `process.memoryUsage().heapUsed` after init |
| Memory per 1K req/s | < +10MB | Under load, memory delta |
| CPU overhead | < 2% at 1K req/s | `pidusage` measurement |
| Throughput impact | < 5% reduction | With vs without middleware, same app |

### Benchmark Setup

```typescript
// benchmark/bench.ts
import autocannon from 'autocannon'
import express from 'express'
import { sbdExpress } from '../src/middleware/express'

async function runBenchmark() {
  const app = express()
  app.use(express.json())
  app.use(sbdExpress({ mode: 'block' }))
  app.get('/api/users', (req, res) => res.json({ users: [] }))
  app.post('/api/users', (req, res) => res.json({ created: true }))

  const server = app.listen(0)

  const result = await autocannon({
    url: `http://localhost:${server.address().port}`,
    connections: 100,
    duration: 30,
    requests: [
      { method: 'GET', path: '/api/users' },
      { method: 'POST', path: '/api/users', body: JSON.stringify({ name: 'test' }), headers: { 'content-type': 'application/json' } },
    ],
  })

  console.log(autocannon.printResult(result))
  server.close()
}
```

### Optimization Techniques

1. **Precompiled regex**: All patterns compiled once at module load, reused
2. **Zero-allocation fast path**: If no threats detected, no event object created
3. **String-based scanning**: No `JSON.stringify` unless body is an object
4. **Early termination**: Rules check cheapest patterns first (path, method exclusion)
5. **Ring buffer**: Fixed-size telemetry buffer, no GC pressure
6. **No `async/await` in hot path**: Detection is synchronous

---

## 12. Release & Distribution Plan

### Versioning

Follow [Semantic Versioning](https://semver.org/):
- `0.1.0` — First public release, 8 rules, Express + Fastify + Koa + Hono
- `0.2.0` — 3 additional rules, Python SDK (FastAPI)
- `0.3.0` — OTEL dashboards, Grafana template
- `0.4.0` — AI-enhanced detection
- `1.0.0` — Stable API, production guarantee, dashboard (paid)

### npm Package Checklist

- [ ] `package.json` with correct metadata
- [ ] `README.md` with quickstart, API reference, examples
- [ ] `LICENSE` (Apache 2.0)
- [ ] `CHANGELOG.md` up to date
- [ ] `SECURITY.md` with reporting instructions
- [ ] `CONTRIBUTING.md` with setup and conventions
- [ ] TypeScript declarations (`.d.ts` files)
- [ ] ESM and CJS builds
- [ ] `files` field excludes tests, benchmarks, docs from published package
- [ ] `.npmignore` or `files` in `package.json`
- [ ] npm publish dry-run successful
- [ ] CI/CD pipeline (GitHub Actions) passing

### CI/CD (GitHub Actions)

```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node-version: [18, 20, 22]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm test -- --coverage
      - run: npm run build

  benchmark:
    runs-on: ubuntu-latest
    needs: test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npm run bench
```

### Launch Communication Plan

1. **Pre-launch (Week 7):**
   - Blog post draft: "Why we built an open-source RASP for Node.js"
   - Hacker News "Show HN" post draft
   - Create r/securitybydefault subreddit
   - Reach out to Node.js security newsletter curators

2. **Launch day (Week 8):**
   - Publish to npm
   - Post "Show HN: Security-by-Default — OWASP Top 10 RASP in one line of code"
   - Post on r/node, r/javascript, r/netsec
   - Tweet from project account (create @sbd_dev)
   - Dev.to article: "How I added OWASP Top 10 protection to Express in 60 seconds"

3. **Post-launch (Week 9-12):**
   - Respond to every GitHub issue within 24 hours
   - Fix bugs same-day
   - Collect testimonials from early adopters
   - Create video demo (2 minutes: install → protect → attack → block)
   - Reach out to security podcasters (Security Now, Risky Business, etc.)

### Community Building

- Discord server (invite link in README)
- GitHub Discussions for feature requests
- "Good first issue" labeled issues for new contributors
- Monthly community call
- Swag for top contributors (stickers, t-shirts)
- Security researcher hall of fame for vulnerability reporters

---

## Appendix A: Comparison with Existing Tools

### Detailed Helm Comparison

| Feature | helmet | sbd (us) |
|---------|--------|----------|
| CSP header | Required config | Auto-generated |
| HSTS header | Yes | Yes |
| X-Frame-Options | Yes | Yes |
| X-Content-Type-Options | Yes | Yes |
| Referrer-Policy | Yes | Yes |
| X-XSS-Protection | Yes | Yes |
| SQL Injection | No | Yes |
| XSS detection | Header only | Payload detection |
| Path Traversal | No | Yes |
| Command Injection | No | Yes |
| CSRF | No | Yes |
| SSRF | No | Yes |
| Telemetry | No | Yes (OTEL) |
| Zero config | Yes | Yes |
| npm downloads | 10M+/week | 0 (pre-launch) |

### Why Developers Will Choose sbd Over helmet

Helmet is excellent for security headers. It protects the browser from the app. sbd protects the app from the attacker. They are complementary — you should use both. But helmet cannot detect SQL injection in a request body, cannot block path traversal in query parameters, cannot alert you when someone is probing your API for vulnerabilities.

**sbd + helmet = complete free security layer for any Express app.**

---

## Appendix B: Risk Register

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| High false positive rate drives away users | Critical | Medium | Conservative defaults, monitor-only mode, extensive benign payload testing, fast FP reporting + fix loop |
| Performance overhead exceeds 5ms target | High | Low | Continuous benchmarking in CI, fail build if p99 > 5ms |
| npm package name taken | Medium | Low | Verify availability before publish. Backup names: `sbd-rasp`, `runtime-guard` |
| Low adoption due to "security fatigue" | High | Medium | Killer demo: "1 line, instant protection, no config." Blog with real CVEs caught. |
| Breaking API changes annoy early adopters | Medium | Medium | Careful type design upfront. Deprecation warnings with migration guides. |
| Competitor launches similar free tool | Medium | Medium | Move faster. Build community moat. OpenTelemetry integration is sticky. |
| Security vulnerability in sbd itself | Critical | Low | Minimal dependencies. No runtime deps. Security review before launch. Responsible disclosure policy. |

---

## Appendix C: Success Metrics

### v0.1 Launch (Month 2)

- [ ] 500 npm downloads in first week
- [ ] 100 GitHub stars in first month
- [ ] < 10 open issues (bugs only, no feature requests counted)
- [ ] p99 overhead < 5ms verified by independent benchmark
- [ ] 0 critical or high severity bugs at launch
- [ ] Featured in at least 1 Node.js weekly newsletter

### v0.2 (Month 4)

- [ ] 5,000 npm downloads/month
- [ ] 500 GitHub stars
- [ ] 3+ community contributors (non-maintainer PRs merged)
- [ ] Coverage report shows >85% line coverage
- [ ] At least 1 production deployment case study published

### v1.0 (Month 8)

- [ ] 50,000 npm downloads/month
- [ ] 5,000 GitHub stars
- [ ] 2+ framework SDKs (Node.js + Python)
- [ ] Dashboard beta (paid, validating monetization)
- [ ] Featured at a conference (NodeConf, OWASP AppSec, or similar)

---

**This plan is ready for execution. Start with Phase 1, Day 1: `mkdir src && npm init`.**

*Generated: 2026-01-19 | Author: opencode | Version: 1.0*
