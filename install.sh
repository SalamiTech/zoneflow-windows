#!/bin/bash
# ============================================================================
# ZoneFlow for Windows — Local Install / Dev Runner
# Builds and runs the app locally for development
# ============================================================================
set -e

APP_NAME="ZoneFlow"
CARGO_TOML="src-tauri/Cargo.toml"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()  { echo -e "${BLUE}[INFO]${NC}  $1"; }
ok()    { echo -e "${GREEN}[OK]${NC}    $1"; }
fail()  { echo -e "${RED}[FAIL]${NC}  $1"; exit 1; }

VERSION=$(grep '^version' "$CARGO_TOML" | head -1 | sed 's/.*"\(.*\)".*/\1/')

usage() {
    echo ""
    echo "Usage: ./install.sh [command]"
    echo ""
    echo "Commands:"
    echo "  dev       Start in dev mode with hot reload (default)"
    echo "  build     Build release binary"
    echo "  run       Build and run release binary"
    echo "  check     Run type checks (TypeScript + Rust)"
    echo "  clean     Remove build artifacts"
    echo ""
}

# --- Commands ---

cmd_dev() {
    info "Starting ${APP_NAME} v${VERSION} in dev mode..."
    info "Hot reload enabled — edit code and see changes live"
    echo ""
    npm run tauri dev
}

cmd_build() {
    info "Building ${APP_NAME} v${VERSION} (release)..."

    # Preflight
    command -v node  >/dev/null 2>&1 || fail "Node.js not found"
    command -v cargo >/dev/null 2>&1 || fail "Rust not found"

    npm install --silent
    npm run tauri build

    ok "Build complete"
    echo ""
    echo "Artifacts:"
    ls -lh src-tauri/target/release/bundle/msi/*.msi 2>/dev/null || true
    ls -lh src-tauri/target/release/bundle/nsis/*.exe 2>/dev/null || true
}

cmd_run() {
    info "Building and running ${APP_NAME} v${VERSION}..."

    npm install --silent

    # Build release
    npm run tauri build 2>&1

    # Run the executable
    EXE="src-tauri/target/release/${APP_NAME}.exe"
    if [ -f "$EXE" ]; then
        ok "Launching ${APP_NAME}..."
        "$EXE" &
    else
        # On macOS during cross-dev, just run dev mode
        info "No .exe found (not on Windows?) — falling back to dev mode"
        npm run tauri dev
    fi
}

cmd_check() {
    info "Running type checks..."

    echo ""
    info "TypeScript..."
    npx tsc --noEmit
    ok "TypeScript OK"

    echo ""
    info "Rust..."
    cargo check --manifest-path src-tauri/Cargo.toml
    ok "Rust OK"

    echo ""
    info "Vite build..."
    npx vite build >/dev/null 2>&1
    ok "Vite build OK"

    echo ""
    ok "All checks passed"
}

cmd_clean() {
    info "Cleaning build artifacts..."
    rm -rf release/
    rm -rf src-tauri/target/
    rm -rf node_modules/.vite/
    ok "Clean"
}

# --- Main ---

COMMAND="${1:-dev}"

case "$COMMAND" in
    dev)    cmd_dev   ;;
    build)  cmd_build ;;
    run)    cmd_run   ;;
    check)  cmd_check ;;
    clean)  cmd_clean ;;
    -h|--help|help) usage ;;
    *) echo "Unknown command: $COMMAND"; usage; exit 1 ;;
esac
