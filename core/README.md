# Core Runtime Security Engine

The `core/` directory contains the heart of the Security-by-Default framework - the runtime security engine that powers real-time threat detection and prevention.

## 📁 Directory Structure

```
core/
├── engine/         # Detection engine and policy enforcement
├── interceptor/    # Request/response interception layer
├── runtime/        # Application lifecycle hooks
├── config/         # Secure defaults and configuration
└── risk/           # Risk scoring and threat intelligence
```

## 🎯 Components

### Engine (`engine/`)

The core detection and policy enforcement engine.

**Responsibilities:**
- Rule evaluation and matching
- Policy management (OWASP, custom rules)
- Threat classification
- Decision making (block, log, alert)

**Key Files:**
- `detector.ts` - Main detection logic
- `policy-engine.ts` - Policy evaluation
- `rules/` - Built-in security rules

### Interceptor (`interceptor/`)

Request and response interception layer.

**Responsibilities:**
- HTTP request/response capture
- Data extraction and normalization
- Context building for detection
- Performance optimization

**Key Files:**
- `http-interceptor.ts` - HTTP layer hooks
- `context-builder.ts` - Request context
- `normalizer.ts` - Data normalization

### Runtime (`runtime/`)

Application lifecycle and runtime hooks.

**Responsibilities:**
- Framework integration points
- Lifecycle event handling
- Async context management
- Error handling and recovery

**Key Files:**
- `lifecycle.ts` - App lifecycle hooks
- `context.ts` - Async context tracking
- `hooks/` - Framework-specific hooks

### Config (`config/`)

Configuration management and secure defaults.

**Responsibilities:**
- Default security policies
- Configuration validation
- Environment-based config
- Schema definitions

**Key Files:**
- `defaults.ts` - Secure defaults
- `schema.ts` - Config schema
- `validator.ts` - Config validation

### Risk (`risk/`)

Risk scoring and threat intelligence.

**Responsibilities:**
- Risk score calculation
- Threat signal aggregation
- Anomaly detection
- Reputation scoring

**Key Files:**
- `risk-scorer.ts` - Risk calculation
- `signals.ts` - Threat signals
- `anomaly-detector.ts` - Anomaly detection

## 🔧 Usage

The core engine is typically not used directly. Instead, it's consumed by SDKs:

```typescript
import { SecurityEngine } from '@security-by-default/core';

const engine = new SecurityEngine({
  policies: ['owasp-top-10'],
  mode: 'protect',
  riskThreshold: 0.7
});

// Analyze a request
const result = await engine.analyze({
  method: 'POST',
  path: '/api/users',
  body: requestBody,
  headers: requestHeaders
});

if (result.shouldBlock) {
  // Block the request
}
```

## 🧪 Testing

```bash
# Run core tests
npm test -- tests/core

# Run with coverage
npm run test:coverage -- tests/core

# Run benchmarks
npm run benchmark -- benchmarks/core
```

## 📊 Performance

The core engine is designed for production use:

- **Latency**: <5ms per request (p99)
- **Memory**: ~50MB baseline
- **CPU**: <2% overhead at 1000 req/s
- **Throughput**: 10,000+ req/s per core

## 🔒 Security Considerations

- All detection logic runs in-process
- No external network calls during detection
- Fail-open by default (configurable)
- Async context isolation
- Memory-safe operations

## 📚 Further Reading

- [Architecture Overview](../docs/architecture/README.md)
- [Detection Rules](../docs/architecture/detection-rules.md)
- [Policy System](../docs/architecture/policies.md)
- [Risk Scoring](../docs/architecture/risk-scoring.md)
