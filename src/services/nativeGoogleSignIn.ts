import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import type { GoogleOAuthClientIds } from '@/services/firebase';

export type NativeGoogleSignInResult =
  | { type: 'success'; idToken: string }
  | { type: 'cancelled' }
  | { type: 'unavailable' }
  | { type: 'error'; message: string };

let configuredForWebClientId: string | null = null;

/**
 * Checks whether the native RNGoogleSignin module is linked in this binary.
 * Returns false in Expo Go (where we gracefully fall back to expo-auth-session).
 */
export function isNativeGoogleSignInAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    if (TurboModuleRegistry?.get?.('RNGoogleSignin')) {
      return true;
    }
  } catch {
    // Ignore and check legacy NativeModules bridge below.
  }
  return Boolean(NativeModules?.RNGoogleSignin);
}

export function configureNativeGoogleSignIn(ids: GoogleOAuthClientIds): boolean {
  if (!isNativeGoogleSignInAvailable()) return false;
  const webClientId = ids.webClientId?.trim();
  if (!webClientId) return false;
  if (configuredForWebClientId === webClientId) return true;

  try {
    GoogleSignin.configure({
      webClientId,
      iosClientId: ids.iosClientId?.trim() || undefined,
    });
    configuredForWebClientId = webClientId;
    return true;
  } catch {
    return false;
  }
}

export async function signInWithNativeGoogle(
  ids: GoogleOAuthClientIds,
): Promise<NativeGoogleSignInResult> {
  if (!isNativeGoogleSignInAvailable()) {
    return { type: 'unavailable' };
  }

  if (!ids.webClientId?.trim()) {
    return {
      type: 'error',
      message: 'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env for native Google Sign-In.',
    };
  }

  try {
    configureNativeGoogleSignIn(ids);
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) {
      return { type: 'cancelled' };
    }
    if (isSuccessResponse(response)) {
      const idToken = response.data.idToken;
      if (idToken) {
        return { type: 'success', idToken };
      }
      return {
        type: 'error',
        message:
          'Google Sign-In succeeded without an ID token. Verify EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env.',
      };
    }

    return { type: 'cancelled' };
  } catch (err) {
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        return { type: 'cancelled' };
      }
      if (err.code === statusCodes.IN_PROGRESS) {
        return { type: 'error', message: 'Google Sign-In is already in progress.' };
      }
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return {
          type: 'error',
          message: 'Google Play Services is unavailable or outdated on this device.',
        };
      }
      if (String(err.code) === '10' || err.message?.includes('DEVELOPER_ERROR')) {
        return {
          type: 'error',
          message:
            'Google Sign-In configuration mismatch (DEVELOPER_ERROR). Check that your Android SHA-1 and package name (com.penpal.app) are added in Firebase Console.',
        };
      }
    }
    return {
      type: 'error',
      message: err instanceof Error ? err.message : 'Native Google Sign-In failed.',
    };
  }
}

export async function signOutNativeGoogle(): Promise<void> {
  if (!isNativeGoogleSignInAvailable()) return;
  try {
    await GoogleSignin.signOut();
  } catch {
    // Ignore native sign-out errors if user was signed in via another method.
  }
}
