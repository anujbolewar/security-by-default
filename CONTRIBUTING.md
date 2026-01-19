# Contributing to Security-by-Default

Thank you for your interest in contributing to Security-by-Default! This document provides guidelines and instructions for contributing.

## 🎯 Code of Conduct

We are committed to providing a welcoming and inclusive environment. Please be respectful and professional in all interactions.

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ or Python 3.9+
- Git
- Basic understanding of application security concepts

### Development Setup

```bash
# Fork and clone the repository
git clone https://github.com/YOUR_USERNAME/security-by-default.git
cd security-by-default

# Install dependencies
npm install

# Run tests to verify setup
npm test
```

## 📝 How to Contribute

### Reporting Bugs

1. Check if the issue already exists in [GitHub Issues](https://github.com/your-org/security-by-default/issues)
2. Use the bug report template
3. Include:
   - Clear description
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (OS, Node version, etc.)

### Suggesting Features

1. Open a discussion in [GitHub Discussions](https://github.com/your-org/security-by-default/discussions)
2. Describe the use case and benefits
3. Wait for maintainer feedback before implementing

### Submitting Pull Requests

1. **Create a branch**: `git checkout -b feature/your-feature-name`
2. **Make changes**: Follow our coding standards
3. **Write tests**: Ensure coverage for new code
4. **Run tests**: `npm test` and `npm run lint`
5. **Commit**: Use conventional commits (see below)
6. **Push**: `git push origin feature/your-feature-name`
7. **Open PR**: Use the pull request template

## 📐 Coding Standards

### General Guidelines

- Write clear, self-documenting code
- Add comments for complex logic
- Follow existing code style
- Keep functions small and focused
- Avoid premature optimization

### JavaScript/TypeScript

- Use ES6+ features
- Follow Airbnb style guide
- Use TypeScript for type safety
- Run `npm run lint` before committing

### Python

- Follow PEP 8
- Use type hints
- Run `black` for formatting
- Use `pylint` for linting

### Commit Messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

body (optional)

footer (optional)
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `test`: Adding or updating tests
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `chore`: Maintenance tasks

**Examples:**
```
feat(core): add SQL injection detection
fix(sdk/node): resolve memory leak in interceptor
docs(architecture): update threat model diagram
```

## 🧪 Testing

### Running Tests

```bash
# Run all tests
npm test

# Run specific test suite
npm test -- tests/core

# Run with coverage
npm run test:coverage
```

### Writing Tests

- Write unit tests for all new functions
- Add integration tests for SDK features
- Include performance tests for core engine changes
- Aim for >80% code coverage

## 📚 Documentation

- Update relevant documentation for code changes
- Add JSDoc/docstrings for public APIs
- Update README if adding new features
- Add examples for new SDK methods

## 🔒 Security Contributions

For security-related contributions:

1. **DO NOT** open public issues for vulnerabilities
2. Follow our [Security Policy](SECURITY.md)
3. Contact security@security-by-default.dev
4. Allow time for coordinated disclosure

## 🏆 Recognition

Contributors will be:
- Listed in CONTRIBUTORS.md
- Mentioned in release notes
- Invited to our contributor Discord channel

## 📞 Getting Help

- **Discord**: [Join our community](https://discord.gg/security-by-default)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/security-by-default/discussions)
- **Email**: contribute@security-by-default.dev

## 📄 License

By contributing, you agree that your contributions will be licensed under the Apache 2.0 License.

---

Thank you for making Security-by-Default better! 🎉
