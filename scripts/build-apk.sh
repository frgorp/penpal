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
FORCE_GRADLE=false
USE_EAS=false
CHECK_ONLY=false
ABI_FILTER="${PENPAL_ABI:-}"
OUTPUT_APK="$ROOT_DIR/penpal.apk"
MCJ_REPO="${MCJ_REPO:-https://github.com/frgorp/mcj.git}"
MCJ_REF="${MCJ_REF:-main}"
MCJ_DIR="${MCJ_DIR:-$ROOT_DIR/.mcj}"
APK_CACHE_DIR="$ROOT_DIR/.mcj-apk-cache"

usage() {
  cat <<'EOF'
Usage: scripts/build-apk.sh [options]

Options:
  (default)       Build standalone sideloadable release APK (./penpal.apk) via Expo/Hermes + mcj repack
  --debug         Build debug APK (./penpal.apk; connects to Metro)
  --clean         Force clean Expo CNG + Gradle native shell rebuild
  --gradle        Force full Gradle build instead of fast mcj APK repack
  --abi <abis>    Filter native .so ABIs (e.g. arm64-v8a; env: PENPAL_ABI / ABI)
  --eas           Build sideloadable APK in the cloud via Expo EAS (no local Android SDK needed)
  --check         Verify Node, mcj, Android SDK, and app.json readiness without compiling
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
      FORCE_GRADLE=true
      shift
      ;;
    --gradle)
      FORCE_GRADLE=true
      shift
      ;;
    --abi)
      if [[ $# -lt 2 ]]; then
        echo "Error: $1 requires an ABI list (e.g. arm64-v8a)." >&2
        exit 2
      fi
      ABI_FILTER="$2"
      shift 2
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

check_node_modules_sync() {
  if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
    echo "node_modules directory is missing"
    return 1
  fi
  node - "$ROOT_DIR" <<'NODE'
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
const issues = [];

const readJson = (rel) => {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return null;
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    return null;
  }
};

const pkg = readJson('package.json');
const lock = readJson('package-lock.json');
const appCfg = readJson('app.json');

const deps = (pkg && pkg.dependencies) || {};
for (const dep of Object.keys(deps)) {
  const depPkgPath = path.join(root, 'node_modules', dep, 'package.json');
  if (!fs.existsSync(depPkgPath)) {
    issues.push(`missing package '${dep}'`);
    continue;
  }
  const lockEntry = lock && lock.packages && lock.packages[`node_modules/${dep}`];
  if (lockEntry && lockEntry.version) {
    try {
      const installed = JSON.parse(fs.readFileSync(depPkgPath, 'utf8'));
      if (installed.version && installed.version !== lockEntry.version) {
        issues.push(`'${dep}' is ${installed.version} (lockfile expects ${lockEntry.version})`);
      }
    } catch {
      issues.push(`unreadable package.json for '${dep}'`);
    }
  }
}

const plugins = (appCfg && appCfg.expo && Array.isArray(appCfg.expo.plugins)) ? appCfg.expo.plugins : [];
for (const entry of plugins) {
  const name = Array.isArray(entry) ? entry[0] : entry;
  if (typeof name !== 'string' || !name || name.startsWith('.') || name.startsWith('/')) continue;
  const parts = name.split('/');
  const pkgName = name.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  if (!fs.existsSync(path.join(root, 'node_modules', pkgName, 'package.json'))) {
    const msg = `missing Expo plugin '${pkgName}'`;
    if (!issues.includes(msg)) issues.push(msg);
  }
}

if (issues.length > 0) {
  process.stdout.write(issues.slice(0, 3).join(', ') + (issues.length > 3 ? ` (+${issues.length - 3} more)` : ''));
  process.exit(1);
}
NODE
}

compute_prebuild_fingerprint() {
  node - "$ROOT_DIR" <<'NODE'
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
const h = crypto.createHash('sha256');
const appJsonPath = path.join(root, 'app.json');
if (fs.existsSync(appJsonPath)) {
  h.update('app.json:\n');
  h.update(fs.readFileSync(appJsonPath));
}
const pkgJsonPath = path.join(root, 'package.json');
if (fs.existsSync(pkgJsonPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
  const deps = pkg.dependencies || {};
  const sorted = Object.keys(deps).sort().map((k) => `${k}=${deps[k]}`).join('\n');
  h.update('\ndependencies:\n');
  h.update(sorted);
}
// Track native/launcher asset paths & content hashes (excluding `assets/images/penpals/`,
// which is injected directly into APK `assets/penpals/` via `mcj repack --replace-dir` on every build).
const assetsDir = path.join(root, 'assets');
const assetPaths = [];
const walk = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (rel === 'assets/images/penpals' || rel.startsWith('assets/images/penpals/')) continue;
    if (ent.isDirectory()) walk(full);
    else if (ent.isFile()) assetPaths.push(rel);
  }
};
walk(assetsDir);
assetPaths.sort();
h.update('\nassets:\n');
for (const rel of assetPaths) {
  h.update(rel + '\0');
  h.update(fs.readFileSync(path.join(root, rel)));
  h.update('\n');
}
process.stdout.write(h.digest('hex'));
NODE
}

ensure_mcj() {
  if [[ -n "${MCJ:-}" ]]; then
    if [[ ! -x "$MCJ" ]]; then
      echo "Error: MCJ binary not found or not executable: $MCJ" >&2
      exit 1
    fi
    MCJ_BIN="$MCJ"
    return 0
  fi

  MCJ_BIN="$MCJ_DIR/build/mcj"
  if [[ ! -x "$MCJ_BIN" ]]; then
    if [[ ! -d "$MCJ_DIR/.git" ]]; then
      echo "==> Checking out upstream mcj ($MCJ_REPO @ $MCJ_REF) into $MCJ_DIR..."
      git clone --depth 1 --branch "$MCJ_REF" "$MCJ_REPO" "$MCJ_DIR"
    fi
    echo "==> Building mcj toolchain in $MCJ_DIR..."
    make -C "$MCJ_DIR" build
  fi
}

bundle_hermes_js() {
  local out_bundle="$1"
  local tmp_dir="$2"
  local entry_file expo_cli hermesc_bin raw_js assets_out

  entry_file="$(node -e "require('expo/scripts/resolveAppEntry')" "$ROOT_DIR" android absolute)"
  expo_cli="$(node --print "require.resolve('@expo/cli', { paths: [require.resolve('expo/package.json')] })")"
  hermesc_bin="$(node --print "require('path').join(require('path').dirname(require.resolve('hermes-compiler/package.json', { paths: [require.resolve('react-native/package.json')] })), 'hermesc', 'linux64-bin', 'hermesc')")"

  if [[ ! -x "$hermesc_bin" ]]; then
    echo "Error: hermesc binary not found at $hermesc_bin" >&2
    return 1
  fi

  raw_js="$tmp_dir/index.android.js"
  assets_out="$tmp_dir/assets-res"
  mkdir -p "$assets_out"

  echo "==> Bundling JS/TS via Expo Metro (zero Gradle)..."
  EXPO_NO_TELEMETRY=1 node "$expo_cli" export:embed \
    --entry-file "$entry_file" \
    --platform android \
    --dev false \
    --bundle-output "$raw_js" \
    --assets-dest "$assets_out" \
    --minify true

  echo "==> Compiling Hermes bytecode (hermesc -O)..."
  "$hermesc_bin" -emit-binary -O -out "$out_bundle" "$raw_js"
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

  # Dependencies installed & in sync with package.json / app.json plugins
  if command -v node >/dev/null 2>&1; then
    if NODE_MODULES_ISSUE="$(check_node_modules_sync)"; then
      echo "[OK]      Dependencies: node_modules present and in sync"
    elif [[ ! -d "$ROOT_DIR/node_modules" ]]; then
      echo "[MISSING] Dependencies: node_modules not found (run: npm install)"
      local_ready=false
    else
      echo "[WARN]    Dependencies: node_modules out of sync ($NODE_MODULES_ISSUE) — 'make apk' will run 'npm install' automatically"
    fi
  elif [[ -d "$ROOT_DIR/node_modules" ]]; then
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

  # mcj APK packager status
  if [[ -x "${MCJ:-$MCJ_DIR/build/mcj}" ]]; then
    echo "[OK]      mcj:          ${MCJ:-$MCJ_DIR/build/mcj} (zero-Gradle APK repack ready)"
  else
    echo "[INFO]    mcj:          not yet checked out (will auto-clone $MCJ_REPO into .mcj/)"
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

if ! NODE_MODULES_ISSUE="$(check_node_modules_sync)"; then
  if ! command -v npm >/dev/null 2>&1; then
    echo "Error: node_modules out of sync ($NODE_MODULES_ISSUE) and 'npm' was not found in PATH." >&2
    exit 1
  fi
  echo "==> Syncing node_modules ($NODE_MODULES_ISSUE)..."
  npm install --no-audit --no-fund
fi

ANDROID_PKG="$(read_app_json_field 'cfg.expo?.android?.package')"
if [[ -z "$ANDROID_PKG" ]]; then
  echo "Error: expo.android.package is missing in app.json." >&2
  exit 1
fi

if ! detect_android_sdk; then
  print_missing_android_sdk_help
  exit 1
fi

load_local_env_file

echo "==> Building Penpal Android APK ($BUILD_VARIANT)"
echo "    Package:      $ANDROID_PKG"
echo "    ANDROID_HOME: $ANDROID_HOME"
print_env_config_status "build"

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

PREBUILD_FINGERPRINT_FILE="$ROOT_DIR/android/.penpal-prebuild-fingerprint"
# Step 0: Compute monotonic Android versionCode & versionName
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

  prev_code=$prev_file_code
  if (( prev_code == 0 )) && [[ -f "$APP_GRADLE_FILE" ]]; then
    prev_gradle_code="$(awk '/^[[:space:]]*versionCode[[:space:]]+[0-9]+/ {print $2; exit}' "$APP_GRADLE_FILE" 2>/dev/null || echo 0)"
    [[ "$prev_gradle_code" =~ ^[0-9]+$ ]] || prev_gradle_code=0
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
echo "    Version:      $RESOLVED_VERSION_NAME (versionCode $RESOLVED_VERSION_CODE)"

CURRENT_PREBUILD_FINGERPRINT="$(compute_prebuild_fingerprint)"
BASE_SHELL_APK="$APK_CACHE_DIR/base-${BUILD_VARIANT}-${CURRENT_PREBUILD_FINGERPRINT:0:16}.apk"

# Seed cached native base shell ONLY if Gradle already built for this exact fingerprint
if [[ "$FORCE_GRADLE" != true && "$BUILD_VARIANT" == "release" && ! -f "$BASE_SHELL_APK" && -f "$PREBUILD_FINGERPRINT_FILE" ]]; then
  SAVED_SHELL_FP="$(tr -d '[:space:]' < "$PREBUILD_FINGERPRINT_FILE" 2>/dev/null || true)"
  GRADLE_RELEASE_APK="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
  if [[ "$SAVED_SHELL_FP" == "$CURRENT_PREBUILD_FINGERPRINT" && -f "$GRADLE_RELEASE_APK" && ! "$PREBUILD_FINGERPRINT_FILE" -nt "$GRADLE_RELEASE_APK" ]]; then
    if unzip -l "$GRADLE_RELEASE_APK" "assets/index.android.bundle" >/dev/null 2>&1; then
      mkdir -p "$APK_CACHE_DIR"
      cp -f "$GRADLE_RELEASE_APK" "$BASE_SHELL_APK"
      echo "    Seeded mcj native shell cache from $(basename "$GRADLE_RELEASE_APK")"
    fi
  fi
fi

ensure_mcj

# Fast zero-Gradle APK packaging path: Expo Metro + hermesc + mcj repack (16 KiB align + AOT apksigner)
if [[ "$FORCE_GRADLE" != true && "$BUILD_VARIANT" == "release" && -f "$BASE_SHELL_APK" ]]; then
  TMP_BUNDLE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/penpal-mcj-XXXXXX")"
  trap 'rm -rf "$TMP_BUNDLE_DIR"' EXIT

  echo ""
  echo "==> Fast mcj APK path (reusing cached native shell; zero Gradle!)"
  bundle_hermes_js "$TMP_BUNDLE_DIR/index.android.bundle" "$TMP_BUNDLE_DIR"

  echo "==> Repacking, 16 KiB zipaligning & signing via mcj repack..."
  REPACK_ARGS=(
    repack "$BASE_SHELL_APK"
    -o "$OUTPUT_APK"
    --replace "assets/index.android.bundle=$TMP_BUNDLE_DIR/index.android.bundle:stored"
    --replace-dir "assets/penpals=$ROOT_DIR/assets/images/penpals"
    --version-code "$RESOLVED_VERSION_CODE"
    --version-name "$RESOLVED_VERSION_NAME"
    --min-sdk 24
    --no-java-fallback
  )
  if [[ -n "$ABI_FILTER" ]]; then
    REPACK_ARGS+=(--abi "$ABI_FILTER")
  fi
  "$MCJ_BIN" "${REPACK_ARGS[@]}"

  printf '%s\n' "$RESOLVED_VERSION_CODE" > "$VERSION_CODE_FILE"
  APK_SIZE="$(human_size "$OUTPUT_APK")"

  echo ""
  echo "=================================================================="
  echo "Penpal APK built successfully (mcj zero-Gradle repack)!"
  echo "  Variant: $BUILD_VARIANT${ABI_FILTER:+ (abi: $ABI_FILTER)}"
  echo "  Version: $RESOLVED_VERSION_NAME (versionCode $RESOLVED_VERSION_CODE)"
  echo "  Output:  $OUTPUT_APK ($APK_SIZE)"
  echo ""
  echo "Install on a connected Android device (USB debugging enabled):"
  echo "  adb install -r $(basename "$OUTPUT_APK")"
  echo "=================================================================="
  exit 0
fi

# Fallback: one-time native shell build via Expo CNG + Gradle (only when native deps/app.json/assets change or --clean/--debug)
if ! detect_java; then
  echo "Error: JDK 17+ is required for one-time Expo CNG + Gradle native shell generation." >&2
  exit 1
fi

PREBUILD_FINGERPRINT_FILE="$ROOT_DIR/android/.penpal-prebuild-fingerprint"

# Step 1: Expo Continuous Native Generation (CNG)
if [[ ! -d "$ROOT_DIR/android" ]]; then
  echo ""
  echo "==> Generating android/ native shell via Expo CNG..."
  run_expo_prebuild
  printf '%s\n' "$CURRENT_PREBUILD_FINGERPRINT" > "$PREBUILD_FINGERPRINT_FILE"
elif [[ "$CLEAN_PREBUILD" == true ]]; then
  echo ""
  echo "==> Regenerating clean android/ native shell via Expo CNG (--clean)..."
  run_expo_prebuild --clean
  printf '%s\n' "$CURRENT_PREBUILD_FINGERPRINT" > "$PREBUILD_FINGERPRINT_FILE"
else
  NEEDS_PREBUILD_REFRESH=false
  if [[ -f "$PREBUILD_FINGERPRINT_FILE" ]]; then
    SAVED_PREBUILD_FINGERPRINT="$(tr -d '[:space:]' < "$PREBUILD_FINGERPRINT_FILE" 2>/dev/null || true)"
    if [[ "$SAVED_PREBUILD_FINGERPRINT" != "$CURRENT_PREBUILD_FINGERPRINT" ]]; then
      NEEDS_PREBUILD_REFRESH=true
    fi
  else
    MANIFEST_FILE="$ROOT_DIR/android/app/src/main/AndroidManifest.xml"
    if [[ ! -f "$MANIFEST_FILE" || "$ROOT_DIR/app.json" -nt "$MANIFEST_FILE" || "$ROOT_DIR/package.json" -nt "$MANIFEST_FILE" ]]; then
      NEEDS_PREBUILD_REFRESH=true
    fi
  fi

  if [[ "$NEEDS_PREBUILD_REFRESH" == true ]]; then
    echo ""
    echo "==> Native config (app.json / dependencies / assets) changed; refreshing android/ via Expo CNG..."
    run_expo_prebuild
    printf '%s\n' "$CURRENT_PREBUILD_FINGERPRINT" > "$PREBUILD_FINGERPRINT_FILE"
  else
    printf '%s\n' "$CURRENT_PREBUILD_FINGERPRINT" > "$PREBUILD_FINGERPRINT_FILE"
    echo ""
    echo "==> Reusing existing android/ project (use 'make apk-clean' to force a clean prebuild)"
  fi
fi

# Step 2: Ensure android/local.properties points to the detected SDK
write_local_properties
chmod +x "$ROOT_DIR/android/gradlew"
stamp_android_version

# Step 3: Run Gradle assemble task (native shell)
if [[ "$BUILD_VARIANT" == "debug" ]]; then
  GRADLE_TASK="assembleDebug"
  BUILT_APK="$ROOT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
else
  GRADLE_TASK="assembleRelease"
  BUILT_APK="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
fi

echo ""
echo "==> Building native shell via Gradle ($GRADLE_TASK)..."
(cd "$ROOT_DIR/android" && ./gradlew "$GRADLE_TASK")

if [[ ! -f "$BUILT_APK" ]]; then
  echo "Error: Expected APK not found at $BUILT_APK" >&2
  exit 1
fi

# Cache native shell for future zero-Gradle mcj repacks
mkdir -p "$APK_CACHE_DIR"
rm -f "$APK_CACHE_DIR/base-${BUILD_VARIANT}-"*.apk
cp -f "$BUILT_APK" "$BASE_SHELL_APK"

# Finalize output via mcj repack (ensures 16 KiB alignment, v2+v3 signing, penpal assets, and optional --abi filtering)
REPACK_ARGS=(
  repack "$BASE_SHELL_APK"
  -o "$OUTPUT_APK"
  --replace-dir "assets/penpals=$ROOT_DIR/assets/images/penpals"
  --version-code "$RESOLVED_VERSION_CODE"
  --version-name "$RESOLVED_VERSION_NAME"
  --min-sdk 24
  --no-java-fallback
)
if [[ -n "$ABI_FILTER" ]]; then
  REPACK_ARGS+=(--abi "$ABI_FILTER")
fi
"$MCJ_BIN" "${REPACK_ARGS[@]}"

printf '%s\n' "$RESOLVED_VERSION_CODE" > "$VERSION_CODE_FILE"
APK_SIZE="$(human_size "$OUTPUT_APK")"

echo ""
echo "=================================================================="
echo "Penpal APK built successfully!"
echo "  Variant: $BUILD_VARIANT${ABI_FILTER:+ (abi: $ABI_FILTER)}"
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
