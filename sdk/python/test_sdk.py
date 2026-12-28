import unittest
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from flask import Flask, request
from django.conf import settings
from django.core.asgi import get_asgi_application
from django.http import JsonResponse
from django.urls import path
from security_by_default import SecurityMiddleware, init_flask

settings.configure(ROOT_URLCONF=__name__, SECRET_KEY="test-only", ALLOWED_HOSTS=["testserver"])
urlpatterns = [path("", lambda req: JsonResponse({"size": len(req.body)}))]
origin = "https://app.example"
trusted = {"Origin": origin, "X-CSRF-Token": "good"}


def client(**options):
    app = FastAPI()
    app.add_middleware(SecurityMiddleware, **options)

    @app.post("/")
    async def echo(req: Request):
        return {"size": len(await req.body())}

    return TestClient(app)


class Tests(unittest.TestCase):
    def test_csrf(self):
        c = client(csrf_origins=[origin], csrf_token=lambda scope: "good")
        self.assertEqual(c.post("/").status_code, 403)
        self.assertEqual(c.post("/", headers={"Origin": origin}).status_code, 403)
        self.assertEqual(c.post("/", headers=trusted).status_code, 200)
        self.assertEqual(c.post("/", headers={**trusted, "Origin": "null"}).status_code, 403)

    def test_limit(self):
        c = client(max_requests=1)
        self.assertEqual(c.post("/").status_code, 200)
        r = c.post("/")
        self.assertEqual(r.status_code, 429)
        self.assertGreater(int(r.headers["Retry-After"]), 0)

    def test_inspection(self):
        c = client()
        self.assertEqual(c.post("/", json={"a": ["<script>"]}).status_code, 403)
        self.assertEqual(c.post("/", params={"q": "union select"}).status_code, 403)
        self.assertEqual(c.post("/", data={"q": "../file"}).status_code, 403)
        self.assertEqual(c.post("/", content=b"a"*65537).status_code, 413)
        self.assertEqual(c.post("/", content=b"abc").json()["size"], 3)

    def test_monitor(self):
        events = []
        c = client(mode="monitor", on_event=events.append)
        self.assertEqual(c.post("/", content=b"b"*70000).json()["size"], 70000)
        self.assertEqual(c.post("/", content=b"<script>").json()["size"], 8)
        self.assertEqual(events[-1], dict(rule="xss", risk=.9, blocked=False))

    def test_django(self):
        c = TestClient(SecurityMiddleware(get_asgi_application()))
        self.assertEqual(c.post("/", content=b"abc").json()["size"], 3)
        self.assertEqual(c.post("/", json=["<script>"]).status_code, 403)

    def test_flask(self):
        app = Flask(__name__)
        init_flask(app, csrf_origins=[origin])
        app.add_url_rule("/", "echo", lambda: request.json, methods=["POST"])
        c = app.test_client()
        self.assertEqual(c.post("/", json={}).status_code, 403)
        self.assertEqual(c.post("/", json={"x": "ok"}, headers=trusted).json, {"x": "ok"})
        self.assertEqual(c.post("/", json=["<script>"], headers=trusted).status_code, 403)
