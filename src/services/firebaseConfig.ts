import type { FirebaseOptions } from 'firebase/app';

export interface PlatformFirebaseEnv {
  platformApiKey?: string;
  sharedApiKey?: string;
  platformAppId?: string;
  sharedAppId?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

function clean(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Resolves Firebase SDK initialization options for a given React Native / Web platform.
 *
 * On Web (`platformOS === 'web'`), Firebase Auth and Cloud Firestore only require
 * `apiKey` + `projectId` (with `authDomain` defaulting to `${projectId}.firebaseapp.com`).
 * `appId` is optional on Web (only required for Analytics/Installations) and is omitted
 * cleanly when unset/blank so builds that only set Android/iOS App IDs still enable
 * Google Sign-In, WebAuthGate, and Cloud Sync.
 *
 * Native platforms (`android` / `ios`) continue to require `appId` alongside `apiKey`
 * and `projectId`.
 */
export function resolveFirebaseOptions(
  platformOS: string,
  env: PlatformFirebaseEnv,
): FirebaseOptions | null {
  const apiKey = clean(env.platformApiKey) || clean(env.sharedApiKey);
  const projectId = clean(env.projectId);
  const appId = clean(env.platformAppId) || clean(env.sharedAppId);
  const authDomain = clean(env.authDomain);
  const storageBucket = clean(env.storageBucket);
  const messagingSenderId = clean(env.messagingSenderId);

  if (!apiKey || !projectId) {
    return null;
  }

  if (platformOS !== 'web' && !appId) {
    return null;
  }

  const options: FirebaseOptions = {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
  };

  if (storageBucket) {
    options.storageBucket = storageBucket;
  }
  if (messagingSenderId) {
    options.messagingSenderId = messagingSenderId;
  }
  if (appId) {
    options.appId = appId;
  }

  return options;
}
