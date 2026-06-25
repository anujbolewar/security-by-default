# RFC-002: Detection Engine Design

**Status:** Proposed  
**Date:** 2026-01-19  
**Author:** opencode  
**Target:** v0.1.0

---

## Summary

Define the detection pipeline architecture — how requests flow from interception to decision, and how each rule contributes to the final verdict.

## Motivation

The detection engine is the core of the framework. It must be: fast (<5ms p99), correct (minimal false positives), and extensible (custom rules). The design must balance detection accuracy with performance.

## Proposal

### Pipeline (Synchronous, Single-Pass)

```
Request
  → ContextBuilder    // Normalize framework-specific req/res → unified SbdContext
  → Detector          // Run all enabled rules in sequence
  → RiskScorer        // Aggregate threat matches into risk score
  → PolicyEngine      // Apply mode (monitor/block) and threshold
  → Decision          // { action: 'allow' | 'block', event: SbdEvent | null }
```

### Rule Interface

Every rule is a pure function:

```typescript
type RuleFn = (ctx: SbdContext) => ThreatMatch[]
```

**Contract:**
- Input: `SbdContext` (read-only, normalized request data)
- Output: `ThreatMatch[]` — empty array if no threats found
- Must never throw — catch internally, return `[]`
- Must complete in <0.5ms for worst-case input
- Must use precompiled patterns (no `new RegExp()` per invocation)
- Must return frozen/static empty array when no threats (avoid allocation)

### ThreatMatch Schema

```typescript
interface ThreatMatch {
  ruleId: string         // e.g. 'sql-injection'
  ruleName: string       // e.g. 'UNION SELECT injection'
  category: string       // e.g. 'injection'
  owasp: string          // e.g. 'A03:2021-Injection'
  confidence: number     // 0.0 - 1.0
  severity: 'low' | 'medium' | 'high' | 'critical'
  location: string       // e.g. 'body.username', 'query.id'
  matched: string        // The matched payload, truncated to 100 chars
  message: string        // Human-readable description
}
```

### Risk Scoring Algorithm

```
riskScore = Σ(confidence × severityWeight) / activeRuleCount

severityWeight:
  critical = 1.0
  high     = 0.8
  medium   = 0.5
  low      = 0.2

Clamped to [0.0, 1.0]
```

**Rationale:** Simple weighted average. No ML needed for v0.1. The weighting by severity prevents low-severity rules from triggering blocks while still contributing to overall score. Anomaly-based scoring (frequency, geo-IP, behavioral) is a v0.3 feature.

### Decision Matrix

| Mode | RiskScore < Threshold | RiskScore >= Threshold |
|------|----------------------|------------------------|
| `monitor` | Allow. No event. | Allow. Fire event. |
| `block` | Allow. No event. | Block (403). Fire event. |
| `report` | Allow. Fire event. | Allow. Fire event. |

**Default threshold:** `medium` → blocks at riskScore >= 0.5

**Fail-open guarantee:** If the engine throws at any point, the request proceeds. The error is logged to stderr and a `sbd.error` counter is incremented.

### Exclusions

Paths matching `excludePaths` skip the entire pipeline.

```typescript
function shouldSkip(ctx: SbdContext, excludePaths: string[]): boolean {
  return excludePaths.some(pattern => {
    if (pattern.includes('*')) {
      return new RegExp('^' + pattern.replace(/\*/g, '.*') + '$').test(ctx.path)
    }
    return ctx.path === pattern || ctx.path.startsWith(pattern)
  })
}
```

### Body Size Limit

Bodies exceeding `bodySizeLimit` (default 64KB) skip content analysis but still check headers, query, and cookies. Prevents DoS via huge payloads.

```typescript
if (ctx.bodySize > bodySizeLimit) {
  ctx.body = undefined  // Skip body analysis, check everything else
}
```

## Alternatives Considered

### A: Async pipeline with microtasks

```typescript
const decision = await pipeline.process(req)
```

**Rejected:** Adds Promise allocation overhead on every request. Detection should be synchronous. Telemetry export is already async (fire-and-forget).

### B: Parallel rule execution

```typescript
const threats = await Promise.all(rules.map(r => r.detect(ctx)))
```

**Rejected:** Promise overhead exceeds any parallelism benefit. Rules complete in <0.5ms each. 8 rules = 4ms sequential. If a rule needs I/O (IP reputation lookup, threat intel), that's a v0.3 async rule type.

### C: AST-based SQL/XSS parsing

```typescript
const ast = parseSQL(ctx.body.query)
```

**Rejected:** Too slow. Too complex. Regex-based detection catches 95% of real attacks with 1% of the complexity. AST parsing can be a v1.0 advanced mode for high-security environments.

### D: WebAssembly-based rules for speed

**Rejected:** Overengineering for v0.1. JS regex with precompiled patterns is fast enough. Revisit if benchmarks show >5ms p99.

## Performance Optimizations (v0.1)

1. **Precompiled regex:** All patterns compiled at module load, stored in module scope
2. **Zero-allocation fast path:** If no threats detected, no event object, no array allocation beyond the empty result
3. **Early termination:** Skip rules for irrelevant methods (e.g. CSRF only on POST/PUT/DELETE)
4. **String coercion avoidance:** Scan strings directly. Only `JSON.stringify` objects if body is not a string
5. **Frozen empty array:** `const NO_MATCHES = Object.freeze([])` returned by reference, zero allocation
6. **Ring buffer telemetry:** Fixed 10K event capacity, no GC pressure from growing arrays

## Open Questions

1. Should the pipeline be pluggable (middleware-style) so users can insert custom steps?
   - **Decision:** Not in v0.1. Custom rules via `customRules` option covers 90% of use cases. Pluggable pipeline is v1.0.

2. Should response bodies be scanned (not just request)?
   - **Decision:** Not in v0.1. Response scanning for data exposure is a v0.2 feature. Risk of false positives is high (legitimate error messages containing SQL-like strings).

3. How should the engine handle streaming/chunked bodies?
   - **Decision:** Buffer up to `bodySizeLimit`, analyze the buffered portion. If body exceeds limit, skip body analysis. Streaming-aware scanning is v1.0.

---

## Changelog

| Date | Change |
|------|--------|
| 2026-01-19 | Initial proposal |
