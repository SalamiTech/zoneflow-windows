#!/bin/bash
# ZoneFlow Windows Build Script
# Run on a Windows machine or Windows CI (GitHub Actions)

set -e

echo "🔨 Building ZoneFlow for Windows..."

# Check prerequisites
if ! command -v rustc &> /dev/null; then
    echo "❌ Rust not found. Install from https://rustup.rs"
    exit 1
fi

if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Install from https://nodejs.org"
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Build
echo "🏗️ Building Tauri application..."
npm run tauri build

echo ""
echo "✅ Build complete!"
echo ""
echo "📁 Installers:"
echo "   MSI:  src-tauri/target/release/bundle/msi/"
echo "   NSIS: src-tauri/target/release/bundle/nsis/"
echo ""
echo "To upload to GitHub Releases:"
echo "   gh release create v1.0.0 src-tauri/target/release/bundle/msi/*.msi --title 'ZoneFlow v1.0.0 for Windows'"
