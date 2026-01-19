# Examples

This directory contains sample applications demonstrating how to integrate Security-by-Default into various frameworks and use cases.

## 📁 Available Examples

```
examples/
├── simple-api/      # Basic Express.js REST API
├── auth-api/        # Authentication service with session protection
└── ml-endpoint/     # FastAPI ML inference endpoint
```

## 🎯 Example Applications

### Simple API (`simple-api/`)

**Framework**: Express.js (Node.js)  
**Purpose**: Demonstrate basic integration

**Features:**
- Basic CRUD operations
- SQL injection protection
- XSS prevention
- Request logging

**Run:**
```bash
cd examples/simple-api
npm install
npm start
```

### Auth API (`auth-api/`)

**Framework**: Fastify (Node.js)  
**Purpose**: Secure authentication service

**Features:**
- User registration/login
- Session management
- CSRF protection
- Rate limiting
- Password security

**Run:**
```bash
cd examples/auth-api
npm install
npm start
```

### ML Endpoint (`ml-endpoint/`)

**Framework**: FastAPI (Python)  
**Purpose**: Secure ML model serving

**Features:**
- Model inference API
- Input validation
- Prompt injection prevention
- Rate limiting
- Telemetry integration

**Run:**
```bash
cd examples/ml-endpoint
pip install -r requirements.txt
python main.py
```

## 🚀 Quick Start

Each example includes:

1. **README.md**: Detailed setup instructions
2. **Source code**: Fully commented implementation
3. **Tests**: Example test cases
4. **Config**: Security configuration examples

## 🧪 Testing Examples

```bash
# Test all examples
npm run test:examples

# Test specific example
cd examples/simple-api
npm test
```

## 📚 Learning Path

Recommended order for learning:

1. **simple-api**: Basic integration
2. **auth-api**: Advanced features
3. **ml-endpoint**: Cross-language usage

## 🤝 Contributing Examples

Want to add an example?

1. Create a new directory: `examples/[name]/`
2. Include:
   - Complete working code
   - README with setup instructions
   - Tests
   - Security configuration
3. Submit a pull request

## 📖 Documentation

For detailed integration guides, see:
- [Node.js SDK Documentation](../docs/sdk/node.md)
- [Python SDK Documentation](../docs/sdk/python.md)
- [Configuration Guide](../docs/getting-started/configuration.md)
