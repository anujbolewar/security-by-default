# Architecture Overview

This document provides a comprehensive overview of the Security-by-Default framework architecture.

## 🎯 High-Level Architecture

```mermaid
graph TB
    subgraph "Application Layer"
        APP[Web Application]
    end
    
    subgraph "SDK Layer"
        SDK[Framework SDK]
    end
    
    subgraph "Core Engine"
        INT[Interceptor]
        DET[Detector]
        POL[Policy Engine]
        RISK[Risk Scorer]
    end
    
    subgraph "Telemetry"
        TEL[Event Pipeline]
        EXP[Exporters]
    end
    
    subgraph "Dashboard"
        UI[Web UI]
        API[Dashboard API]
    end
    
    APP --> SDK
    SDK --> INT
    INT --> DET
    DET --> POL
    POL --> RISK
    RISK --> TEL
    TEL --> EXP
    TEL --> API
    API --> UI
```

## 🏗️ Core Components

### 1. Interceptor Layer

**Purpose**: Capture and normalize HTTP requests/responses

**Key Features:**
- Framework-agnostic interception
- Async context propagation
- Minimal performance overhead
- Request/response buffering

**Flow:**
```
Request → Interceptor → Context Builder → Detector
```

### 2. Detection Engine

**Purpose**: Analyze requests for security threats

**Detection Methods:**
- Pattern matching (regex, signatures)
- Behavioral analysis
- Anomaly detection
- ML-based classification (future)

**Threat Categories:**
- SQL Injection
- XSS (Cross-Site Scripting)
- CSRF (Cross-Site Request Forgery)
- Path Traversal
- Command Injection
- SSRF (Server-Side Request Forgery)
- Deserialization attacks
- API abuse

### 3. Policy Engine

**Purpose**: Enforce security policies and make decisions

**Policy Types:**
- **Built-in**: OWASP Top 10, API Security
- **Custom**: User-defined rules
- **Adaptive**: Learning-based policies

**Decision Modes:**
- `monitor`: Log only, no blocking
- `protect`: Block malicious requests
- `adaptive`: Dynamic based on risk

### 4. Risk Scoring

**Purpose**: Calculate threat severity and confidence

**Scoring Factors:**
- Attack pattern match confidence
- Request context (IP, user, session)
- Historical behavior
- Anomaly score
- Threat intelligence

**Risk Levels:**
- `0.0-0.3`: Low risk (log)
- `0.3-0.7`: Medium risk (alert)
- `0.7-1.0`: High risk (block)

## 🔄 Request Flow

```mermaid
sequenceDiagram
    participant Client
    participant SDK
    participant Interceptor
    participant Detector
    participant Policy
    participant Risk
    participant App
    
    Client->>SDK: HTTP Request
    SDK->>Interceptor: Capture Request
    Interceptor->>Detector: Analyze
    Detector->>Policy: Evaluate Rules
    Policy->>Risk: Calculate Score
    
    alt High Risk
        Risk->>SDK: Block Request
        SDK->>Client: 403 Forbidden
    else Low Risk
        Risk->>App: Allow Request
        App->>SDK: Response
        SDK->>Client: HTTP Response
    end
```

## 📊 Data Flow

### Request Analysis Pipeline

1. **Capture**: SDK intercepts request
2. **Normalize**: Extract and normalize data
3. **Detect**: Run detection rules
4. **Score**: Calculate risk score
5. **Decide**: Apply policy decision
6. **Log**: Record event
7. **Respond**: Allow or block

### Telemetry Pipeline

1. **Event Generation**: Security events created
2. **Enrichment**: Add context and metadata
3. **Filtering**: Apply sampling and filters
4. **Export**: Send to configured backends
5. **Storage**: Store for dashboard/analysis

## 🔧 Configuration

### Minimal Configuration

```javascript
const security = new SecurityEngine({
  mode: 'protect',
  policies: ['owasp-top-10']
});
```

### Advanced Configuration

```javascript
const security = new SecurityEngine({
  mode: 'protect',
  policies: ['owasp-top-10', 'api-security'],
  riskThreshold: 0.7,
  customRules: [
    {
      id: 'custom-sql-injection',
      pattern: /union.*select/i,
      severity: 'high'
    }
  ],
  telemetry: {
    enabled: true,
    exporters: ['console', 'otlp']
  },
  performance: {
    maxLatency: 5,
    sampling: 1.0
  }
});
```

## 🚀 Performance Characteristics

### Latency

- **p50**: <2ms
- **p95**: <5ms
- **p99**: <10ms

### Resource Usage

- **Memory**: ~50MB baseline, +10MB per 1000 req/s
- **CPU**: <2% at 1000 req/s
- **Network**: Minimal (telemetry only)

### Scalability

- **Throughput**: 10,000+ req/s per core
- **Horizontal Scaling**: Stateless, scales linearly
- **Vertical Scaling**: Multi-core optimized

## 🔒 Security Considerations

### Defense in Depth

1. **Input Validation**: All inputs sanitized
2. **Output Encoding**: XSS prevention
3. **Parameterized Queries**: SQL injection prevention
4. **CSRF Tokens**: CSRF protection
5. **Rate Limiting**: DDoS mitigation

### Fail-Safe Defaults

- Fail-open by default (configurable)
- Secure configuration defaults
- Minimal attack surface
- No external dependencies at runtime

### Privacy

- No sensitive data in logs (configurable)
- PII redaction
- Encryption in transit
- Configurable data retention

## 📚 Further Reading

- [Detection Rules](detection-rules.md)
- [Policy System](policies.md)
- [Risk Scoring](risk-scoring.md)
- [Performance Tuning](../design/performance.md)
