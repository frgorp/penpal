export PATH := $(HOME)/.local/bin:$(PATH)

.DEFAULT_GOAL := help

.PHONY: help env-init apk apk-debug apk-clean apk-eas apk-check check web-export clean-native

help: ## Show available Penpal targets
	@echo "Penpal — Available Make Targets"
	@echo ""
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "  make %-14s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo ""
	@echo "Tip: Run 'make env-init' to create a gitignored .env from .env.example,"
	@echo "     'make apk-check' to verify your local Android SDK / JDK & env setup,"
	@echo "     or 'make apk-eas' to build a sideloadable APK in the cloud via Expo EAS."

env-init: ## Create gitignored .env from .env.example (if missing)
	@if [ ! -f .env ]; then cp .env.example .env && echo "Created gitignored .env from .env.example"; else echo ".env already exists"; fi

apk: ## Build standalone sideloadable release APK (./penpal.apk)
	@bash scripts/build-apk.sh

apk-debug: ## Build debug APK (./penpal.apk; requires Metro)
	@bash scripts/build-apk.sh --debug

apk-clean: ## Clean-regenerate android/ via Expo CNG and build standalone release APK
	@bash scripts/build-apk.sh --clean

apk-eas: ## Build sideloadable APK in the cloud via Expo EAS (no local Android SDK)
	@bash scripts/build-apk.sh --eas

apk-check: ## Check Node, JDK, Android SDK, and app.json readiness
	@bash scripts/build-apk.sh --check

check: ## Run TypeScript typecheck and unit test suites
	@npm run typecheck && npm test

web-export: ## Export static web bundle to dist/
	@npx expo export -p web

clean-native: ## Remove generated Expo CNG folders (android/, ios/) and ./penpal.apk
	@rm -rf android ios penpal.apk
