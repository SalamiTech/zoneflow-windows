#!/bin/bash
# ============================================================================
# ZoneFlow for Windows — Build Script
# Matches the macOS build_macos.sh pattern
# ============================================================================
set -e

# Windows installers must be built on Windows (CI handles releases).
case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) ;;
    *)
        echo "build_windows.sh must run on a Windows host (Git Bash/MSYS). Detected: $(uname -s)." >&2
        echo "Windows builds are produced by CI; for local checks use 'make check'." >&2
        exit 1
        ;;
esac

APP_NAME="ZoneFlow"
DIST_DIR="release"
CARGO_TOML="src-tauri/Cargo.toml"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()  { echo -e "${BLUE}[INFO]${NC}  $1"; }
ok()    { echo -e "${GREEN}[OK]${NC}    $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $1"; }
fail()  { echo -e "${RED}[FAIL]${NC}  $1"; exit 1; }

# --- Extract version from Cargo.toml ---
VERSION=$(grep '^version' "$CARGO_TOML" | head -1 | sed 's/.*"\(.*\)".*/\1/')
if [ -z "$VERSION" ]; then
    fail "Could not extract version from $CARGO_TOML"
fi
info "Building ${APP_NAME} v${VERSION}"

# --- Preflight checks ---
info "Checking prerequisites..."

command -v node  >/dev/null 2>&1 || fail "Node.js not found. Install from https://nodejs.org"
command -v npm   >/dev/null 2>&1 || fail "npm not found."
command -v rustc >/dev/null 2>&1 || fail "Rust not found. Install from https://rustup.rs"
command -v cargo >/dev/null 2>&1 || fail "Cargo not found."

NODE_VER=$(node -v)
RUST_VER=$(rustc --version | awk '{print $2}')
ok "Node.js ${NODE_VER}"
ok "Rust ${RUST_VER}"

# --- Install dependencies ---
info "Installing npm dependencies..."
npm install --silent
ok "Dependencies installed"

# --- Build ---
info "Building Tauri application (release)..."
npm run tauri build 2>&1

if [ $? -ne 0 ]; then
    fail "Build failed"
fi

# --- Collect artifacts into dist/ ---
mkdir -p "$DIST_DIR"

# Copy MSI if it exists
MSI_FILE=$(find src-tauri/target/release/bundle/msi -name "*.msi" 2>/dev/null | head -1)
if [ -n "$MSI_FILE" ]; then
    MSI_NAME="${APP_NAME}-${VERSION}-Windows.msi"
    cp "$MSI_FILE" "${DIST_DIR}/${MSI_NAME}"
    ok "MSI: ${DIST_DIR}/${MSI_NAME}"
fi

# Copy NSIS exe if it exists
NSIS_FILE=$(find src-tauri/target/release/bundle/nsis -name "*.exe" 2>/dev/null | head -1)
if [ -n "$NSIS_FILE" ]; then
    NSIS_NAME="${APP_NAME}-${VERSION}-Windows-setup.exe"
    cp "$NSIS_FILE" "${DIST_DIR}/${NSIS_NAME}"
    ok "NSIS: ${DIST_DIR}/${NSIS_NAME}"
fi

# Copy portable exe (Windows)
EXE_FILE="src-tauri/target/release/${APP_NAME}.exe"
if [ -f "$EXE_FILE" ]; then
    EXE_NAME="${APP_NAME}-${VERSION}-Windows.exe"
    cp "$EXE_FILE" "${DIST_DIR}/${EXE_NAME}"
    ok "EXE: ${DIST_DIR}/${EXE_NAME}"
fi

# Copy DMG if it exists (macOS build)
DMG_FILE=$(find src-tauri/target/release/bundle/dmg -name "*.dmg" 2>/dev/null | head -1)
if [ -n "$DMG_FILE" ]; then
    DMG_NAME="${APP_NAME}-${VERSION}-macOS.dmg"
    cp "$DMG_FILE" "${DIST_DIR}/${DMG_NAME}"
    ok "DMG: ${DIST_DIR}/${DMG_NAME}"
fi

echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  Build complete: ${APP_NAME} v${VERSION}${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "Artifacts in ${DIST_DIR}/:"
ls -lh "${DIST_DIR}/" 2>/dev/null
echo ""
echo "To create a GitHub release:"
echo "  ./scripts/release.sh"
