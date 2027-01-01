#!/usr/bin/env bash
set -euo pipefail

# Penpal Web/PWA builder & Firebase Hosting + Firestore Rules deployer
# Exports a clean, zero-key static bundle to ./dist (guaranteeing that no local
# EXPO_PUBLIC_GEMINI_API_KEY is ever baked into dist/) and deploys Hosting +
# firestore.rules to Firebase.
#
# Never prints raw secret values from .env.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

# Prepend ~/.local/bin if present (where user-local node/npm/npx/firebase may live)
if [[ -d "$HOME/.local/bin" ]]; then
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) export PATH="$HOME/.local/bin:$PATH" ;;
  esac
fi

MODE="build-and-deploy"
PROJECT_ARG=""
DIST_DIR="$ROOT_DIR/dist"

usage() {
  cat <<'EOF'
Usage: scripts/deploy-web.sh [options]

Builds a zero-key Penpal Web/PWA bundle to ./dist (with a strict post-build
secret leak scan) and deploys Firebase Hosting + firestore.rules.

Options:
  --check                 Check Node, Firebase config, CLI, and firebase.json readiness
  --build-only            Export zero-key Web/PWA bundle to ./dist and run leak scan only
  --deploy-only           Deploy existing ./dist + firestore.rules without rebuilding
  --project <project-id>  Firebase project ID override (default: PENPAL_FIREBASE_PROJECT,
                          EXPO_PUBLIC_FIREBASE_PROJECT_ID, or .firebaserc)
  -h, --help              Show this help message

Make shortcuts:
  make web-check
  make web-build
  make web-deploy
  make web-deploy-only
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --check)
      MODE="check"
      shift
      ;;
    --build-only)
      MODE="build-only"
      shift
      ;;
    --deploy-only)
      MODE="deploy-only"
      shift
      ;;
    --project)
      [[ $# -ge 2 ]] || { echo "Error: --project requires a Firebase project ID." >&2; exit 2; }
      PROJECT_ARG="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Error: Unknown option '$1'" >&2
      echo "" >&2
      usage >&2
      exit 2
      ;;
  esac
done

# ---------------------------------------------------------------------------
# Gitignored .env loader (parses only required keys; never echoes raw values)
# ---------------------------------------------------------------------------

trim_whitespace() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

DOTENV_PENPAL_PROJECT=""
DOTENV_FIREBASE_PROJECT_ID=""
DOTENV_HAS_FIREBASE_SHARED_API_KEY=false
DOTENV_HAS_FIREBASE_WEB_API_KEY=false
DOTENV_HAS_FIREBASE_SHARED_APP_ID=false
DOTENV_HAS_FIREBASE_WEB_APP_ID=false
GEMINI_KEYS_FOR_LEAK_SCAN=()

record_gemini_key_for_scan() {
  local candidate="$1"
  [[ -z "$candidate" ]] && return 0
  local existing
  for existing in "${GEMINI_KEYS_FOR_LEAK_SCAN[@]}"; do
    [[ "$existing" == "$candidate" ]] && return 0
  done
  GEMINI_KEYS_FOR_LEAK_SCAN+=("$candidate")
}

# Capture any shell-exported Gemini key strictly for leak scanning (never echoed).
if [[ -n "${EXPO_PUBLIC_GEMINI_API_KEY:-}" ]]; then
  record_gemini_key_for_scan "$EXPO_PUBLIC_GEMINI_API_KEY"
fi

load_dotenv_file() {
  local file_path="$1"
  [[ -f "$file_path" ]] || return 0

  local dq_re='^"([^"]*)"[[:space:]]*(#.*)?$'
  local sq_re="^'([^']*)'[[:space:]]*(#.*)?$"
  local comment_re='^([^#]*[^[:space:]])[[:space:]]+#.*$'

  local line raw_key key val
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    line="$(trim_whitespace "$line")"
    [[ -z "$line" || "$line" == \#* ]] && continue

    if [[ "$line" == export[[:space:]]* ]]; then
      line="${line#export}"
      line="$(trim_whitespace "$line")"
    fi

    [[ "$line" == *=* ]] || continue
    raw_key="${line%%=*}"
    val="${line#*=}"

    key="$(trim_whitespace "$raw_key")"
    case "$key" in
      PENPAL_FIREBASE_PROJECT|EXPO_PUBLIC_FIREBASE_PROJECT_ID|EXPO_PUBLIC_FIREBASE_API_KEY|EXPO_PUBLIC_FIREBASE_WEB_API_KEY|EXPO_PUBLIC_FIREBASE_APP_ID|EXPO_PUBLIC_FIREBASE_WEB_APP_ID|EXPO_PUBLIC_GEMINI_API_KEY)
        ;;
      *)
        continue
        ;;
    esac

    val="$(trim_whitespace "$val")"
    if [[ "$val" =~ $dq_re ]]; then
      val="${BASH_REMATCH[1]}"
    elif [[ "$val" =~ $sq_re ]]; then
      val="${BASH_REMATCH[1]}"
    elif [[ "$val" == \"*\" && ${#val} -ge 2 ]]; then
      val="${val:1:${#val}-2}"
    elif [[ "$val" == \'*\' && ${#val} -ge 2 ]]; then
      val="${val:1:${#val}-2}"
    else
      if [[ "$val" == \#* ]]; then
        val=""
      elif [[ "$val" =~ $comment_re ]]; then
        val="${BASH_REMATCH[1]}"
      fi
      val="$(trim_whitespace "$val")"
    fi

    [[ -z "$val" ]] && continue
    case "$key" in
      PENPAL_FIREBASE_PROJECT)
        DOTENV_PENPAL_PROJECT="$val"
        ;;
      EXPO_PUBLIC_FIREBASE_PROJECT_ID)
        DOTENV_FIREBASE_PROJECT_ID="$val"
        ;;
      EXPO_PUBLIC_FIREBASE_API_KEY)
        DOTENV_HAS_FIREBASE_SHARED_API_KEY=true
        ;;
      EXPO_PUBLIC_FIREBASE_WEB_API_KEY)
        DOTENV_HAS_FIREBASE_WEB_API_KEY=true
        ;;
      EXPO_PUBLIC_FIREBASE_APP_ID)
        DOTENV_HAS_FIREBASE_SHARED_APP_ID=true
        ;;
      EXPO_PUBLIC_FIREBASE_WEB_APP_ID)
        DOTENV_HAS_FIREBASE_WEB_APP_ID=true
        ;;
      EXPO_PUBLIC_GEMINI_API_KEY)
        record_gemini_key_for_scan "$val"
        ;;
    esac
  done < "$file_path"
}

# Read standard Expo dotenv precedence files (lowest -> highest)
load_dotenv_file "$ROOT_DIR/.env"
load_dotenv_file "$ROOT_DIR/.env.production"
load_dotenv_file "$ROOT_DIR/.env.local"
load_dotenv_file "$ROOT_DIR/.env.production.local"

# ---------------------------------------------------------------------------
# Resolve Firebase project ID (--project > PENPAL_FIREBASE_PROJECT >
# EXPO_PUBLIC_FIREBASE_PROJECT_ID > .firebaserc)
# ---------------------------------------------------------------------------

read_firebaserc_project() {
  local rc_path="$ROOT_DIR/.firebaserc"
  [[ -f "$rc_path" ]] || return 0
  command -v node >/dev/null 2>&1 || return 0
  node -e "
    try {
      const fs = require('fs');
      const data = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
      const def = data && data.projects && typeof data.projects.default === 'string'
        ? data.projects.default.trim()
        : '';
      if (def) process.stdout.write(def);
    } catch {}
  " "$rc_path" 2>/dev/null || true
}

FIREBASERC_PROJECT="$(read_firebaserc_project)"

RESOLVED_PROJECT_ID=""
PROJECT_ID_SOURCE=""
if [[ -n "$PROJECT_ARG" ]]; then
  RESOLVED_PROJECT_ID="$PROJECT_ARG"
  PROJECT_ID_SOURCE="--project flag"
elif [[ -n "${PENPAL_FIREBASE_PROJECT:-}" ]]; then
  RESOLVED_PROJECT_ID="$PENPAL_FIREBASE_PROJECT"
  PROJECT_ID_SOURCE="shell env (PENPAL_FIREBASE_PROJECT)"
elif [[ -n "$DOTENV_PENPAL_PROJECT" ]]; then
  RESOLVED_PROJECT_ID="$DOTENV_PENPAL_PROJECT"
  PROJECT_ID_SOURCE=".env (PENPAL_FIREBASE_PROJECT)"
elif [[ -n "${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-}" ]]; then
  RESOLVED_PROJECT_ID="$EXPO_PUBLIC_FIREBASE_PROJECT_ID"
  PROJECT_ID_SOURCE="shell env (EXPO_PUBLIC_FIREBASE_PROJECT_ID)"
elif [[ -n "$DOTENV_FIREBASE_PROJECT_ID" ]]; then
  RESOLVED_PROJECT_ID="$DOTENV_FIREBASE_PROJECT_ID"
  PROJECT_ID_SOURCE=".env (EXPO_PUBLIC_FIREBASE_PROJECT_ID)"
elif [[ -n "$FIREBASERC_PROJECT" ]]; then
  RESOLVED_PROJECT_ID="$FIREBASERC_PROJECT"
  PROJECT_ID_SOURCE=".firebaserc (projects.default)"
fi

# Resolve effective Expo-inlined Firebase Web config (shell env overrides .env,
# including explicit empty exports such as VAR="").
effective_has_var() {
  local env_is_set="$1"
  local env_val="$2"
  local dotenv_has="$3"
  if [[ "$env_is_set" == "1" ]]; then
    [[ -n "$(trim_whitespace "$env_val")" ]]
    return $?
  fi
  [[ "$dotenv_has" == "true" ]]
}

HAS_FIREBASE_WEB_API_KEY=false
if effective_has_var "${EXPO_PUBLIC_FIREBASE_WEB_API_KEY+1}" "${EXPO_PUBLIC_FIREBASE_WEB_API_KEY:-}" "$DOTENV_HAS_FIREBASE_WEB_API_KEY" || \
   effective_has_var "${EXPO_PUBLIC_FIREBASE_API_KEY+1}" "${EXPO_PUBLIC_FIREBASE_API_KEY:-}" "$DOTENV_HAS_FIREBASE_SHARED_API_KEY"; then
  HAS_FIREBASE_WEB_API_KEY=true
fi

DOTENV_HAS_FIREBASE_PROJECT_ID=false
if [[ -n "$DOTENV_FIREBASE_PROJECT_ID" ]]; then
  DOTENV_HAS_FIREBASE_PROJECT_ID=true
fi

HAS_FIREBASE_WEB_PROJECT_ID=false
if effective_has_var "${EXPO_PUBLIC_FIREBASE_PROJECT_ID+1}" "${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-}" "$DOTENV_HAS_FIREBASE_PROJECT_ID"; then
  HAS_FIREBASE_WEB_PROJECT_ID=true
fi

HAS_FIREBASE_WEB_APP_ID=false
if effective_has_var "${EXPO_PUBLIC_FIREBASE_WEB_APP_ID+1}" "${EXPO_PUBLIC_FIREBASE_WEB_APP_ID:-}" "$DOTENV_HAS_FIREBASE_WEB_APP_ID" || \
   effective_has_var "${EXPO_PUBLIC_FIREBASE_APP_ID+1}" "${EXPO_PUBLIC_FIREBASE_APP_ID:-}" "$DOTENV_HAS_FIREBASE_SHARED_APP_ID"; then
  HAS_FIREBASE_WEB_APP_ID=true
fi

print_firebase_web_auth_status() {
  local context="$1" # "check" or "build"
  if $HAS_FIREBASE_WEB_API_KEY && $HAS_FIREBASE_WEB_PROJECT_ID; then
    if $HAS_FIREBASE_WEB_APP_ID; then
      echo "[OK]      Firebase Web:   configured (API key + project ID + optional App ID present — Google Sign-In & WebAuthGate enabled)"
    else
      echo "[OK]      Firebase Web:   configured (API key + project ID present; App ID optional for Web Auth & Firestore — Google Sign-In & WebAuthGate enabled)"
    fi
    return 0
  fi

  local missing_parts=()
  if ! $HAS_FIREBASE_WEB_API_KEY; then
    missing_parts+=("EXPO_PUBLIC_FIREBASE_API_KEY (or EXPO_PUBLIC_FIREBASE_WEB_API_KEY)")
  fi
  if ! $HAS_FIREBASE_WEB_PROJECT_ID; then
    missing_parts+=("EXPO_PUBLIC_FIREBASE_PROJECT_ID")
  fi

  local missing_desc=""
  if (( ${#missing_parts[@]} == 2 )); then
    missing_desc="${missing_parts[0]} and ${missing_parts[1]}"
  else
    missing_desc="${missing_parts[0]}"
  fi

  if [[ "$context" == "build" ]]; then
    echo ""
    echo "[WARN]    Firebase Web:   MISSING ${missing_desc}!"
    echo "[WARN]    Google Sign-In & WebAuthGate will be HIDDEN in this ./dist bundle!"
    echo "[WARN]    Set EXPO_PUBLIC_FIREBASE_API_KEY (or EXPO_PUBLIC_FIREBASE_WEB_API_KEY) and EXPO_PUBLIC_FIREBASE_PROJECT_ID in .env (App ID is optional for Web Auth & Firestore)."
    echo ""
  else
    echo "[WARN]    Firebase Web:   missing ${missing_desc} — Google Sign-In & WebAuthGate will be hidden in Web builds (App ID is optional for Web Auth & Firestore)"
  fi
}

# ---------------------------------------------------------------------------
# Detect Node & Firebase CLI (prefer installed `firebase`, fallback to `npx`)
# ---------------------------------------------------------------------------

NODE_VERSION=""
if command -v node >/dev/null 2>&1; then
  NODE_VERSION="$(node -v 2>/dev/null || echo 'installed')"
fi

FIREBASE_CMD=()
FIREBASE_CLI_LABEL=""
if command -v firebase >/dev/null 2>&1; then
  FIREBASE_CMD=(firebase)
  FIREBASE_CLI_LABEL="firebase ($(firebase --version 2>/dev/null || echo 'installed'))"
elif command -v npx >/dev/null 2>&1; then
  FIREBASE_CMD=(npx --yes firebase-tools)
  FIREBASE_CLI_LABEL="npx firebase-tools (on-demand; install globally with 'npm install -g firebase-tools' for faster deploys)"
fi

validate_firebase_json() {
  [[ -f "$ROOT_DIR/firebase.json" ]] || return 1
  if command -v node >/dev/null 2>&1; then
    node -e "
      const fs = require('fs');
      const cfg = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
      if (!cfg.hosting || cfg.hosting.public !== 'dist') process.exit(1);
      if (!cfg.firestore || !cfg.firestore.rules) process.exit(1);
    " "$ROOT_DIR/firebase.json" >/dev/null 2>&1
    return $?
  fi
  return 0
}

# ---------------------------------------------------------------------------
# Leak scanner: aborts if any local EXPO_PUBLIC_GEMINI_API_KEY leaked into dist/
# ---------------------------------------------------------------------------

scan_dist_for_gemini_key_leak() {
  if [[ ! -d "$DIST_DIR" ]]; then
    echo "Error: Build output directory not found at '$DIST_DIR'." >&2
    exit 1
  fi

  if (( ${#GEMINI_KEYS_FOR_LEAK_SCAN[@]} == 0 )); then
    echo "[OK]      Leak scan:      no local EXPO_PUBLIC_GEMINI_API_KEY set; dist/ verified clean."
    return 0
  fi

  local key_candidate
  for key_candidate in "${GEMINI_KEYS_FOR_LEAK_SCAN[@]}"; do
    [[ -z "$key_candidate" ]] && continue
    if grep -rF --quiet -- "$key_candidate" "$DIST_DIR"; then
      echo "" >&2
      echo "SECURITY ABORT: Local EXPO_PUBLIC_GEMINI_API_KEY was detected inside ./dist/!" >&2
      echo "Refusing to continue or deploy a bundle containing a baked Gemini API key." >&2
      echo "Remove ./dist and ensure EXPO_PUBLIC_GEMINI_API_KEY is cleared during web export." >&2
      exit 1
    fi
  done

  echo "[OK]      Leak scan:      verified local Gemini API key does NOT appear anywhere in dist/."
}

# ---------------------------------------------------------------------------
# --check mode
# ---------------------------------------------------------------------------

if [[ "$MODE" == "check" ]]; then
  echo "==> Checking Firebase Web/PWA deploy readiness for Penpal"
  ok=true

  if [[ -n "$NODE_VERSION" ]] && command -v npx >/dev/null 2>&1; then
    echo "[OK]      Node.js / npx:  $NODE_VERSION"
  else
    echo "[MISSING] Node.js / npx:  node and npx must be available on PATH"
    ok=false
  fi

  if validate_firebase_json; then
    echo "[OK]      firebase.json:  valid (hosting.public='dist', firestore.rules configured)"
  else
    echo "[MISSING] firebase.json:  missing or invalid (expected hosting.public='dist' and firestore.rules)"
    ok=false
  fi

  if [[ -f "$ROOT_DIR/firestore.rules" ]]; then
    echo "[OK]      Firestore rules: firestore.rules present"
  else
    echo "[MISSING] Firestore rules: firestore.rules not found"
    ok=false
  fi

  if [[ -n "$RESOLVED_PROJECT_ID" ]]; then
    echo "[OK]      Firebase project: configured (source: $PROJECT_ID_SOURCE)"
  else
    echo "[MISSING] Firebase project: set EXPO_PUBLIC_FIREBASE_PROJECT_ID (or PENPAL_FIREBASE_PROJECT) in .env, or configure .firebaserc"
    ok=false
  fi

  print_firebase_web_auth_status "check"

  if (( ${#GEMINI_KEYS_FOR_LEAK_SCAN[@]} > 0 )); then
    echo "[OK]      Zero-key guard:  local Gemini key detected — will be stripped during export & leak-scanned in dist/"
  else
    echo "[OK]      Zero-key guard:  no local Gemini key set"
  fi

  if [[ -f "$DIST_DIR/index.html" ]]; then
    dist_size="$(du -sh "$DIST_DIR" | awk '{print $1}')"
    echo "[OK]      Web bundle:     dist/index.html present ($dist_size total)"
  else
    echo "[INFO]    Web bundle:     not built yet (dist/index.html missing) — run 'make web-build' or 'make web-deploy'"
  fi

  if [[ -n "$FIREBASE_CLI_LABEL" ]]; then
    echo "[OK]      Firebase CLI:   $FIREBASE_CLI_LABEL"
  else
    echo "[MISSING] Firebase CLI:   neither 'firebase' nor 'npx' found on PATH"
    ok=false
  fi

  if [[ -n "${GOOGLE_APPLICATION_CREDENTIALS:-}" ]]; then
    echo "[OK]      Auth:           GOOGLE_APPLICATION_CREDENTIALS set"
  elif [[ -n "${FIREBASE_TOKEN:-}" ]]; then
    echo "[OK]      Auth:           FIREBASE_TOKEN set"
  elif [[ -f "$HOME/.config/configstore/firebase-tools.json" ]]; then
    echo "[OK]      Auth:           local Firebase CLI login detected (~/.config/configstore/firebase-tools.json)"
  else
    echo "[INFO]    Auth:           not logged in yet — run 'npx firebase-tools login' (or 'firebase login') once before deploying"
  fi

  echo ""
  if $ok; then
    echo "Ready! Run 'make web-build' to export locally or 'make web-deploy' to publish Hosting & Firestore rules."
    exit 0
  else
    echo "Fix the [MISSING] item(s) above, then re-run 'make web-check'."
    exit 1
  fi
fi

# ---------------------------------------------------------------------------
# Build phase (default and --build-only)
# ---------------------------------------------------------------------------

if [[ "$MODE" == "build-and-deploy" || "$MODE" == "build-only" ]]; then
  if ! command -v npx >/dev/null 2>&1; then
    echo "Error: 'npx' is not available on PATH. Install Node.js and try again." >&2
    exit 1
  fi

  echo "==> Exporting zero-key Penpal Web/PWA bundle to ./dist ..."
  rm -rf "$DIST_DIR"
  EXPO_PUBLIC_GEMINI_API_KEY="" npx expo export -p web

  if [[ ! -f "$DIST_DIR/index.html" ]]; then
    echo "Error: Web export finished without producing '$DIST_DIR/index.html'." >&2
    exit 1
  fi

  # Guarantee cache-busted Ionicons font is always shipped in dist/fonts/ionicons-v2.ttf
  IONICONS_DIST_FONT="$DIST_DIR/fonts/ionicons-v2.ttf"
  IONICONS_PUBLIC_FONT="$ROOT_DIR/public/fonts/ionicons-v2.ttf"
  IONICONS_NODE_FONT="$ROOT_DIR/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf"
  if [[ ! -s "$IONICONS_DIST_FONT" ]]; then
    mkdir -p "$DIST_DIR/fonts"
    if [[ -s "$IONICONS_PUBLIC_FONT" ]]; then
      cp "$IONICONS_PUBLIC_FONT" "$IONICONS_DIST_FONT"
    elif [[ -s "$IONICONS_NODE_FONT" ]]; then
      cp "$IONICONS_NODE_FONT" "$IONICONS_DIST_FONT"
    else
      echo "Error: Could not locate Ionicons.ttf to populate '$IONICONS_DIST_FONT'." >&2
      exit 1
    fi
  fi
  echo "[OK]      Icon font:      dist/fonts/ionicons-v2.ttf verified."

  # Guarantee PWA manifest, service worker, and install icons exist in dist/
  for pwa_asset in sw.js manifest.json icon-192.png icon-512.png; do
    if [[ ! -s "$DIST_DIR/$pwa_asset" ]]; then
      if [[ -s "$ROOT_DIR/public/$pwa_asset" ]]; then
        cp "$ROOT_DIR/public/$pwa_asset" "$DIST_DIR/$pwa_asset"
      else
        echo "Error: Required PWA asset missing: '$DIST_DIR/$pwa_asset'." >&2
        exit 1
      fi
    fi
  done
  echo "[OK]      PWA assets:     dist/{sw.js,manifest.json,icon-192.png,icon-512.png} verified."

  scan_dist_for_gemini_key_leak
  print_firebase_web_auth_status "build"

  dist_size="$(du -sh "$DIST_DIR" | awk '{print $1}')"
  echo "[OK]      Web bundle ready at ./dist ($dist_size)."

  if [[ "$MODE" == "build-only" ]]; then
    echo ""
    echo "Done! Run 'make web-deploy-only' to deploy ./dist and firestore.rules to Firebase."
    exit 0
  fi
fi

# ---------------------------------------------------------------------------
# Deploy phase (default and --deploy-only)
# ---------------------------------------------------------------------------

if ! validate_firebase_json; then
  echo "Error: firebase.json is missing or invalid (expected hosting.public='dist' and firestore.rules)." >&2
  exit 1
fi

if [[ ! -f "$ROOT_DIR/firestore.rules" ]]; then
  echo "Error: firestore.rules not found at '$ROOT_DIR/firestore.rules'." >&2
  exit 1
fi

if [[ ! -f "$DIST_DIR/index.html" ]]; then
  echo "Error: Web bundle not found at '$DIST_DIR/index.html'." >&2
  echo "Build it first with 'make web-build', or run 'make web-deploy' to build and deploy in one step." >&2
  exit 1
fi

# Re-verify dist/ is clean even on --deploy-only so an accidental `make web-export` never ships a key.
if [[ "$MODE" == "deploy-only" ]]; then
  scan_dist_for_gemini_key_leak
fi

if [[ -z "$RESOLVED_PROJECT_ID" ]]; then
  echo "Error: Firebase project ID is not configured." >&2
  echo "Set EXPO_PUBLIC_FIREBASE_PROJECT_ID (or PENPAL_FIREBASE_PROJECT) in your gitignored .env," >&2
  echo "add a .firebaserc default project, or pass --project <project-id>." >&2
  echo "Run 'make web-check' for full diagnostics." >&2
  exit 1
fi

if [[ ${#FIREBASE_CMD[@]} -eq 0 ]]; then
  echo "Error: Neither 'firebase' nor 'npx' is available on PATH." >&2
  echo "Install Node.js / firebase-tools (npm install -g firebase-tools) and try again." >&2
  exit 1
fi

echo ""
echo "==> Deploying Penpal Web/PWA Hosting & Firestore rules to Firebase"
echo "    Project:  configured (source: $PROJECT_ID_SOURCE)"
echo "    Bundle:   $DIST_DIR"
echo "    Rules:    $ROOT_DIR/firestore.rules"
echo "    CLI:      $FIREBASE_CLI_LABEL"
echo ""

set +e
"${FIREBASE_CMD[@]}" deploy --only hosting,firestore:rules --project "$RESOLVED_PROJECT_ID"
status=$?
set -e

if (( status != 0 )); then
  echo "" >&2
  echo "Firebase Web/PWA deploy failed (exit code $status)." >&2
  echo "Common one-time setup steps:" >&2
  echo "  1. Log in to Firebase CLI:  npx firebase-tools login   (or: firebase login)" >&2
  echo "  2. Enable Firebase Hosting & Cloud Firestore for your project in Firebase Console." >&2
  exit "$status"
fi

echo ""
echo "=================================================================="
echo "Penpal Web/PWA deployed to Firebase Hosting!"
echo "Live URL: https://${RESOLVED_PROJECT_ID}.web.app"
echo ""
echo "Next steps (shared Gemini key & Web tester allowlist):"
echo "  1. Upload shared key from .env  : make web-upload-key"
echo "  2. Add a trusted tester email   : make web-add-tester EMAIL=you@gmail.com"
echo "     (or sync from .env / groups) : make web-sync-testers"
echo "  3. Verify Firestore status      : make web-list-testers"
echo "  4. Auth -> Settings -> Authorized domains: confirm '${RESOLVED_PROJECT_ID}.web.app' is listed"
echo "=================================================================="
