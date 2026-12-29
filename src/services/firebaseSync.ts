import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';

import { getFirebaseDb } from '@/services/firebase';
import type { AppSettings, PenpalConversation, SavedPhrase } from '@/types/penpal';
import {
  applyRemoteSettings,
  isEmptyStarterConversation,
  mergeConversations,
  mergePhrases,
  pickSyncableSettings,
  sanitizeConversationForCloud,
  sanitizePhraseForCloud,
  stripUndefinedDeep,
  type SyncableSettings,
} from '@/utils/syncMerge';

export interface CloudUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface CloudSyncResult {
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
  settings: AppSettings;
  syncedAt: string;
}

function userRootRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid);
}

function preferencesDocRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid, 'meta', 'preferences');
}

function conversationsCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'conversations');
}

function phrasesCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'phrases');
}

export async function upsertCloudUserProfile(profile: CloudUserProfile): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  await setDoc(
    userRootRef(profile.uid),
    stripUndefinedDeep({
      uid: profile.uid,
      displayName: profile.displayName ?? null,
      email: profile.email ?? null,
      photoURL: profile.photoURL ?? null,
      lastSeenAt: serverTimestamp(),
    }),
    { merge: true },
  );
}

export async function pushConversationToCloud(
  uid: string,
  conversation: PenpalConversation,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  if (isEmptyStarterConversation(conversation)) return;

  const ref = doc(db, 'users', uid, 'conversations', conversation.id);
  await setDoc(ref, sanitizeConversationForCloud(conversation), { merge: true });
}

export async function deleteConversationFromCloud(
  uid: string,
  conversationId: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const ref = doc(db, 'users', uid, 'conversations', conversationId);
  await deleteDoc(ref);
}

export async function pushPhraseToCloud(uid: string, phrase: SavedPhrase): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const ref = doc(db, 'users', uid, 'phrases', phrase.id);
  await setDoc(ref, sanitizePhraseForCloud(phrase), { merge: true });
}

export async function deletePhraseFromCloud(uid: string, phraseId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const ref = doc(db, 'users', uid, 'phrases', phraseId);
  await deleteDoc(ref);
}

export async function pushSettingsToCloud(uid: string, settings: AppSettings): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  await setDoc(preferencesDocRef(uid), stripUndefinedDeep(pickSyncableSettings(settings)), {
    merge: true,
  });
}

/**
 * Bidirectional merge-sync between local AsyncStorage progress and Cloud Firestore.
 * Pulls remote conversations, phrases, and non-secret settings, merges with local data
 * without losing local audio URIs or API keys, and pushes merged records back to Firestore.
 */
export async function syncFullProgressWithCloud(params: {
  uid: string;
  localConversations: PenpalConversation[];
  localPhrases: SavedPhrase[];
  localSettings: AppSettings;
}): Promise<CloudSyncResult> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const { uid, localConversations, localPhrases, localSettings } = params;

  const [prefSnap, convSnap, phraseSnap] = await Promise.all([
    getDoc(preferencesDocRef(uid)),
    getDocs(conversationsCollectionRef(uid)),
    getDocs(phrasesCollectionRef(uid)),
  ]);

  const remoteSettings = prefSnap.exists()
    ? (prefSnap.data() as Partial<SyncableSettings>)
    : null;

  const remoteConversations: PenpalConversation[] = convSnap.docs.map(
    (d) => d.data() as PenpalConversation,
  );
  const remotePhrases: SavedPhrase[] = phraseSnap.docs.map((d) => d.data() as SavedPhrase);

  const mergedConversations = mergeConversations(localConversations, remoteConversations);
  const mergedPhrases = mergePhrases(localPhrases, remotePhrases);
  const mergedSettings = applyRemoteSettings(localSettings, remoteSettings);

  // Batch-push any conversations with real turns, saved phrases, and preferences to Firestore.
  const batch = writeBatch(db);
  let writeCount = 0;

  batch.set(
    preferencesDocRef(uid),
    stripUndefinedDeep(pickSyncableSettings(mergedSettings)),
    { merge: true },
  );
  writeCount += 1;

  for (const conv of mergedConversations) {
    if (isEmptyStarterConversation(conv)) continue;
    if (writeCount >= 450) break;
    const ref = doc(db, 'users', uid, 'conversations', conv.id);
    batch.set(ref, sanitizeConversationForCloud(conv), { merge: true });
    writeCount += 1;
  }

  for (const phrase of mergedPhrases) {
    if (writeCount >= 490) break;
    const ref = doc(db, 'users', uid, 'phrases', phrase.id);
    batch.set(ref, sanitizePhraseForCloud(phrase), { merge: true });
    writeCount += 1;
  }

  await batch.commit();

  return {
    conversations: mergedConversations,
    phrases: mergedPhrases,
    settings: mergedSettings,
    syncedAt: new Date().toISOString(),
  };
}
