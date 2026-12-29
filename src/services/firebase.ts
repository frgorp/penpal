import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, Persistence } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { Platform } from 'react-native';

export interface GoogleOAuthClientIds {
  iosClientId?: string;
  androidClientId?: string;
  webClientId?: string;
}

function readFirebaseOptions(): FirebaseOptions | null {
  // Static `process.env.EXPO_PUBLIC_*` reads are required so Expo/Metro inlines them at build time.
  const sharedApiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const sharedAppId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();

  const platformApiKey =
    Platform.OS === 'android'
      ? process.env.EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY?.trim()
      : Platform.OS === 'ios'
        ? process.env.EXPO_PUBLIC_FIREBASE_IOS_API_KEY?.trim()
        : process.env.EXPO_PUBLIC_FIREBASE_WEB_API_KEY?.trim();

  const platformAppId =
    Platform.OS === 'android'
      ? process.env.EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID?.trim()
      : Platform.OS === 'ios'
        ? process.env.EXPO_PUBLIC_FIREBASE_IOS_APP_ID?.trim()
        : process.env.EXPO_PUBLIC_FIREBASE_WEB_APP_ID?.trim();

  const apiKey = platformApiKey || sharedApiKey;
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const storageBucket = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const appId = platformAppId || sharedAppId;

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

  if (Platform.OS === 'web') {
    cachedDb = getFirestore(app);
    return cachedDb;
  }

  // On React Native (Android/iOS), Firestore's default WebChannel streaming fails on RN's
  // fetch/XHR stack with "Failed to get document because the client is offline".
  // Long polling is Firebase's recommended transport for React Native.
  try {
    cachedDb = initializeFirestore(app, {
      experimentalForceLongPolling: true,
    });
    return cachedDb;
  } catch {
    // Falls back to existing Firestore instance during Fast Refresh / hot reload.
    cachedDb = getFirestore(app);
    return cachedDb;
  }
}
