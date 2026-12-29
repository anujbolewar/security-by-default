# Security by Default SDKs

| Integration | Guide | Local install from a consumer project |
|---|---|---|
| Express 4 and 5 | [Node.js](node/README.md) | `npm install /path/to/security-by-default/sdk/node` |
| FastAPI, Django ASGI, Flask | [Python](python/README.md) | `python -m pip install /path/to/security-by-default/sdk/python` |

Version 0.2 is an experimental source release. Start with monitor mode. Both SDKs default to protect, including 100 requests per client address per 60-second process window. Explicitly set trusted origins to enable CSRF checks. See each guide for runtime-specific limits. There is no hosted control plane.
