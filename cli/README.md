# CLI Tooling

Command-line interface for Security-by-Default framework.

## Installation

```bash
npm install -g @security-by-default/cli
```

## Commands

### `sbd init`

Initialize Security-by-Default in your project.

```bash
sbd init
sbd init --framework express
sbd init --language python
```

### `sbd scan`

Scan your application for security issues.

```bash
sbd scan
sbd scan --config ./sbd.config.json
sbd scan --output json
```

### `sbd test`

Test security policies.

```bash
sbd test
sbd test --policy owasp-top-10
```

### `sbd benchmark`

Run performance benchmarks.

```bash
sbd benchmark
sbd benchmark --duration 60 --requests 10000
```

## Configuration

Create a `sbd.config.json` file:

```json
{
  "mode": "protect",
  "policies": ["owasp-top-10", "api-security"],
  "riskThreshold": 0.7,
  "telemetry": {
    "enabled": true,
    "exporters": ["console"]
  }
}
```

## Development

```bash
npm install
npm link
sbd --help
```
