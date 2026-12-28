"""Small HTTP middleware for ASGI and Flask."""
import hmac
import json
import logging
import math
import re
import threading
import time
from urllib.parse import unquote_plus, urlsplit

HEADERS = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin"}
RULES = (
    ("xss", re.compile(r"<\s*(?:script\b|(?:svg|img|iframe)\b[^>]*\bon[a-z]+\s*=)", re.I), .9),
    ("path-traversal", re.compile(r"(?:^|[\\/])\.\.(?:[\\/]|$)"), .9),
    ("sql-injection", re.compile(r"\bunion\s+(?:all\s+)?select\b", re.I), .8),
)
LIMIT = 65536
LOG = logging.getLogger(__name__)


class Policy:
    def __init__(self, *, mode="protect", max_requests=100, window_seconds=60,
                 csrf_origins=None, csrf_token=None, risk_threshold=.7, on_event=LOG.warning):
        if mode not in ("protect", "monitor") or not 0 <= risk_threshold <= 1:
            raise ValueError("Invalid mode or threshold")
        if any(type(n) is not int or n < 1 for n in (max_requests, window_seconds)):
            raise ValueError("Limits must be positive integers")
        if csrf_origins is not None and (not csrf_origins or isinstance(csrf_origins, str)):
            raise ValueError("Supply a nonempty list of origins")
        self.origins = frozenset(csrf_origins or ())
        for origin in self.origins:
            url = urlsplit(origin)
            if (url.scheme not in ("http", "https") or not url.hostname or url.username is not None
                    or origin != f"{url.scheme}://{url.netloc}"):
                raise ValueError("Expected an HTTP origin without path")
        if csrf_token is not None and (not self.origins or not callable(csrf_token)):
            raise ValueError("csrf_token needs csrf_origins and a callback")
        if not callable(on_event):
            raise TypeError("Expected an event handler")
        self.token = csrf_token
        self.mode, self.threshold, self.report = mode, risk_threshold, on_event
        self.maximum, self.window = max_requests, window_seconds
        self.counts = {}
        self.reset = 0
        self.lock = threading.Lock()

    def decide(self, rule, status=403, risk=1, retry=None):
        blocked = self.mode == "protect" and risk >= self.threshold
        event = dict(rule=rule, risk=risk, blocked=blocked)
        if retry:
            event["retryAfter"] = retry
        try:
            self.report(event)
        except Exception:
            LOG.warning("Security event callback failed")
        return (status, retry) if blocked else None

    def check(self, client, method, headers, context):
        with self.lock:
            now = time.monotonic()
            if now >= self.reset:
                self.counts.clear()
                self.reset = now + self.window
            count = self.counts.get(client, 0)
            if count >= self.maximum or (not count and len(self.counts) >= 10000):
                retry = math.ceil(self.reset - now)
            else:
                retry = None
                self.counts[client] = count + 1
        if retry:
            return self.decide("rate-limit", 429, retry=retry)
        if self.origins and method not in ("GET", "HEAD", "OPTIONS"):
            if headers.get("origin") not in self.origins:
                return self.decide("csrf")
            if self.token is not None:
                expected = self.token(context)
                supplied = headers.get("x-csrf-token", "")
                if not isinstance(expected, str) or not expected or not hmac.compare_digest(
                        supplied.encode(), expected.encode()):
                    return self.decide("csrf")
        return None

    def inspect(self, path, query, body, mime):
        if len(path) + len(query) + len(body) > LIMIT:
            return self.decide("inspection-limit", 413)
        values = [path]
        for data in (query, body if mime == "application/x-www-form-urlencoded" else b""):
            values.extend(unquote_plus(v) for v in re.split("[&=]", data.decode(errors="replace")))
        if mime != "application/x-www-form-urlencoded":
            raw = body.decode(errors="replace")
            if body and (mime == "application/json" or mime.endswith("+json")):
                try:
                    stack = [json.loads(body)]
                    while stack:
                        item = stack.pop()
                        if isinstance(item, dict):
                            stack.extend(item.keys())
                            stack.extend(item.values())
                        elif isinstance(item, list):
                            stack.extend(item)
                        elif isinstance(item, str):
                            values.append(item)
                except (ValueError, RecursionError):
                    return self.decide("malformed-json", 400)
            else:
                values.append(raw)
        for name, pattern, risk in RULES:
            if any(pattern.search(v) for v in values):
                return self.decide(name, risk=risk)
        return None


def rejection(result):
    status, retry = result
    headers = {**HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store"}
    if retry:
        headers["Retry-After"] = str(retry)
    return b'{"error":"Request rejected"}', status, headers


class SecurityMiddleware:
    def __init__(self, app, **options):
        self.app = app
        self.policy = Policy(**options)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = {}
        for key, value in scope["headers"]:
            name = key.decode("latin1").lower()
            headers[name] = value.decode("latin1") if name not in headers else ""
        result = self.policy.check((scope.get("client") or ("unknown",))[0],
                                   scope["method"], headers, scope)
        pending = None
        if not result:
            data = bytearray()
            while True:
                msg = await receive()
                if msg["type"] == "http.disconnect":
                    return
                chunk = msg.get("body", b"")
                if len(chunk) + len(data) > LIMIT:
                    pending = msg
                    break
                data.extend(chunk)
                if not msg.get("more_body"):
                    break
            overflow = pending is not None
            if not overflow:
                pending = dict(msg, body=bytes(data))
            elif data:
                pending = dict(msg, body=bytes(data) + chunk)
            mime = headers.get("content-type", "").split(";")[0].strip().lower()
            result = (self.policy.decide("inspection-limit", 413) if overflow else
                      self.policy.inspect(scope["path"], scope["query_string"], data, mime))
        if result:
            body, status, fields = rejection(result)
            await send(dict(type="http.response.start", status=status,
                            headers=[(k.lower().encode(), v.encode()) for k, v in fields.items()]))
            return await send(dict(type="http.response.body", body=body))

        async def replay():
            nonlocal pending
            if pending is None:
                return await receive()
            first, pending = pending, None
            return first

        async def secure(message):
            if message["type"] == "http.response.start":
                fields = list(message.get("headers", []))
                names = {k.lower() for k, _ in fields}
                fields.extend((k.lower().encode(), v.encode()) for k, v in HEADERS.items()
                              if k.lower().encode() not in names)
                message = dict(message, headers=fields)
            await send(message)

        return await self.app(scope, replay, secure)


def init_flask(app, **options):
    from flask import request
    policy = Policy(**options)

    @app.before_request
    def inspect_request():
        result = policy.check(request.remote_addr, request.method, request.headers, request)
        if not result:
            if request.content_length is None and request.environ.get("wsgi.input_terminated"):
                result = policy.decide("unknown-length", 413)
            elif (request.content_length or 0) > LIMIT:
                result = policy.decide("inspection-limit", 413)
            else:
                result = policy.inspect(request.path, request.query_string,
                                        request.get_data(), request.mimetype)
        if result:
            return rejection(result)

    @app.after_request
    def secure(response):
        for key, value in HEADERS.items():
            response.headers.setdefault(key, value)
        return response
