#!/usr/bin/env bash
set -euo pipefail

# Penpal Firebase App Distribution uploader
# Uploads a locally built Android APK (./penpal.apk) to Firebase App Distribution
# for private, non-indexed distribution to invited testers or tester groups.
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

APK_PATH=""
APP_ID_ARG=""
GROUPS_ARG=""
TESTERS_ARG=""
NOTES_ARG=""
NOTES_FILE_ARG=""
BUILD_FIRST=false
CHECK_ONLY=false
DRY_RUN=false

usage() {
  cat <<'EOF'
Usage: scripts/distribute-apk.sh [options]

Uploads a built Android APK to Firebase App Distribution for private testing.
Reads your gitignored .env automatically (reusing EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID).

Options:
  --apk <path>          Path to APK file (default: ./penpal.apk)
  --app <app-id>        Firebase Android App ID (default: FIREBASE_APP_DISTRIBUTION_APP_ID
                        or EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID from .env)
  --groups <aliases>    Comma-separated Firebase tester group aliases (e.g. "friends,family")
  --testers <emails>    Comma-separated tester email addresses
  --notes <text>        Release notes string (default: auto-generated from app version & git HEAD)
  --notes-file <path>   Path to a release notes text file
  --build               Build ./penpal.apk via scripts/build-apk.sh before uploading
  --check               Verify App ID, APK, and Firebase CLI readiness without uploading
  --dry-run             Show what would be uploaded without actually uploading
  -h, --help            Show this help message

Make shortcuts:
  make distribute
  make distribute GROUPS=friends NOTES="Updated portraits"
  make distribute-build GROUPS=friends
  make distribute-check
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apk)
      [[ $# -ge 2 ]] || { echo "Error: --apk requires a path." >&2; exit 2; }
      APK_PATH="$2"
      shift 2
      ;;
    --app)
      [[ $# -ge 2 ]] || { echo "Error: --app requires a Firebase App ID." >&2; exit 2; }
      APP_ID_ARG="$2"
      shift 2
      ;;
    --groups)
      [[ $# -ge 2 ]] || { echo "Error: --groups requires comma-separated group aliases." >&2; exit 2; }
      GROUPS_ARG="$2"
      shift 2
      ;;
    --testers)
      [[ $# -ge 2 ]] || { echo "Error: --testers requires comma-separated email addresses." >&2; exit 2; }
      TESTERS_ARG="$2"
      shift 2
      ;;
    --notes)
      [[ $# -ge 2 ]] || { echo "Error: --notes requires release notes text." >&2; exit 2; }
      NOTES_ARG="$2"
      shift 2
      ;;
    --notes-file)
      [[ $# -ge 2 ]] || { echo "Error: --notes-file requires a file path." >&2; exit 2; }
      NOTES_FILE_ARG="$2"
      shift 2
      ;;
    --build)
      BUILD_FIRST=true
      shift
      ;;
    --check)
      CHECK_ONLY=true
      shift
      ;;
    --dry-run)
      DRY_RUN=true
      shift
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
# Gitignored .env loader (only reads distribution & Firebase App ID keys;
# never echoes raw .env values)
# ---------------------------------------------------------------------------

trim_whitespace() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

DOTENV_DIST_APP_ID=""
DOTENV_DIST_GROUPS=""
DOTENV_DIST_TESTERS=""
DOTENV_DIST_NOTES=""
DOTENV_ANDROID_APP_ID=""
DOTENV_SHARED_APP_ID=""
DOTENV_PROJECT_ID=""

load_dotenv_distribution_vars() {
  local file_path="$ROOT_DIR/.env"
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
      FIREBASE_APP_DISTRIBUTION_APP_ID|FIREBASE_APP_DISTRIBUTION_GROUPS|FIREBASE_APP_DISTRIBUTION_TESTERS|FIREBASE_APP_DISTRIBUTION_NOTES|EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID|EXPO_PUBLIC_FIREBASE_APP_ID|EXPO_PUBLIC_FIREBASE_PROJECT_ID)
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
      FIREBASE_APP_DISTRIBUTION_APP_ID)     DOTENV_DIST_APP_ID="$val" ;;
      FIREBASE_APP_DISTRIBUTION_GROUPS)     DOTENV_DIST_GROUPS="$val" ;;
      FIREBASE_APP_DISTRIBUTION_TESTERS)    DOTENV_DIST_TESTERS="$val" ;;
      FIREBASE_APP_DISTRIBUTION_NOTES)      DOTENV_DIST_NOTES="$val" ;;
      EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID)  DOTENV_ANDROID_APP_ID="$val" ;;
      EXPO_PUBLIC_FIREBASE_APP_ID)          DOTENV_SHARED_APP_ID="$val" ;;
      EXPO_PUBLIC_FIREBASE_PROJECT_ID)      DOTENV_PROJECT_ID="$val" ;;
    esac
  done < "$file_path"
}

load_dotenv_distribution_vars

# ---------------------------------------------------------------------------
# Resolve effective configuration (CLI flag > Make/shell env > .env > default)
# ---------------------------------------------------------------------------

RESOLVED_APK="${APK_PATH:-${PENPAL_DIST_APK:-$ROOT_DIR/penpal.apk}}"

RESOLVED_APP_ID=""
APP_ID_SOURCE=""
if [[ -n "$APP_ID_ARG" ]]; then
  RESOLVED_APP_ID="$APP_ID_ARG"
  APP_ID_SOURCE="--app flag"
elif [[ -n "${FIREBASE_APP_DISTRIBUTION_APP_ID:-}" ]]; then
  RESOLVED_APP_ID="$FIREBASE_APP_DISTRIBUTION_APP_ID"
  APP_ID_SOURCE="shell env (FIREBASE_APP_DISTRIBUTION_APP_ID)"
elif [[ -n "$DOTENV_DIST_APP_ID" ]]; then
  RESOLVED_APP_ID="$DOTENV_DIST_APP_ID"
  APP_ID_SOURCE=".env (FIREBASE_APP_DISTRIBUTION_APP_ID)"
elif [[ -n "${EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID:-}" ]]; then
  RESOLVED_APP_ID="$EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID"
  APP_ID_SOURCE="shell env (EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID)"
elif [[ -n "$DOTENV_ANDROID_APP_ID" ]]; then
  RESOLVED_APP_ID="$DOTENV_ANDROID_APP_ID"
  APP_ID_SOURCE=".env (EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID)"
elif [[ -n "${EXPO_PUBLIC_FIREBASE_APP_ID:-}" && "${EXPO_PUBLIC_FIREBASE_APP_ID}" == *:android:* ]]; then
  RESOLVED_APP_ID="$EXPO_PUBLIC_FIREBASE_APP_ID"
  APP_ID_SOURCE="shell env (EXPO_PUBLIC_FIREBASE_APP_ID)"
elif [[ -n "$DOTENV_SHARED_APP_ID" && "$DOTENV_SHARED_APP_ID" == *:android:* ]]; then
  RESOLVED_APP_ID="$DOTENV_SHARED_APP_ID"
  APP_ID_SOURCE=".env (EXPO_PUBLIC_FIREBASE_APP_ID)"
fi

RESOLVED_GROUPS="${GROUPS_ARG:-${PENPAL_DIST_GROUPS:-${FIREBASE_APP_DISTRIBUTION_GROUPS:-$DOTENV_DIST_GROUPS}}}"
RESOLVED_TESTERS="${TESTERS_ARG:-${PENPAL_DIST_TESTERS:-${FIREBASE_APP_DISTRIBUTION_TESTERS:-$DOTENV_DIST_TESTERS}}}"

APK_VERSION_NAME=""
APK_VERSION_CODE=""

detect_apk_version() {
  local apk_file="$1"
  APK_VERSION_NAME=""
  APK_VERSION_CODE=""

  if [[ -f "$apk_file" ]]; then
    local aapt2_bin=""
    if command -v aapt2 >/dev/null 2>&1; then
      aapt2_bin="$(command -v aapt2)"
    else
      local sdk_root="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
      if [[ -d "$sdk_root/build-tools" ]]; then
        aapt2_bin="$(find "$sdk_root/build-tools" -maxdepth 2 -name aapt2 -type f 2>/dev/null | sort -V | tail -n 1 || true)"
      fi
    fi

    if [[ -n "$aapt2_bin" && -x "$aapt2_bin" ]]; then
      local badging
      badging="$("$aapt2_bin" dump badging "$apk_file" 2>/dev/null | head -n 1 || true)"
      if [[ "$badging" =~ versionCode=\'([0-9]+)\' ]]; then
        APK_VERSION_CODE="${BASH_REMATCH[1]}"
      fi
      if [[ "$badging" =~ versionName=\'([^\']+)\' ]]; then
        APK_VERSION_NAME="${BASH_REMATCH[1]}"
      fi
    fi
  fi

  if [[ -z "$APK_VERSION_NAME" && -f "$ROOT_DIR/android/app/build.gradle" ]]; then
    APK_VERSION_NAME="$(awk -F'"' '/^[[:space:]]*versionName[[:space:]]+"/ {print $2; exit}' "$ROOT_DIR/android/app/build.gradle" 2>/dev/null || true)"
  fi
  if [[ -z "$APK_VERSION_CODE" && -f "$ROOT_DIR/android/app/build.gradle" ]]; then
    APK_VERSION_CODE="$(awk '/^[[:space:]]*versionCode[[:space:]]+[0-9]+/ {print $2; exit}' "$ROOT_DIR/android/app/build.gradle" 2>/dev/null || true)"
  fi
  if [[ -z "$APK_VERSION_NAME" ]] && command -v node >/dev/null 2>&1 && [[ -f "$ROOT_DIR/app.json" ]]; then
    APK_VERSION_NAME="$(node -e "try { const c = require('./app.json'); console.log(c.expo?.version || '1.0.0'); } catch { console.log('1.0.0'); }" 2>/dev/null || echo "1.0.0")"
  fi
}

resolve_release_notes() {
  RESOLVED_NOTES=""
  if [[ -n "$NOTES_FILE_ARG" ]]; then
    if [[ ! -f "$NOTES_FILE_ARG" ]]; then
      echo "Error: Release notes file not found: $NOTES_FILE_ARG" >&2
      exit 1
    fi
    return 0
  elif [[ -n "$NOTES_ARG" ]]; then
    RESOLVED_NOTES="$NOTES_ARG"
    return 0
  elif [[ -n "${PENPAL_DIST_NOTES:-}" ]]; then
    RESOLVED_NOTES="$PENPAL_DIST_NOTES"
    return 0
  elif [[ -n "${FIREBASE_APP_DISTRIBUTION_NOTES:-}" ]]; then
    RESOLVED_NOTES="$FIREBASE_APP_DISTRIBUTION_NOTES"
    return 0
  elif [[ -n "$DOTENV_DIST_NOTES" ]]; then
    RESOLVED_NOTES="$DOTENV_DIST_NOTES"
    return 0
  fi

  local ver_label="${APK_VERSION_NAME:-1.0.0}"
  local git_sha git_subject
  git_sha="$(git -C "$ROOT_DIR" rev-parse --short HEAD 2>/dev/null || true)"
  git_subject="$(git -C "$ROOT_DIR" log -1 --pretty=%s 2>/dev/null || true)"
  if [[ -n "$git_sha" && -n "$git_subject" ]]; then
    RESOLVED_NOTES="Penpal v${ver_label} (${git_sha}): ${git_subject}"
  else
    RESOLVED_NOTES="Penpal v${ver_label} ($(date -u '+%Y-%m-%d %H:%M UTC'))"
  fi
}

detect_apk_version "$RESOLVED_APK"
resolve_release_notes

# ---------------------------------------------------------------------------
# Detect Firebase CLI (prefer installed `firebase`, fallback to `npx`)
# ---------------------------------------------------------------------------

FIREBASE_CMD=()
FIREBASE_CLI_LABEL=""
if command -v firebase >/dev/null 2>&1; then
  FIREBASE_CMD=(firebase)
  FIREBASE_CLI_LABEL="firebase ($(firebase --version 2>/dev/null || echo 'installed'))"
elif command -v npx >/dev/null 2>&1; then
  FIREBASE_CMD=(npx --yes firebase-tools)
  FIREBASE_CLI_LABEL="npx firebase-tools (on-demand; install globally with 'npm install -g firebase-tools' for faster uploads)"
else
  FIREBASE_CLI_LABEL=""
fi

count_csv_items() {
  local raw="$1"
  [[ -z "$raw" ]] && { echo "0"; return; }
  local count=0 item
  IFS=',' read -r -a _items <<< "$raw"
  for item in "${_items[@]}"; do
    item="$(trim_whitespace "$item")"
    [[ -n "$item" ]] && count=$((count + 1))
  done
  echo "$count"
}

GROUP_COUNT="$(count_csv_items "$RESOLVED_GROUPS")"
TESTER_COUNT="$(count_csv_items "$RESOLVED_TESTERS")"

# ---------------------------------------------------------------------------
# --check mode
# ---------------------------------------------------------------------------

if $CHECK_ONLY; then
  echo "==> Checking Firebase App Distribution readiness for Penpal"
  ok=true

  if [[ -n "$RESOLVED_APP_ID" ]]; then
    if [[ "$RESOLVED_APP_ID" == *:android:* ]]; then
      echo "[OK]      Android App ID: configured (source: $APP_ID_SOURCE)"
    else
      echo "[WARN]    Android App ID: set (source: $APP_ID_SOURCE), but does not look like an Android App ID (*:android:*)"
    fi
  else
    echo "[MISSING] Android App ID: set EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID (or FIREBASE_APP_DISTRIBUTION_APP_ID) in .env"
    ok=false
  fi

  if [[ -f "$RESOLVED_APK" ]]; then
    apk_size="$(du -h "$RESOLVED_APK" | awk '{print $1}')"
    if [[ -n "$APK_VERSION_NAME" && -n "$APK_VERSION_CODE" ]]; then
      echo "[OK]      APK file:       $RESOLVED_APK ($apk_size, v${APK_VERSION_NAME} / versionCode ${APK_VERSION_CODE})"
    else
      echo "[OK]      APK file:       $RESOLVED_APK ($apk_size)"
    fi
  else
    echo "[INFO]    APK file:       not built yet ($RESOLVED_APK) — run 'make apk' or 'make distribute-build'"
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
    echo "[INFO]    Auth:           not logged in yet — run 'npx firebase-tools login' (or 'firebase login') once before uploading"
  fi

  if (( GROUP_COUNT > 0 || TESTER_COUNT > 0 )); then
    echo "[OK]      Audience:       ${GROUP_COUNT} group(s), ${TESTER_COUNT} individual tester(s)"
  else
    echo "[INFO]    Audience:       no default groups/testers set (uploads will appear in Firebase Console where you can invite testers, or pass GROUPS=... / TESTERS=...)"
  fi

  if [[ -n "$NOTES_FILE_ARG" ]]; then
    echo "[OK]      Release notes:  from file ($NOTES_FILE_ARG)"
  else
    echo "[OK]      Release notes:  $RESOLVED_NOTES"
  fi

  echo ""
  if $ok; then
    echo "Ready! Run 'make distribute' (or 'make distribute-build') to upload privately to Firebase App Distribution."
    exit 0
  else
    echo "Fix the [MISSING] item(s) above, then re-run 'make distribute-check'."
    exit 1
  fi
fi

# ---------------------------------------------------------------------------
# Validate prerequisites before building/uploading
# ---------------------------------------------------------------------------

if [[ -z "$RESOLVED_APP_ID" ]]; then
  echo "Error: Firebase Android App ID is not configured." >&2
  echo "Set EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID (or FIREBASE_APP_DISTRIBUTION_APP_ID) in your gitignored .env," >&2
  echo "or pass --app <1:...:android:...>. Run 'make distribute-check' for details." >&2
  exit 1
fi

if [[ "$RESOLVED_APP_ID" != *:android:* ]]; then
  echo "Warning: Firebase App ID does not contain ':android:'. Ensure it is your Android app ID from Firebase Console." >&2
fi

if [[ ${#FIREBASE_CMD[@]} -eq 0 ]]; then
  echo "Error: Neither 'firebase' nor 'npx' is available on PATH." >&2
  echo "Install Node.js / firebase-tools (npm install -g firebase-tools) and try again." >&2
  exit 1
fi

# Optionally build APK first (which automatically bumps versionCode & versionName)
if $BUILD_FIRST; then
  echo "==> Building release APK before distributing..."
  bash "$SCRIPT_DIR/build-apk.sh" -o "$RESOLVED_APK"
  detect_apk_version "$RESOLVED_APK"
  resolve_release_notes
fi

if [[ ! -f "$RESOLVED_APK" ]]; then
  echo "Error: APK not found at '$RESOLVED_APK'." >&2
  echo "Build it first with 'make apk', or run 'make distribute-build' to build and upload in one step." >&2
  exit 1
fi

APK_SIZE="$(du -h "$RESOLVED_APK" | awk '{print $1}')"

# Assemble Firebase CLI arguments
UPLOAD_ARGS=(
  appdistribution:distribute
  "$RESOLVED_APK"
  --app "$RESOLVED_APP_ID"
)

if [[ -n "$NOTES_FILE_ARG" ]]; then
  UPLOAD_ARGS+=(--release-notes-file "$NOTES_FILE_ARG")
else
  UPLOAD_ARGS+=(--release-notes "$RESOLVED_NOTES")
fi

if [[ -n "$RESOLVED_GROUPS" ]]; then
  UPLOAD_ARGS+=(--groups "$RESOLVED_GROUPS")
fi

if [[ -n "$RESOLVED_TESTERS" ]]; then
  UPLOAD_ARGS+=(--testers "$RESOLVED_TESTERS")
fi

echo "==> Distributing Penpal APK via Firebase App Distribution"
if [[ -n "$APK_VERSION_NAME" && -n "$APK_VERSION_CODE" ]]; then
  echo "    APK:           $RESOLVED_APK ($APK_SIZE, v${APK_VERSION_NAME} / versionCode ${APK_VERSION_CODE})"
else
  echo "    APK:           $RESOLVED_APK ($APK_SIZE)"
fi
echo "    App ID:        configured (source: $APP_ID_SOURCE)"
echo "    CLI:           $FIREBASE_CLI_LABEL"
if (( GROUP_COUNT > 0 || TESTER_COUNT > 0 )); then
  echo "    Audience:      ${GROUP_COUNT} group(s), ${TESTER_COUNT} individual tester(s)"
else
  echo "    Audience:      console-only (no testers/groups specified; add testers in Firebase Console or pass GROUPS=...)"
fi
if [[ -n "$NOTES_FILE_ARG" ]]; then
  echo "    Release notes: from file ($NOTES_FILE_ARG)"
else
  echo "    Release notes: $RESOLVED_NOTES"
fi
echo ""

if $DRY_RUN; then
  echo "[DRY RUN] Would invoke: ${FIREBASE_CMD[*]} appdistribution:distribute \"$RESOLVED_APK\" --app <redacted> ..."
  exit 0
fi

# Run upload and print helpful guidance if not authenticated / App Distribution not enabled yet
set +e
"${FIREBASE_CMD[@]}" "${UPLOAD_ARGS[@]}"
status=$?
set -e

if (( status != 0 )); then
  echo "" >&2
  echo "Firebase App Distribution upload failed (exit code $status)." >&2
  echo "Common one-time setup steps:" >&2
  echo "  1. Log in to Firebase CLI:  npx firebase-tools login   (or: firebase login)" >&2
  echo "  2. Enable App Distribution: Firebase Console -> Release & Monitor -> App Distribution -> Get started" >&2
  if (( GROUP_COUNT > 0 )); then
    echo "  3. Verify your tester group alias(es) exist under App Distribution -> Testers & Groups." >&2
  fi
  exit "$status"
fi

echo ""
echo "=================================================================="
echo "Penpal APK uploaded privately to Firebase App Distribution!"
if [[ -n "${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-$DOTENV_PROJECT_ID}" ]]; then
  echo "Manage releases & testers in Firebase Console:"
  echo "  https://console.firebase.google.com/project/${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-$DOTENV_PROJECT_ID}/appdistribution"
fi
echo "=================================================================="
