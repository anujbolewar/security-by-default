# RFC-003: Telemetry Protocol

**Status:** Proposed  
**Date:** 2026-01-19  
**Author:** opencode  
**Target:** v0.1.0

---

## Summary

Define the event schema, collection pipeline, and exporter interface for security telemetry. Events must be structured, OpenTelemetry-compatible, and PII-safe by default.

## Motivation

Security tools are useless without visibility. Developers need to see what threats are hitting their apps, with enough context to investigate but without leaking sensitive data. Telemetry is the difference between "it blocked something" and "someone is probing your API for SQL injection from IP 192.168.1.5 at 3:00 AM."

## Proposal

### Event Schema (`SbdEvent`)

```typescript
interface SbdEvent {
  // === Request Identity ===
  requestId: string              // UUID v4, generated per request
  timestamp: number              // Unix ms, when threat was detected
  method: string                 // GET, POST, PUT, DELETE, etc.
  path: string                   // URL path without query string (/api/users)
  ip: string                     // Client IP (hashed if privacy mode enabled)
  userAgent: string              // User-Agent header

  // === Threats ===
  threats: SbdThreat[]           // All threats found (may be multiple)
  riskScore: number              // Aggregated risk score 0.0-1.0
  decision: 'allow' | 'block'    // Final decision

  // === Context ===
  location?: string              // Geo-IP country code (future: v0.3)
  sessionId?: string             // If session tracking enabled (future: v0.3)
  userId?: string                // If user tracking enabled (future: v0.3)

  // === Performance ===
  duration: number               // Detection overhead in microseconds

  // === Metadata ===
  mode: string                   // monitor | block | report
  sbdVersion: string             // E.g. '0.1.0'
  nodeVersion: string            // E.g. '20.11.0'

  // === Response (if captured) ===
  statusCode?: number            // HTTP status code sent to client
  responseSize?: number          // Response body size in bytes
}

interface SbdThreat {
  ruleId: string                 // e.g. 'sql-injection'
  ruleName: string               // e.g. 'UNION SELECT injection'
  category: string               // e.g. 'injection'
  owasp: string                  // e.g. 'A03:2021-Injection'
  confidence: number             // 0.0 - 1.0
  severity: string               // low | medium | high | critical
  location: string               // e.g. 'body.username', 'query.id', 'header.cookie'
  matched: string                // Truncated (100 chars) matched payload. REDACTED if contains PII patterns
  message: string                // Human-readable: "SQL injection detected: UNION SELECT in query parameter 'id'"
}
```

### Collection Pipeline (Non-Blocking)

```
SbdEvent created
    │
    ▼
┌──────────────────────────┐
│ Ring Buffer (10K events) │  ← In-memory, fixed size. Oldest dropped if full.
│ [event, event, ...]      │     Prevents memory leak under attack.
└──────────────────────────┘
    │
    │ Every 5 seconds OR buffer reaches 1000 events
    ▼
┌──────────────────────────┐
│ Flush                    │
│  ├── Console Exporter    │  ← Colorized table output (dev mode)
│  ├── OTEL Exporter       │  ← OTLP HTTP/protobuf (production)
│  ├── JSON Exporter       │  ← Append to file or stdout
│  └── Custom Exporter     │  ← User-provided (event) => void
└──────────────────────────┘
```

### Exporter Interface

```typescript
interface SbdExporter {
  name: string
  export(events: SbdEvent[]): void | Promise<void>
  shutdown(): void | Promise<void>
}
```

### Console Exporter (Default — Dev Mode)

```
╔══════════════════════════════════════════════════════════════╗
║ 🛡️  sbd  ═══ Blocked Request ─── 2026-01-19 15:04:32.123 ║
╠══════════════════════════════════════════════════════════════╣
║ Request:  POST /api/login                                    ║
║ IP:       192.168.1.5                                       ║
║ Risk:     0.85 (HIGH)                                       ║
╠══════════════════════════════════════════════════════════════╣
║ Threats                                                     ║
║ ┌──────────────────┬──────────┬──────────┬─────────────────┐║
║ │ Rule             │ Category │ Conf.    │ Location        │║
║ ├──────────────────┼──────────┼──────────┼─────────────────┤║
║ │ SQL Injection    │ injection│ 0.95     │ body.username   │║
║ │ UNION SELECT     │          │          │ ' UNION SELECT  │║
║ └──────────────────┴──────────┴──────────┴─────────────────┘║
╚══════════════════════════════════════════════════════════════╝
```

Colored output:
- Green: Monitor mode, request allowed
- Yellow: Report mode, threat logged
- Red: Block mode, request blocked

### OTEL Exporter (Production)

Events are exported as OpenTelemetry logs with the following mapping:

```
SbdEvent → OTLP LogRecord

resource.attributes:
  service.name          = process.env.OTEL_SERVICE_NAME || 'unknown'
  sbd.version           = event.sbdVersion
  telemetry.sdk.name    = 'security-by-default'
  telemetry.sdk.version = event.sbdVersion

scope:
  name    = 'security-by-default'
  version = event.sbdVersion

logRecord:
  timeUnixNano  = event.timestamp * 1_000_000
  severityText  = event.decision === 'block' ? 'WARN' : 'INFO'
  body          = JSON.stringify(event)
  attributes:
    sbd.request.id       = event.requestId
    sbd.request.method   = event.method
    sbd.request.path     = event.path
    sbd.request.ip       = event.ip
    sbd.risk.score       = event.riskScore
    sbd.decision         = event.decision
    sbd.mode             = event.mode
    sbd.duration.us      = event.duration
    sbd.threat.count     = event.threats.length
    sbd.threat.rule_ids  = [threat.ruleId, ...]
    sbd.threat.categories = [threat.category, ...]
```

### PII Sanitization (Default: ON)

Headers matching `excludeHeaders` are NEVER included in events. By default:
- `authorization`
- `cookie`
- `set-cookie`
- `x-api-key`
- `x-csrf-token`
- `proxy-authorization`

IP addresses can be hashed (SHA-256, truncated to first 12 hex chars) if `telemetry.hashIp: true`.

Matched payloads are truncated to 100 characters. If the matched portion contains patterns resembling PII (email regex, credit card number pattern), it is replaced with `[REDACTED - PII]`.

### Sampling

Not in v0.1. All events are captured. Sampling (`telemetry.sampleRate: 0.1` → 10%) is a v0.2 feature for high-traffic apps.

## Alternatives Considered

### A: Synchronous telemetry export (block request until logged)

**Rejected:** Violates performance contract. Telemetry must never block the request.

### B: External process for telemetry (sidecar)

**Rejected:** Overengineering for v0.1. In-process ring buffer is simpler. Sidecar + IPC adds deployment complexity.

### C: Prometheus-only metrics (no events)

**Rejected:** Metrics tell you "how many blocks" but not "what was blocked." Events carry the context needed for investigation.

### D: Structured logging library (pino, winston) as only exporter

**Rejected:** Too coupled to specific logger. Exporters are an interface — users can implement a pino exporter in 20 lines. We provide OTEL as the standard because it works with every observability platform.

## Open Questions

1. Should events be persisted to disk if the process crashes?
   - **Decision:** Not in v0.1. File exporter is optional. Process crash means data loss — same as any logging library.

2. Should we support gRPC OTLP in addition to HTTP?
   - **Decision:** HTTP only for v0.1. gRPC requires protobuf compilation and adds ~200KB to bundle. v0.2.

3. Should we buffer events in a shared memory region for cross-process collection?
   - **Decision:** No. This is a library, not a daemon. In-process buffer only. Cross-process is a dashboard feature (v1.0).

---

## Changelog

| Date | Change |
|------|--------|
| 2026-01-19 | Initial proposal |
