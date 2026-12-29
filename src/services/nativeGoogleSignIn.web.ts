import type { GoogleOAuthClientIds } from '@/services/firebase';

export type NativeGoogleSignInResult =
  | { type: 'success'; idToken: string }
  | { type: 'cancelled' }
  | { type: 'unavailable' }
  | { type: 'error'; message: string };

export function isNativeGoogleSignInAvailable(): boolean {
  return false;
}

export function configureNativeGoogleSignIn(_ids: GoogleOAuthClientIds): boolean {
  return false;
}

export async function signInWithNativeGoogle(
  _ids: GoogleOAuthClientIds,
): Promise<NativeGoogleSignInResult> {
  return { type: 'unavailable' };
}

export async function signOutNativeGoogle(): Promise<void> {
  // No-op on web; Firebase Auth handles sign-out directly.
}
