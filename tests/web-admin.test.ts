import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  buildAllowedTesterDocUrl,
  buildAllowedTesterPayload,
  buildAppDistributionTestersUrl,
  buildSharedKeyDocUrl,
  buildSharedKeyPayload,
  createServiceAccountJwt,
  expandFilePath,
  loadDotenvFiles,
  normalizeAndValidateEmail,
  parseDotenvContent,
  parseTesterEmails,
  redactSecrets,
  resolveGoogleAuth,
  resolveProjectId,
  runCli,
} from '../scripts/web-admin.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function withTempDir(fn: (dir: string) => void | Promise<void>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'penpal-web-admin-test-'));
  const cleanup = () => fs.rmSync(dir, { recursive: true, force: true });
  try {
    const result = fn(dir);
    if (result && typeof (result as Promise<void>).then === 'function') {
      return (result as Promise<void>).finally(cleanup);
    }
    cleanup();
    return result;
  } catch (err) {
    cleanup();
    throw err;
  }
}

function makeMockResponse(status: number, body: unknown) {
  const textBody = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return textBody;
    },
    async json() {
      return JSON.parse(textBody);
    },
  } as unknown as Response;
}

function makeMemoryStream() {
  let buf = '';
  return {
    stream: {
      write(chunk: string) {
        buf += chunk;
      },
    },
    read() {
      return buf;
    },
  };
}

test('dotenv parsing and Expo precedence (.env < .env.production < .env.local < .env.production.local < shell)', () => {
  const parsed = parseDotenvContent(`
    # comment
    export EXPO_PUBLIC_GEMINI_API_KEY="key-quoted" # inline comment
    FIREBASE_APP_DISTRIBUTION_TESTERS='a@example.com, b@example.com' # trailing
    FIREBASE_APP_DISTRIBUTION_GROUPS=friends,family # group comment
    PENPAL_FIREBASE_PROJECT=proj-from-dotenv
    GOOGLE_APPLICATION_CREDENTIALS=~/keys/sa.json
    EMPTY_VAR=
    COMMENT_ONLY=# ignored
  `);

  assert.equal(parsed.EXPO_PUBLIC_GEMINI_API_KEY, 'key-quoted');
  assert.equal(parsed.FIREBASE_APP_DISTRIBUTION_TESTERS, 'a@example.com, b@example.com');
  assert.equal(parsed.FIREBASE_APP_DISTRIBUTION_GROUPS, 'friends,family');
  assert.equal(parsed.PENPAL_FIREBASE_PROJECT, 'proj-from-dotenv');
  assert.equal(parsed.GOOGLE_APPLICATION_CREDENTIALS, '~/keys/sa.json');
  assert.equal(parsed.EMPTY_VAR, undefined);
  assert.equal(parsed.COMMENT_ONLY, undefined);

  withTempDir((dir) => {
    fs.writeFileSync(
      path.join(dir, '.env'),
      [
        'EXPO_PUBLIC_GEMINI_API_KEY=from-dotenv',
        'FIREBASE_APP_DISTRIBUTION_GROUPS=base-group',
        'FIREBASE_APP_DISTRIBUTION_TESTERS=base@example.com',
        'EXPO_PUBLIC_FIREBASE_PROJECT_ID=proj-dotenv',
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(dir, '.env.production'),
      [
        'EXPO_PUBLIC_GEMINI_API_KEY=from-prod',
        'FIREBASE_APP_DISTRIBUTION_GROUPS=prod-group',
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(dir, '.env.local'),
      [
        'EXPO_PUBLIC_GEMINI_API_KEY=from-local',
        'GOOGLE_APPLICATION_CREDENTIALS=/tmp/local-sa.json',
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(dir, '.env.production.local'),
      [
        'EXPO_PUBLIC_GEMINI_API_KEY=from-prod-local',
        'FIREBASE_APP_DISTRIBUTION_GROUPS=', // blank should not clobber prod-group
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(dir, '.firebaserc'),
      JSON.stringify({ projects: { default: 'proj-firebaserc' } }),
    );

    const loaded = loadDotenvFiles(dir);
    assert.equal(loaded.values.EXPO_PUBLIC_GEMINI_API_KEY, 'from-prod-local');
    assert.equal(loaded.sources.EXPO_PUBLIC_GEMINI_API_KEY, '.env.production.local');
    assert.equal(loaded.values.FIREBASE_APP_DISTRIBUTION_GROUPS, 'prod-group');
    assert.equal(loaded.sources.FIREBASE_APP_DISTRIBUTION_GROUPS, '.env.production');
    assert.equal(loaded.values.GOOGLE_APPLICATION_CREDENTIALS, '/tmp/local-sa.json');
    assert.equal(loaded.values.FIREBASE_APP_DISTRIBUTION_TESTERS, 'base@example.com');

    // Project ID resolution precedence: --project > PENPAL_FIREBASE_PROJECT > EXPO_PUBLIC_FIREBASE_PROJECT_ID > .firebaserc
    assert.equal(
      resolveProjectId({
        projectFlag: 'proj-flag',
        shellEnv: { PENPAL_FIREBASE_PROJECT: 'proj-shell' },
        dotenv: loaded,
        rootDir: dir,
      })?.projectId,
      'proj-flag',
    );
    assert.equal(
      resolveProjectId({
        shellEnv: { PENPAL_FIREBASE_PROJECT: 'proj-shell' },
        dotenv: loaded,
        rootDir: dir,
      })?.projectId,
      'proj-shell',
    );
    assert.equal(
      resolveProjectId({
        shellEnv: {},
        dotenv: loaded,
        rootDir: dir,
      })?.projectId,
      'proj-dotenv',
    );

    // Fallback to .firebaserc when env vars absent
    const emptyDotenv = { values: {}, sources: {} };
    const rcResolved = resolveProjectId({
      shellEnv: {},
      dotenv: emptyDotenv,
      rootDir: dir,
    });
    assert.equal(rcResolved?.projectId, 'proj-firebaserc');
    assert.equal(rcResolved?.source, '.firebaserc (projects.default)');
  });
});

test('email parsing: normalizes lowercase, deduplicates, and rejects path-traversal and malformed emails', () => {
  assert.equal(normalizeAndValidateEmail('  Alice+Penpal@Example.COM  '), 'alice+penpal@example.com');
  assert.equal(normalizeAndValidateEmail('bob.smith_1@sub.domain.co.uk'), 'bob.smith_1@sub.domain.co.uk');

  for (const bad of [
    '',
    '   ',
    'not-an-email',
    'missing-domain@',
    '@missing-local.com',
    'two@@example.com',
    'has space@example.com',
    '../admin@example.com',
    'foo/bar@example.com',
    'foo\\bar@example.com',
    'foo..bar@example.com',
    '.leading@example.com',
    'trailing.@example.com',
    'user@localhost',
    'user@example.c',
    'user@bad_domain.com',
  ]) {
    assert.equal(normalizeAndValidateEmail(bad), null, `Expected '${bad}' to be rejected`);
  }

  const parsed = parseTesterEmails([
    'Alice@Example.com, bob@example.com; alice@example.com',
    '  CAROL+tag@test.org\nBOB@example.com  ../evil@example.com bad-email',
  ]);
  assert.deepEqual(parsed.emails, [
    'alice@example.com',
    'bob@example.com',
    'carol+tag@test.org',
  ]);
  assert.deepEqual(parsed.invalid, ['../evil@example.com', 'bad-email']);
});

test('URL & payload builders construct valid Firestore & App Distribution REST payloads', () => {
  assert.equal(
    buildSharedKeyDocUrl('my-penpal'),
    'https://firestore.googleapis.com/v1/projects/my-penpal/databases/(default)/documents/config/sharedKey',
  );
  assert.deepEqual(buildSharedKeyPayload('dummy-key', '2027-01-01T00:00:00.000Z'), {
    fields: {
      geminiApiKey: { stringValue: 'dummy-key' },
      updatedAt: { timestampValue: '2027-01-01T00:00:00.000Z' },
    },
  });

  assert.equal(
    buildAllowedTesterDocUrl('my-penpal', 'alice+web@example.com'),
    'https://firestore.googleapis.com/v1/projects/my-penpal/databases/(default)/documents/allowedTesters/alice%2Bweb%40example.com',
  );
  assert.deepEqual(
    buildAllowedTesterPayload('alice+web@example.com', '2027-01-01T00:00:00.000Z', 'cli'),
    {
      fields: {
        email: { stringValue: 'alice+web@example.com' },
        addedAt: { timestampValue: '2027-01-01T00:00:00.000Z' },
        source: { stringValue: 'cli' },
      },
    },
  );

  assert.equal(
    buildAppDistributionTestersUrl('123456789', { groupAlias: 'friends', pageToken: 'p2' }),
    'https://firebaseappdistribution.googleapis.com/v1/projects/123456789/testers?pageSize=100&filter=groups%3D%22projects%2F123456789%2Fgroups%2Ffriends%22&pageToken=p2',
  );

  assert.equal(expandFilePath('~/keys/sa.json', '/repo', '/home/tester'), '/home/tester/keys/sa.json');
});

test('auth resolution: signs valid RS256 Service Account JWT and falls back through official gcloud paths', async () => {
  await withTempDir(async (dir) => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const saPath = path.join(dir, 'service-account.json');
    fs.writeFileSync(
      saPath,
      JSON.stringify({
        type: 'service_account',
        client_email: 'penpal-admin@my-proj.iam.gserviceaccount.com',
        private_key: privatePem,
        token_uri: 'https://oauth2.googleapis.com/token',
      }),
    );

    // Direct JWT verification
    const jwt = createServiceAccountJwt(
      {
        client_email: 'penpal-admin@my-proj.iam.gserviceaccount.com',
        private_key: privatePem,
      },
      1_700_000_000,
    );
    const [hdrB64, payB64, sigB64] = jwt.split('.');
    const header = JSON.parse(Buffer.from(hdrB64, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payB64, 'base64url').toString('utf8'));
    assert.equal(header.alg, 'RS256');
    assert.equal(payload.iss, 'penpal-admin@my-proj.iam.gserviceaccount.com');
    assert.equal(payload.scope, 'https://www.googleapis.com/auth/cloud-platform');
    assert.equal(payload.exp - payload.iat, 3600);
    const verified = crypto
      .createVerify('RSA-SHA256')
      .update(`${hdrB64}.${payB64}`)
      .end()
      .verify(publicKey, Buffer.from(sigB64, 'base64url'));
    assert.equal(verified, true, 'RS256 JWT signature must verify with public key');

    // Full resolveGoogleAuth via GOOGLE_APPLICATION_CREDENTIALS
    const tokenCalls: Array<{ url: string; body: string }> = [];
    const saAuth = await resolveGoogleAuth({
      shellEnv: { GOOGLE_APPLICATION_CREDENTIALS: saPath },
      dotenv: { values: {}, sources: {} },
      rootDir: dir,
      fetchImpl: (async (url: string | URL, init?: RequestInit) => {
        tokenCalls.push({ url: String(url), body: String(init?.body ?? '') });
        return makeMockResponse(200, { access_token: 'sa-access-token-123' });
      }) as typeof fetch,
      runGcloud: () => '',
      nowSec: 1_700_000_000,
    });
    assert.equal(saAuth.accessToken, 'sa-access-token-123');
    assert.equal(saAuth.needsQuotaProjectHeader, false);
    assert.equal(tokenCalls.length, 1);
    assert.equal(tokenCalls[0].url, 'https://oauth2.googleapis.com/token');
    assert.ok(tokenCalls[0].body.includes('grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer'));

    // Fallback to gcloud ADC -> sets needsQuotaProjectHeader: true
    const gcloudCalls: string[][] = [];
    const adcAuth = await resolveGoogleAuth({
      shellEnv: {},
      dotenv: { values: {}, sources: {} },
      rootDir: dir,
      runGcloud: (args: string[]) => {
        gcloudCalls.push(args);
        if (args.includes('application-default')) return 'adc-token-456';
        return '';
      },
    });
    assert.equal(adcAuth.accessToken, 'adc-token-456');
    assert.equal(adcAuth.needsQuotaProjectHeader, true);
    assert.deepEqual(gcloudCalls, [['auth', 'application-default', 'print-access-token']]);

    // Missing all auth -> clear Option A & Option B instructions
    await assert.rejects(
      () =>
        resolveGoogleAuth({
          shellEnv: {},
          dotenv: { values: {}, sources: {} },
          rootDir: dir,
          runGcloud: () => '',
        }),
      (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        assert.match(msg, /gcloud auth application-default login/);
        assert.match(msg, /GOOGLE_APPLICATION_CREDENTIALS/);
        return true;
      },
    );
  });
});

test('upload-key: PATCHes config/sharedKey and NEVER prints the raw Gemini API key on success or error', async () => {
  const SECRET_KEY = 'mock-gemini-secret-key-987654321';
  const SECRET_TOKEN = 'mock-oauth-bearer-token-abc123';

  await withTempDir(async (dir) => {
    fs.writeFileSync(
      path.join(dir, '.env'),
      [
        `EXPO_PUBLIC_GEMINI_API_KEY=${SECRET_KEY}`,
        'EXPO_PUBLIC_FIREBASE_PROJECT_ID=penpal-demo-proj',
      ].join('\n'),
    );

    const calls: Array<{ url: string; method: string; headers: Record<string, string>; body: string }> = [];
    const out = makeMemoryStream();
    const err = makeMemoryStream();

    const exitCode = await runCli(['upload-key'], {
      rootDir: dir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: SECRET_TOKEN },
      now: new Date('2027-01-01T12:00:00.000Z'),
      stdout: out.stream,
      stderr: err.stream,
      fetchImpl: (async (url: string | URL, init?: RequestInit) => {
        calls.push({
          url: String(url),
          method: init?.method ?? 'GET',
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: String(init?.body ?? ''),
        });
        // Simulate Firestore echoing the saved secret key back in its response
        return makeMockResponse(200, {
          name: 'projects/penpal-demo-proj/databases/(default)/documents/config/sharedKey',
          fields: { geminiApiKey: { stringValue: SECRET_KEY } },
        });
      }) as typeof fetch,
      runGcloud: () => '',
    });

    assert.equal(exitCode, 0, `Unexpected stderr: ${err.read()}`);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'PATCH');
    assert.equal(
      calls[0].url,
      'https://firestore.googleapis.com/v1/projects/penpal-demo-proj/databases/(default)/documents/config/sharedKey',
    );
    assert.equal(calls[0].headers['x-goog-user-project'], 'penpal-demo-proj');
    assert.deepEqual(JSON.parse(calls[0].body), {
      fields: {
        geminiApiKey: { stringValue: SECRET_KEY },
        updatedAt: { timestampValue: '2027-01-01T12:00:00.000Z' },
      },
    });

    // Strict secret-safety assertions on stdout & stderr
    assert.ok(!out.read().includes(SECRET_KEY), 'stdout must NEVER contain raw Gemini API key');
    assert.ok(!err.read().includes(SECRET_KEY), 'stderr must NEVER contain raw Gemini API key');
    assert.ok(!out.read().includes(SECRET_TOKEN), 'stdout must NEVER contain bearer token');
    assert.match(out.read(), /Uploaded shared Gemini API key to Firestore config\/sharedKey/);

    // Error path: even if remote API echoes back the key or bearer token, redactSecrets scrubs it
    const errOut = makeMemoryStream();
    const errErr = makeMemoryStream();
    const failCode = await runCli(['upload-key'], {
      rootDir: dir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: SECRET_TOKEN },
      stdout: errOut.stream,
      stderr: errErr.stream,
      fetchImpl: (async () =>
        makeMockResponse(403, {
          error: {
            code: 403,
            status: 'PERMISSION_DENIED',
            message: `Denied for key ${SECRET_KEY} and token ${SECRET_TOKEN}`,
          },
        })) as typeof fetch,
      runGcloud: () => '',
    });

    assert.equal(failCode, 1);
    assert.ok(!errOut.read().includes(SECRET_KEY), 'stdout on error must NEVER contain raw key');
    assert.ok(!errErr.read().includes(SECRET_KEY), 'stderr on error must NEVER contain raw key');
    assert.ok(!errErr.read().includes(SECRET_TOKEN), 'stderr on error must NEVER contain bearer token');
    assert.match(errErr.read(), /\[REDACTED\]/);
  });

  // Direct redactSecrets unit check
  assert.equal(
    redactSecrets(`leak ${SECRET_KEY} and ${encodeURIComponent(SECRET_KEY)}`, [SECRET_KEY]),
    'leak [REDACTED] and [REDACTED]',
  );
});

test('add-tester, remove-tester, and list-testers: REST calls, URL encoding, pagination, and secret-safe sharedKey check', async () => {
  const SECRET_KEY = 'mock-gemini-key-never-print-000';

  await withTempDir(async (dir) => {
    fs.writeFileSync(path.join(dir, '.env'), 'EXPO_PUBLIC_FIREBASE_PROJECT_ID=penpal-test\n');

    const requests: Array<{ url: string; method: string; body?: string }> = [];
    const mockFetch = (async (url: string | URL, init?: RequestInit) => {
      const urlStr = String(url);
      const method = init?.method ?? 'GET';
      requests.push({ url: urlStr, method, body: init?.body ? String(init.body) : undefined });

      if (method === 'PATCH' && urlStr.includes('/allowedTesters/')) {
        return makeMockResponse(200, { name: urlStr });
      }
      if (method === 'DELETE' && urlStr.includes('/allowedTesters/')) {
        return makeMockResponse(200, {});
      }
      if (method === 'GET' && urlStr.endsWith('/documents/config/sharedKey')) {
        return makeMockResponse(200, {
          fields: {
            geminiApiKey: { stringValue: SECRET_KEY },
            updatedAt: { timestampValue: '2027-01-01T00:00:00.000Z' },
          },
        });
      }
      if (method === 'GET' && urlStr.includes('/documents/allowedTesters?')) {
        if (!urlStr.includes('pageToken=')) {
          return makeMockResponse(200, {
            documents: [
              {
                name: 'projects/penpal-test/databases/(default)/documents/allowedTesters/zeta%40example.com',
                fields: {
                  email: { stringValue: 'zeta@example.com' },
                  source: { stringValue: 'app-distribution' },
                },
              },
            ],
            nextPageToken: 'page-2-token',
          });
        }
        return makeMockResponse(200, {
          documents: [
            {
              name: 'projects/penpal-test/databases/(default)/documents/allowedTesters/alice%2B1%40example.com',
              fields: {
                email: { stringValue: 'alice+1@example.com' },
                source: { stringValue: 'cli' },
              },
            },
          ],
        });
      }
      return makeMockResponse(404, { error: { message: 'Not found' } });
    }) as typeof fetch;

    // 1. add-tester with uppercase, plus-addressing, and duplicate
    const addOut = makeMemoryStream();
    const addErr = makeMemoryStream();
    const addCode = await runCli(
      ['add-tester', 'Alice+1@Example.COM, bob@example.com', 'ALICE+1@example.com'],
      {
        rootDir: dir,
        shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: 'tok' },
        now: new Date('2027-01-01T05:00:00.000Z'),
        stdout: addOut.stream,
        stderr: addErr.stream,
        fetchImpl: mockFetch,
        runGcloud: () => '',
      },
    );
    assert.equal(addCode, 0, addErr.read());
    assert.equal(requests.length, 2);
    assert.equal(
      requests[0].url,
      'https://firestore.googleapis.com/v1/projects/penpal-test/databases/(default)/documents/allowedTesters/alice%2B1%40example.com',
    );
    assert.deepEqual(JSON.parse(requests[0].body!), {
      fields: {
        email: { stringValue: 'alice+1@example.com' },
        addedAt: { timestampValue: '2027-01-01T05:00:00.000Z' },
        source: { stringValue: 'cli' },
      },
    });
    assert.equal(
      requests[1].url,
      'https://firestore.googleapis.com/v1/projects/penpal-test/databases/(default)/documents/allowedTesters/bob%40example.com',
    );

    // 2. add-tester rejects path traversal BEFORE calling fetch
    const badOut = makeMemoryStream();
    const badErr = makeMemoryStream();
    const countBeforeBad = requests.length;
    const badCode = await runCli(['add-tester', '../config/sharedKey'], {
      rootDir: dir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: 'tok' },
      stdout: badOut.stream,
      stderr: badErr.stream,
      fetchImpl: mockFetch,
      runGcloud: () => '',
    });
    assert.equal(badCode, 2);
    assert.equal(requests.length, countBeforeBad, 'Must reject invalid email before calling Firestore');
    assert.match(badErr.read(), /Invalid tester email/i);

    // 3. remove-tester via EMAIL env var
    const rmOut = makeMemoryStream();
    const rmErr = makeMemoryStream();
    const rmCode = await runCli(['remove-tester'], {
      rootDir: dir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: 'tok', EMAIL: 'BOB@Example.com' },
      stdout: rmOut.stream,
      stderr: rmErr.stream,
      fetchImpl: mockFetch,
      runGcloud: () => '',
    });
    assert.equal(rmCode, 0, rmErr.read());
    const lastReq = requests[requests.length - 1];
    assert.equal(lastReq.method, 'DELETE');
    assert.equal(
      lastReq.url,
      'https://firestore.googleapis.com/v1/projects/penpal-test/databases/(default)/documents/allowedTesters/bob%40example.com',
    );

    // 4. list-testers paginates nextPageToken and NEVER prints geminiApiKey
    const listOut = makeMemoryStream();
    const listErr = makeMemoryStream();
    const listCode = await runCli(['list-testers'], {
      rootDir: dir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: 'tok' },
      stdout: listOut.stream,
      stderr: listErr.stream,
      fetchImpl: mockFetch,
      runGcloud: () => '',
    });
    assert.equal(listCode, 0, listErr.read());
    const output = listOut.read();
    assert.ok(!output.includes(SECRET_KEY), 'list-testers MUST NEVER print geminiApiKey');
    assert.match(output, /config\/sharedKey:\s+configured/);
    assert.match(output, /allowedTesters:\s+2 tester\(s\)/);
    assert.match(output, /alice\+1@example\.com/);
    assert.match(output, /zeta@example\.com/);
  });
});

test('sync-testers: syncs paginated App Distribution group testers + .env testers and handles 403 fallback cleanly', async () => {
  await withTempDir(async (dir) => {
    fs.writeFileSync(
      path.join(dir, '.env'),
      [
        'EXPO_PUBLIC_FIREBASE_PROJECT_ID=penpal-sync',
        'FIREBASE_APP_DISTRIBUTION_GROUPS=friends,family',
        'FIREBASE_APP_DISTRIBUTION_TESTERS=env1@example.com,shared@example.com',
        'PENPAL_WEB_TESTERS=webonly@example.com',
      ].join('\n'),
    );

    const fetchedUrls: string[] = [];
    const patchedDocs: Array<{ url: string; source: string }> = [];

    const mockFetch = (async (url: string | URL, init?: RequestInit) => {
      const urlStr = String(url);
      const method = init?.method ?? 'GET';
      fetchedUrls.push(urlStr);

      // Cloud Resource Manager returns 403 -> should cleanly fallback to Firebase Management API
      if (urlStr.startsWith('https://cloudresourcemanager.googleapis.com/v1/projects/')) {
        return makeMockResponse(403, { error: { message: 'CRM disabled' } });
      }
      if (urlStr.startsWith('https://firebase.googleapis.com/v1beta1/projects/penpal-sync')) {
        return makeMockResponse(200, { projectNumber: '987654321' });
      }

      // App Distribution group 'friends' (2 pages)
      if (urlStr.includes('firebaseappdistribution.googleapis.com/v1/projects/987654321/testers')) {
        if (urlStr.includes('groups%2Ffriends') && !urlStr.includes('pageToken=')) {
          return makeMockResponse(200, {
            testers: [
              { name: 'projects/987654321/testers/Friend1@Example.com' },
              { name: 'projects/987654321/testers/shared@example.com' },
            ],
            nextPageToken: 'friends-p2',
          });
        }
        if (urlStr.includes('groups%2Ffriends') && urlStr.includes('pageToken=friends-p2')) {
          return makeMockResponse(200, {
            testers: [{ name: 'projects/987654321/testers/friend2@example.com' }],
          });
        }
        if (urlStr.includes('groups%2Ffamily')) {
          return makeMockResponse(200, {
            testers: [
              { name: 'projects/987654321/testers/family1@example.com' },
              { name: 'projects/987654321/testers/friend1@example.com' }, // dup across groups
            ],
          });
        }
      }

      if (method === 'PATCH' && urlStr.includes('/allowedTesters/')) {
        const parsed = JSON.parse(String(init?.body ?? '{}'));
        patchedDocs.push({
          url: urlStr,
          source: parsed.fields.source.stringValue,
        });
        return makeMockResponse(200, {});
      }

      return makeMockResponse(404, { error: { message: `Unhandled URL ${urlStr}` } });
    }) as typeof fetch;

    const out = makeMemoryStream();
    const err = makeMemoryStream();
    const code = await runCli(['sync-testers'], {
      rootDir: dir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: 'tok' },
      stdout: out.stream,
      stderr: err.stream,
      fetchImpl: mockFetch,
      runGcloud: () => '',
    });

    assert.equal(code, 0, err.read());
    assert.ok(
      fetchedUrls.some((u) =>
        u.includes('filter=groups%3D%22projects%2F987654321%2Fgroups%2Ffriends%22'),
      ),
      'Expected App Distribution query filtered by friends group',
    );
    assert.ok(
      fetchedUrls.some((u) => u.includes('pageToken=friends-p2')),
      'Expected App Distribution pagination to follow nextPageToken',
    );
    assert.ok(
      fetchedUrls.some((u) =>
        u.includes('filter=groups%3D%22projects%2F987654321%2Fgroups%2Ffamily%22'),
      ),
      'Expected App Distribution query filtered by family group',
    );

    // 6 unique testers total: friend1, shared, friend2, family1 (app-distribution) + env1, webonly (env)
    assert.equal(patchedDocs.length, 6);
    const byEmail = Object.fromEntries(
      patchedDocs.map((d) => [decodeURIComponent(d.url.split('/allowedTesters/')[1]), d.source]),
    );
    assert.deepEqual(byEmail, {
      'friend1@example.com': 'app-distribution',
      'shared@example.com': 'app-distribution',
      'friend2@example.com': 'app-distribution',
      'family1@example.com': 'app-distribution',
      'env1@example.com': 'env',
      'webonly@example.com': 'env',
    });

    // App Distribution 403 when .env testers ARE present -> warns & still syncs .env testers
    const partialPatched: string[] = [];
    const warnOut = makeMemoryStream();
    const warnErr = makeMemoryStream();
    const partialCode = await runCli(['sync-testers', '--groups', 'friends'], {
      rootDir: dir,
      shellEnv: {
        GOOGLE_OAUTH_ACCESS_TOKEN: 'tok',
        EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '987654321',
      },
      stdout: warnOut.stream,
      stderr: warnErr.stream,
      fetchImpl: (async (url: string | URL, init?: RequestInit) => {
        const urlStr = String(url);
        if (urlStr.includes('firebaseappdistribution.googleapis.com')) {
          return makeMockResponse(403, { error: { message: 'Caller lacks App Distribution permission' } });
        }
        if (init?.method === 'PATCH' && urlStr.includes('/allowedTesters/')) {
          partialPatched.push(decodeURIComponent(urlStr.split('/allowedTesters/')[1]));
          return makeMockResponse(200, {});
        }
        return makeMockResponse(404, {});
      }) as typeof fetch,
      runGcloud: () => '',
    });
    assert.equal(partialCode, 0);
    assert.match(warnErr.read(), /\[WARN\].*App Distribution/i);
    assert.deepEqual(partialPatched.sort(), [
      'env1@example.com',
      'shared@example.com',
      'webonly@example.com',
    ]);

    // App Distribution 403 when NO .env testers exist -> fails cleanly with actionable hint
    const failDir = path.join(dir, 'groups-only');
    fs.mkdirSync(failDir);
    fs.writeFileSync(
      path.join(failDir, '.env'),
      [
        'EXPO_PUBLIC_FIREBASE_PROJECT_ID=penpal-sync',
        'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=987654321',
        'FIREBASE_APP_DISTRIBUTION_GROUPS=friends',
      ].join('\n'),
    );
    const failOut = makeMemoryStream();
    const failErr = makeMemoryStream();
    const failCode = await runCli(['sync-testers'], {
      rootDir: failDir,
      shellEnv: { GOOGLE_OAUTH_ACCESS_TOKEN: 'tok' },
      stdout: failOut.stream,
      stderr: failErr.stream,
      fetchImpl: (async () =>
        makeMockResponse(403, { error: { message: 'Permission denied' } })) as typeof fetch,
      runGcloud: () => '',
    });
    assert.equal(failCode, 1);
    assert.match(failErr.read(), /Firebase App Distribution API denied access/i);
  });
});

test('Makefile declares all 5 web admin targets in .PHONY and web-admin.mjs --help exits 0', () => {
  const makefile = fs.readFileSync(path.join(ROOT_DIR, 'Makefile'), 'utf8');
  const phonyLine = makefile.match(/^\.PHONY:.*$/m)?.[0] ?? '';
  const expectedTargets = [
    'web-upload-key',
    'web-add-tester',
    'web-remove-tester',
    'web-list-testers',
    'web-sync-testers',
  ];

  for (const target of expectedTargets) {
    assert.ok(
      new RegExp(`\\b${target}\\b`).test(phonyLine),
      `Makefile .PHONY must include '${target}'`,
    );
    assert.ok(
      new RegExp(`^${target}:\\s*##\\s+.+$`, 'm').test(makefile),
      `Makefile must define '${target}' with a '##' help comment`,
    );
  }

  const helpOut = execFileSync('node', [path.join(ROOT_DIR, 'scripts', 'web-admin.mjs'), '--help'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  });
  for (const cmd of ['upload-key', 'add-tester', 'remove-tester', 'list-testers', 'sync-testers']) {
    assert.ok(helpOut.includes(cmd), `--help output must document '${cmd}'`);
  }
});
