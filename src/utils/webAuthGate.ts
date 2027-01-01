/**
 * Pure, Node-importable state machine for the hosted Web sign-in & E2EE passcode gate.
 *
 * Keeps all stage-selection and background-work gating rules deterministic and directly
 * unit-testable under `node --test` without pulling in React Native or Expo modules.
 */

export type WebGateSharedKeyStatus =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'unauthorized'
  | 'missing'
  | 'error';

export type WebGateCloudEncryptionState =
  | 'none'
  | 'checking'
  | 'needs_setup'
  | 'needs_unlock'
  | 'unlocked';

export type WebGateCloudSyncStatus = 'idle' | 'locked' | 'syncing' | 'synced' | 'error';

export type WebAuthGateStage =
  | 'open'
  | 'loading'
  | 'sign_in'
  | 'unauthorized'
  | 'checking_passcode'
  | 'passcode_error'
  | 'setup_passcode'
  | 'unlock_passcode';

export interface WebAuthGateActiveParams {
  platformOs: string;
  firebaseConfigured: boolean;
  requireAuthEnv?: string;
}

/**
 * Returns true only on hosted Web builds where Firebase is configured and
 * `EXPO_PUBLIC_WEB_REQUIRE_AUTH` has not explicitly disabled the login gate.
 */
export function isWebAuthGateActive({
  platformOs,
  firebaseConfigured,
  requireAuthEnv,
}: WebAuthGateActiveParams): boolean {
  return platformOs === 'web' && firebaseConfigured && requireAuthEnv !== 'false';
}

export interface ResolveWebAuthGateStageParams {
  isGateActive: boolean;
  authReady: boolean;
  hydrated: boolean;
  hasUser: boolean;
  webSharedKeyStatus: WebGateSharedKeyStatus;
  allowByokBypass: boolean;
  hasManualGeminiKey: boolean;
  cloudEncryptionState: WebGateCloudEncryptionState;
  cloudSyncStatus?: WebGateCloudSyncStatus;
}

/**
 * Resolves which blocking stage `WebAuthGate` should display, or `'open'` once the
 * learner has completed Google Sign-In, tester/BYOK access, and E2EE sync passcode setup/unlock.
 */
export function resolveWebAuthGateStage(
  params: ResolveWebAuthGateStageParams,
): WebAuthGateStage {
  if (!params.isGateActive) {
    return 'open';
  }

  // 1. Wait for Firebase Auth, local hydration, or host-provisioned shared Gemini key lookup.
  if (
    !params.authReady ||
    !params.hydrated ||
    (params.hasUser && params.webSharedKeyStatus === 'loading')
  ) {
    return 'loading';
  }

  // 2. Signed out -> welcoming stationery Google Sign-In card.
  if (!params.hasUser) {
    return 'sign_in';
  }

  // 3. Signed in, not on host tester allowlist, and no BYOK bypass or manual key yet.
  if (
    params.webSharedKeyStatus === 'unauthorized' &&
    !params.allowByokBypass &&
    !params.hasManualGeminiKey
  ) {
    return 'unauthorized';
  }

  // 4. Mandatory E2EE sync passcode verification / creation / unlock before entering the app.
  if (params.cloudEncryptionState === 'unlocked') {
    return 'open';
  }
  if (params.cloudEncryptionState === 'needs_setup') {
    return 'setup_passcode';
  }
  if (params.cloudEncryptionState === 'needs_unlock') {
    return 'unlock_passcode';
  }

  // 'checking' or 'none' (pre-check frame or transient Firestore error while fetching envelope).
  if (params.cloudSyncStatus === 'error') {
    return 'passcode_error';
  }

  return 'checking_passcode';
}

export interface WebAuthGatePendingParams {
  isGateActive: boolean;
  authReady: boolean;
  hasUser: boolean;
  webSharedKeyStatus: WebGateSharedKeyStatus;
  cloudEncryptionState: WebGateCloudEncryptionState;
}

/**
 * Returns true while hosted Web background work (Gemini voice prewarm, local context refresh,
 * starter opener generation) must pause behind the login & E2EE passcode gate.
 */
export function isWebAuthGatePending(params: WebAuthGatePendingParams): boolean {
  if (!params.isGateActive) {
    return false;
  }
  return (
    !params.authReady ||
    !params.hasUser ||
    params.webSharedKeyStatus === 'loading' ||
    params.cloudEncryptionState !== 'unlocked'
  );
}
