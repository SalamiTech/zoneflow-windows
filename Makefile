# ============================================================================
# ZoneFlow for Windows — Makefile
# ============================================================================

.PHONY: help dev build release run check clean install

help: ## Show this help
	@echo ""
	@echo "ZoneFlow for Windows"
	@echo "===================="
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'
	@echo ""

dev: ## Start dev mode with hot reload
	npm run tauri dev

build: ## Build release binary + installers
	bash build_windows.sh

release: ## Build + tag + push + create GitHub release
	bash scripts/release.sh

run: ## Build and run release binary
	bash install.sh run

check: ## Run TypeScript + Rust type checks
	bash install.sh check

clean: ## Remove all build artifacts
	bash install.sh clean

setup: ## First-time setup: install deps + verify tools
	@echo "Installing npm dependencies..."
	npm install
	@echo ""
	@echo "Verifying Rust..."
	rustc --version
	cargo --version
	@echo ""
	@echo "Verifying TypeScript..."
	npx tsc --version
	@echo ""
	@echo "Running checks..."
	bash install.sh check
	@echo ""
	@echo "Ready! Run 'make dev' to start."

test: ## Run type checks (alias for check)
	bash install.sh check
