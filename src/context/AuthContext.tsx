import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import {
  getFirebaseAuth,
  getGoogleOAuthClientIds,
  hasNativeGoogleOAuthConfig,
  isFirebaseConfigured,
} from '@/services/firebase';
import {
  purgeLegacyCloudUserProfileDoc,
  type CloudUserProfile,
} from '@/services/firebaseSync';
import {
  configureNativeGoogleSignIn,
  isNativeGoogleSignInAvailable,
  signInWithNativeGoogle,
  signOutNativeGoogle,
} from '@/services/nativeGoogleSignIn';

WebBrowser.maybeCompleteAuthSession();

interface AuthContextValue {
  firebaseConfigured: boolean;
  nativeGoogleConfigured: boolean;
  authReady: boolean;
  signingIn: boolean;
  user: CloudUserProfile | null;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toUserProfile(firebaseUser: User): CloudUserProfile {
  return {
    uid: firebaseUser.uid,
    displayName: firebaseUser.displayName,
    email: firebaseUser.email,
    photoURL: firebaseUser.photoURL,
  };
}

function formatAuthError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: string }).code);
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google sign-in was cancelled.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Add this domain to Authorized Domains in Firebase Authentication settings.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Enable Google Sign-In under Firebase Console → Authentication → Sign-in method.';
    }
  }
  return err instanceof Error ? err.message : 'Could not complete Google sign-in.';
}

interface NativeGoogleBridgeProps {
  onRegisterPrompt: (promptFn: (() => Promise<void>) | null) => void;
  onSuccessIdToken: (idToken: string) => void;
  onFailure: (message: string) => void;
}

/**
 * Fallback browser-based OAuth bridge for Expo Go / builds without the native
 * @react-native-google-signin/google-signin TurboModule linked.
 */
function ExpoAuthSessionGoogleBridge({
  onRegisterPrompt,
  onSuccessIdToken,
  onFailure,
}: NativeGoogleBridgeProps) {
  const ids = getGoogleOAuthClientIds();
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: ids.iosClientId,
    androidClientId: ids.androidClientId,
    webClientId: ids.webClientId,
    selectAccount: true,
  });

  useEffect(() => {
    if (!request) {
      onRegisterPrompt(null);
      return;
    }
    onRegisterPrompt(async () => {
      const result = await promptAsync();
      if (result.type === 'cancel' || result.type === 'dismiss') {
        onFailure('Google sign-in was cancelled.');
      } else if (result.type === 'error') {
        onFailure(result.error?.message || 'Google sign-in failed.');
      }
    });
    return () => {
      onRegisterPrompt(null);
    };
  }, [onFailure, onRegisterPrompt, promptAsync, request]);

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken =
        response.params?.id_token || response.authentication?.idToken || undefined;
      if (idToken) {
        onSuccessIdToken(idToken);
      } else {
        onFailure('Google did not return an ID token. Check your OAuth client IDs.');
      }
    }
  }, [onFailure, onSuccessIdToken, response]);

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseConfigured = isFirebaseConfigured();
  const nativeGoogleConfigured = hasNativeGoogleOAuthConfig();
  const useNativeSdk = Platform.OS !== 'web' && isNativeGoogleSignInAvailable();

  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [signingIn, setSigningIn] = useState(false);
  const [user, setUser] = useState<CloudUserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const fallbackPromptRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (useNativeSdk && firebaseConfigured) {
      configureNativeGoogleSignIn(getGoogleOAuthClientIds());
    }
  }, [firebaseConfigured, useNativeSdk]);

  useEffect(() => {
    if (!firebaseConfigured) {
      setAuthReady(true);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthReady(true);
      return;
    }

    // Complete any pending web redirect login seamlessly.
    if (Platform.OS === 'web') {
      getRedirectResult(auth).catch((err) => {
        setAuthError(formatAuthError(err));
      });
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const profile = toUserProfile(firebaseUser);
        setUser(profile);
        purgeLegacyCloudUserProfileDoc(profile.uid).catch(() => {});
      } else {
        setUser(null);
      }
      setAuthReady(true);
      setSigningIn(false);
    });

    return unsubscribe;
  }, [firebaseConfigured]);

  const handleRegisterFallbackPrompt = useCallback((fn: (() => Promise<void>) | null) => {
    fallbackPromptRef.current = fn;
  }, []);

  const signInWithGoogleIdToken = useCallback(async (idToken: string) => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    setSigningIn(true);
    setAuthError(null);
    try {
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleFallbackIdToken = useCallback(
    (idToken: string) => {
      void signInWithGoogleIdToken(idToken);
    },
    [signInWithGoogleIdToken],
  );

  const handleFallbackFailure = useCallback((message: string) => {
    setSigningIn(false);
    setAuthError(message);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!firebaseConfigured) {
      setAuthError('Add your EXPO_PUBLIC_FIREBASE_* keys to .env to enable Google login.');
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthError('Firebase Auth could not initialize.');
      return;
    }

    if (Platform.OS === 'web') {
      setSigningIn(true);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await signInWithPopup(auth, provider);
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        if (code === 'auth/popup-blocked') {
          try {
            await signInWithRedirect(auth, provider);
            return;
          } catch (redirectErr) {
            setAuthError(formatAuthError(redirectErr));
          }
        } else {
          setAuthError(formatAuthError(err));
        }
      } finally {
        setSigningIn(false);
      }
      return;
    }

    // Prefer native Google Play Services / GoogleSignIn SDK on standalone Android/iOS builds.
    if (useNativeSdk) {
      setSigningIn(true);
      const nativeResult = await signInWithNativeGoogle(getGoogleOAuthClientIds());
      if (nativeResult.type === 'success') {
        await signInWithGoogleIdToken(nativeResult.idToken);
        return;
      }
      if (nativeResult.type === 'cancelled') {
        setSigningIn(false);
        return;
      }
      if (nativeResult.type === 'error') {
        setAuthError(nativeResult.message);
        setSigningIn(false);
        return;
      }
      // If native module unexpectedly reported unavailable, fall through to expo-auth-session.
      setSigningIn(false);
    }

    if (!nativeGoogleConfigured || !fallbackPromptRef.current) {
      setAuthError(
        'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env for native Google login.',
      );
      return;
    }

    setSigningIn(true);
    try {
      await fallbackPromptRef.current();
    } catch (err) {
      setAuthError(formatAuthError(err));
      setSigningIn(false);
    }
  }, [firebaseConfigured, nativeGoogleConfigured, signInWithGoogleIdToken, useNativeSdk]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      await signOutNativeGoogle();
      await firebaseSignOut(auth);
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseConfigured,
        nativeGoogleConfigured,
        authReady,
        signingIn,
        user,
        authError,
        signInWithGoogle,
        signOut,
        clearAuthError,
      }}>
      {!useNativeSdk && Platform.OS !== 'web' && firebaseConfigured && nativeGoogleConfigured ? (
        <ExpoAuthSessionGoogleBridge
          onRegisterPrompt={handleRegisterFallbackPrompt}
          onSuccessIdToken={handleFallbackIdToken}
          onFailure={handleFallbackFailure}
        />
      ) : null}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
