# Architecture Decision Records (ADRs)

**Project:** Security-by-Default  
**Date Range:** 2026-01-19  
**Status:** All proposed, awaiting review

---

## ADR-001: Single NPM Package vs Monorepo (for v0.1)

### Status
Proposed

### Context
The project was initially scaffolded as a 7-workspace monorepo (`core/`, `sdk/node`, `sdk/python`, `cli`, `telemetry`, `dashboard/*`, `examples/*`). All directories are empty. We must decide whether to maintain this structure or simplify before writing any code.

### Decision
**Ship v0.1 as a single npm package (`security-by-default`).**

All framework adapters (Express, Fastify, Koa, Hono) are bundled. CLI is bundled. Telemetry is bundled. The only published artifact for v0.1 is one package.

### Rationale

1. **Developer Experience (DX):** `npm install security-by-default` is one command. The alternative — `npm install @sbd/core @sbd/express` — requires the developer to know which packages exist, choose the right ones, and keep versions aligned.

2. **Precedent:** Express, React, Next.js, Prisma, Zod — the most successful npm packages ship as a single install. Monorepos are an implementation detail, not a user-facing concern. Users should not need to understand internal architecture to get started.

3. **Framework adapters are tiny:** Each adapter is ~50 lines. Bundling them together adds negligible size (~2KB each) and avoids the "which package do I install?" problem.

4. **Ecosystem reality:** A monorepo before any code exists is premature abstraction. We can split into `@sbd/core`, `@sbd/express`, etc. at v1.0 when the package is stable, the API is proven, and there are 10+ adapters across multiple languages.

5. **npm discoverability:** A single package accumulates downloads, stars, and search ranking faster than a scoped package family. `security-by-default` is more memorable than `@security-by-default/node`. (Note: npm relaxed unscoped-package squatting rules — the name should be available.)

### Consequences

- **Positive:** Faster time-to-first-release. Simpler CI/CD. One README. One set of issues. One version number to communicate.
- **Negative:** Bundle size grows with each adapter (~10KB total for 4 adapters is not a real concern). Splitting later requires migration docs for users who import from deep paths.
- **Mitigation:** Use barrel exports (`src/index.ts` re-exports everything). If we split at v1.0, `import { sbdExpress } from '@sbd/express'` maps to the same function as today's `import { sbdExpress } from 'security-by-default/express'`.

---

## ADR-002: Middleware-First Architecture (vs Proxy/Sidecar)

### Status
Proposed

### Context
RASP tools can be architected two ways: in-process (middleware/library) or out-of-process (proxy/sidecar). Each has trade-offs.

### Decision
**Middleware-first. In-process. sbd runs inside the application process as a standard middleware/hook.**

No separate process. No sidecar. No reverse proxy. Just `app.use(sbd())`.

### Rationale

1. **Adoption friction:** The proxy model requires running a second process, configuring routing, managing TLS between proxy and app. The middleware model requires one line of code. Developers install Express middleware every day — it's a known pattern.

2. **Performance:** In-process detection has zero network hop. Proxy adds 1-2ms latency per request (local IPC). In-process detection is <5ms total. With a proxy, total overhead is 6-7ms.

3. **Portability:** Middleware works on serverless (Lambda, Cloudflare Workers), PaaS (Heroku, Render), and containers without infrastructure changes. A proxy requires you to control the network topology.

4. **Failure mode:** If a proxy crashes, all requests fail. If middleware crashes (fail-open mode), individual requests proceed. Defense-in-depth should never increase blast radius.

5. **Community expectations:** The npm ecosystem is built on middleware. Express, helmet, cors, compression, body-parser — all middleware. sbd fits this pattern perfectly.

### Consequences

- **Positive:** Simplest possible integration. Works everywhere Node.js runs. Fastest possible path.
- **Negative:** Cannot protect apps written in languages without an sbd SDK (Java, C#). Cannot protect apps you can't modify (legacy, third-party).
- **Mitigation:** The internal engine is language-agnostic by design (pure functions operating on normalized context). Porting to Python, Go, Rust is straightforward because the engine has no framework dependencies. Proxy mode can be added as an optional deployment mode in v2.0 for protecting unmodifiable apps.

---

## ADR-003: TypeScript as Primary Language

### Status
Proposed

### Context
The project targets Node.js 18+. We must choose between JavaScript, TypeScript, or a compiled language (Rust via napi.rs, Go via wasm).

### Decision
**TypeScript with strict mode. Compiled to ESM + CJS via tsup (esbuild).**

No Rust. No Go. No wasm in v0.1.

### Rationale

1. **Type safety for security code:** Security logic is the worst place for type errors. TypeScript catches null references, missing properties, and incorrect types at compile time. This is non-negotiable for a security product.

2. **Ecosystem compatibility:** npm packages in 2026 are overwhelmingly TypeScript. `.d.ts` files are expected. JavaScript-only packages feel unmaintained.

3. **Performance:** Node.js regex performance is excellent. V8's regex engine (Irregexp) is competitive with PCRE2 for the patterns we use. The 5ms target is achievable in pure TypeScript with precompiled patterns.

4. **Contributor pool:** TypeScript developers are the largest pool. A Rust-based native module would have a much smaller contributor base.

5. **Zero native dependencies:** Native modules (napi.rs, node-gyp) require compilation on install. This is a top source of npm install failures, especially on ARM (Apple Silicon) and Windows. Avoiding native code means `npm install security-by-default` never fails due to build issues.

### Consequences

- **Positive:** Type safety. Large contributor pool. No native build failures. Smaller install size.
- **Negative:** Regex-based detection can't match the raw speed of compiled Rust. If benchmarks show >5ms p99, we may need to revisit.
- **Mitigation:** The rule interface is a pure function. Individual rules can be swapped to Rust/wasm in the future without changing the pipeline or API. This is an optimization decision, not an architectural constraint.

---

## ADR-004: Zero Runtime Dependencies

### Status
Proposed

### Context
npm packages commonly pull 50-500 transitive dependencies. Each dependency is a supply chain risk and adds install size.

### Decision
**Zero runtime dependencies.** The only dependency bundled at runtime is `zod` (~5KB gzipped) for config validation, and even that may be inlined.

All detection logic uses Node.js built-in modules only (`crypto`, `path`, `url`). Telemetry exporters are optional peer dependencies — users only install OTEL packages if they need them.

### Rationale

1. **Supply chain security:** A RASP tool that has 200 transitive dependencies from untrusted maintainers is ironic. Zero deps means zero supply chain risk from dependencies.

2. **Install reliability:** `npm install security-by-default` works offline, behind corporate proxies, on air-gapped networks. No network requests during install.

3. **Bundle size:** Helmet is 1.2MB installed. Express-validator is 800KB. Our target: <100KB total (including source maps).

4. **Security audit surface:** Zero dependencies means zero CVEs in dependencies. The only code to audit is our own.

5. **Performance:** No require-time overhead from loading dependency graphs. Cold start is instant.

### Consequences

- **Positive:** Maximum security. Minimal install size. Zero supply chain risk.
- **Negative:** Reinventing wheels. Zod for validation is the only external dependency we allow — rewriting schema validation is not valuable.
- **Mitigation:** Zod is well-audited (3 billion downloads, 300+ contributors), has zero dependencies of its own, and is 5KB gzipped. Acceptable trade-off.

---

## ADR-005: Precompiled Regex vs AST/Lexer Parsing

### Status
Proposed

### Context
Detection rules need to analyze request payloads for attack patterns. Options: regex matching, AST parsing (e.g., parse SQL to check for injections), or ML classification.

### Decision
**Precompiled regex patterns for v0.1.** AST parsing and ML are future optimizations.

### Rationale

1. **Speed:** Precompiled regex matching is O(n) where n is input length. AST parsing is O(n) with higher constants (lexer + parser + tree traversal). Regex is the fastest option for the <5ms p99 target.

2. **Simplicity:** Each rule is ~50 lines of regex patterns. AST-based SQLi detection requires a full SQL parser (~2000 lines). The regex approach catches 95% of real-world attacks with 5% of the code.

3. **False positive control:** Regex patterns can be tuned to be conservative (high-confidence patterns only). We'd rather miss an edge case than block legitimate traffic.

4. **OWASP CRS precedent:** The OWASP Core Rule Set (the most widely deployed WAF rules) uses regex-based detection. It protects millions of sites. Regex works.

5. **AST is optimization, not foundation:** If v0.1 regex-based engine works and benchmarks are good, AST parsing can be added as an "enhanced" rule mode in v1.0 without changing the API.

### Consequences

- **Positive:** Fast. Simple. Easy to contribute new rules (add a regex, add a test).
- **Negative:** Regex cannot detect context-aware attacks (e.g., SQL injection that requires understanding table schemas). False negatives on obfuscated payloads.
- **Mitigation:** Multi-layered rules. A payload that evades regex will likely be caught by anomaly detection (v0.3) or behavioral analysis (v0.4). No single technique catches everything — defense in depth.

---

## ADR-006: Conservative Defaults (Monitor Mode, Fail-Open)

### Status
Proposed

### Context
Security tools that accidentally block legitimate traffic are immediately uninstalled and never reinstalled. The #1 reason developers disable security tools is false positives.

### Decision
**Monitor mode by default. All rules that are high false-positive risk ship disabled. Fail-open always.**

```typescript
// Default configuration
{
  mode: 'monitor',       // Never block unless user explicitly opts in
  failOpen: true,        // If engine crashes, request proceeds
  riskThreshold: 'medium', // Only block high-confidence threats
}
```

### Rationale

1. **Trust building:** v0.1 is about earning trust. Developers need to see "this tool detected a real threat" before they'll enable block mode. Monitor mode lets them observe for days/weeks risk-free.

2. **No unpleasant surprises:** A blocked payment webhook at 3 AM because the request body contained "SELECT" in a product description field is a 1-star review and an uninstall. Monitor mode surfaces the alert without breaking the business.

3. **Progressive security:** The user journey: install (monitor) → observe for a week → tune exclusions → enable block mode for high-severity rules → enable block mode for all rules. Each step is voluntary and based on confidence.

4. **Incident response:** Even in block mode, sbd should provide a header (`X-Security-Request-Id`) that support teams can use to look up why a request was blocked and whitelist the pattern.

### Consequences

- **Positive:** Safe to deploy in production on day one. Builds trust. Reduces support burden.
- **Negative:** Users in monitor mode are "protected" but not "blocked" — they could be attacked and not know until they check logs. This is explicitly documented.
- **Mitigation:** The `sbd inspect` CLI command warns if mode is monitor: "Your app is in MONITOR mode. Threats are logged but NOT blocked. Run 'sbd inspect' to review detected threats, then switch to block mode when confident."

---

## ADR-007: Framework Adapter Strategy (Thin Wrappers, Unified Core)

### Status
Proposed

### Context
The engine must work with Express, Fastify, Koa, and Hono. Each has different middleware semantics (Express: `(req, res, next)`, Fastify: `preHandler` hook returning void to halt, Koa: `async (ctx, next)`, Hono: `async (c, next)`).

### Decision
**Thin adapters (30-50 lines each) that normalize framework semantics into a unified `FrameworkRequest` / `FrameworkResponse` interface.** The detection engine never knows which framework it's protecting.

```
┌──────────────┐
│ Unifed Core  │  ← PURE: operates on FrameworkRequest/Response
│ (no deps)    │
└──────┬───────┘
       │
       ├── sbdExpress(req, res, next) → map to FrameworkRequest, run pipeline, call next() or res.status(403)
       ├── sbdFastify(request, reply)  → map to FrameworkRequest, run pipeline, return void or reply.status(403)
       ├── sbdKoa(ctx, next)           → map to FrameworkRequest, run pipeline, await next() or ctx.status = 403
       └── sbdHono(c, next)            → map to FrameworkRequest, run pipeline, await next() or c.status(403)
```

### Rationale

1. **Separation of concerns:** The engine should never import Express types. Adding a new framework should require only a new adapter file, zero changes to the engine.

2. **Testability:** The engine can be tested without any framework. Just pass a mock `FrameworkRequest` object. Framework adapters are tested with real Express/Fastify apps in integration tests.

3. **Framework explosion:** There are 10+ Node.js frameworks gaining popularity (Hono, Elysia, fast-http, etc.). New adapters should be trivial to add. If an adapter requires engine changes, the design is wrong.

4. **User choice:** A developer using sbd with Express should not pay the bundle cost of Fastify types. The adapter pattern with dead-code elimination (tree shaking) means only the imported adapter is bundled.

### Consequences

- **Positive:** Clean architecture. Easy to add frameworks. Engine is framework-agnostic. Python/Go ports share the same interface contract.
- **Negative:** Abstraction layer adds indirection. Debugging "why didn't my Fastify hook block?" requires understanding the adapter layer.
- **Mitigation:** Adapters are so thin (<50 lines) that debugging is trivial. Each adapter has one responsibility: mapping.

---

## ADR-008: OpenTelemetry as the Standard Exporter

### Status
Proposed

### Context
Security events need to reach observability platforms. Options: build custom integrations for each platform, support only console logging, or adopt an open standard.

### Decision
**OpenTelemetry (OTLP/HTTP) as the primary structured exporter.** Console for development. Custom exporter interface for everything else.

### Rationale

1. **Ecosystem standard:** OpenTelemetry is the CNCF standard for observability. Every major platform (Datadog, Grafana, New Relic, Splunk, Honeycomb, Elastic) supports OTLP ingestion. Supporting OTEL = supporting all platforms.

2. **One exporter, many backends:** We write one OTEL exporter. Users pipe it to their existing OTEL collector, which routes to their platform. We never need to write a Datadog exporter, a Grafana exporter, etc.

3. **Adoption by association:** Being "OTEL-native" signals that sbd fits modern observability stacks. DevOps teams already run OTEL collectors. sbd slots in without new infrastructure.

4. **Custom exporter escape hatch:** `telemetry.exporter: (events) => { /* send anywhere */ }` means even platforms without OTEL support are covered. This is 10 lines of code in the engine.

### Consequences

- **Positive:** "Works with everything" without writing everything. Signals modernity. Reduces maintenance burden (one exporter to maintain).
- **Negative:** OTEL packages are large (~200KB). Users who only want console logging should not pay this cost.
- **Mitigation:** OTEL packages are optional peer dependencies. `npm install security-by-default` does not install them. If a user sets `telemetry.exporter: 'otel'` without installing the peer dep, we log a clear error: "OTEL exporter requires @opentelemetry/api and @opentelemetry/exporter-trace-otlp-http. Run: npm install @opentelemetry/api @opentelemetry/exporter-trace-otlp-http".

---

## Summary Matrix

| ADR | Decision | Key Trade-off |
|-----|----------|---------------|
| 001 | Single package | Simplicity vs extensibility |
| 002 | Middleware-first | Ease vs universal coverage |
| 003 | TypeScript | Type safety vs raw performance |
| 004 | Zero deps | DIY vs convenience |
| 005 | Regex rules | Speed vs detection accuracy |
| 006 | Conservative defaults | Safety vs immediate protection |
| 007 | Thin adapters | Clean architecture vs Magic auto-detection |
| 008 | OTEL exporter | Standard vs simplicity |

---

*All ADRs are proposed. Final decisions pending review.*
