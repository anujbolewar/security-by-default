#!/bin/bash

# Security-by-Default - Quick Setup Script
# This script helps you get started with the framework

set -e

echo "🔒 Security-by-Default Framework Setup"
echo "======================================="
echo ""

# Check Node.js version
echo "📋 Checking prerequisites..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Run tests
echo ""
echo "🧪 Running tests..."
npm test

# Build packages
echo ""
echo "🔨 Building packages..."
npm run build

echo ""
echo "✅ Setup complete!"
echo ""
echo "🚀 Next steps:"
echo "  1. Explore examples: cd examples/simple-api"
echo "  2. Read documentation: docs/README.md"
echo "  3. Start developing: npm run dev"
echo ""
echo "📚 Resources:"
echo "  - Documentation: ./docs"
echo "  - Examples: ./examples"
echo "  - Contributing: ./CONTRIBUTING.md"
echo ""
echo "Happy coding! 🎉"
