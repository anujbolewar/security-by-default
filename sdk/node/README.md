# @security-by-default/node

An experimental Express middleware package for Node.js 18 or newer. No runtime dependencies. Use a maintained Node.js release. TypeScript consumers need @types/node.

## Try it before publication

From the repository root on the SDK branch, run these commands in a POSIX shell.

```sh
cd sdk/node
npm pack --workspaces=false
sdk="$PWD"
mkdir -p ../../local-demo
cd ../../local-demo
npm init -y
npm install express@5 "$sdk/security-by-default-node-0.2.0.tgz"
cp "$sdk/smoke.js" .
node smoke.js
```

The pack step runs the unit tests. The smoke test starts a loopback server, checks a 204 and a 403, then closes it. In your own app install the same tarball using its path.

## Express setup

```js
const express = require('express');
const { SecurityEngine } = require('@security-by-default/node');
const app = express();
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
const security = new SecurityEngine({ mode: 'monitor' });
app.use(security.middleware());
app.post('/messages', (req, res) => res.sendStatus(204));
app.listen(3000);
```

Register after parsers and before routes. Review false positives in monitor mode, then switch to protect. Both modes set X-Content-Type-Options and Referrer-Policy, replacing earlier values.

- `mode` defaults to `protect`. Monitor reports matches and calls next, including when inspection stops early.
- `riskThreshold` defaults to 0.7. Protect rejects matches at or above this value with HTTP 403. The highest matching input pattern score wins. Scores are fixed heuristics.
- `onEvent` receives one { rule, risk, blocked } object per finding request. The default logs to console.warn. Failed callbacks fall back to that logger. No raw request data is included.

The SDK checks the once-decoded URL path and parsed query and body keys and string values. It flags selected script and HTML event handler patterns (0.9), UNION SELECT phrases (0.8), and parent directory segments (0.9). A malformed path returns 400 in protect mode. Inspection stops after 65,536 UTF-16 code units, 2,048 visited nodes including keys, or depth 32 (413 in protect mode). The raw URL has a separate 65,536-unit cap. Set parser and HTTP limits separately because parsing happens first.

These signatures can miss attacks and reject legitimate code or text. Arbitrary headers, cookies, raw streams and responses are outside pattern inspection. Keep parameterized queries, context-specific output encoding, authorization, CSRF controls and rate limits in place. Other roadmap policies and frameworks are outside this version.

## Release

Check ownership of the npm scope and package name first. Run `npm pack --dry-run --workspaces=false` in this directory and review the file list. After the smoke test and review, an authorized maintainer can run `npm publish --access public --workspaces=false`.

## Rate limits and browser writes in 0.2

```js
// Register after your session middleware and body parsers.
const guard = new SecurityEngine({
  mode: 'protect',
  rateLimit: { max: 5, windowMs: 60000 },
  csrfOrigins: ['https://shop.example'],
  csrfToken: req => req.session?.csrfToken
});
app.use('/reset', guard.middleware());
```

Use a separate engine per budget. Defaults are 100 requests per client per fixed 60-second window per engine, including rejected attempts. Set rateLimit to false to disable. Express req.ip depends on trust proxy. Restrict that setting to known proxies. At most 10,000 keys are retained. Additional clients receive 429 until reset. Senders can burst across window boundaries. Shared IPs share quotas, IPv6 addresses count separately and workers have independent counters. Use an upstream shared limiter for distributed deployments. A blocked response includes Retry-After in seconds.

CSRF checks are disabled until you supply csrfOrigins. Exact browser Origin is required except on GET, HEAD and OPTIONS. Missing origins including non-browser writes fail. Scope this to routes using browser credentials and keep GET read-only. Add csrfToken for synchronizer token validation. The synchronous callback must read a random secret from the authenticated server session. Generate and rotate tokens in the app, expose to the same-origin client and submit via X-CSRF-Token. Never use an incoming header as the expected value. Keep framework CSRF defenses. Register method overrides first.

Ordering is rate limit, CSRF, inspection. The first control hit ends evaluation. Monitor logs without enforcement. Protect returns 403 for CSRF mismatches. Both controls score 1. Parser errors and earlier middleware can short-circuit this layer. In 0.2 the default rate cap is a behavior change.
