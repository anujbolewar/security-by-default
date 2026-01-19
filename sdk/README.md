# SDK Layer

The `sdk/` directory contains framework-specific SDKs that provide seamless integration with popular web frameworks.

## 📁 Directory Structure

```
sdk/
├── node/          # Node.js SDK (Express, Fastify, Koa, etc.)
├── python/        # Python SDK (FastAPI, Django, Flask)
└── shared/        # Shared interfaces and utilities
```

## 🎯 SDK Philosophy

Each SDK follows these principles:

1. **Zero-Config**: Works out of the box with sensible defaults
2. **Framework-Native**: Feels natural in each framework
3. **Minimal Overhead**: <5ms latency impact
4. **Type-Safe**: Full TypeScript/type hints support
5. **Extensible**: Easy to customize and extend

## 📦 Available SDKs

### Node.js SDK (`node/`)

Supports:
- Express.js
- Fastify
- Koa
- NestJS
- Next.js
- Hono

**Installation:**
```bash
npm install @security-by-default/node
```

**Usage:**
```javascript
const { SecurityEngine } = require('@security-by-default/node');

const security = new SecurityEngine();
app.use(security.middleware());
```

### Python SDK (`python/`)

Supports:
- FastAPI
- Django
- Flask
- Starlette

**Installation:**
```bash
pip install security-by-default
```

**Usage:**
```python
from security_by_default import SecurityMiddleware

app.add_middleware(SecurityMiddleware)
```

## 🔧 Shared Components (`shared/`)

Common interfaces and utilities used across SDKs:

- **Interfaces**: Common types and contracts
- **Utilities**: Shared helper functions
- **Protocols**: Communication protocols
- **Constants**: Shared constants

## 🚀 Creating a New SDK

To add support for a new framework:

1. Create a new directory: `sdk/[language]/`
2. Implement the core interfaces from `sdk/shared/`
3. Add framework-specific middleware/hooks
4. Write comprehensive tests
5. Add documentation and examples

See [SDK Development Guide](../docs/sdk/development.md) for details.

## 🧪 Testing

```bash
# Test all SDKs
npm run test:sdk

# Test specific SDK
npm test -- tests/sdk/node
npm test -- tests/sdk/python
```

## 📚 Documentation

- [Node.js SDK Documentation](node/README.md)
- [Python SDK Documentation](python/README.md)
- [SDK Development Guide](../docs/sdk/development.md)
- [Integration Examples](../examples/)
