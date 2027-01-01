export PATH := $(HOME)/.local/bin:$(PATH)

MCJ_REPO ?= https://github.com/frgorp/mcj.git
MCJ_REF  ?= main
MCJ_DIR  ?= $(CURDIR)/.mcj

.DEFAULT_GOAL := help

.PHONY: help env-init mcj apk apk-debug apk-clean apk-eas apk-check distribute distribute-apk distribute-build distribute-only distribute-check check web-export web-build web-deploy web-deploy-only web-check web-upload-key web-add-tester web-remove-tester web-list-testers web-sync-testers clean-native

SHELL_QUOTE = '$(subst ','\'',$(1))'

help: ## Show available Penpal targets
	@echo "Penpal — Available Make Targets"
	@echo ""
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "  make %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo ""
	@echo "Tip: Run 'make env-init' to create a gitignored .env from .env.example,"
	@echo "     'make apk' to bundle JS/Hermes and repack ./penpal.apk via mcj (zero Gradle on JS edits; optional ABI=arm64-v8a),"
	@echo "     'make apk-check' to verify your local Android SDK / mcj & env setup,"
	@echo "     or 'make apk-eas' to build a sideloadable APK in the cloud via Expo EAS."

env-init: ## Create gitignored .env from .env.example (if missing)
	@if [ ! -f .env ]; then cp .env.example .env && echo "Created gitignored .env from .env.example"; else echo ".env already exists"; fi

mcj: ## Checkout and build upstream mcj toolchain into .mcj/
	@if [ ! -x "$(MCJ_DIR)/build/mcj" ]; then \
		if [ ! -d "$(MCJ_DIR)/.git" ]; then \
			echo "==> Checking out upstream mcj ($(MCJ_REPO) @ $(MCJ_REF)) into $(MCJ_DIR)..."; \
			git clone --depth 1 --branch "$(MCJ_REF)" "$(MCJ_REPO)" "$(MCJ_DIR)"; \
		fi; \
		$(MAKE) -C "$(MCJ_DIR)" build; \
	fi

apk: ## Build standalone sideloadable release APK via Expo/Hermes + mcj repack (optional ABI=arm64-v8a)
	@MCJ_REPO=$(call SHELL_QUOTE,$(MCJ_REPO)) MCJ_REF=$(call SHELL_QUOTE,$(MCJ_REF)) MCJ_DIR=$(call SHELL_QUOTE,$(MCJ_DIR)) \
	 PENPAL_ABI=$(call SHELL_QUOTE,$(ABI)) bash scripts/build-apk.sh

apk-debug: ## Build debug APK (./penpal.apk; requires Metro)
	@MCJ_REPO=$(call SHELL_QUOTE,$(MCJ_REPO)) MCJ_REF=$(call SHELL_QUOTE,$(MCJ_REF)) MCJ_DIR=$(call SHELL_QUOTE,$(MCJ_DIR)) \
	 bash scripts/build-apk.sh --debug

apk-clean: ## Clean-regenerate native shell via Expo CNG + Gradle and build standalone release APK
	@MCJ_REPO=$(call SHELL_QUOTE,$(MCJ_REPO)) MCJ_REF=$(call SHELL_QUOTE,$(MCJ_REF)) MCJ_DIR=$(call SHELL_QUOTE,$(MCJ_DIR)) \
	 PENPAL_ABI=$(call SHELL_QUOTE,$(ABI)) bash scripts/build-apk.sh --clean

apk-eas: ## Build sideloadable APK in the cloud via Expo EAS (no local Android SDK)
	@bash scripts/build-apk.sh --eas

apk-check: ## Check Node, mcj, Android SDK, and app.json readiness
	@MCJ_REPO=$(call SHELL_QUOTE,$(MCJ_REPO)) MCJ_REF=$(call SHELL_QUOTE,$(MCJ_REF)) MCJ_DIR=$(call SHELL_QUOTE,$(MCJ_DIR)) \
	 bash scripts/build-apk.sh --check

distribute: ## Build & upload Android APK (App Distribution) and deploy Web/PWA (Firebase Hosting)
	@$(MAKE) distribute-apk
	@$(MAKE) web-deploy

distribute-apk: ## Bump version, build release APK, and upload via Firebase App Distribution
	@MCJ_REPO=$(call SHELL_QUOTE,$(MCJ_REPO)) MCJ_REF=$(call SHELL_QUOTE,$(MCJ_REF)) MCJ_DIR=$(call SHELL_QUOTE,$(MCJ_DIR)) \
	 PENPAL_ABI=$(call SHELL_QUOTE,$(ABI)) \
	 PENPAL_DIST_GROUPS=$(call SHELL_QUOTE,$(GROUPS)) \
	 PENPAL_DIST_TESTERS=$(call SHELL_QUOTE,$(TESTERS)) \
	 PENPAL_DIST_NOTES=$(call SHELL_QUOTE,$(NOTES)) \
	 PENPAL_DIST_APK=$(call SHELL_QUOTE,$(APK)) \
	 bash scripts/distribute-apk.sh --build

distribute-build: distribute ## Alias for 'make distribute' (APK + Web deploy)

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

web-build: ## Export zero-key Web/PWA bundle to dist/ with secret leak check
	@$(if $(PROJECT),PENPAL_FIREBASE_PROJECT=$(call SHELL_QUOTE,$(PROJECT))) bash scripts/deploy-web.sh --build-only

web-deploy: ## Build zero-key Web/PWA bundle and deploy Hosting & firestore.rules to Firebase
	@$(if $(PROJECT),PENPAL_FIREBASE_PROJECT=$(call SHELL_QUOTE,$(PROJECT))) bash scripts/deploy-web.sh

web-deploy-only: ## Deploy existing dist/ & firestore.rules to Firebase without rebuilding
	@$(if $(PROJECT),PENPAL_FIREBASE_PROJECT=$(call SHELL_QUOTE,$(PROJECT))) bash scripts/deploy-web.sh --deploy-only

web-check: ## Check Node, Firebase config, CLI, and firebase.json readiness for Web deploy
	@$(if $(PROJECT),PENPAL_FIREBASE_PROJECT=$(call SHELL_QUOTE,$(PROJECT))) bash scripts/deploy-web.sh --check

web-upload-key: ## Upload EXPO_PUBLIC_GEMINI_API_KEY from .env to Firestore config/sharedKey
	@node scripts/web-admin.mjs upload-key $(if $(PROJECT),--project $(call SHELL_QUOTE,$(PROJECT)))

web-add-tester: ## Add trusted tester email(s) to Firestore allowedTesters (EMAIL=a@b.com or TESTERS=a@b.com,c@d.com)
	@node scripts/web-admin.mjs add-tester $(if $(PROJECT),--project $(call SHELL_QUOTE,$(PROJECT))) $(if $(EMAIL),$(call SHELL_QUOTE,$(EMAIL))) $(if $(TESTERS),--testers $(call SHELL_QUOTE,$(TESTERS)))

web-remove-tester: ## Remove tester email(s) from Firestore allowedTesters (EMAIL=a@b.com)
	@node scripts/web-admin.mjs remove-tester $(if $(PROJECT),--project $(call SHELL_QUOTE,$(PROJECT))) $(if $(EMAIL),$(call SHELL_QUOTE,$(EMAIL))) $(if $(TESTERS),--testers $(call SHELL_QUOTE,$(TESTERS)))

web-list-testers: ## List Firestore allowedTesters and check config/sharedKey status
	@node scripts/web-admin.mjs list-testers $(if $(PROJECT),--project $(call SHELL_QUOTE,$(PROJECT)))

web-sync-testers: ## Sync testers from .env / Firebase App Distribution groups into Firestore allowedTesters (GROUPS=... TESTERS=...)
	@node scripts/web-admin.mjs sync-testers $(if $(PROJECT),--project $(call SHELL_QUOTE,$(PROJECT))) $(if $(GROUPS),--groups $(call SHELL_QUOTE,$(GROUPS))) $(if $(TESTERS),--testers $(call SHELL_QUOTE,$(TESTERS))) $(if $(ALL_APP_TESTERS),--all-app-testers)

clean-native: ## Remove generated Expo CNG folders (android/, ios/), cached APK shell, and ./penpal.apk
	@rm -rf android ios .mcj-apk-cache penpal.apk
