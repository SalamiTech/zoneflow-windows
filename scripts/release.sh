#!/bin/bash
# ============================================================================
# ZoneFlow for Windows — Release Script
# Matches the macOS scripts/release.sh pattern
# Bumps version, builds, tags, pushes, creates GitHub release
# ============================================================================
set -e

APP_NAME="ZoneFlow"
CARGO_TOML="src-tauri/Cargo.toml"
TAURI_CONF="src-tauri/tauri.conf.json"
PKG_JSON="package.json"
DIST_DIR="release"
REPO="SalamiTech/zoneflow-windows"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

info()  { echo -e "${BLUE}[INFO]${NC}  $1"; }
ok()    { echo -e "${GREEN}[OK]${NC}    $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $1"; }
fail()  { echo -e "${RED}[FAIL]${NC}  $1"; exit 1; }

# --- Preflight ---
info "Running preflight checks..."

command -v gh    >/dev/null 2>&1 || fail "GitHub CLI (gh) not found. Install from https://cli.github.com"
command -v git   >/dev/null 2>&1 || fail "git not found"
command -v node  >/dev/null 2>&1 || fail "Node.js not found"
command -v cargo >/dev/null 2>&1 || fail "Rust/Cargo not found"

# Check for uncommitted changes
if [ -n "$(git status --porcelain)" ]; then
    warn "You have uncommitted changes:"
    git status --short
    echo ""
    read -p "Continue anyway? (y/N) " -n 1 -r
    echo ""
    [[ $REPLY =~ ^[Yy]$ ]] || exit 1
fi

# --- Current version ---
CURRENT_VERSION=$(grep '^version' "$CARGO_TOML" | head -1 | sed 's/.*"\(.*\)".*/\1/')
info "Current version: v${CURRENT_VERSION}"

# --- Version bump menu ---
IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT_VERSION"

echo ""
echo -e "${CYAN}Select version bump:${NC}"
echo "  1) Patch  → v${MAJOR}.${MINOR}.$((PATCH + 1))"
echo "  2) Minor  → v${MAJOR}.$((MINOR + 1)).0"
echo "  3) Major  → v$((MAJOR + 1)).0.0"
echo "  4) Custom"
echo "  5) Skip (keep v${CURRENT_VERSION})"
echo ""
read -p "Choice [1-5]: " -n 1 -r CHOICE
echo ""

case $CHOICE in
    1) NEW_VERSION="${MAJOR}.${MINOR}.$((PATCH + 1))" ;;
    2) NEW_VERSION="${MAJOR}.$((MINOR + 1)).0" ;;
    3) NEW_VERSION="$((MAJOR + 1)).0.0" ;;
    4)
        read -p "Enter version (e.g. 1.2.3): " NEW_VERSION
        [[ "$NEW_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Invalid version format"
        ;;
    5) NEW_VERSION="$CURRENT_VERSION" ;;
    *) fail "Invalid choice" ;;
esac

info "Release version: v${NEW_VERSION}"

# --- Update version in all config files ---
if [ "$NEW_VERSION" != "$CURRENT_VERSION" ]; then
    info "Bumping version to ${NEW_VERSION}..."

    # Cargo.toml (first version = line only; portable across BSD/GNU)
    awk -v cur="version = \"${CURRENT_VERSION}\"" -v new="version = \"${NEW_VERSION}\"" \
        '!done && $0 == cur { $0 = new; done = 1 } { print }' "$CARGO_TOML" > "${CARGO_TOML}.tmp"
    mv "${CARGO_TOML}.tmp" "$CARGO_TOML"

    # tauri.conf.json
    sed -i.bak "s/\"version\": \"${CURRENT_VERSION}\"/\"version\": \"${NEW_VERSION}\"/" "$TAURI_CONF"
    rm -f "${TAURI_CONF}.bak"

    # package.json
    sed -i.bak "s/\"version\": \"${CURRENT_VERSION}\"/\"version\": \"${NEW_VERSION}\"/" "$PKG_JSON"
    rm -f "${PKG_JSON}.bak"

    ok "Version bumped in Cargo.toml, tauri.conf.json, package.json"
fi

# --- Build ---
info "Building release..."
bash build_windows.sh

# --- Check artifacts ---
MSI_FILE=$(find "${DIST_DIR}" -name "*.msi" 2>/dev/null | head -1)
NSIS_FILE=$(find "${DIST_DIR}" -name "*-setup.exe" 2>/dev/null | head -1)
EXE_FILE=$(find "${DIST_DIR}" -name "*.exe" ! -name "*-setup.exe" 2>/dev/null | head -1)
DMG_FILE=$(find "${DIST_DIR}" -name "*.dmg" 2>/dev/null | head -1)

if [ -z "$MSI_FILE" ] && [ -z "$NSIS_FILE" ] && [ -z "$EXE_FILE" ] && [ -z "$DMG_FILE" ]; then
    fail "No build artifacts found in ${DIST_DIR}/"
fi

echo ""
info "Build artifacts:"
[ -n "$MSI_FILE" ]  && echo "  MSI:  $MSI_FILE ($(du -h "$MSI_FILE" | cut -f1))"
[ -n "$NSIS_FILE" ] && echo "  NSIS: $NSIS_FILE ($(du -h "$NSIS_FILE" | cut -f1))"
[ -n "$EXE_FILE" ]  && echo "  EXE:  $EXE_FILE ($(du -h "$EXE_FILE" | cut -f1))"
[ -n "$DMG_FILE" ]  && echo "  DMG:  $DMG_FILE ($(du -h "$DMG_FILE" | cut -f1))"
echo ""

# --- Git commit, tag, push ---
TAG="v${NEW_VERSION}"

if [ "$NEW_VERSION" != "$CURRENT_VERSION" ]; then
    info "Committing version bump..."
    git add "$CARGO_TOML" "$TAURI_CONF" "$PKG_JSON"
    # Also update Cargo.lock if it changed
    [ -f "src-tauri/Cargo.lock" ] && git add "src-tauri/Cargo.lock"
    git commit -m "Bump version to ${NEW_VERSION}"
    ok "Committed"
fi

info "Creating tag ${TAG}..."
git tag -a "$TAG" -m "${APP_NAME} ${TAG} for Windows"
ok "Tagged"

info "Pushing to origin..."
git push origin HEAD
git push origin "$TAG"
ok "Pushed"

# --- Create GitHub Release ---
info "Creating GitHub release..."

RELEASE_ASSETS=""
[ -n "$MSI_FILE" ]  && RELEASE_ASSETS="${RELEASE_ASSETS} ${MSI_FILE}"
[ -n "$NSIS_FILE" ] && RELEASE_ASSETS="${RELEASE_ASSETS} ${NSIS_FILE}"
[ -n "$EXE_FILE" ]  && RELEASE_ASSETS="${RELEASE_ASSETS} ${EXE_FILE}"
[ -n "$DMG_FILE" ]  && RELEASE_ASSETS="${RELEASE_ASSETS} ${DMG_FILE}"

gh release create "$TAG" \
    --repo "$REPO" \
    --title "${APP_NAME} ${TAG} for Windows" \
    --generate-notes \
    $RELEASE_ASSETS

ok "GitHub release created"

echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  Released ${APP_NAME} ${TAG}${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "  https://github.com/${REPO}/releases/tag/${TAG}"
