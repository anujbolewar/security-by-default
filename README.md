# Security by Default

**0.2 developer preview** · Request controls for Express, FastAPI, Django ASGI and Flask.

[SDK installation and examples](sdk/README.md) · [Product site source](site/) · [Comparison and deployment notes](research/product.md)

Start in monitor mode to see request decisions without rejecting traffic. Switch to protect after reviewing events. Protect is the default. The SDKs apply per-process rate limits, optional trusted-origin and session-token checks, two response headers and selected input patterns. Keep application-level security controls. Review the [Node.js](sdk/node/README.md) and [Python](sdk/python/README.md) limits before deploying.

## Design and roadmap

The following describes the broader vision. Performance figures are targets, and unimplemented features and package names are proposals.

## Problem

Modern web applications face runtime threats—SQL injection, XSS, CSRF, API abuse—that static analysis and perimeter defenses cannot catch. Developers need protection that:

1. Works at runtime, not build time
2. Integrates into existing code with minimal changes
3. Provides actionable security telemetry
4. Scales from prototypes to production

Existing solutions are either:
- **Too invasive**: Require code rewrites or framework changes
- **Too opaque**: Black-box SaaS with no visibility
- **Too slow**: Add 50ms+ latency per request
- **Too expensive**: Enterprise-only pricing

---

## What This Framework Does

Security-by-Default is a **Runtime Application Self-Protection (RASP)** framework that:

1. **Intercepts** HTTP requests and responses at the application layer
2. **Analyzes** payloads using pattern matching, behavioral analysis, and risk scoring
3. **Enforces** security policies (OWASP Top 10, API Security, custom rules)
4. **Logs** security events to OpenTelemetry, Prometheus, or custom exporters
5. **Blocks** malicious requests in real-time (configurable: monitor/protect mode)

**Core capabilities:**
- SQL injection detection
- Cross-site scripting (XSS) prevention
- CSRF token validation
- Path traversal blocking
- Command injection detection
- Rate limiting and DDoS mitigation
- Input validation and output encoding

---

## What This Framework Does NOT Do

This is **not**:
- A web application firewall (WAF) — runs inside your app, not at the network edge
- A static analysis tool — detects threats at runtime, not in source code
- A vulnerability scanner — does not audit code for bugs
- A compliance framework — does not generate SOC 2 or PCI-DSS reports (yet)
- A replacement for secure coding — complements, does not replace, best practices

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Application (Express / Fastify / FastAPI / Django)         │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  SDK Layer (framework-specific middleware)                  │
│  • Captures request/response                                │
│  • Normalizes data                                          │
│  • Propagates async context                                 │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Core Engine (framework-agnostic)                           │
│  ┌─────────────┐  ┌──────────┐  ┌────────┐  ┌──────────┐   │
│  │ Interceptor │→ │ Detector │→ │ Policy │→ │   Risk   │   │
│  └─────────────┘  └──────────┘  └────────┘  └──────────┘   │
│                                                              │
│  • Pattern matching (regex, signatures)                     │
│  • Behavioral analysis (anomaly detection)                  │
│  • Risk scoring (0.0 - 1.0)                                 │
│  • Policy enforcement (block/log/alert)                     │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Telemetry Pipeline                                         │
│  • Event generation                                         │
│  • Enrichment (IP, user, session)                           │
│  • Export (OTLP, Prometheus, Datadog, custom)               │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Dashboard (optional)                                       │
│  • Real-time event monitoring                               │
│  • Policy management                                        │
│  • Analytics and reporting                                  │
└─────────────────────────────────────────────────────────────┘
```

**Performance characteristics:**
- Latency: <5ms (p99)
- Memory: ~50MB baseline
- CPU: <2% overhead at 1000 req/s
- Throughput: 10,000+ req/s per core

---

## Developer Experience

### Install the Express SDK locally

From the repository root, run `npm pack --workspace=sdk/node`. Install the generated tarball in your Express application with `npm install /path/to/security-by-default-node-0.2.0.tgz`.

```js
const express = require('express');
const { SecurityEngine } = require('@security-by-default/node');
const app = express();
app.use(express.json({ limit: '32kb' }));
app.use(new SecurityEngine({ mode: 'monitor' }).middleware());
app.get('/', (req, res) => res.send('Hello'));
app.listen(3000);
```

See the [SDK guide](sdk/node/README.md) for protect mode, supported rules and a standalone smoke test.

### Planned integrations and configuration examples

The following examples are design proposals for future releases.

**FastAPI (Python):**
```python
from fastapi import FastAPI
from security_by_default import SecurityMiddleware

app = FastAPI()
app.add_middleware(SecurityMiddleware, mode="protect")

@app.get("/")
def read_root():
    return {"status": "protected"}
```

### CLI

```bash
# Install CLI
npm install -g @security-by-default/cli

# Initialize in project
sbd init --framework express

# Scan application
sbd scan --config ./sbd.config.json

# Test policies
sbd test --policy owasp-top-10

# Run benchmarks
sbd benchmark --duration 60
```

### Configuration

**Minimal (zero-config):**
```javascript
const security = new SecurityEngine();
```

**Custom policies:**
```javascript
const security = new SecurityEngine({
  mode: 'protect',
  policies: ['owasp-top-10', 'api-security'],
  customRules: [
    {
      id: 'custom-sql-injection',
      pattern: /union.*select/i,
      severity: 'high',
      action: 'block'
    }
  ],
  telemetry: {
    enabled: true,
    exporters: ['otlp', 'prometheus']
  }
});
```

---

## Roadmap

### v0.1 (Q1 2026) — MVP
**Goal:** Core functionality for Node.js

- [x] Core detection engine (SQL injection, XSS, CSRF)
- [x] Express SDK
- [ ] Fastify SDK
- [ ] CLI tooling (init, scan)
- [x] Console telemetry
- [x] Documentation and examples
- [x] Unit and integration tests

**Status:** In progress

---

### v0.2 (Q2 2026) — Multi-Language
**Goal:** Expand language support

- [x] Python SDK (FastAPI, Django, Flask)
- [ ] Go SDK (Gin, Echo)
- [ ] OpenTelemetry integration
- [ ] Performance benchmarks
- [ ] Path traversal and command injection detection

---

### v0.3 (Q3 2026) — Observability
**Goal:** Dashboard and insights

- [ ] Web dashboard (React/Next.js)
- [ ] Real-time event streaming
- [ ] Anomaly detection
- [ ] Custom policy builder
- [ ] Alert management

---

### v1.0 (Q4 2026) — Production-Ready
**Goal:** Enterprise-grade stability

- [ ] ML-based threat detection
- [ ] Multi-tenant support
- [ ] Compliance reporting (SOC 2, PCI-DSS)
- [ ] SLA guarantees (<5ms p99 latency)
- [ ] Security audit and penetration testing
- [ ] 90%+ test coverage

---

## Development Phases

### Phase 1: Core Engine (Weeks 1-4)
**Objective:** Build the detection and policy engine

**Tasks:**
1. Implement request/response interceptor
2. Build pattern matching engine (regex, signatures)
3. Create policy evaluation system
4. Implement risk scoring algorithm
5. Add OWASP Top 10 detection rules

**Deliverables:**
- Functional core engine
- Unit tests (>80% coverage)
- Performance benchmarks

---

### Phase 2: SDK Layer (Weeks 5-8)
**Objective:** Framework integrations

**Tasks:**
1. Build Node.js SDK (Express, Fastify)
2. Create middleware abstraction layer
3. Implement async context propagation
4. Add configuration system
5. Write integration tests

**Deliverables:**
- Working Node.js SDK
- Example applications
- Integration documentation

---

### Phase 3: Telemetry (Weeks 9-10)
**Objective:** Event pipeline and export

**Tasks:**
1. Design event schema
2. Build event processing pipeline
3. Implement OpenTelemetry exporter
4. Add console and file exporters
5. Create telemetry documentation

**Deliverables:**
- Telemetry pipeline
- Multiple exporters
- Event documentation

---

### Phase 4: CLI & Tooling (Weeks 11-12)
**Objective:** Developer tooling

**Tasks:**
1. Build CLI framework (Commander.js)
2. Implement init, scan, test commands
3. Add configuration wizard
4. Create benchmark runner
5. Write CLI documentation

**Deliverables:**
- Functional CLI
- User documentation
- Example workflows

---

### Phase 5: Documentation & Examples (Weeks 13-14)
**Objective:** Comprehensive documentation

**Tasks:**
1. Write architecture documentation
2. Create API reference
3. Build example applications
4. Write integration guides
5. Create threat model documentation

**Deliverables:**
- Complete documentation
- 3+ example applications
- Contribution guidelines

---

### Phase 6: Testing & Benchmarking (Weeks 15-16)
**Objective:** Quality assurance

**Tasks:**
1. Write comprehensive test suites
2. Run performance benchmarks
3. Conduct security testing
4. Fix bugs and optimize
5. Prepare for v0.1 release

**Deliverables:**
- 90%+ test coverage
- Performance benchmarks
- v0.1 release

---

## Folder Structure

```
security-by-default/
│
├── core/                    # Runtime security engine
│   ├── engine/              # Detection logic and policy enforcement
│   ├── interceptor/         # Request/response interception
│   ├── runtime/             # Application lifecycle hooks
│   ├── config/              # Secure defaults and configuration
│   └── risk/                # Risk scoring and threat intelligence
│
├── sdk/                     # Framework-specific SDKs
│   ├── node/                # Node.js (Express, Fastify, Koa, NestJS)
│   ├── python/              # Python (FastAPI, Django, Flask)
│   └── shared/              # Shared interfaces and utilities
│
├── cli/                     # Command-line tooling
│   ├── commands/            # CLI command implementations
│   └── config/              # CLI configuration
│
├── telemetry/               # Event collection and export
│   ├── events/              # Event definitions and schemas
│   ├── pipeline/            # Event processing pipeline
│   └── exporters/           # Export to OTLP, Prometheus, etc.
│
├── dashboard/               # Optional web UI
│   ├── frontend/            # React/Next.js application
│   └── backend/             # Dashboard API server
│
├── examples/                # Sample applications
│   ├── simple-api/          # Basic Express.js REST API
│   ├── auth-api/            # Authentication service
│   └── ml-endpoint/         # FastAPI ML inference endpoint
│
├── docs/                    # Documentation
│   ├── architecture/        # System design and architecture
│   ├── design/              # Design decisions (ADRs)
│   ├── threat-model/        # Security analysis and threat modeling
│   └── roadmap/             # Project roadmap and planning
│
├── research/                # Academic papers and references
│   ├── rasp/                # RASP research
│   ├── api-security/        # API security papers
│   └── ai-security/         # AI/ML security research
│
├── tests/                   # Test suites
│   ├── core/                # Core engine tests
│   ├── sdk/                 # SDK integration tests
│   └── performance/         # Performance and load tests
│
├── benchmarks/              # Performance benchmarking
│
└── scripts/                 # Development and CI/CD automation
```

**Design principles:**
1. **Separation of concerns:** Core engine is framework-agnostic
2. **Modularity:** SDKs are independent packages
3. **Extensibility:** Plugin-friendly architecture
4. **Testability:** Comprehensive test coverage
5. **Documentation:** Every component has a README

---

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

**How to contribute:**

1. **Report bugs:** Open an issue with reproduction steps
2. **Suggest features:** Start a discussion in GitHub Discussions
3. **Submit code:** Fork, branch, commit, and open a pull request
4. **Improve docs:** Documentation PRs are always welcome
5. **Share research:** Add papers to `/research` directory

**Development setup:**
```bash
git clone https://github.com/your-org/security-by-default.git
cd security-by-default
npm install
npm test
```

**Commit conventions:**
```
feat(core): add SQL injection detection
fix(sdk/node): resolve memory leak in interceptor
docs(architecture): update threat model diagram
```

---

## Research Direction

### Current Focus

1. **Pattern-based detection:** Regex and signature matching for known attacks
2. **Risk scoring:** Heuristic-based threat severity calculation
3. **Policy enforcement:** Rule-based blocking and logging

### Near-term Research (6-12 months)

1. **Behavioral analysis:** Detect anomalies in request patterns
2. **ML-based detection:** Train models on attack datasets
3. **Zero-day detection:** Identify unknown attack patterns
4. **Context-aware policies:** Adapt rules based on user behavior

### Long-term Vision (1-2 years)

1. **AI/ML security:** Protect LLM applications from prompt injection and jailbreaking
2. **Automated response:** Self-healing applications that adapt to threats
3. **Threat intelligence:** Integrate external threat feeds
4. **Security orchestration:** Coordinate with WAFs, SIEMs, and incident response tools

### Research Areas

- **RASP architecture:** Runtime protection patterns and best practices
- **API security:** GraphQL, gRPC, and REST API threat models
- **AI security:** LLM vulnerabilities and mitigation strategies
- **Performance optimization:** Sub-millisecond detection algorithms
- **Evasion techniques:** Adversarial attacks on security frameworks

**Academic collaborations:**
- Open to partnerships with universities and research labs
- Interested in publishing findings at security conferences (Black Hat, DEF CON, OWASP AppSec)
- Seeking feedback from security researchers and practitioners

---

## Future Scope

### v2.0 and Beyond

**Multi-runtime support:**
- Browser (WebAssembly)
- Mobile (React Native, Flutter)
- Serverless (AWS Lambda, Cloudflare Workers)
- Edge computing (Deno, Bun)

**Advanced features:**
- Distributed tracing integration
- Automated incident response
- Security policy marketplace
- Compliance automation (SOC 2, PCI-DSS, GDPR)

**Ecosystem:**
- IDE plugins (VS Code, IntelliJ)
- CI/CD integrations (GitHub Actions, GitLab CI)
- Cloud provider integrations (AWS, GCP, Azure)
- APM integrations (Datadog, New Relic, Dynatrace)

---

## License

Apache 2.0 — see [LICENSE](LICENSE) for details.

---

## Security

Security issues should be reported via our [Security Policy](SECURITY.md). Please do not open public issues for vulnerabilities.

**Contact:** security@security-by-default.dev

---

## Acknowledgments

Built with insights from:
- OWASP RASP research and best practices
- Runtime Application Self-Protection (RASP) principles
- Modern API security frameworks (OWASP API Security Top 10)
- Academic research on application security

---

**Status:** Alpha (v0.1 in development)  
**Maintainers:** Security-by-Default Contributors  
**Website:** https://security-by-default.dev (coming soon)  
**GitHub:** https://github.com/your-org/security-by-default

---

*Built for developers. Designed for security. Ready for production.*
