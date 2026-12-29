export PATH := $(HOME)/.local/bin:$(PATH)

.DEFAULT_GOAL := help

.PHONY: help env-init apk apk-debug apk-clean apk-eas apk-check distribute distribute-build distribute-only distribute-check check web-export clean-native

SHELL_QUOTE = '$(subst ','\'',$(1))'

help: ## Show available Penpal targets
	@echo "Penpal — Available Make Targets"
	@echo ""
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "  make %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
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

distribute: ## Bump version, build release APK, and upload via Firebase App Distribution
	@PENPAL_DIST_GROUPS=$(call SHELL_QUOTE,$(GROUPS)) \
	 PENPAL_DIST_TESTERS=$(call SHELL_QUOTE,$(TESTERS)) \
	 PENPAL_DIST_NOTES=$(call SHELL_QUOTE,$(NOTES)) \
	 PENPAL_DIST_APK=$(call SHELL_QUOTE,$(APK)) \
	 bash scripts/distribute-apk.sh --build

distribute-build: distribute ## Alias for 'make distribute' (build + upload)

distribute-only: ## Upload existing ./penpal.apk without rebuilding
	@PENPAL_DIST_GROUPS=$(call SHELL_QUOTE,$(GROUPS)) \
	 PENPAL_DIST_TESTERS=$(call SHELL_QUOTE,$(TESTERS)) \
	 PENPAL_DIST_NOTES=$(call SHELL_QUOTE,$(NOTES)) \
	 PENPAL_DIST_APK=$(call SHELL_QUOTE,$(APK)) \
	 bash scripts/distribute-apk.sh

distribute-check: ## Check Firebase App Distribution readiness (App ID, CLI, APK)
	@PENPAL_DIST_APK=$(call SHELL_QUOTE,$(APK)) bash scripts/distribute-apk.sh --check

check: ## Run TypeScript typecheck and unit test suites
	@npm run typecheck && npm test

web-export: ## Export static web bundle to dist/
	@npx expo export -p web

clean-native: ## Remove generated Expo CNG folders (android/, ios/) and ./penpal.apk
	@rm -rf android ios penpal.apk
