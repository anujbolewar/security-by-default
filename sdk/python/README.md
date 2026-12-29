# security-by-default for Python

From the repository root run `python -m pip install ./sdk/python` (Python 3.10+). No runtime dependencies. Install your chosen framework separately.

## FastAPI

```python
from fastapi import FastAPI
from security_by_default import SecurityMiddleware

app = FastAPI()
app.add_middleware(SecurityMiddleware, mode="monitor",
                   csrf_origins=["https://shop.example"], max_requests=100)

@app.get("/")
def home():
    return {"ok": True}
```

## Django ASGI

In asgi.py wrap the initialized application. Keep Django's CSRF middleware enabled.

```python
from security_by_default import SecurityMiddleware
application = SecurityMiddleware(application, mode="monitor")
```

## Flask

Call once after creating the app and before registering routes.

```python
from security_by_default import init_flask
init_flask(app, mode="monitor", csrf_origins=["https://shop.example"])
```

## Behavior

Protect mode (default) rejects requests. Monitor only logs. Set on_event to a synchronous callback receiving rule, risk, blocked and optional retryAfter. No raw inputs are included. The first 100 requests per client address in each fixed 60-second process window are eligible. Change max_requests and window_seconds to tune this. Excess gets 429 and Retry-After. Each instance tracks up to 10,000 clients, rejecting new clients at capacity until reset. Configure proxy trust at your server. Multiple workers have separate limits.

Set csrf_origins to exact trusted browser origins without trailing slashes to reject missing or mismatched Origin on every method except GET, HEAD and OPTIONS (403). Disabled unless configured. For session-bound checks also supply csrf_token, a synchronous callable returning the expected secret string from the server session given the ASGI scope or Flask request. Put session middleware outside this layer. Send X-CSRF-Token with writes. Keep framework CSRF protections and never mutate state on GET.

The library checks path, query, JSON, URL-encoded and text bodies for selected script, parent directory and UNION SELECT patterns (403, risk_threshold defaults to 0.7). Signatures miss attacks and may block benign content. Keep parameterized queries and contextual output encoding. Do not rely on this for file inspection. Invalid JSON gets 400. The combined path characters, query bytes and body bytes are capped at 65,536 (413). Flask rejects terminated streams of unknown length in protect mode. Use separate upload routes and server limits. ASGI buffers small requests and replays them. HTTP only. Neither SDK provides distributed protection.

For tests install fastapi, httpx, django and flask, then run `python -m unittest discover -s sdk/python`.
