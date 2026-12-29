#!/usr/bin/env bash
set -euo pipefail

# Penpal Android APK builder
# Builds a standalone, sideloadable Android APK via Expo CNG + Gradle,
# or delegates to Expo EAS Cloud Build (--eas) when no local Android SDK is installed.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

# Prepend ~/.local/bin if present (where user-local node/npm/npx may live)
if [[ -d "$HOME/.local/bin" ]]; then
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) export PATH="$HOME/.local/bin:$PATH" ;;
  esac
fi

BUILD_VARIANT="release"
CLEAN_PREBUILD=false
USE_EAS=false
CHECK_ONLY=false
OUTPUT_APK="$ROOT_DIR/penpal.apk"

usage() {
  cat <<'EOF'
Usage: scripts/build-apk.sh [options]

Options:
  (default)       Build standalone sideloadable release APK (./penpal.apk)
  --debug         Build debug APK (./penpal.apk; connects to Metro)
  --clean         Force clean Expo CNG prebuild (npx expo prebuild --platform android --clean)
  --eas           Build sideloadable APK in the cloud via Expo EAS (no local Android SDK needed)
  --check         Verify Node, JDK, Android SDK, and app.json readiness without compiling
  -o, --output    Override output APK path (default: ./penpal.apk)
  -h, --help      Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --debug)
      BUILD_VARIANT="debug"
      shift
      ;;
    --clean)
      CLEAN_PREBUILD=true
      shift
      ;;
    --eas)
      USE_EAS=true
      shift
      ;;
    --check)
      CHECK_ONLY=true
      shift
      ;;
    -o|--output)
      if [[ $# -lt 2 ]]; then
        echo "Error: $1 requires a file path argument." >&2
        exit 2
      fi
      OUTPUT_APK="$2"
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
# Gitignored .env loader (never echoes secret values)
# Precedence (highest to lowest):
#   1. Already-exported non-empty shell environment variables
#   2. .env (single unified local config file)
# ---------------------------------------------------------------------------

SHELL_SET_EXPO_VARS=""
GEMINI_KEY_SOURCE=""
FIREBASE_PROJECT_SOURCE=""

trim_whitespace() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

is_shell_set_expo_var() {
  local key="$1"
  case " $SHELL_SET_EXPO_VARS " in
    *" $key "*) return 0 ;;
    *) return 1 ;;
  esac
}

apply_expo_public_var() {
  local key="$1"
  local val="$2"
  local source_label="$3"

  [[ -z "$val" ]] && return 0
  if is_shell_set_expo_var "$key"; then
    return 0
  fi

  export "$key=$val"
  if [[ "$key" == "EXPO_PUBLIC_GEMINI_API_KEY" ]]; then
    GEMINI_KEY_SOURCE="$source_label"
  elif [[ "$key" == "EXPO_PUBLIC_FIREBASE_PROJECT_ID" ]]; then
    FIREBASE_PROJECT_SOURCE="$source_label"
  fi
}

load_dotenv_file() {
  local file_path="$1"
  local source_label="$2"
  [[ -f "$file_path" ]] || return 0

  local key_re='^EXPO_PUBLIC_[A-Za-z0-9_]+$'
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
    [[ "$key" =~ $key_re ]] || continue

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

    apply_expo_public_var "$key" "$val" "$source_label"
  done < "$file_path"
}

load_local_env_file() {
  SHELL_SET_EXPO_VARS=""
  GEMINI_KEY_SOURCE=""
  FIREBASE_PROJECT_SOURCE=""

  local existing_vars var_name
  existing_vars="$(compgen -e EXPO_PUBLIC_ 2>/dev/null || true)"
  while IFS= read -r var_name; do
    [[ -z "$var_name" ]] && continue
    if [[ -n "${!var_name:-}" ]]; then
      SHELL_SET_EXPO_VARS="${SHELL_SET_EXPO_VARS}${var_name} "
      if [[ "$var_name" == "EXPO_PUBLIC_GEMINI_API_KEY" ]]; then
        GEMINI_KEY_SOURCE="shell env"
      elif [[ "$var_name" == "EXPO_PUBLIC_FIREBASE_PROJECT_ID" ]]; then
        FIREBASE_PROJECT_SOURCE="shell env"
      fi
    fi
  done <<< "$existing_vars"

  load_dotenv_file "$ROOT_DIR/.env" ".env"
}

print_env_config_status() {
  local mode="${1:-check}"
  local prefix=""
  if [[ "$mode" == "build" ]]; then
    prefix="    "
  fi

  if [[ -n "${EXPO_PUBLIC_GEMINI_API_KEY:-}" ]]; then
    echo "${prefix}[OK]      Gemini key:   configured (source: ${GEMINI_KEY_SOURCE:-env})"
  else
    echo "${prefix}[INFO]    Gemini key:   not set in .env (can still be entered in Settings; run 'make env-init')"
  fi

  if [[ -n "${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-}" ]]; then
    local resolved_android_api_key="${EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY:-${EXPO_PUBLIC_FIREBASE_API_KEY:-}}"
    local resolved_android_app_id="${EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID:-${EXPO_PUBLIC_FIREBASE_APP_ID:-}}"
    if [[ -n "$resolved_android_api_key" && -n "$resolved_android_app_id" ]]; then
      echo "${prefix}[OK]      Firebase:     configured (project ID set, source: ${FIREBASE_PROJECT_SOURCE:-env})"
    else
      echo "${prefix}[WARN]    Firebase:     project ID set (source: ${FIREBASE_PROJECT_SOURCE:-env}), but EXPO_PUBLIC_FIREBASE[_ANDROID]_API_KEY or EXPO_PUBLIC_FIREBASE[_ANDROID]_APP_ID is missing"
    fi
  else
    echo "${prefix}[INFO]    Firebase:     not set in .env (optional — cloud sync stays disabled)"
  fi
}

# ---------------------------------------------------------------------------
# Environment detection helpers
# ---------------------------------------------------------------------------

parse_java_major() {
  local java_bin="$1"
  local ver_str major
  ver_str="$("$java_bin" -version 2>&1 | awk -F'"' '/version "/ {print $2; exit}' || true)"
  if [[ -z "$ver_str" ]]; then
    echo "0"
    return
  fi
  if [[ "$ver_str" == 1.* ]]; then
    major="$(echo "$ver_str" | cut -d. -f2)"
  else
    major="$(echo "$ver_str" | cut -d. -f1)"
  fi
  echo "${major:-0}"
}

parse_java_version_string() {
  local java_bin="$1"
  "$java_bin" -version 2>&1 | awk -F'"' '/version "/ {print $2; exit}' || true
}

resolve_java_home_from_bin() {
  local java_bin="$1"
  local real_bin
  if command -v readlink >/dev/null 2>&1; then
    real_bin="$(readlink -f "$java_bin" 2>/dev/null || echo "$java_bin")"
  else
    real_bin="$java_bin"
  fi
  dirname "$(dirname "$real_bin")"
}

is_valid_jdk_home() {
  local dir="$1"
  [[ -x "$dir/bin/java" && -x "$dir/bin/javac" && -x "$dir/bin/jlink" ]]
}

detect_java() {
  local candidate major
  JAVA_DETECTED_HOME=""
  JAVA_DETECTED_VERSION=""
  JAVA_DETECTED_MAJOR=0

  # 1. Respect existing JAVA_HOME if it is a complete JDK (java + javac + jlink)
  if [[ -n "${JAVA_HOME:-}" ]] && is_valid_jdk_home "$JAVA_HOME"; then
    JAVA_DETECTED_HOME="$JAVA_HOME"
    JAVA_DETECTED_VERSION="$(parse_java_version_string "$JAVA_HOME/bin/java")"
    JAVA_DETECTED_MAJOR="$(parse_java_major "$JAVA_HOME/bin/java")"
    return 0
  fi

  # 2. Gather candidate JDK homes (prefer JDK 17/21 LTS, then 22-25, then any 17+)
  local candidates=()
  local path_java_home=""

  if command -v javac >/dev/null 2>&1; then
    path_java_home="$(resolve_java_home_from_bin "$(command -v javac)")"
    candidates+=("$path_java_home")
  fi

  if command -v java >/dev/null 2>&1; then
    path_java_home="$(resolve_java_home_from_bin "$(command -v java)")"
    candidates+=("$path_java_home")
  fi

  if [[ -x "/usr/libexec/java_home" ]]; then
    for req in 17 21 ""; do
      if [[ -n "$req" ]]; then
        candidate="$(/usr/libexec/java_home -v "$req" 2>/dev/null || true)"
      else
        candidate="$(/usr/libexec/java_home 2>/dev/null || true)"
      fi
      [[ -n "$candidate" ]] && candidates+=("$candidate")
    done
  fi

  # Android Studio bundled JBR (typically JDK 17/21)
  candidates+=(
    "/opt/android-studio/jbr"
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home"
  )

  # Standard Linux JVM locations
  for pattern in \
    /usr/lib/jvm/java-17-* \
    /usr/lib/jvm/temurin-17-* \
    /usr/lib/jvm/java-21-* \
    /usr/lib/jvm/temurin-21-* \
    /usr/lib/jvm/default-java \
    /usr/lib/jvm/java-* \
    /usr/local/buildtools/java/jdk; do
    if [[ -d "$pattern" ]]; then
      candidates+=("$pattern")
    fi
  done

  # Pick best candidate by compatibility tier:
  #   tier 1: JDK 17-21 (LTS sweet spot for Android Gradle Plugin)
  #   tier 2: JDK 22-25 (supported by Gradle 9)
  #   tier 3: JDK 26+   (accepted with warning)
  local chosen_home="" chosen_ver="" chosen_major=0 chosen_tier=99
  local best_old_home="" best_old_ver="" best_old_major=0
  local tier
  for candidate in ${candidates[@]+"${candidates[@]}"}; do
    is_valid_jdk_home "$candidate" || continue
    major="$(parse_java_major "$candidate/bin/java")"
    if (( major >= 17 )); then
      if (( major <= 21 )); then
        tier=1
      elif (( major <= 25 )); then
        tier=2
      else
        tier=3
      fi
      if (( tier < chosen_tier )); then
        chosen_home="$candidate"
        chosen_ver="$(parse_java_version_string "$candidate/bin/java")"
        chosen_major="$major"
        chosen_tier="$tier"
        if (( chosen_tier == 1 )); then
          break
        fi
      fi
    elif (( major > best_old_major )); then
      best_old_home="$candidate"
      best_old_ver="$(parse_java_version_string "$candidate/bin/java")"
      best_old_major="$major"
    fi
  done

  if [[ -n "$chosen_home" ]]; then
    export JAVA_HOME="$chosen_home"
    JAVA_DETECTED_HOME="$chosen_home"
    JAVA_DETECTED_VERSION="$chosen_ver"
    JAVA_DETECTED_MAJOR="$chosen_major"
    return 0
  fi

  if [[ -n "$best_old_home" ]]; then
    JAVA_DETECTED_HOME="$best_old_home"
    JAVA_DETECTED_VERSION="$best_old_ver"
    JAVA_DETECTED_MAJOR="$best_old_major"
  fi
  return 1
}

detect_android_sdk() {
  ANDROID_DETECTED_SDK=""
  local candidates=()
  [[ -n "${ANDROID_HOME:-}" ]] && candidates+=("$ANDROID_HOME")
  [[ -n "${ANDROID_SDK_ROOT:-}" ]] && candidates+=("$ANDROID_SDK_ROOT")
  candidates+=(
    "$HOME/Android/Sdk"
    "$HOME/Library/Android/sdk"
    "/usr/lib/android-sdk"
    "/opt/android-sdk"
    "/opt/android/sdk"
  )

  local dir
  for dir in ${candidates[@]+"${candidates[@]}"}; do
    if [[ -d "$dir" ]]; then
      ANDROID_DETECTED_SDK="$dir"
      export ANDROID_HOME="$dir"
      export ANDROID_SDK_ROOT="$dir"
      if [[ -d "$dir/platform-tools" ]]; then
        export PATH="$dir/platform-tools:$PATH"
      fi
      if [[ -d "$dir/cmdline-tools/latest/bin" ]]; then
        export PATH="$dir/cmdline-tools/latest/bin:$PATH"
      fi
      return 0
    fi
  done

  return 1
}

print_missing_android_sdk_help() {
  cat >&2 <<'EOF'

Android SDK was not found on this machine.
Checked: $ANDROID_HOME, $ANDROID_SDK_ROOT, ~/Android/Sdk, ~/Library/Android/sdk,
         /usr/lib/android-sdk, /opt/android-sdk

You have two options to build a sideloadable Penpal APK:

  Option 1 — Cloud build via Expo EAS (no local Android SDK required):
    make apk-eas
    (or: npx eas-cli@latest build --platform android --profile apk)

  Option 2 — Install the Android SDK locally, then re-run `make apk`:
    1. Install Android Studio OR Android command-line tools:
       https://developer.android.com/studio#command-line-tools-only
    2. Install platform tools & build tools (example with sdkmanager):
       mkdir -p "$HOME/Android/Sdk"
       export ANDROID_HOME="$HOME/Android/Sdk"
       sdkmanager --sdk_root="$ANDROID_HOME" \
         "platform-tools" "platforms;android-37" "build-tools;37.0.0"
       yes | sdkmanager --sdk_root="$ANDROID_HOME" --licenses
    3. Export ANDROID_HOME in your shell profile (~/.bashrc or ~/.zshrc):
       export ANDROID_HOME="$HOME/Android/Sdk"
       export PATH="$ANDROID_HOME/platform-tools:$PATH"
    4. Run:
       make apk-check && make apk
EOF
}

read_app_json_field() {
  local expr="$1"
  node -e "
    const fs = require('fs');
    const cfg = JSON.parse(fs.readFileSync('app.json', 'utf8'));
    const val = ($expr);
    if (val !== undefined && val !== null) process.stdout.write(String(val));
  " 2>/dev/null || true
}

human_size() {
  local file="$1"
  if command -v du >/dev/null 2>&1; then
    du -h "$file" | awk '{print $1}'
  else
    ls -lh "$file" | awk '{print $5}'
  fi
}

write_local_properties() {
  local props_file="$ROOT_DIR/android/local.properties"
  local escaped_sdk="${ANDROID_HOME//\\/\\\\}"
  escaped_sdk="${escaped_sdk//:/\\:}"
  if [[ -f "$props_file" ]]; then
    local tmp_file="${props_file}.tmp"
    grep -v '^sdk\.dir=' "$props_file" > "$tmp_file" || true
    printf 'sdk.dir=%s\n' "$escaped_sdk" >> "$tmp_file"
    mv "$tmp_file" "$props_file"
  else
    printf 'sdk.dir=%s\n' "$escaped_sdk" > "$props_file"
  fi
}

# ---------------------------------------------------------------------------
# EAS Cloud Build mode
# ---------------------------------------------------------------------------

if [[ "$USE_EAS" == true ]]; then
  if ! command -v npx >/dev/null 2>&1; then
    echo "Error: npx not found. Install Node.js (v20+) or add it to PATH." >&2
    exit 1
  fi
  load_local_env_file
  echo "Starting Expo EAS cloud APK build (profile: apk)..."
  print_env_config_status "build"
  echo "Tip: Log in first with 'npx eas-cli@latest login' if prompted."
  echo "Tip: Gitignored .env files are not uploaded to EAS automatically."
  echo "     Sync your .env values to EAS cloud builds with:"
  echo "       npx eas-cli@latest env:push --path .env"
  exec npx eas-cli@latest build --platform android --profile apk
fi

# ---------------------------------------------------------------------------
# Preflight check mode (--check)
# ---------------------------------------------------------------------------

if [[ "$CHECK_ONLY" == true ]]; then
  load_local_env_file
  echo "Penpal Android APK Preflight Check"
  echo "=================================="

  local_ready=true

  # Node & npm/npx
  if command -v node >/dev/null 2>&1 && command -v npx >/dev/null 2>&1; then
    NODE_VER="$(node -v)"
    echo "[OK]      Node.js:      $NODE_VER ($(command -v node))"
  else
    echo "[MISSING] Node.js/npx:  not found in PATH (checked \$HOME/.local/bin)"
    local_ready=false
  fi

  # Dependencies installed
  if [[ -d "$ROOT_DIR/node_modules" ]]; then
    echo "[OK]      Dependencies: node_modules present"
  else
    echo "[MISSING] Dependencies: node_modules not found (run: npm install)"
    local_ready=false
  fi

  # app.json & eas.json
  if [[ -f "$ROOT_DIR/app.json" ]] && command -v node >/dev/null 2>&1; then
    APP_NAME="$(read_app_json_field 'cfg.expo?.name')"
    APP_VER="$(read_app_json_field 'cfg.expo?.version')"
    ANDROID_PKG="$(read_app_json_field 'cfg.expo?.android?.package')"
    IOS_BUNDLE="$(read_app_json_field 'cfg.expo?.ios?.bundleIdentifier')"
    if [[ -n "$ANDROID_PKG" ]]; then
      echo "[OK]      app.json:     ${APP_NAME:-Penpal} v${APP_VER:-?} (android.package=$ANDROID_PKG, ios.bundleIdentifier=${IOS_BUNDLE:-unset})"
    else
      echo "[MISSING] app.json:     expo.android.package is not set"
      local_ready=false
    fi
  else
    echo "[MISSING] app.json:     not readable"
    local_ready=false
  fi

  if [[ -f "$ROOT_DIR/eas.json" ]]; then
    echo "[OK]      eas.json:     present (cloud build ready via: make apk-eas)"
  else
    echo "[WARN]    eas.json:     not found"
  fi

  # Local env / secrets status (redacted — never prints raw key values)
  print_env_config_status "check"

  # JDK
  if detect_java; then
    echo "[OK]      JDK:          $JAVA_DETECTED_VERSION ($JAVA_DETECTED_HOME)"
    if (( JAVA_DETECTED_MAJOR > 25 )); then
      echo "[WARN]    JDK version:  Detected JDK $JAVA_DETECTED_MAJOR; Gradle 9 / Android Gradle Plugin supports up to JDK 25 (JDK 17 or 21 recommended)."
    elif (( JAVA_DETECTED_MAJOR > 21 )); then
      echo "[INFO]    JDK version:  Detected JDK $JAVA_DETECTED_MAJOR (JDK 17 or 21 is recommended if Gradle reports compatibility issues)."
    fi
  else
    if [[ -n "$JAVA_DETECTED_VERSION" ]]; then
      echo "[MISSING] JDK:          found Java $JAVA_DETECTED_VERSION ($JAVA_DETECTED_HOME), but JDK 17+ is required"
    else
      echo "[MISSING] JDK:          Java 17+ not found (set JAVA_HOME or install OpenJDK 17/21)"
    fi
    local_ready=false
  fi

  # Android SDK
  if detect_android_sdk; then
    echo "[OK]      Android SDK:  $ANDROID_DETECTED_SDK"
    if [[ ! -d "$ANDROID_DETECTED_SDK/platforms" && ! -d "$ANDROID_DETECTED_SDK/build-tools" ]]; then
      echo "[WARN]    Android SDK:  SDK folder exists but platforms/build-tools not yet installed (Gradle may download or require sdkmanager)"
    fi
  else
    echo "[MISSING] Android SDK:  not found (ANDROID_HOME / ANDROID_SDK_ROOT unset and no standard SDK path exists)"
    local_ready=false
  fi

  # Optional adb
  if command -v adb >/dev/null 2>&1; then
    echo "[OK]      adb:          $(command -v adb)"
  else
    echo "[INFO]    adb:          not found (optional — needed only for 'adb install -r penpal.apk')"
  fi

  echo ""
  if [[ "$local_ready" == true ]]; then
    echo "Result: READY for local APK builds! Run 'make apk' to build ./penpal.apk."
    exit 0
  else
    echo "Result: NOT READY for local Gradle APK builds on this machine."
    if [[ -z "${ANDROID_DETECTED_SDK:-}" ]]; then
      print_missing_android_sdk_help
    fi
    exit 1
  fi
fi

# ---------------------------------------------------------------------------
# Local standalone APK build (Expo CNG + Gradle)
# ---------------------------------------------------------------------------

if ! command -v node >/dev/null 2>&1 || ! command -v npx >/dev/null 2>&1; then
  echo "Error: node/npx not found in PATH. Install Node.js 20+ or add \$HOME/.local/bin to PATH." >&2
  exit 1
fi

if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
  echo "Error: node_modules not found. Run 'npm install' first." >&2
  exit 1
fi

ANDROID_PKG="$(read_app_json_field 'cfg.expo?.android?.package')"
if [[ -z "$ANDROID_PKG" ]]; then
  echo "Error: expo.android.package is missing in app.json." >&2
  exit 1
fi

if ! detect_java; then
  echo "Error: JDK 17+ is required to build Android APKs." >&2
  if [[ -n "$JAVA_DETECTED_VERSION" ]]; then
    echo "Found Java $JAVA_DETECTED_VERSION at $JAVA_DETECTED_HOME." >&2
  fi
  echo "Install OpenJDK 17 or 21 and set JAVA_HOME, or run 'make apk-eas' for a cloud build." >&2
  exit 1
fi

if ! detect_android_sdk; then
  print_missing_android_sdk_help
  exit 1
fi

load_local_env_file

echo "==> Building Penpal Android APK ($BUILD_VARIANT)"
echo "    Package:      $ANDROID_PKG"
echo "    JAVA_HOME:    $JAVA_HOME (Java $JAVA_DETECTED_VERSION)"
echo "    ANDROID_HOME: $ANDROID_HOME"
print_env_config_status "build"

if (( JAVA_DETECTED_MAJOR > 21 )); then
  echo "Warning: Detected JDK $JAVA_DETECTED_MAJOR. If Gradle reports JVM incompatibility, point JAVA_HOME to JDK 17 or 21." >&2
fi

run_expo_prebuild() {
  local extra_flags=("$@")
  # Preserve package.json because `expo prebuild` rewrites `android`/`ios` scripts for bare workflow.
  local pkg_backup
  pkg_backup="$(mktemp)"
  cp "$ROOT_DIR/package.json" "$pkg_backup"
  local status=0
  npx expo prebuild --platform android --no-install ${extra_flags[@]+"${extra_flags[@]}"} || status=$?
  mv -f "$pkg_backup" "$ROOT_DIR/package.json"
  return "$status"
}

# Step 1: Expo Continuous Native Generation (CNG)
if [[ ! -d "$ROOT_DIR/android" ]]; then
  echo ""
  echo "==> Generating android/ project via Expo CNG..."
  run_expo_prebuild
elif [[ "$CLEAN_PREBUILD" == true ]]; then
  echo ""
  echo "==> Regenerating clean android/ project via Expo CNG (--clean)..."
  run_expo_prebuild --clean
else
  echo ""
  echo "==> Reusing existing android/ project (use 'make apk-clean' after app.json/plugin changes)"
fi

# Step 2: Ensure android/local.properties points to the detected SDK
write_local_properties
chmod +x "$ROOT_DIR/android/gradlew"

# Step 2b: Stamp strictly monotonic Android versionCode & versionName into android/app/build.gradle
# Precedence: explicit VERSION_CODE / VERSION_NAME env vars > max(git commit count, prev + 1)
VERSION_CODE_FILE="$ROOT_DIR/.penpal-version-code"
APP_GRADLE_FILE="$ROOT_DIR/android/app/build.gradle"

compute_next_version() {
  local git_count prev_file_code prev_gradle_code prev_code base_ver major_minor

  git_count="$(git -C "$ROOT_DIR" rev-list --count HEAD 2>/dev/null || echo 1)"
  [[ "$git_count" =~ ^[0-9]+$ ]] || git_count=1

  prev_file_code=0
  if [[ -f "$VERSION_CODE_FILE" ]]; then
    prev_file_code="$(tr -dc '0-9' < "$VERSION_CODE_FILE" 2>/dev/null || echo 0)"
    [[ -n "$prev_file_code" ]] || prev_file_code=0
  fi

  prev_gradle_code=0
  if [[ -f "$APP_GRADLE_FILE" ]]; then
    prev_gradle_code="$(awk '/^[[:space:]]*versionCode[[:space:]]+[0-9]+/ {print $2; exit}' "$APP_GRADLE_FILE" 2>/dev/null || echo 0)"
    [[ "$prev_gradle_code" =~ ^[0-9]+$ ]] || prev_gradle_code=0
  fi

  prev_code=$prev_file_code
  if (( prev_gradle_code > prev_code )); then
    prev_code=$prev_gradle_code
  fi

  if [[ -n "${VERSION_CODE:-}" ]]; then
    if [[ ! "$VERSION_CODE" =~ ^[0-9]+$ ]] || (( VERSION_CODE < 1 )); then
      echo "Error: VERSION_CODE must be a positive integer (got '$VERSION_CODE')." >&2
      exit 2
    fi
    RESOLVED_VERSION_CODE="$VERSION_CODE"
  else
    RESOLVED_VERSION_CODE=$(( prev_code + 1 ))
    if (( git_count > RESOLVED_VERSION_CODE )); then
      RESOLVED_VERSION_CODE=$git_count
    fi
  fi

  if [[ -n "${VERSION_NAME:-}" ]]; then
    RESOLVED_VERSION_NAME="$VERSION_NAME"
  else
    base_ver="$(read_app_json_field 'cfg.expo?.version')"
    [[ -n "$base_ver" ]] || base_ver="1.0.0"
    major_minor="$(echo "$base_ver" | awk -F. '{print ($1 ? $1 : "1") "." ($2 ? $2 : "0")}')"
    RESOLVED_VERSION_NAME="${major_minor}.${RESOLVED_VERSION_CODE}"
  fi
}

stamp_android_version() {
  if [[ ! -f "$APP_GRADLE_FILE" ]]; then
    return 0
  fi
  node - "$APP_GRADLE_FILE" "$RESOLVED_VERSION_CODE" "$RESOLVED_VERSION_NAME" <<'NODE'
const fs = require('fs');
const [file, code, name] = process.argv.slice(2);
let src = fs.readFileSync(file, 'utf8');
const next = src
  .replace(/^(\s*versionCode\s+)\d+/m, `$1${code}`)
  .replace(/^(\s*versionName\s+)"[^"]*"/m, `$1"${name}"`);
if (next !== src) {
  fs.writeFileSync(file, next, 'utf8');
}
NODE
}

compute_next_version
stamp_android_version
echo "    Version:      $RESOLVED_VERSION_NAME (versionCode $RESOLVED_VERSION_CODE)"

# Step 3: Run Gradle assemble task
if [[ "$BUILD_VARIANT" == "debug" ]]; then
  GRADLE_TASK="assembleDebug"
  BUILT_APK="$ROOT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
else
  GRADLE_TASK="assembleRelease"
  BUILT_APK="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
fi

echo ""
echo "==> Running Gradle ($GRADLE_TASK)..."
(cd "$ROOT_DIR/android" && ./gradlew "$GRADLE_TASK")

if [[ ! -f "$BUILT_APK" ]]; then
  echo "Error: Expected APK not found at $BUILT_APK" >&2
  exit 1
fi

# Step 4: Copy APK to output path and record the built versionCode for future monotonic bumps
mkdir -p "$(dirname "$OUTPUT_APK")"
cp -f "$BUILT_APK" "$OUTPUT_APK"
printf '%s\n' "$RESOLVED_VERSION_CODE" > "$VERSION_CODE_FILE"
APK_SIZE="$(human_size "$OUTPUT_APK")"

echo ""
echo "=================================================================="
echo "Penpal APK built successfully!"
echo "  Variant: $BUILD_VARIANT"
echo "  Version: $RESOLVED_VERSION_NAME (versionCode $RESOLVED_VERSION_CODE)"
echo "  Output:  $OUTPUT_APK ($APK_SIZE)"
echo ""
echo "Install on a connected Android device (USB debugging enabled):"
echo "  adb install -r $(basename "$OUTPUT_APK")"
echo ""
echo "Or copy $(basename "$OUTPUT_APK") directly to your Android phone and tap to sideload."
if [[ "$BUILD_VARIANT" == "debug" ]]; then
  echo ""
  echo "Note: Debug APKs connect to Metro ('npm start'). Use 'make apk' for a standalone APK."
fi
echo "=================================================================="
