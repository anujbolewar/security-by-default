# RFC-001: Core API Design

**Status:** Proposed  
**Date:** 2026-01-19  
**Author:** opencode  
**Target:** v0.1.0

---

## Summary

Define the public API for `security-by-default` — the single `createSbd()` factory function and its configuration interface. This is the only API surface most developers will ever touch.

## Motivation

The package must have exactly one entry point that works across Express, Fastify, Koa, and Hono with zero framework-specific imports. Developers should never need to think about which adapter to use.

## Proposal

### Primary API

```typescript
import sbd from 'security-by-default'

// Zero config — OWASP Top 10, monitor mode, console logging
app.use(sbd())

// With config
app.use(sbd({
  mode: 'block',
  rules: { 'sql-injection': true, csrf: false },
  riskThreshold: 'medium',
  telemetry: { exporter: 'otel' }
}))
```

### Framework-Specific Adapters (auto-detected, not imported separately)

```typescript
// Express — middleware function
app.use(sbd())

// Fastify — preHandler hook
fastify.addHook('preHandler', sbd.fastify())

// Koa — middleware
app.use(sbd.koa())

// Hono — middleware
app.use('*', sbd.hono())
```

### Configuration Interface (`SbdOptions`)

```typescript
interface SbdOptions {
  // Protection mode
  mode?: 'monitor' | 'block' | 'report'
  // Default: 'monitor' — safe for production, no blocking

  // Granular rule toggle + per-rule mode override
  rules?: Partial<Record<RuleId, boolean | {
    enabled: boolean
    mode?: 'monitor' | 'block'  // override global mode per rule
  }>>

  // Risk threshold for blocking decision
  riskThreshold?: 'low' | 'medium' | 'high'
  // Default: 'medium' — blocks only high-confidence threats

  // Telemetry configuration
  telemetry?: {
    exporter?: 'console' | 'otel' | 'json'
    otlpEndpoint?: string
    batchSize?: number        // default: 1000
    flushInterval?: number    // default: 5000 (ms)
  }

  // Paths to exclude from analysis
  excludePaths?: string[]
  // Default: ['/health', '/metrics', '/favicon.ico']

  // Headers to redact from telemetry events
  excludeHeaders?: string[]
  // Default: ['authorization', 'cookie', 'set-cookie', 'x-api-key']

  // Max body size to analyze (larger bodies skipped)
  bodySizeLimit?: number
  // Default: 65536 (64KB)

  // Fail-open: if engine throws, allow request through
  failOpen?: boolean
  // Default: true — never break the app over a security tool error

  // Custom rule provider (advanced)
  customRules?: Array<{
    id: string
    name: string
    category: string
    detect: (ctx: SbdContext) => ThreatMatch[]
  }>
}
```

### Response on Block

When `mode: 'block'` and a threat is detected:

```json
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": "Request blocked by security policy",
  "requestId": "req_abc123xyz",
  "threats": [
    {
      "category": "injection",
      "rule": "SQL Injection",
      "message": "SQL injection detected: UNION SELECT statement in request body"
    }
  ]
}
```

### CLI Binary

```bash
sbd init       # Generate .sbdrc.json
sbd inspect    # Check running app for security gaps
sbd test       # Simulate attacks
sbd analyze    # Parse telemetry logs
sbd --version  # Print version
```

## Alternatives Considered

### A: Class-based API

```typescript
const security = new SecurityEngine({ mode: 'block' })
app.use(security.middleware())
```

**Rejected:** Unnecessary verbosity. A factory function returning a middleware is the Express idiom. No state to manage, no constructor logic needed.

### B: Separate packages per framework

```typescript
import sbdExpress from '@sbd/express'
import sbdFastify from '@sbd/fastify'
```

**Rejected:** Forces devs to choose the right package. If they switch frameworks, they must change imports. Single package is simpler DX.

### C: Global singleton

```typescript
import { configure, middleware } from 'security-by-default'
configure({ mode: 'block' })
app.use(middleware())
```

**Rejected:** Global state is hard to reason about. Multiple Express apps in one process would conflict. Factory function returns isolated instances.

## Open Questions

1. Should `sbd()` accept a framework name parameter, or auto-detect?
   - **Leaning:** Framework-specific adapters (`sbd.express()` vs `sbd()`) — explicit is better than magic. But `sbd()` without the method call could try auto-detection.

2. Should the blocked response body be customizable?
   - **Leaning:** Yes, via `blockResponse?: (ctx) => object` option. But not in v0.1 — keep it simple.

3. Should we expose `sbd.scan(payload)` as a standalone function for manual scanning?
   - **Leaning:** Yes, in v0.2. Useful for scanning input before it reaches the database.

## Decision

Adopt the factory function API with framework-specific methods. This gives developers a single import, a single package, and the simplest possible integration. If auto-detection of framework is feasible, we can add `sbd()` as a smart default later without breaking the API.

---

## Changelog

| Date | Change |
|------|--------|
| 2026-01-19 | Initial proposal |
