#!/usr/bin/env node
/**
 * Penpal Web/PWA Firestore & Tester Admin CLI
 *
 * Pure Node ESM with zero external npm dependencies.
 * Manages host-provisioned Firestore documents required by `firestore.rules`:
 *   - `config/sharedKey`       (shared Gemini API key for allowlisted Web testers)
 *   - `allowedTesters/{email}` (lowercase verified email allowlist)
 *
 * Why this exists:
 *   Cloud Firestore Security Rules (`firestore.rules`) cannot query Firebase App
 *   Distribution tester groups directly — they can only check Firestore documents
 *   (`allowedTesters/{email}`). This CLI uploads `EXPO_PUBLIC_GEMINI_API_KEY` from
 *   your gitignored `.env` (never printing the key) and adds/removes/lists/syncs
 *   testers from `.env` and/or Firebase App Distribution tester groups.
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DOTENV_FILES_PRECEDENCE = [
  '.env',
  '.env.production',
  '.env.local',
  '.env.production.local',
];

const CLOUD_PLATFORM_SCOPE = 'https://www.googleapis.com/auth/cloud-platform';
const DEFAULT_OAUTH_TOKEN_URI = 'https://oauth2.googleapis.com/token';
const FIRESTORE_API_BASE = 'https://firestore.googleapis.com/v1';
const APP_DISTRIBUTION_API_BASE = 'https://firebaseappdistribution.googleapis.com/v1';
const CLOUD_RESOURCE_MANAGER_API_BASE = 'https://cloudresourcemanager.googleapis.com/v1';
const FIREBASE_MANAGEMENT_API_BASE = 'https://firebase.googleapis.com/v1beta1';
const MAX_PAGINATION_PAGES = 100;

export class CliError extends Error {
  /**
   * @param {string} message
   * @param {number} [exitCode=1]
   */
  constructor(message, exitCode = 1) {
    super(message);
    this.name = 'CliError';
    this.exitCode = exitCode;
  }
}

export class GoogleApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status: number, apiStatus?: string, rawMessage?: string, service?: string }} meta
   */
  constructor(message, meta) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = meta.status;
    this.apiStatus = meta.apiStatus ?? '';
    this.rawMessage = meta.rawMessage ?? '';
    this.service = meta.service ?? '';
  }
}

/**
 * Redacts any known secret values (and their URL-encoded variants) from text
 * so API keys, bearer tokens, or private keys never appear in logs or errors.
 *
 * @param {string} text
 * @param {Iterable<string | null | undefined>} secrets
 * @returns {string}
 */
export function redactSecrets(text, secrets = []) {
  let out = String(text ?? '');
  if (!out) return out;
  for (const raw of secrets) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (trimmed.length < 4) continue;
    out = out.split(trimmed).join('[REDACTED]');
    try {
      const encoded = encodeURIComponent(trimmed);
      if (encoded !== trimmed && encoded.length >= 4) {
        out = out.split(encoded).join('[REDACTED]');
      }
    } catch {
      // Ignore malformed UTF-16 surrogates
    }
  }
  return out;
}

/**
 * Parses a `.env` file body using the same quoting/comment rules as `scripts/deploy-web.sh`.
 *
 * @param {string} content
 * @returns {Record<string, string>}
 */
export function parseDotenvContent(content) {
  /** @type {Record<string, string>} */
  const result = {};
  if (!content) return result;

  const lines = content.split(/\r?\n/);
  for (let line of lines) {
    line = line.trim();
    if (!line || line.startsWith('#')) continue;

    if (/^export\s+/.test(line)) {
      line = line.replace(/^export\s+/, '').trim();
    }

    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = line.slice(0, eqIdx).trim();
    if (!key) continue;

    let val = line.slice(eqIdx + 1).trim();
    if (!val) continue;

    const dqMatch = val.match(/^"([^"]*)"(?:\s*(?:#.*)?)?$/);
    const sqMatch = val.match(/^'([^']*)'(?:\s*(?:#.*)?)?$/);
    if (dqMatch) {
      val = dqMatch[1];
    } else if (sqMatch) {
      val = sqMatch[1];
    } else if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
      val = val.slice(1, -1);
    } else if (val.startsWith("'") && val.endsWith("'") && val.length >= 2) {
      val = val.slice(1, -1);
    } else {
      if (val.startsWith('#')) {
        val = '';
      } else {
        val = val.replace(/\s+#.*$/, '').trim();
      }
    }

    if (!val) continue;
    result[key] = val;
  }

  return result;
}

/**
 * Loads standard Expo dotenv files from `rootDir` in lowest -> highest precedence:
 * `.env` < `.env.production` < `.env.local` < `.env.production.local`.
 *
 * @param {string} rootDir
 * @returns {{ values: Record<string, string>, sources: Record<string, string> }}
 */
export function loadDotenvFiles(rootDir) {
  /** @type {Record<string, string>} */
  const values = {};
  /** @type {Record<string, string>} */
  const sources = {};

  for (const filename of DOTENV_FILES_PRECEDENCE) {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) continue;
    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;

    const content = fs.readFileSync(filePath, 'utf8');
    const parsed = parseDotenvContent(content);
    for (const [key, val] of Object.entries(parsed)) {
      if (!val) continue;
      values[key] = val;
      sources[key] = filename;
    }
  }

  return { values, sources };
}

/**
 * Resolves an environment variable with shell precedence over dotenv files.
 *
 * @param {string} key
 * @param {Record<string, string | undefined>} shellEnv
 * @param {{ values: Record<string, string>, sources: Record<string, string> }} dotenv
 * @returns {{ value: string, source: string } | null}
 */
export function resolveEnvVar(key, shellEnv, dotenv) {
  const fromShell = typeof shellEnv[key] === 'string' ? shellEnv[key].trim() : '';
  if (fromShell) {
    return { value: fromShell, source: `shell env (${key})` };
  }
  const fromDotenv = typeof dotenv.values[key] === 'string' ? dotenv.values[key].trim() : '';
  if (fromDotenv) {
    return { value: fromDotenv, source: `${dotenv.sources[key] || '.env'} (${key})` };
  }
  return null;
}

/**
 * Reads `projects.default` from `.firebaserc` if present.
 *
 * @param {string} rootDir
 * @returns {string}
 */
export function readFirebasercProject(rootDir) {
  const rcPath = path.join(rootDir, '.firebaserc');
  if (!fs.existsSync(rcPath)) return '';
  try {
    const data = JSON.parse(fs.readFileSync(rcPath, 'utf8'));
    const def =
      data && data.projects && typeof data.projects.default === 'string'
        ? data.projects.default.trim()
        : '';
    return def;
  } catch {
    return '';
  }
}

/**
 * Resolves Firebase project ID using the exact same precedence as `scripts/deploy-web.sh`:
 * `--project` > `PENPAL_FIREBASE_PROJECT` (shell then `.env`) >
 * `EXPO_PUBLIC_FIREBASE_PROJECT_ID` (shell then `.env`) > `.firebaserc` (`projects.default`).
 *
 * @param {{
 *   projectFlag?: string,
 *   shellEnv?: Record<string, string | undefined>,
 *   dotenv?: { values: Record<string, string>, sources: Record<string, string> },
 *   rootDir: string,
 * }} options
 * @returns {{ projectId: string, source: string, overriddenFromFirebaseEnv: boolean } | null}
 */
export function resolveProjectId({
  projectFlag = '',
  shellEnv = process.env,
  dotenv,
  rootDir,
}) {
  const envData = dotenv ?? loadDotenvFiles(rootDir);
  const firebaseEnvProject = resolveEnvVar('EXPO_PUBLIC_FIREBASE_PROJECT_ID', shellEnv, envData);

  const flagVal = String(projectFlag ?? '').trim();
  if (flagVal) {
    validateProjectId(flagVal);
    return {
      projectId: flagVal,
      source: '--project flag',
      overriddenFromFirebaseEnv:
        Boolean(firebaseEnvProject?.value) && firebaseEnvProject.value !== flagVal,
    };
  }

  const penpalProject = resolveEnvVar('PENPAL_FIREBASE_PROJECT', shellEnv, envData);
  if (penpalProject) {
    validateProjectId(penpalProject.value);
    return {
      projectId: penpalProject.value,
      source: penpalProject.source,
      overriddenFromFirebaseEnv:
        Boolean(firebaseEnvProject?.value) && firebaseEnvProject.value !== penpalProject.value,
    };
  }

  if (firebaseEnvProject) {
    validateProjectId(firebaseEnvProject.value);
    return {
      projectId: firebaseEnvProject.value,
      source: firebaseEnvProject.source,
      overriddenFromFirebaseEnv: false,
    };
  }

  const rcProject = readFirebasercProject(rootDir);
  if (rcProject) {
    validateProjectId(rcProject);
    return {
      projectId: rcProject,
      source: '.firebaserc (projects.default)',
      overriddenFromFirebaseEnv: false,
    };
  }

  return null;
}

/**
 * Validates that a Firebase/GCP project ID is safe to embed in URL paths.
 *
 * @param {string} projectId
 */
export function validateProjectId(projectId) {
  if (!projectId || /[\s/?#\\]/.test(projectId) || projectId.includes('..')) {
    throw new CliError(
      `Invalid Firebase project ID '${projectId}'. Expected a project ID without spaces or path separators.`,
      2,
    );
  }
}

/**
 * Validates and normalizes a single tester email address to lowercase
 * (matching `firestore.rules`'s `request.auth.token.email.lower()`).
 * Rejects empty strings, whitespace, path traversal (`/` or `..`), and malformed emails.
 *
 * @param {string} raw
 * @returns {string | null}
 */
export function normalizeAndValidateEmail(raw) {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (!normalized || normalized.length > 254) return null;

  // Reject any whitespace, control characters, path separators, or traversal sequences
  if (/[\s/\\?#\x00-\x1f\x7f]/.test(normalized)) return null;
  if (normalized.includes('..')) return null;

  const atIdx = normalized.indexOf('@');
  if (atIdx <= 0 || atIdx !== normalized.lastIndexOf('@')) return null;

  const local = normalized.slice(0, atIdx);
  const domain = normalized.slice(atIdx + 1);

  if (local.length === 0 || local.length > 64) return null;
  if (local.startsWith('.') || local.endsWith('.')) return null;
  if (!/^[a-z0-9.!#$%&'*+=?^_`{|}~-]+$/.test(local)) return null;

  if (domain.length === 0 || domain.length > 253) return null;
  const labels = domain.split('.');
  if (labels.length < 2) return null;
  for (const label of labels) {
    if (!label || label.length > 63) return null;
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) return null;
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/.test(tld)) return null;

  return normalized;
}

/**
 * Parses one or more raw strings (comma/semicolon/whitespace separated) into
 * deduplicated, lowercase, validated emails plus any rejected entries.
 *
 * @param {Array<string | null | undefined>} rawInputs
 * @returns {{ emails: string[], invalid: string[] }}
 */
export function parseTesterEmails(rawInputs) {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {string[]} */
  const emails = [];
  /** @type {string[]} */
  const invalid = [];

  for (const input of rawInputs) {
    if (typeof input !== 'string') continue;
    const trimmed = input.trim();
    if (!trimmed) continue;

    const tokens = trimmed.split(/[\s,;]+/);
    for (const token of tokens) {
      if (!token) continue;
      const normalized = normalizeAndValidateEmail(token);
      if (!normalized) {
        invalid.push(token);
        continue;
      }
      if (!seen.has(normalized)) {
        seen.add(normalized);
        emails.push(normalized);
      }
    }
  }

  return { emails, invalid };
}

/**
 * Parses comma/semicolon/whitespace separated Firebase App Distribution group aliases.
 *
 * @param {Array<string | null | undefined>} rawInputs
 * @returns {{ groups: string[], invalid: string[] }}
 */
export function parseGroupAliases(rawInputs) {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {string[]} */
  const groups = [];
  /** @type {string[]} */
  const invalid = [];

  for (const input of rawInputs) {
    if (typeof input !== 'string') continue;
    const trimmed = input.trim();
    if (!trimmed) continue;

    const tokens = trimmed.split(/[\s,;]+/);
    for (const token of tokens) {
      if (!token) continue;
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/.test(token)) {
        invalid.push(token);
        continue;
      }
      if (!seen.has(token)) {
        seen.add(token);
        groups.push(token);
      }
    }
  }

  return { groups, invalid };
}

/**
 * Expands leading `~/` to the user's home directory and resolves relative paths against `rootDir`.
 *
 * @param {string} rawPath
 * @param {string} [rootDir=process.cwd()]
 * @param {string} [homeDir=os.homedir()]
 * @returns {string}
 */
export function expandFilePath(rawPath, rootDir = process.cwd(), homeDir = os.homedir()) {
  const trimmed = String(rawPath ?? '').trim();
  if (!trimmed) return '';
  if (trimmed === '~') return homeDir;
  if (trimmed.startsWith('~/') || trimmed.startsWith('~\\')) {
    return path.join(homeDir, trimmed.slice(2));
  }
  return path.resolve(rootDir, trimmed);
}

/**
 * Builds an RS256 signed JWT assertion for Google OAuth2 Service Account token exchange.
 *
 * @param {{ client_email: string, private_key: string, token_uri?: string }} serviceAccount
 * @param {number} [nowSec=Math.floor(Date.now() / 1000)]
 * @returns {string}
 */
export function createServiceAccountJwt(
  serviceAccount,
  nowSec = Math.floor(Date.now() / 1000),
) {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' }), 'utf8').toString(
    'base64url',
  );
  const payload = Buffer.from(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: CLOUD_PLATFORM_SCOPE,
      aud: serviceAccount.token_uri || DEFAULT_OAUTH_TOKEN_URI,
      iat: nowSec,
      exp: nowSec + 3600,
    }),
    'utf8',
  ).toString('base64url');

  const signingInput = `${header}.${payload}`;
  const privateKey = String(serviceAccount.private_key).replace(/\\n/g, '\n');
  const signature = crypto
    .createSign('RSA-SHA256')
    .update(signingInput)
    .end()
    .sign(privateKey, 'base64url');

  return `${signingInput}.${signature}`;
}

/**
 * Exchanges a Google Service Account JSON file for a short-lived OAuth2 access token.
 *
 * @param {{
 *   credentialsPath: string,
 *   fetchImpl?: typeof fetch,
 *   nowSec?: number,
 * }} options
 * @returns {Promise<{ accessToken: string, source: string, needsQuotaProjectHeader: boolean, secrets: string[] }>}
 */
export async function getAccessTokenFromServiceAccountFile({
  credentialsPath,
  fetchImpl = globalThis.fetch,
  nowSec = Math.floor(Date.now() / 1000),
}) {
  if (!fs.existsSync(credentialsPath)) {
    throw new CliError(
      `Service account JSON file not found at '${credentialsPath}'.\n` +
        'Check GOOGLE_APPLICATION_CREDENTIALS / PENPAL_FIREBASE_SERVICE_ACCOUNT in your shell or .env.',
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
  } catch (err) {
    throw new CliError(
      `Failed to parse service account JSON at '${credentialsPath}': ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const clientEmail = typeof parsed?.client_email === 'string' ? parsed.client_email.trim() : '';
  const privateKey = typeof parsed?.private_key === 'string' ? parsed.private_key : '';
  const tokenUri =
    typeof parsed?.token_uri === 'string' && parsed.token_uri.trim()
      ? parsed.token_uri.trim()
      : DEFAULT_OAUTH_TOKEN_URI;

  if (!clientEmail || !privateKey) {
    throw new CliError(
      `Service account JSON at '${credentialsPath}' is missing 'client_email' or 'private_key'.`,
    );
  }

  const secrets = [privateKey];
  let jwt;
  try {
    jwt = createServiceAccountJwt(
      { client_email: clientEmail, private_key: privateKey, token_uri: tokenUri },
      nowSec,
    );
  } catch (err) {
    throw new CliError(
      `Failed to sign service account JWT from '${credentialsPath}': ${redactSecrets(
        err instanceof Error ? err.message : String(err),
        secrets,
      )}`,
    );
  }
  secrets.push(jwt);

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwt,
  });

  const res = await fetchImpl(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const responseText = await res.text();
  if (!res.ok) {
    throw new CliError(
      `Service account OAuth2 token exchange failed (HTTP ${res.status}): ${redactSecrets(
        extractGoogleErrorMessage(responseText) || `HTTP ${res.status}`,
        secrets,
      )}`,
    );
  }

  let tokenPayload;
  try {
    tokenPayload = JSON.parse(responseText);
  } catch {
    throw new CliError('Service account OAuth2 token endpoint returned invalid JSON.');
  }

  const accessToken =
    typeof tokenPayload?.access_token === 'string' ? tokenPayload.access_token.trim() : '';
  if (!accessToken) {
    throw new CliError('Service account OAuth2 token response did not contain an access_token.');
  }

  secrets.push(accessToken);
  return {
    accessToken,
    source: `service account (${path.basename(credentialsPath)})`,
    needsQuotaProjectHeader: false,
    secrets,
  };
}

/**
 * Default gcloud token runner (uses official `gcloud` CLI subcommands only).
 *
 * @param {string[]} args
 * @returns {string}
 */
function defaultRunGcloud(args) {
  try {
    const out = execFileSync('gcloud', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 15_000,
    });
    return out.trim();
  } catch {
    return '';
  }
}

export function buildMissingAuthMessage() {
  return [
    'No Google Cloud / Firebase admin credentials were found.',
    '',
    'Choose either official auth setup option:',
    '  Option A (fastest with gcloud):',
    '    gcloud auth application-default login',
    '',
    '  Option B (no gcloud needed — Service Account JSON):',
    '    1. Open Firebase Console -> Project Settings -> Service Accounts -> Generate new private key.',
    '    2. Save the JSON file OUTSIDE this repository (e.g. ~/.config/penpal/service-account.json).',
    '    3. Add to your gitignored .env:',
    '       GOOGLE_APPLICATION_CREDENTIALS=~/.config/penpal/service-account.json',
  ].join('\n');
}

/**
 * Resolves an official Google Cloud / Firebase OAuth2 access token using ONLY
 * documented standard mechanisms:
 *   1. `GOOGLE_APPLICATION_CREDENTIALS` or `PENPAL_FIREBASE_SERVICE_ACCOUNT` (shell or `.env`)
 *   2. `GOOGLE_OAUTH_ACCESS_TOKEN`
 *   3. `gcloud auth application-default print-access-token` (ADC)
 *   4. `gcloud auth print-access-token`
 *
 * @param {{
 *   shellEnv?: Record<string, string | undefined>,
 *   dotenv?: { values: Record<string, string>, sources: Record<string, string> },
 *   rootDir: string,
 *   fetchImpl?: typeof fetch,
 *   runGcloud?: (args: string[]) => string,
 *   nowSec?: number,
 * }} options
 * @returns {Promise<{ accessToken: string, source: string, needsQuotaProjectHeader: boolean, secrets: string[] }>}
 */
export async function resolveGoogleAuth({
  shellEnv = process.env,
  dotenv,
  rootDir,
  fetchImpl = globalThis.fetch,
  runGcloud = defaultRunGcloud,
  nowSec,
}) {
  const envData = dotenv ?? loadDotenvFiles(rootDir);

  // 1. Service Account JSON via GOOGLE_APPLICATION_CREDENTIALS or PENPAL_FIREBASE_SERVICE_ACCOUNT
  const saVar =
    resolveEnvVar('GOOGLE_APPLICATION_CREDENTIALS', shellEnv, envData) ??
    resolveEnvVar('PENPAL_FIREBASE_SERVICE_ACCOUNT', shellEnv, envData);
  if (saVar) {
    const expanded = expandFilePath(saVar.value, rootDir);
    return getAccessTokenFromServiceAccountFile({
      credentialsPath: expanded,
      fetchImpl,
      nowSec,
    });
  }

  // 2. Explicit short-lived OAuth2 access token
  const envToken = resolveEnvVar('GOOGLE_OAUTH_ACCESS_TOKEN', shellEnv, envData);
  if (envToken) {
    return {
      accessToken: envToken.value,
      source: envToken.source,
      needsQuotaProjectHeader: true,
      secrets: [envToken.value],
    };
  }

  // 3. Official gcloud Application Default Credentials (ADC)
  const adcToken = runGcloud(['auth', 'application-default', 'print-access-token']);
  if (adcToken) {
    return {
      accessToken: adcToken,
      source: 'gcloud Application Default Credentials (ADC)',
      needsQuotaProjectHeader: true,
      secrets: [adcToken],
    };
  }

  // 4. Official gcloud CLI user token
  const gcloudToken = runGcloud(['auth', 'print-access-token']);
  if (gcloudToken) {
    return {
      accessToken: gcloudToken,
      source: 'gcloud CLI user credentials',
      needsQuotaProjectHeader: true,
      secrets: [gcloudToken],
    };
  }

  throw new CliError(buildMissingAuthMessage(), 1);
}

// ---------------------------------------------------------------------------
// Firestore & Google REST URL/Payload Builders + Error Formatting
// ---------------------------------------------------------------------------

/**
 * Builds standard Google REST request headers.
 * Includes `x-goog-user-project` when using user/ADC credentials.
 *
 * @param {{ accessToken: string, needsQuotaProjectHeader?: boolean }} auth
 * @param {string} projectId
 * @param {boolean} [hasJsonBody=false]
 * @returns {Record<string, string>}
 */
export function buildGoogleHeaders(auth, projectId, hasJsonBody = false) {
  /** @type {Record<string, string>} */
  const headers = {
    Authorization: `Bearer ${auth.accessToken}`,
  };
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth.needsQuotaProjectHeader && projectId) {
    headers['x-goog-user-project'] = projectId;
  }
  return headers;
}

/**
 * @param {string} projectId
 * @returns {string}
 */
export function buildSharedKeyDocUrl(projectId) {
  return `${FIRESTORE_API_BASE}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/config/sharedKey`;
}

/**
 * @param {string} projectId
 * @param {string} normalizedEmail
 * @returns {string}
 */
export function buildAllowedTesterDocUrl(projectId, normalizedEmail) {
  return `${FIRESTORE_API_BASE}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/allowedTesters/${encodeURIComponent(normalizedEmail)}`;
}

/**
 * @param {string} projectId
 * @param {string} [pageToken]
 * @returns {string}
 */
export function buildListAllowedTestersUrl(projectId, pageToken = '') {
  const params = new URLSearchParams({ pageSize: '200' });
  if (pageToken) params.set('pageToken', pageToken);
  return `${FIRESTORE_API_BASE}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/allowedTesters?${params.toString()}`;
}

/**
 * @param {string} geminiApiKey
 * @param {string} nowIso
 */
export function buildSharedKeyPayload(geminiApiKey, nowIso) {
  return {
    fields: {
      geminiApiKey: { stringValue: geminiApiKey },
      updatedAt: { timestampValue: nowIso },
    },
  };
}

/**
 * @param {string} normalizedEmail
 * @param {string} nowIso
 * @param {'cli' | 'env' | 'app-distribution'} [source='cli']
 */
export function buildAllowedTesterPayload(normalizedEmail, nowIso, source = 'cli') {
  return {
    fields: {
      email: { stringValue: normalizedEmail },
      addedAt: { timestampValue: nowIso },
      source: { stringValue: source },
    },
  };
}

/**
 * Builds the Firebase App Distribution list testers URL for a group alias or all testers.
 *
 * @param {string} projectNumber
 * @param {{ groupAlias?: string, pageToken?: string }} [options]
 * @returns {string}
 */
export function buildAppDistributionTestersUrl(projectNumber, { groupAlias = '', pageToken = '' } = {}) {
  const base = `${APP_DISTRIBUTION_API_BASE}/projects/${encodeURIComponent(projectNumber)}/testers`;
  const parts = ['pageSize=100'];
  if (groupAlias) {
    const filter = `groups="projects/${projectNumber}/groups/${groupAlias}"`;
    parts.push(`filter=${encodeURIComponent(filter)}`);
  }
  if (pageToken) {
    parts.push(`pageToken=${encodeURIComponent(pageToken)}`);
  }
  return `${base}?${parts.join('&')}`;
}

/**
 * Extracts a concise human-readable error message from a Google REST JSON body.
 *
 * @param {string} bodyText
 * @returns {string}
 */
function extractGoogleErrorMessage(bodyText) {
  if (!bodyText) return '';
  try {
    const parsed = JSON.parse(bodyText);
    if (typeof parsed?.error?.message === 'string') {
      return parsed.error.message.trim();
    }
    if (typeof parsed?.error_description === 'string') {
      return parsed.error_description.trim();
    }
    if (typeof parsed?.error === 'string') {
      return parsed.error.trim();
    }
  } catch {
    // Non-JSON error body
  }
  const singleLine = bodyText.replace(/\s+/g, ' ').trim();
  return singleLine.slice(0, 240);
}

/**
 * Extracts Google RPC error status string (e.g. `PERMISSION_DENIED`, `NOT_FOUND`).
 *
 * @param {string} bodyText
 * @returns {string}
 */
function extractGoogleErrorStatus(bodyText) {
  try {
    const parsed = JSON.parse(bodyText);
    if (typeof parsed?.error?.status === 'string') {
      return parsed.error.status.trim();
    }
  } catch {
    // Ignore
  }
  return '';
}

/**
 * Checks whether a Firestore 404 means the `(default)` database itself does not exist
 * (as opposed to an individual document missing).
 *
 * @param {string} message
 * @returns {boolean}
 */
export function isFirestoreDatabaseMissingMessage(message) {
  const lower = String(message ?? '').toLowerCase();
  return (
    lower.includes('database (default) does not exist') ||
    lower.includes('database "(default)" does not exist') ||
    (lower.includes('does not exist') && lower.includes('database')) ||
    lower.includes('cloud firestore api has not been used')
  );
}

/**
 * Formats a Google Cloud / Firebase REST error with actionable remediation hints,
 * strictly redacting any secrets.
 *
 * @param {{
 *   status: number,
 *   bodyText: string,
 *   projectId: string,
 *   service: 'firestore' | 'app-distribution' | 'project-lookup',
 *   secrets?: Iterable<string>,
 * }} params
 * @returns {GoogleApiError}
 */
export function createFormattedGoogleApiError({
  status,
  bodyText,
  projectId,
  service,
  secrets = [],
}) {
  const rawMessage = redactSecrets(extractGoogleErrorMessage(bodyText), secrets);
  const apiStatus = extractGoogleErrorStatus(bodyText);
  const lower = rawMessage.toLowerCase();

  let friendly = '';
  if (status === 401) {
    friendly =
      `Authentication failed (HTTP 401) for project '${projectId}'.\n` +
      'Re-run `gcloud auth application-default login` or verify your GOOGLE_APPLICATION_CREDENTIALS file.';
  } else if (service === 'firestore' && status === 404 && isFirestoreDatabaseMissingMessage(rawMessage)) {
    friendly =
      `Cloud Firestore database '(default)' has not been created yet for project '${projectId}'.\n` +
      'Create it once in Firebase Console -> Build -> Firestore Database, then re-run this command.';
  } else if (status === 403) {
    if (lower.includes('quota project') || lower.includes('user_project_denied')) {
      friendly =
        `Permission/quota project error (HTTP 403) on project '${projectId}'.\n` +
        `Run: gcloud auth application-default set-quota-project ${projectId}\n` +
        'Or configure a Service Account JSON via GOOGLE_APPLICATION_CREDENTIALS in .env.';
    } else if (lower.includes('api has not been used') || lower.includes('is disabled')) {
      friendly =
        `Required Google Cloud API is disabled on project '${projectId}' (HTTP 403).\n` +
        `Details: ${rawMessage}`;
    } else if (service === 'app-distribution') {
      friendly =
        `Firebase App Distribution API denied access (HTTP 403) for project '${projectId}'.\n` +
        'Ensure the Firebase App Distribution API is enabled and your credentials have Firebase App Distribution Admin (or Editor) role.\n' +
        'Alternatively, add tester emails to PENPAL_WEB_TESTERS or FIREBASE_APP_DISTRIBUTION_TESTERS in .env.';
    } else {
      friendly =
        `Permission denied (HTTP 403) accessing Firestore on project '${projectId}'.\n` +
        'Ensure your Google account or Service Account has Cloud Datastore User / Firebase Admin / Editor permissions.';
    }
  } else {
    friendly = `Google API request failed (HTTP ${status}) for project '${projectId}'.`;
  }

  const finalMessage =
    rawMessage && !friendly.includes(rawMessage)
      ? `${friendly}\nAPI message: ${rawMessage}`
      : friendly;

  return new GoogleApiError(redactSecrets(finalMessage, secrets), {
    status,
    apiStatus,
    rawMessage,
    service,
  });
}

// ---------------------------------------------------------------------------
// High-Level Operations (Testable with mocked fetch / env / streams)
// ---------------------------------------------------------------------------

/**
 * Uploads `EXPO_PUBLIC_GEMINI_API_KEY` into Firestore `config/sharedKey`.
 * Never prints, logs, or includes the raw key in stdout, stderr, or errors.
 */
export async function runUploadKey({
  projectId,
  projectSource,
  geminiApiKey,
  keySource,
  auth,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  secrets = [],
}) {
  const cleanKey = String(geminiApiKey ?? '').trim();
  if (!cleanKey) {
    throw new CliError(
      'EXPO_PUBLIC_GEMINI_API_KEY is not set.\n' +
        'Add EXPO_PUBLIC_GEMINI_API_KEY=... to your gitignored .env (or export it in your shell), then retry.',
    );
  }

  const allSecrets = [...secrets, ...(auth.secrets ?? []), cleanKey];
  const nowIso = now.toISOString();
  const url = buildSharedKeyDocUrl(projectId);
  const payload = buildSharedKeyPayload(cleanKey, nowIso);

  const res = await fetchImpl(url, {
    method: 'PATCH',
    headers: buildGoogleHeaders(auth, projectId, true),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const bodyText = await res.text();
    throw createFormattedGoogleApiError({
      status: res.status,
      bodyText,
      projectId,
      service: 'firestore',
      secrets: allSecrets,
    });
  }

  // Intentionally do NOT print or inspect the response body because Firestore echoes fields.geminiApiKey.
  return {
    projectId,
    projectSource,
    keySource,
    updatedAt: nowIso,
    summary: `[OK] Uploaded shared Gemini API key to Firestore config/sharedKey (project: ${projectId}, key source: ${keySource}, updatedAt: ${nowIso}).`,
  };
}

/**
 * Upserts one or more validated, lowercase emails into Firestore `allowedTesters/{email}`.
 */
export async function runAddTesters({
  projectId,
  emails,
  source = 'cli',
  auth,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  secrets = [],
}) {
  if (!Array.isArray(emails) || emails.length === 0) {
    throw new CliError(
      'No tester email provided.\n' +
        'Usage: make web-add-tester EMAIL=you@gmail.com  (or TESTERS=a@b.com,c@d.com)',
      2,
    );
  }

  const allSecrets = [...secrets, ...(auth.secrets ?? [])];
  const nowIso = now.toISOString();
  /** @type {string[]} */
  const added = [];

  for (const email of emails) {
    const url = buildAllowedTesterDocUrl(projectId, email);
    const payload = buildAllowedTesterPayload(email, nowIso, source);
    const res = await fetchImpl(url, {
      method: 'PATCH',
      headers: buildGoogleHeaders(auth, projectId, true),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const bodyText = await res.text();
      throw createFormattedGoogleApiError({
        status: res.status,
        bodyText,
        projectId,
        service: 'firestore',
        secrets: allSecrets,
      });
    }
    added.push(email);
  }

  return {
    projectId,
    added,
    addedAt: nowIso,
  };
}

/**
 * Deletes one or more validated, lowercase emails from Firestore `allowedTesters/{email}`.
 */
export async function runRemoveTesters({
  projectId,
  emails,
  auth,
  fetchImpl = globalThis.fetch,
  secrets = [],
}) {
  if (!Array.isArray(emails) || emails.length === 0) {
    throw new CliError(
      'No tester email provided.\n' +
        'Usage: make web-remove-tester EMAIL=you@gmail.com',
      2,
    );
  }

  const allSecrets = [...secrets, ...(auth.secrets ?? [])];
  /** @type {string[]} */
  const removed = [];
  /** @type {string[]} */
  const notFound = [];

  for (const email of emails) {
    const url = buildAllowedTesterDocUrl(projectId, email);
    const res = await fetchImpl(url, {
      method: 'DELETE',
      headers: buildGoogleHeaders(auth, projectId, false),
    });

    if (res.status === 404) {
      const bodyText = await res.text();
      const errMsg = extractGoogleErrorMessage(bodyText);
      if (isFirestoreDatabaseMissingMessage(errMsg)) {
        throw createFormattedGoogleApiError({
          status: res.status,
          bodyText,
          projectId,
          service: 'firestore',
          secrets: allSecrets,
        });
      }
      notFound.push(email);
      continue;
    }

    if (!res.ok) {
      const bodyText = await res.text();
      throw createFormattedGoogleApiError({
        status: res.status,
        bodyText,
        projectId,
        service: 'firestore',
        secrets: allSecrets,
      });
    }

    removed.push(email);
  }

  return {
    projectId,
    removed,
    notFound,
  };
}

/**
 * Lists all documents in Firestore `allowedTesters` (with pagination) and checks
 * whether `config/sharedKey` is configured — NEVER exposing `geminiApiKey`.
 */
export async function runListTesters({
  projectId,
  auth,
  fetchImpl = globalThis.fetch,
  secrets = [],
}) {
  const allSecrets = [...secrets, ...(auth.secrets ?? [])];

  // 1. Check config/sharedKey existence & non-empty geminiApiKey (NEVER return the key!)
  let sharedKeyConfigured = false;
  /** @type {string | null} */
  let sharedKeyUpdatedAt = null;

  const keyRes = await fetchImpl(buildSharedKeyDocUrl(projectId), {
    method: 'GET',
    headers: buildGoogleHeaders(auth, projectId, false),
  });

  if (keyRes.status === 404) {
    const bodyText = await keyRes.text();
    const errMsg = extractGoogleErrorMessage(bodyText);
    if (isFirestoreDatabaseMissingMessage(errMsg)) {
      throw createFormattedGoogleApiError({
        status: keyRes.status,
        bodyText,
        projectId,
        service: 'firestore',
        secrets: allSecrets,
      });
    }
    sharedKeyConfigured = false;
  } else if (!keyRes.ok) {
    const bodyText = await keyRes.text();
    throw createFormattedGoogleApiError({
      status: keyRes.status,
      bodyText,
      projectId,
      service: 'firestore',
      secrets: allSecrets,
    });
  } else {
    const keyDoc = await keyRes.json();
    const rawKey = keyDoc?.fields?.geminiApiKey?.stringValue;
    sharedKeyConfigured = typeof rawKey === 'string' && rawKey.trim().length > 0;
    const rawUpdated = keyDoc?.fields?.updatedAt?.timestampValue;
    sharedKeyUpdatedAt = typeof rawUpdated === 'string' && rawUpdated.trim() ? rawUpdated.trim() : null;
  }

  // 2. Paginate through allowedTesters
  /** @type {Array<{ email: string, source: string, addedAt: string }>} */
  const testers = [];
  let pageToken = '';
  const seenTokens = new Set();

  for (let page = 0; page < MAX_PAGINATION_PAGES; page++) {
    const listUrl = buildListAllowedTestersUrl(projectId, pageToken);
    const res = await fetchImpl(listUrl, {
      method: 'GET',
      headers: buildGoogleHeaders(auth, projectId, false),
    });

    if (!res.ok) {
      const bodyText = await res.text();
      throw createFormattedGoogleApiError({
        status: res.status,
        bodyText,
        projectId,
        service: 'firestore',
        secrets: allSecrets,
      });
    }

    const data = await res.json();
    const docs = Array.isArray(data?.documents) ? data.documents : [];
    for (const doc of docs) {
      const docName = typeof doc?.name === 'string' ? doc.name : '';
      const lastSegment = docName.includes('/') ? docName.slice(docName.lastIndexOf('/') + 1) : docName;
      let decodedId = lastSegment;
      try {
        decodedId = decodeURIComponent(lastSegment);
      } catch {
        // Keep raw segment if invalid percent encoding
      }
      const fieldEmail =
        typeof doc?.fields?.email?.stringValue === 'string'
          ? doc.fields.email.stringValue.trim()
          : '';
      const email = (decodedId || fieldEmail).toLowerCase();
      if (!email) continue;
      const source =
        typeof doc?.fields?.source?.stringValue === 'string'
          ? doc.fields.source.stringValue.trim()
          : '';
      const addedAt =
        typeof doc?.fields?.addedAt?.timestampValue === 'string'
          ? doc.fields.addedAt.timestampValue.trim()
          : '';
      testers.push({ email, source, addedAt });
    }

    const next = typeof data?.nextPageToken === 'string' ? data.nextPageToken.trim() : '';
    if (!next || seenTokens.has(next)) break;
    seenTokens.add(next);
    pageToken = next;
  }

  testers.sort((a, b) => a.email.localeCompare(b.email));

  return {
    projectId,
    sharedKey: {
      status: sharedKeyConfigured ? 'configured' : 'missing',
      updatedAt: sharedKeyUpdatedAt,
    },
    testers,
  };
}

/**
 * Resolves the numeric GCP project number required by the Firebase App Distribution REST API.
 * Order:
 *   1. `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` (when project wasn't overridden to a different ID)
 *   2. `GET https://cloudresourcemanager.googleapis.com/v1/projects/${projectId}`
 *   3. `GET https://firebase.googleapis.com/v1beta1/projects/${projectId}`
 */
export async function resolveProjectNumber({
  projectId,
  overriddenFromFirebaseEnv = false,
  shellEnv = process.env,
  dotenv,
  rootDir,
  auth,
  fetchImpl = globalThis.fetch,
  secrets = [],
}) {
  const envData = dotenv ?? loadDotenvFiles(rootDir);
  if (!overriddenFromFirebaseEnv) {
    const senderId = resolveEnvVar('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', shellEnv, envData);
    if (senderId && /^\d+$/.test(senderId.value)) {
      return { projectNumber: senderId.value, source: senderId.source };
    }
  }

  const allSecrets = [...secrets, ...(auth.secrets ?? [])];
  const headers = buildGoogleHeaders(auth, projectId, false);
  let lastError = null;

  // Try Cloud Resource Manager v1
  const crmUrl = `${CLOUD_RESOURCE_MANAGER_API_BASE}/projects/${encodeURIComponent(projectId)}`;
  const crmRes = await fetchImpl(crmUrl, { method: 'GET', headers });
  if (crmRes.ok) {
    const data = await crmRes.json();
    const num = data?.projectNumber != null ? String(data.projectNumber).trim() : '';
    if (/^\d+$/.test(num)) {
      return { projectNumber: num, source: 'cloudresourcemanager.googleapis.com' };
    }
  } else {
    const bodyText = await crmRes.text();
    lastError = createFormattedGoogleApiError({
      status: crmRes.status,
      bodyText,
      projectId,
      service: 'project-lookup',
      secrets: allSecrets,
    });
  }

  // Fallback to Firebase Management API v1beta1
  const fbUrl = `${FIREBASE_MANAGEMENT_API_BASE}/projects/${encodeURIComponent(projectId)}`;
  const fbRes = await fetchImpl(fbUrl, { method: 'GET', headers });
  if (fbRes.ok) {
    const data = await fbRes.json();
    const num = data?.projectNumber != null ? String(data.projectNumber).trim() : '';
    if (/^\d+$/.test(num)) {
      return { projectNumber: num, source: 'firebase.googleapis.com' };
    }
  } else {
    const bodyText = await fbRes.text();
    lastError = createFormattedGoogleApiError({
      status: fbRes.status,
      bodyText,
      projectId,
      service: 'project-lookup',
      secrets: allSecrets,
    });
  }

  if (lastError) throw lastError;
  throw new CliError(
    `Could not determine GCP project number for '${projectId}'.\n` +
      'Set EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID in .env or ensure your credentials can read the project metadata.',
  );
}

/**
 * Extracts a normalized email from a Firebase App Distribution tester resource.
 * Tester resources have `name: "projects/{projectNumber}/testers/{email}"`.
 *
 * @param {Record<string, unknown>} tester
 * @returns {string | null}
 */
export function extractAppDistributionTesterEmail(tester) {
  if (!tester || typeof tester !== 'object') return null;
  if (typeof tester.email === 'string') {
    const fromField = normalizeAndValidateEmail(tester.email);
    if (fromField) return fromField;
  }
  if (typeof tester.name === 'string') {
    const marker = '/testers/';
    const idx = tester.name.lastIndexOf(marker);
    if (idx >= 0) {
      let rawEmail = tester.name.slice(idx + marker.length);
      try {
        rawEmail = decodeURIComponent(rawEmail);
      } catch {
        // Keep raw value
      }
      return normalizeAndValidateEmail(rawEmail);
    }
  }
  return null;
}

/**
 * Queries Firebase App Distribution REST API for testers in the given groups
 * (or all project testers when `allAppTesters` is true), paginating `nextPageToken`.
 */
export async function fetchAppDistributionTesters({
  projectId,
  projectNumber,
  groups = [],
  allAppTesters = false,
  auth,
  fetchImpl = globalThis.fetch,
  secrets = [],
}) {
  const allSecrets = [...secrets, ...(auth.secrets ?? [])];
  const headers = buildGoogleHeaders(auth, projectId, false);
  /** @type {Set<string>} */
  const uniqueEmails = new Set();
  const targets = allAppTesters ? [''] : groups;

  for (const groupAlias of targets) {
    let pageToken = '';
    const seenTokens = new Set();

    for (let page = 0; page < MAX_PAGINATION_PAGES; page++) {
      const url = buildAppDistributionTestersUrl(projectNumber, { groupAlias, pageToken });
      const res = await fetchImpl(url, { method: 'GET', headers });
      if (!res.ok) {
        const bodyText = await res.text();
        throw createFormattedGoogleApiError({
          status: res.status,
          bodyText,
          projectId,
          service: 'app-distribution',
          secrets: allSecrets,
        });
      }

      const data = await res.json();
      const testers = Array.isArray(data?.testers) ? data.testers : [];
      for (const tester of testers) {
        const email = extractAppDistributionTesterEmail(tester);
        if (email) uniqueEmails.add(email);
      }

      const next = typeof data?.nextPageToken === 'string' ? data.nextPageToken.trim() : '';
      if (!next || seenTokens.has(next)) break;
      seenTokens.add(next);
      pageToken = next;
    }
  }

  return Array.from(uniqueEmails);
}

/**
 * Syncs trusted testers from `.env`/CLI (`--testers`, `TESTERS`, `FIREBASE_APP_DISTRIBUTION_TESTERS`,
 * `PENPAL_WEB_TESTERS`) and/or Firebase App Distribution tester groups (`--groups`, `GROUPS`,
 * `FIREBASE_APP_DISTRIBUTION_GROUPS`, or `--all-app-testers`) into Firestore `allowedTesters/{email}`.
 */
export async function runSyncTesters({
  projectId,
  overriddenFromFirebaseEnv = false,
  envTesterEmails = [],
  groups = [],
  allAppTesters = false,
  shellEnv = process.env,
  dotenv,
  rootDir,
  auth,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  secrets = [],
}) {
  const allSecrets = [...secrets, ...(auth.secrets ?? [])];
  const wantsAppDistribution = allAppTesters || groups.length > 0;

  if (!wantsAppDistribution && envTesterEmails.length === 0) {
    throw new CliError(
      'No testers or Firebase App Distribution groups specified.\n' +
        'Set PENPAL_WEB_TESTERS, FIREBASE_APP_DISTRIBUTION_TESTERS, or FIREBASE_APP_DISTRIBUTION_GROUPS in .env,\n' +
        'or run: make web-sync-testers GROUPS=friends  /  make web-sync-testers TESTERS=a@b.com,c@d.com',
      2,
    );
  }

  /** @type {string[]} */
  let appDistEmails = [];
  /** @type {string[]} */
  const warnings = [];

  if (wantsAppDistribution) {
    try {
      const { projectNumber } = await resolveProjectNumber({
        projectId,
        overriddenFromFirebaseEnv,
        shellEnv,
        dotenv,
        rootDir,
        auth,
        fetchImpl,
        secrets: allSecrets,
      });
      appDistEmails = await fetchAppDistributionTesters({
        projectId,
        projectNumber,
        groups,
        allAppTesters,
        auth,
        fetchImpl,
        secrets: allSecrets,
      });
    } catch (err) {
      const message = redactSecrets(
        err instanceof Error ? err.message : String(err),
        allSecrets,
      );
      if (envTesterEmails.length > 0) {
        warnings.push(
          `Could not fetch Firebase App Distribution testers — continuing with ${envTesterEmails.length} .env/CLI tester(s).\n${message}`,
        );
      } else {
        throw new CliError(message, 1);
      }
    }
  }

  // Merge unique normalized emails, preferring 'app-distribution' source when present in App Distribution
  /** @type {Map<string, 'app-distribution' | 'env'>} */
  const merged = new Map();
  for (const email of appDistEmails) {
    merged.set(email, 'app-distribution');
  }
  for (const email of envTesterEmails) {
    if (!merged.has(email)) {
      merged.set(email, 'env');
    }
  }

  if (merged.size === 0) {
    return {
      projectId,
      synced: [],
      appDistributionCount: 0,
      envCount: 0,
      warnings,
      addedAt: now.toISOString(),
    };
  }

  const nowIso = now.toISOString();
  /** @type {Array<{ email: string, source: 'app-distribution' | 'env' }>} */
  const synced = [];

  for (const [email, source] of merged.entries()) {
    const url = buildAllowedTesterDocUrl(projectId, email);
    const payload = buildAllowedTesterPayload(email, nowIso, source);
    const res = await fetchImpl(url, {
      method: 'PATCH',
      headers: buildGoogleHeaders(auth, projectId, true),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const bodyText = await res.text();
      throw createFormattedGoogleApiError({
        status: res.status,
        bodyText,
        projectId,
        service: 'firestore',
        secrets: allSecrets,
      });
    }
    synced.push({ email, source });
  }

  return {
    projectId,
    synced,
    appDistributionCount: synced.filter((t) => t.source === 'app-distribution').length,
    envCount: synced.filter((t) => t.source === 'env').length,
    warnings,
    addedAt: nowIso,
  };
}

// ---------------------------------------------------------------------------
// CLI Argument Parser & Runner
// ---------------------------------------------------------------------------

export function getHelpText() {
  return `Usage: node scripts/web-admin.mjs <command> [options]

Manage Penpal Hosted Web Firestore config/sharedKey and allowedTesters/{email}.
Reads your gitignored .env automatically and NEVER prints API keys or tokens.

Commands:
  upload-key                     Upload EXPO_PUBLIC_GEMINI_API_KEY from .env/shell to Firestore config/sharedKey
  add-tester <email...>          Add one or more lowercase tester emails to Firestore allowedTesters/{email}
  remove-tester <email...>       Remove one or more tester emails from Firestore allowedTesters/{email}
  list-testers                   List Firestore allowedTesters and check config/sharedKey status
  sync-testers                   Sync testers from .env and/or Firebase App Distribution groups

Options:
  --project <project-id>         Override Firebase project ID
                                 (default: PENPAL_FIREBASE_PROJECT > EXPO_PUBLIC_FIREBASE_PROJECT_ID > .firebaserc)
  --testers <e1,e2>              Comma/whitespace-separated tester email(s)
  --groups <g1,g2>               Comma/whitespace-separated Firebase App Distribution group aliases (sync-testers)
  --all-app-testers              Sync all Firebase App Distribution project testers (sync-testers)
  -h, --help                     Show this help message

Auth (checked in order — official Google Cloud / Firebase mechanisms only):
  1. GOOGLE_APPLICATION_CREDENTIALS or PENPAL_FIREBASE_SERVICE_ACCOUNT (Service Account JSON)
  2. GOOGLE_OAUTH_ACCESS_TOKEN
  3. gcloud auth application-default print-access-token  (gcloud auth application-default login)
  4. gcloud auth print-access-token

Make shortcuts:
  make web-upload-key
  make web-add-tester EMAIL=you@gmail.com
  make web-add-tester TESTERS=a@b.com,c@d.com
  make web-remove-tester EMAIL=you@gmail.com
  make web-list-testers
  make web-sync-testers
  make web-sync-testers GROUPS=friends
`;
}

/**
 * Parses CLI argv tokens into command, flags, and positional arguments.
 *
 * @param {string[]} argv
 */
export function parseCliArgs(argv) {
  let command = '';
  let help = false;
  let project = '';
  /** @type {string[]} */
  const groups = [];
  /** @type {string[]} */
  const testers = [];
  let allAppTesters = false;
  /** @type {string[]} */
  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      help = true;
      continue;
    }
    if (arg === '--all-app-testers') {
      allAppTesters = true;
      continue;
    }
    if (arg === '--project' || arg.startsWith('--project=')) {
      const val = arg === '--project' ? argv[++i] : arg.slice('--project='.length);
      if (!val || val.startsWith('-')) {
        throw new CliError('Error: --project requires a Firebase project ID.', 2);
      }
      project = val;
      continue;
    }
    if (arg === '--groups' || arg.startsWith('--groups=')) {
      const val = arg === '--groups' ? argv[++i] : arg.slice('--groups='.length);
      if (val === undefined || (arg === '--groups' && val.startsWith('-'))) {
        throw new CliError('Error: --groups requires one or more comma-separated group aliases.', 2);
      }
      if (val.trim()) groups.push(val);
      continue;
    }
    if (arg === '--testers' || arg.startsWith('--testers=')) {
      const val = arg === '--testers' ? argv[++i] : arg.slice('--testers='.length);
      if (val === undefined || (arg === '--testers' && val.startsWith('-'))) {
        throw new CliError('Error: --testers requires one or more email addresses.', 2);
      }
      if (val.trim()) testers.push(val);
      continue;
    }
    if (arg.startsWith('-')) {
      throw new CliError(`Error: Unknown option '${arg}'. Run with --help for usage.`, 2);
    }

    if (!command) {
      command = arg;
    } else {
      positionals.push(arg);
    }
  }

  return { command, help, project, groups, testers, allAppTesters, positionals };
}

/**
 * Executes the CLI command and returns a numeric exit code.
 *
 * @param {string[]} argv
 * @param {{
 *   rootDir?: string,
 *   shellEnv?: Record<string, string | undefined>,
 *   fetchImpl?: typeof fetch,
 *   runGcloud?: (args: string[]) => string,
 *   now?: Date,
 *   stdout?: { write: (chunk: string) => void },
 *   stderr?: { write: (chunk: string) => void },
 * }} [deps]
 * @returns {Promise<number>}
 */
export async function runCli(argv, deps = {}) {
  const rootDir = deps.rootDir ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const shellEnv = deps.shellEnv ?? process.env;
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;
  const runGcloud = deps.runGcloud ?? defaultRunGcloud;
  const now = deps.now ?? new Date();
  const stdout = deps.stdout ?? process.stdout;
  const stderr = deps.stderr ?? process.stderr;

  /** @type {string[]} */
  const secrets = [];

  try {
    const parsed = parseCliArgs(argv);

    if (parsed.help || parsed.command === 'help' || !parsed.command) {
      stdout.write(`${getHelpText()}\n`);
      return parsed.help || parsed.command === 'help' ? 0 : 2;
    }

    const validCommands = new Set([
      'upload-key',
      'add-tester',
      'remove-tester',
      'list-testers',
      'sync-testers',
    ]);
    if (!validCommands.has(parsed.command)) {
      throw new CliError(
        `Error: Unknown command '${parsed.command}'.\nRun 'node scripts/web-admin.mjs --help' for available commands.`,
        2,
      );
    }

    const dotenv = loadDotenvFiles(rootDir);

    // Pre-register any local Gemini key into the redaction list so no error path can ever leak it.
    const resolvedGeminiKey = resolveEnvVar('EXPO_PUBLIC_GEMINI_API_KEY', shellEnv, dotenv);
    if (resolvedGeminiKey?.value) {
      secrets.push(resolvedGeminiKey.value);
    }

    const projectResolved = resolveProjectId({
      projectFlag: parsed.project,
      shellEnv,
      dotenv,
      rootDir,
    });
    if (!projectResolved) {
      throw new CliError(
        'Error: Firebase project ID is not configured.\n' +
          'Set EXPO_PUBLIC_FIREBASE_PROJECT_ID (or PENPAL_FIREBASE_PROJECT) in your gitignored .env,\n' +
          'configure .firebaserc, or pass --project <project-id>.',
        1,
      );
    }

    const { projectId, source: projectSource, overriddenFromFirebaseEnv } = projectResolved;

    // Validate command-specific inputs BEFORE requesting auth so syntax errors fail instantaneously
    if (parsed.command === 'upload-key') {
      if (!resolvedGeminiKey?.value) {
        throw new CliError(
          'Error: EXPO_PUBLIC_GEMINI_API_KEY is not set in shell environment or .env.\n' +
            'Add EXPO_PUBLIC_GEMINI_API_KEY=... to your gitignored .env and re-run.',
          1,
        );
      }
    }

    /** @type {string[]} */
    let targetEmails = [];
    if (parsed.command === 'add-tester' || parsed.command === 'remove-tester') {
      const rawInputs = [...parsed.positionals, ...parsed.testers];
      if (rawInputs.length === 0) {
        if (shellEnv.EMAIL) rawInputs.push(shellEnv.EMAIL);
        if (shellEnv.TESTERS) rawInputs.push(shellEnv.TESTERS);
      }
      const { emails, invalid } = parseTesterEmails(rawInputs);
      if (invalid.length > 0) {
        throw new CliError(
          `Error: Invalid tester email(s): ${invalid.join(', ')}\n` +
            'Provide valid email addresses (no spaces, path slashes, or malformed domains).',
          2,
        );
      }
      if (emails.length === 0) {
        throw new CliError(
          `Error: No tester email provided for '${parsed.command}'.\n` +
            `Example: make web-${parsed.command} EMAIL=you@gmail.com`,
          2,
        );
      }
      targetEmails = emails;
    }

    /** @type {string[]} */
    let syncEnvEmails = [];
    /** @type {string[]} */
    let syncGroups = [];
    if (parsed.command === 'sync-testers') {
      const rawTesterInputs = [...parsed.positionals, ...parsed.testers];
      if (shellEnv.TESTERS) rawTesterInputs.push(shellEnv.TESTERS);
      const distTesters = resolveEnvVar('FIREBASE_APP_DISTRIBUTION_TESTERS', shellEnv, dotenv);
      if (distTesters?.value) rawTesterInputs.push(distTesters.value);
      const webTesters = resolveEnvVar('PENPAL_WEB_TESTERS', shellEnv, dotenv);
      if (webTesters?.value) rawTesterInputs.push(webTesters.value);

      const { emails, invalid: invalidEmails } = parseTesterEmails(rawTesterInputs);
      if (invalidEmails.length > 0) {
        throw new CliError(
          `Error: Invalid tester email(s) found during sync: ${invalidEmails.join(', ')}`,
          2,
        );
      }
      syncEnvEmails = emails;

      /** @type {string[]} */
      const rawGroupInputs = [...parsed.groups];
      if (rawGroupInputs.length === 0 && shellEnv.GROUPS) {
        rawGroupInputs.push(shellEnv.GROUPS);
      }
      if (rawGroupInputs.length === 0) {
        const envGroups = resolveEnvVar('FIREBASE_APP_DISTRIBUTION_GROUPS', shellEnv, dotenv);
        if (envGroups?.value) rawGroupInputs.push(envGroups.value);
      }
      const { groups, invalid: invalidGroups } = parseGroupAliases(rawGroupInputs);
      if (invalidGroups.length > 0) {
        throw new CliError(
          `Error: Invalid Firebase App Distribution group alias(es): ${invalidGroups.join(', ')}`,
          2,
        );
      }
      syncGroups = groups;

      if (!parsed.allAppTesters && syncGroups.length === 0 && syncEnvEmails.length === 0) {
        throw new CliError(
          'Error: No testers or Firebase App Distribution groups found to sync.\n' +
            'Set PENPAL_WEB_TESTERS, FIREBASE_APP_DISTRIBUTION_TESTERS, or FIREBASE_APP_DISTRIBUTION_GROUPS in .env,\n' +
            'or run: make web-sync-testers GROUPS=friends  /  make web-sync-testers TESTERS=a@b.com',
          2,
        );
      }
    }

    const auth = await resolveGoogleAuth({
      shellEnv,
      dotenv,
      rootDir,
      fetchImpl,
      runGcloud,
      nowSec: Math.floor(now.getTime() / 1000),
    });
    if (auth.secrets) secrets.push(...auth.secrets);

    if (parsed.command === 'upload-key') {
      const result = await runUploadKey({
        projectId,
        projectSource,
        geminiApiKey: resolvedGeminiKey?.value ?? '',
        keySource: resolvedGeminiKey?.source ?? 'env',
        auth,
        fetchImpl,
        now,
        secrets,
      });
      stdout.write(`${redactSecrets(result.summary, secrets)}\n`);
      return 0;
    }

    if (parsed.command === 'add-tester') {
      const result = await runAddTesters({
        projectId,
        emails: targetEmails,
        source: 'cli',
        auth,
        fetchImpl,
        now,
        secrets,
      });
      stdout.write(
        `[OK] Added ${result.added.length} trusted tester(s) to Firestore allowedTesters (project: ${projectId}):\n`,
      );
      for (const email of result.added) {
        stdout.write(`  + ${email}\n`);
      }
      return 0;
    }

    if (parsed.command === 'remove-tester') {
      const result = await runRemoveTesters({
        projectId,
        emails: targetEmails,
        auth,
        fetchImpl,
        secrets,
      });
      if (result.removed.length > 0) {
        stdout.write(
          `[OK] Removed ${result.removed.length} tester(s) from Firestore allowedTesters (project: ${projectId}):\n`,
        );
        for (const email of result.removed) {
          stdout.write(`  - ${email}\n`);
        }
      }
      if (result.notFound.length > 0) {
        stdout.write(`[INFO] Not present in allowedTesters:\n`);
        for (const email of result.notFound) {
          stdout.write(`  (missing) ${email}\n`);
        }
      }
      return 0;
    }

    if (parsed.command === 'list-testers') {
      const result = await runListTesters({
        projectId,
        auth,
        fetchImpl,
        secrets,
      });
      stdout.write(`Penpal Firestore Web Admin Status\n`);
      stdout.write(`  Project:           ${projectId} (source: ${projectSource})\n`);
      if (result.sharedKey.status === 'configured') {
        const updatedSuffix = result.sharedKey.updatedAt
          ? ` (updatedAt: ${result.sharedKey.updatedAt})`
          : '';
        stdout.write(`  config/sharedKey:  configured${updatedSuffix}\n`);
      } else {
        stdout.write(
          `  config/sharedKey:  missing (run 'make web-upload-key' to upload EXPO_PUBLIC_GEMINI_API_KEY from .env)\n`,
        );
      }
      stdout.write(`  allowedTesters:    ${result.testers.length} tester(s)\n`);
      if (result.testers.length === 0) {
        stdout.write(
          `    (none yet — run 'make web-add-tester EMAIL=you@gmail.com' or 'make web-sync-testers')\n`,
        );
      } else {
        for (const t of result.testers) {
          const metaParts = [];
          if (t.source) metaParts.push(`source: ${t.source}`);
          if (t.addedAt) metaParts.push(`added: ${t.addedAt}`);
          const meta = metaParts.length > 0 ? ` (${metaParts.join(', ')})` : '';
          stdout.write(`    - ${t.email}${meta}\n`);
        }
      }
      return 0;
    }

    if (parsed.command === 'sync-testers') {
      const result = await runSyncTesters({
        projectId,
        overriddenFromFirebaseEnv,
        envTesterEmails: syncEnvEmails,
        groups: syncGroups,
        allAppTesters: parsed.allAppTesters,
        shellEnv,
        dotenv,
        rootDir,
        auth,
        fetchImpl,
        now,
        secrets,
      });
      for (const warn of result.warnings) {
        stderr.write(`[WARN] ${redactSecrets(warn, secrets)}\n`);
      }
      if (result.synced.length === 0) {
        stdout.write(
          `[INFO] No tester emails found in the specified Firebase App Distribution group(s) (project: ${projectId}).\n`,
        );
        return 0;
      }
      stdout.write(
        `[OK] Synced ${result.synced.length} trusted tester(s) into Firestore allowedTesters (project: ${projectId}; app-distribution: ${result.appDistributionCount}, env: ${result.envCount}):\n`,
      );
      for (const item of result.synced) {
        stdout.write(`  + ${item.email} (${item.source})\n`);
      }
      return 0;
    }

    return 0;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const safeMsg = redactSecrets(rawMsg, secrets);
    stderr.write(`${safeMsg}\n`);
    if (err instanceof CliError) {
      return err.exitCode;
    }
    return 1;
  }
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
  }
}

if (isDirectExecution()) {
  runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
