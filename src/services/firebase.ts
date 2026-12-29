import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, Persistence } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';

export interface GoogleOAuthClientIds {
  iosClientId?: string;
  androidClientId?: string;
  webClientId?: string;
}

function readFirebaseOptions(): FirebaseOptions | null {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const storageBucket = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}

export function isFirebaseConfigured(): boolean {
  return readFirebaseOptions() !== null;
}

export function getGoogleOAuthClientIds(): GoogleOAuthClientIds {
  return {
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || undefined,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined,
  };
}

export function hasNativeGoogleOAuthConfig(): boolean {
  const ids = getGoogleOAuthClientIds();
  if (Platform.OS === 'ios') {
    return Boolean(ids.iosClientId || ids.webClientId);
  }
  if (Platform.OS === 'android') {
    return Boolean(ids.androidClientId || ids.webClientId);
  }
  return true;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (cachedApp) return cachedApp;
  const options = readFirebaseOptions();
  if (!options) return null;

  cachedApp = getApps().length > 0 ? getApp() : initializeApp(options);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseApp();
  if (!app) return null;

  if (Platform.OS === 'web') {
    cachedAuth = FirebaseAuth.getAuth(app);
    return cachedAuth;
  }

  // On iOS/Android, Firebase's React Native bundle exposes `getReactNativePersistence`.
  const rnPersistenceFactory = (
    FirebaseAuth as unknown as {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
    }
  ).getReactNativePersistence;

  if (typeof rnPersistenceFactory === 'function') {
    try {
      cachedAuth = FirebaseAuth.initializeAuth(app, {
        persistence: rnPersistenceFactory(AsyncStorage),
      });
      return cachedAuth;
    } catch {
      // Falls back to existing Auth instance during Fast Refresh / hot reload.
      cachedAuth = FirebaseAuth.getAuth(app);
      return cachedAuth;
    }
  }

  cachedAuth = FirebaseAuth.getAuth(app);
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseApp();
  if (!app) return null;

  cachedDb = getFirestore(app);
  return cachedDb;
}
