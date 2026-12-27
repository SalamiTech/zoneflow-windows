# ZoneFlow for Windows. Run `make` to list targets.

.PHONY: help setup dev check build build-cross clean

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

setup: ## Install npm dependencies
	npm ci

dev: ## Run the app with hot reload
	npm run tauri dev

check: ## Type-check, run sync merge checks, and cargo check
	npx tsc --noEmit
	npm run check:sync
	cargo check --manifest-path src-tauri/Cargo.toml

build: ## Build the NSIS installer (run on Windows)
	npx tauri build --bundles nsis

# Cross-compile from macOS/Linux. Needs: brew install nsis llvm lld; cargo install --locked cargo-xwin;
# rustup target add x86_64-pc-windows-msvc. Downloads Microsoft's CRT/SDK (you accept its license).
build-cross: ## Cross-compile the Windows installer from macOS/Linux
	PATH="$$(brew --prefix llvm)/bin:$$(brew --prefix lld)/bin:$$PATH" XWIN_ARCH=x86_64 \
	npx tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis

clean: ## Remove build output
	rm -rf dist
	cargo clean --manifest-path src-tauri/Cargo.toml
