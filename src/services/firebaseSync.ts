import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';

import { ALL_LANGUAGES, isSupportedLanguageCode } from '@/languages/registry';
import { getFirebaseDb } from '@/services/firebase';
import type {
  AppSettings,
  DialectProgress,
  LanguageCode,
  PenpalConversation,
  PenpalFact,
  PhraseFamiliarity,
  ProficiencyLevel,
  SavedPhrase,
} from '@/types/penpal';
import {
  decryptConversationDoc,
  decryptDialectProgressDoc,
  decryptPhraseDoc,
  encryptConversationDoc,
  encryptDialectProgressDoc,
  encryptPhraseDoc,
  isValidCloudEncryptionEnvelope,
  type CloudEncryptionEnvelope,
} from '@/utils/cloudEncryption';
import { mergePenpalFactLists, sanitizePenpalFacts } from '@/utils/penpalMemory';
import {
  applyRemoteSettings,
  buildDialectProgressSummary,
  collectTargetSyncDialects,
  groupConversationsByDialect,
  groupPhrasesByDialect,
  isEmptyStarterConversation,
  mergeCardFamiliarity,
  mergeConversations,
  mergeDialectProgress,
  mergeLearnerMemoryLists,
  mergePhrases,
  pickSyncableSettings,
  sanitizeLearnerMemoryList,
  stripUndefinedDeep,
  type SyncableSettings,
} from '@/utils/syncMerge';

export interface CloudUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface DialectCloudSyncResult {
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
  progress: DialectProgress;
  syncedAt: string;
}

export interface CloudSyncResult {
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
  settings: AppSettings;
  dialectProgressByLanguage: Partial<Record<LanguageCode, DialectProgress>>;
  cardFamiliarityByLanguage: Partial<Record<LanguageCode, Record<string, PhraseFamiliarity>>>;
  syncedAt: string;
}

export type SharedGeminiKeyResult =
  | { status: 'ok'; apiKey: string }
  | { status: 'unauthorized' | 'missing' | 'error' };

/**
 * Fetches the host-provisioned Gemini API key from `config/sharedKey` for an
 * allowlisted Google tester. Firestore security rules enforce that only verified
 * accounts present in `allowedTesters/{email}` can read this document.
 */
export async function fetchSharedGeminiApiKey(): Promise<SharedGeminiKeyResult> {
  const db = getFirebaseDb();
  if (!db) {
    return { status: 'error' };
  }

  try {
    const snap = await getDoc(doc(db, 'config', 'sharedKey'));
    if (!snap.exists()) {
      return { status: 'missing' };
    }
    const data = snap.data() as Record<string, unknown> | undefined;
    if (data && typeof data.geminiApiKey === 'string' && data.geminiApiKey.trim()) {
      return { status: 'ok', apiKey: data.geminiApiKey.trim() };
    }
    return { status: 'missing' };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '').toLowerCase()
        : '';
    const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (
      code.includes('permission-denied') ||
      code.includes('unauthenticated') ||
      message.includes('permission-denied') ||
      message.includes('missing or insufficient permissions') ||
      message.includes('unauthenticated')
    ) {
      return { status: 'unauthorized' };
    }
    return { status: 'error' };
  }
}

interface BatchedSetOp {
  ref: DocumentReference;
  data: Record<string, unknown>;
  /** Set `false` for encrypted docs so legacy plaintext fields are completely purged on overwrite. */
  merge: boolean;
}

function userRootRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid);
}

function metaCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'meta');
}

function preferencesDocRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid, 'meta', 'preferences');
}

function encryptionDocRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid, 'meta', 'encryption');
}

function dialectsCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'dialects');
}

function dialectDocRef(uid: string, language: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid, 'dialects', language);
}

function dialectConversationsCollectionRef(uid: string, language: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'dialects', language, 'conversations');
}

function dialectPhrasesCollectionRef(uid: string, language: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'dialects', language, 'phrases');
}

function legacyConversationsCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'conversations');
}

function legacyPhrasesCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'phrases');
}

function latestIso(a?: string, b?: string): string | undefined {
  if (!a) return b;
  if (!b) return a;
  return b.localeCompare(a) > 0 ? b : a;
}

function normalizeRemoteDialectProgress(
  language: LanguageCode,
  raw: Partial<DialectProgress> | undefined,
): DialectProgress | undefined {
  if (!raw) return undefined;
  const weakSoundHints = sanitizeLearnerMemoryList(raw.weakSoundHints);
  const recentBridgedWords = sanitizeLearnerMemoryList(raw.recentBridgedWords);
  const penpalFacts = sanitizePenpalFacts(raw.penpalFacts);
  return stripUndefinedDeep({
    language,
    level: raw.level ?? 'seedling',
    ...(typeof raw.levelCheckedAt === 'string' && raw.levelCheckedAt
      ? { levelCheckedAt: raw.levelCheckedAt }
      : {}),
    ...(typeof raw.lastPracticedAt === 'string' && raw.lastPracticedAt
      ? { lastPracticedAt: raw.lastPracticedAt }
      : {}),
    conversationCount: typeof raw.conversationCount === 'number' ? raw.conversationCount : 0,
    phraseCount: typeof raw.phraseCount === 'number' ? raw.phraseCount : 0,
    naturalPhraseCount: typeof raw.naturalPhraseCount === 'number' ? raw.naturalPhraseCount : 0,
    ...(raw.cardFamiliarity ? { cardFamiliarity: mergeCardFamiliarity(raw.cardFamiliarity) } : {}),
    ...(weakSoundHints.length > 0 ? { weakSoundHints } : {}),
    ...(recentBridgedWords.length > 0 ? { recentBridgedWords } : {}),
    ...(penpalFacts.length > 0 ? { penpalFacts } : {}),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  });
}

function hasDialectActivity(params: {
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
  level: ProficiencyLevel;
  levelCheckedAt?: string;
  levelUpdatedAt?: string;
  cardFamiliarity?: Record<string, PhraseFamiliarity>;
  weakSoundHints?: string[];
  recentBridgedWords?: string[];
  penpalFacts?: PenpalFact[];
}): boolean {
  return (
    params.conversations.some((c) => !isEmptyStarterConversation(c)) ||
    params.phrases.length > 0 ||
    Boolean(params.levelCheckedAt) ||
    Boolean(params.levelUpdatedAt) ||
    Object.keys(params.cardFamiliarity ?? {}).length > 0 ||
    (params.weakSoundHints?.length ?? 0) > 0 ||
    (params.recentBridgedWords?.length ?? 0) > 0 ||
    (params.penpalFacts?.length ?? 0) > 0 ||
    params.level !== 'seedling'
  );
}

async function commitBatchedSets(
  db: NonNullable<ReturnType<typeof getFirebaseDb>>,
  ops: BatchedSetOp[],
): Promise<void> {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    for (const op of chunk) {
      if (op.merge) {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.set(op.ref, op.data);
      }
    }
    await batch.commit();
  }
}

async function commitBatchedDeletes(
  db: NonNullable<ReturnType<typeof getFirebaseDb>>,
  refs: DocumentReference[],
): Promise<void> {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = refs.slice(i, i + CHUNK_SIZE);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

/**
 * Loads the user's E2EE envelope (`users/{uid}/meta/encryption`), or `null` if not yet set up.
 */
export async function fetchCloudEncryptionEnvelope(
  uid: string,
): Promise<CloudEncryptionEnvelope | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const snap = await getDoc(encryptionDocRef(uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return isValidCloudEncryptionEnvelope(data) ? data : null;
}

/**
 * Saves the user's E2EE envelope (`users/{uid}/meta/encryption`) containing ONLY the PBKDF2 salt,
 * passphrase-wrapped master DEK, and encrypted verification sentinel.
 */
export async function saveCloudEncryptionEnvelope(
  uid: string,
  envelope: CloudEncryptionEnvelope,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  await setDoc(encryptionDocRef(uid), stripUndefinedDeep(envelope));
}

/**
 * Removes any legacy `users/{uid}` root document that previously stored Google profile PII
 * (displayName, email, photoURL, uid). Penpal never stores user PII in Firestore — Firebase Auth
 * already holds session profile info on-device, and Firestore only stores learning data under
 * `users/{uid}/meta/*` and `users/{uid}/dialects/*` (keyed by Auth UID solely for Security Rules).
 */
export async function purgeLegacyCloudUserProfileDoc(uid: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  await deleteDoc(userRootRef(uid)).catch(() => {});
}

/**
 * Permanently deletes ALL cloud Firestore documents for `uid`:
 * - Every per-dialect doc plus nested `conversations` and `phrases` subcollections
 * - Any legacy flat `conversations` and `phrases` collections
 * - Every `meta/*` document (`meta/preferences`, `meta/encryption`, any legacy `meta/profile`
 *   or `meta/settings`), and any legacy root `users/{uid}` doc
 * Works even if the user forgot their encryption passphrase and is idempotent when
 * subcollections or documents do not exist.
 */
export async function deleteAllCloudUserData(uid: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const [metaSnap, dialectsSnap, legacyConvSnap, legacyPhraseSnap] = await Promise.all([
    getDocs(metaCollectionRef(uid)),
    getDocs(dialectsCollectionRef(uid)),
    getDocs(legacyConversationsCollectionRef(uid)),
    getDocs(legacyPhrasesCollectionRef(uid)),
  ]);

  const dialectIds = new Set<string>(ALL_LANGUAGES);
  for (const d of dialectsSnap.docs) {
    dialectIds.add(d.id);
  }

  const refsByPath = new Map<string, DocumentReference>();
  const addRef = (ref: DocumentReference) => {
    refsByPath.set(ref.path, ref);
  };

  // Query every dialect's conversations & phrases subcollections in parallel so even
  // orphaned subcollections without parent dialect docs are completely removed.
  const perDialectRefs = await Promise.all(
    Array.from(dialectIds).map(async (lang) => {
      const [convSnap, phraseSnap] = await Promise.all([
        getDocs(dialectConversationsCollectionRef(uid, lang)),
        getDocs(dialectPhrasesCollectionRef(uid, lang)),
      ]);
      const refs: DocumentReference[] = [];
      for (const c of convSnap.docs) refs.push(c.ref);
      for (const p of phraseSnap.docs) refs.push(p.ref);
      return refs;
    }),
  );

  for (const refs of perDialectRefs) {
    for (const ref of refs) addRef(ref);
  }
  for (const d of dialectsSnap.docs) {
    addRef(d.ref);
  }
  for (const c of legacyConvSnap.docs) {
    addRef(c.ref);
  }
  for (const p of legacyPhraseSnap.docs) {
    addRef(p.ref);
  }
  for (const m of metaSnap.docs) {
    addRef(m.ref);
  }

  // Always explicitly queue core & legacy meta docs + root user doc (Firestore batch.delete
  // is idempotent on non-existent docs, guaranteeing zero stale encryption envelopes remain).
  addRef(preferencesDocRef(uid));
  addRef(encryptionDocRef(uid));
  addRef(doc(db, 'users', uid, 'meta', 'profile'));
  addRef(doc(db, 'users', uid, 'meta', 'settings'));
  addRef(userRootRef(uid));

  await commitBatchedDeletes(db, Array.from(refsByPath.values()));
}

export async function pushDialectProgressToCloud(
  uid: string,
  progress: DialectProgress,
  encryptionKeyBase64: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || !encryptionKeyBase64) return;

  const weakSoundHints = sanitizeLearnerMemoryList(progress.weakSoundHints);
  const recentBridgedWords = sanitizeLearnerMemoryList(progress.recentBridgedWords);
  const penpalFacts = sanitizePenpalFacts(progress.penpalFacts);
  const sanitizedProgress: DialectProgress = {
    ...progress,
    weakSoundHints: weakSoundHints.length > 0 ? weakSoundHints : undefined,
    recentBridgedWords: recentBridgedWords.length > 0 ? recentBridgedWords : undefined,
    penpalFacts: penpalFacts.length > 0 ? penpalFacts : undefined,
  };

  const encrypted = await encryptDialectProgressDoc(uid, sanitizedProgress, encryptionKeyBase64);
  // Full replacement (no merge) so any pre-E2EE plaintext fields are completely purged.
  await setDoc(dialectDocRef(uid, progress.language), encrypted);
}

export async function pushConversationToCloud(
  uid: string,
  conversation: PenpalConversation,
  encryptionKeyBase64: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || !encryptionKeyBase64) return;
  if (isEmptyStarterConversation(conversation)) return;

  const ref = doc(db, 'users', uid, 'dialects', conversation.language, 'conversations', conversation.id);
  const encrypted = await encryptConversationDoc(uid, conversation, encryptionKeyBase64);
  // Full replacement (no merge) so any pre-E2EE plaintext `messages`/`title` fields are purged.
  await setDoc(ref, encrypted);
}

export async function deleteConversationFromCloud(
  uid: string,
  conversationId: string,
  language?: LanguageCode,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  if (language) {
    await deleteDoc(doc(db, 'users', uid, 'dialects', language, 'conversations', conversationId));
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId)).catch(() => {});
    return;
  }

  await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
}

export async function pushPhraseToCloud(
  uid: string,
  phrase: SavedPhrase,
  encryptionKeyBase64: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || !encryptionKeyBase64) return;

  const ref = doc(db, 'users', uid, 'dialects', phrase.language, 'phrases', phrase.id);
  const encrypted = await encryptPhraseDoc(uid, phrase, encryptionKeyBase64);
  // Full replacement (no merge) so any pre-E2EE plaintext `text`/`meaning`/`note` fields are purged.
  await setDoc(ref, encrypted);
}

export async function deletePhraseFromCloud(
  uid: string,
  phraseId: string,
  language?: LanguageCode,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  if (language) {
    await deleteDoc(doc(db, 'users', uid, 'dialects', language, 'phrases', phraseId));
    await deleteDoc(doc(db, 'users', uid, 'phrases', phraseId)).catch(() => {});
    return;
  }

  await deleteDoc(doc(db, 'users', uid, 'phrases', phraseId));
}

export async function pushSettingsToCloud(uid: string, settings: AppSettings): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  await setDoc(preferencesDocRef(uid), stripUndefinedDeep(pickSyncableSettings(settings)), {
    merge: true,
  });
}

/**
 * Fast, isolated encrypted bidirectional sync for a single dialect under
 * `users/{uid}/dialects/{language}/...`.
 * Transparently reads pre-E2EE plaintext docs and upgrades them to AES-256-GCM ciphertext on write.
 */
export async function syncDialectProgressWithCloud(params: {
  uid: string;
  language: LanguageCode;
  encryptionKeyBase64: string;
  localConversations: PenpalConversation[];
  localPhrases: SavedPhrase[];
  localLevel: ProficiencyLevel;
  localLevelCheckedAt?: string;
  localLevelUpdatedAt?: string;
  localCardFamiliarity?: Record<string, PhraseFamiliarity>;
  localWeakSoundHints?: string[];
  localRecentBridgedWords?: string[];
  localPenpalFacts?: PenpalFact[];
}): Promise<DialectCloudSyncResult> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const {
    uid,
    language,
    encryptionKeyBase64,
    localConversations,
    localPhrases,
    localLevel,
    localLevelCheckedAt,
    localLevelUpdatedAt,
    localCardFamiliarity,
    localWeakSoundHints,
    localRecentBridgedWords,
    localPenpalFacts,
  } = params;

  const dialectLocalConvs = localConversations.filter((c) => c.language === language);
  const dialectLocalPhrases = localPhrases.filter((p) => p.language === language);
  const cleanedLocalHints = sanitizeLearnerMemoryList(localWeakSoundHints);
  const cleanedLocalBridges = sanitizeLearnerMemoryList(localRecentBridgedWords);
  const cleanedLocalFacts = sanitizePenpalFacts(localPenpalFacts);

  const [dialectSnap, convSnap, phraseSnap] = await Promise.all([
    getDoc(dialectDocRef(uid, language)),
    getDocs(dialectConversationsCollectionRef(uid, language)),
    getDocs(dialectPhrasesCollectionRef(uid, language)),
  ]);

  const remoteProgress = dialectSnap.exists()
    ? normalizeRemoteDialectProgress(
        language,
        await decryptDialectProgressDoc(
          uid,
          language,
          dialectSnap.data() as Record<string, unknown>,
          encryptionKeyBase64,
        ),
      )
    : undefined;

  const remoteConversations: PenpalConversation[] = await Promise.all(
    convSnap.docs.map((d) =>
      decryptConversationDoc(uid, d.data() as Record<string, unknown>, encryptionKeyBase64, {
        id: d.id,
        language,
      }),
    ),
  );
  const remotePhrases: SavedPhrase[] = await Promise.all(
    phraseSnap.docs.map((d) =>
      decryptPhraseDoc(uid, d.data() as Record<string, unknown>, encryptionKeyBase64, {
        id: d.id,
        language,
      }),
    ),
  );

  const mergedConversations = mergeConversations(dialectLocalConvs, remoteConversations);
  const mergedPhrases = mergePhrases(dialectLocalPhrases, remotePhrases);

  const localActive = hasDialectActivity({
    conversations: dialectLocalConvs,
    phrases: dialectLocalPhrases,
    level: localLevel,
    levelCheckedAt: localLevelCheckedAt,
    levelUpdatedAt: localLevelUpdatedAt,
    cardFamiliarity: localCardFamiliarity,
    weakSoundHints: cleanedLocalHints,
    recentBridgedWords: cleanedLocalBridges,
    penpalFacts: cleanedLocalFacts,
  });

  const localProgressCandidate = localActive
    ? buildDialectProgressSummary(language, {
        level: localLevel,
        levelCheckedAt: localLevelCheckedAt,
        conversations: dialectLocalConvs,
        phrases: dialectLocalPhrases,
        cardFamiliarity: localCardFamiliarity,
        weakSoundHints: cleanedLocalHints,
        recentBridgedWords: cleanedLocalBridges,
        penpalFacts: cleanedLocalFacts,
        existingUpdatedAt: localLevelUpdatedAt,
      })
    : undefined;

  const mergedMeta = mergeDialectProgress(localProgressCandidate, remoteProgress);
  const mergedCards = mergeCardFamiliarity(localCardFamiliarity, mergedMeta?.cardFamiliarity);
  const mergedHints = mergeLearnerMemoryLists(mergedMeta?.weakSoundHints, cleanedLocalHints);
  const mergedBridges = mergeLearnerMemoryLists(mergedMeta?.recentBridgedWords, cleanedLocalBridges);
  const mergedFacts = mergePenpalFactLists(cleanedLocalFacts, mergedMeta?.penpalFacts ?? []);
  const effectiveLevel = mergedMeta?.level ?? localLevel;
  const effectiveCheckedAt = latestIso(localLevelCheckedAt, mergedMeta?.levelCheckedAt);

  const canonicalSummary = buildDialectProgressSummary(language, {
    level: effectiveLevel,
    levelCheckedAt: effectiveCheckedAt,
    conversations: mergedConversations,
    phrases: mergedPhrases,
    cardFamiliarity: mergedCards,
    weakSoundHints: mergedHints,
    recentBridgedWords: mergedBridges,
    penpalFacts: mergedFacts,
    existingUpdatedAt: mergedMeta?.updatedAt,
  });
  const finalProgress = mergeDialectProgress(canonicalSummary, mergedMeta) ?? canonicalSummary;

  const ops: BatchedSetOp[] = [];
  const shouldPersistProgress =
    Boolean(remoteProgress) ||
    hasDialectActivity({
      conversations: mergedConversations,
      phrases: mergedPhrases,
      level: finalProgress.level,
      levelCheckedAt: finalProgress.levelCheckedAt,
      levelUpdatedAt: localLevelUpdatedAt,
      cardFamiliarity: finalProgress.cardFamiliarity,
      weakSoundHints: finalProgress.weakSoundHints,
      recentBridgedWords: finalProgress.recentBridgedWords,
      penpalFacts: finalProgress.penpalFacts,
    });

  if (shouldPersistProgress) {
    const encryptedProgress = await encryptDialectProgressDoc(
      uid,
      finalProgress,
      encryptionKeyBase64,
    );
    ops.push({
      ref: dialectDocRef(uid, language),
      data: encryptedProgress as unknown as Record<string, unknown>,
      merge: false,
    });
  }

  for (const conv of mergedConversations) {
    if (isEmptyStarterConversation(conv)) continue;
    const encryptedConv = await encryptConversationDoc(uid, conv, encryptionKeyBase64);
    ops.push({
      ref: doc(db, 'users', uid, 'dialects', language, 'conversations', conv.id),
      data: encryptedConv as unknown as Record<string, unknown>,
      merge: false,
    });
  }

  for (const phrase of mergedPhrases) {
    const encryptedPhrase = await encryptPhraseDoc(uid, phrase, encryptionKeyBase64);
    ops.push({
      ref: doc(db, 'users', uid, 'dialects', language, 'phrases', phrase.id),
      data: encryptedPhrase as unknown as Record<string, unknown>,
      merge: false,
    });
  }

  if (ops.length > 0) {
    await commitBatchedSets(db, ops);
  }

  return {
    conversations: mergedConversations,
    phrases: mergedPhrases,
    progress: finalProgress,
    syncedAt: new Date().toISOString(),
  };
}

/**
 * Encrypted bidirectional merge-sync between local AsyncStorage progress and Cloud Firestore.
 * - Reads `users/{uid}/meta/preferences`
 * - Reads and decrypts per-dialect `users/{uid}/dialects/{language}` summaries plus nested
 *   `conversations` and `phrases` subcollections (seamlessly reading & upgrading pre-E2EE plaintext docs)
 * - Migrates any legacy flat `users/{uid}/conversations` & `users/{uid}/phrases` into encrypted
 *   per-dialect subcollections and removes the legacy flat plaintext copies
 * - Preserves local device `audioUri` references and local `geminiApiKey`
 * - Batch-writes encrypted records with full replacement (`merge: false`) so no plaintext fields remain
 */
export async function syncFullProgressWithCloud(params: {
  uid: string;
  encryptionKeyBase64: string;
  localConversations: PenpalConversation[];
  localPhrases: SavedPhrase[];
  localSettings: AppSettings;
  localCardFamiliarityByLanguage?: Partial<
    Record<LanguageCode, Record<string, PhraseFamiliarity>>
  >;
  localLearnerMemoryByLanguage?: Partial<
    Record<
      LanguageCode,
      {
        weakSoundHints?: string[];
        recentBridgedWords?: string[];
        penpalFacts?: PenpalFact[];
        updatedAt?: string;
      }
    >
  >;
}): Promise<CloudSyncResult> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const {
    uid,
    encryptionKeyBase64,
    localConversations,
    localPhrases,
    localSettings,
    localCardFamiliarityByLanguage = {},
    localLearnerMemoryByLanguage = {},
  } = params;

  const [prefSnap, dialectsSnap, legacyConvSnap, legacyPhraseSnap] = await Promise.all([
    getDoc(preferencesDocRef(uid)),
    getDocs(dialectsCollectionRef(uid)),
    getDocs(legacyConversationsCollectionRef(uid)),
    getDocs(legacyPhrasesCollectionRef(uid)),
  ]);

  const remoteSettings = prefSnap.exists()
    ? (prefSnap.data() as Partial<SyncableSettings>)
    : null;

  const remoteDialectProgressByLang: Partial<Record<LanguageCode, DialectProgress>> = {};
  const remoteDialectIds: LanguageCode[] = [];

  for (const dialectDoc of dialectsSnap.docs) {
    if (!isSupportedLanguageCode(dialectDoc.id)) continue;
    remoteDialectIds.push(dialectDoc.id);
    const decrypted = await decryptDialectProgressDoc(
      uid,
      dialectDoc.id,
      dialectDoc.data() as Record<string, unknown>,
      encryptionKeyBase64,
    );
    const normalized = normalizeRemoteDialectProgress(dialectDoc.id, decrypted);
    if (normalized) {
      remoteDialectProgressByLang[dialectDoc.id] = normalized;
    }
  }

  // Only query `conversations` + `phrases` subcollections for dialects that actually exist
  // remotely or are active/present locally — avoiding fan-out over untouched dialects.
  const languagesToFetch = collectTargetSyncDialects({
    remoteDialectIds,
    enabledLanguages: localSettings.enabledLanguages,
    activeLanguage: localSettings.activeLanguage,
    localConversations,
    localPhrases,
    localCardFamiliarityByLanguage,
    localLearnerMemoryByLanguage,
  }).filter((lang): lang is LanguageCode => isSupportedLanguageCode(lang));

  const perDialectSnaps = await Promise.all(
    languagesToFetch.map(async (lang) => {
      const [convSnap, phraseSnap] = await Promise.all([
        getDocs(dialectConversationsCollectionRef(uid, lang)),
        getDocs(dialectPhrasesCollectionRef(uid, lang)),
      ]);
      const conversations = await Promise.all(
        convSnap.docs.map((d) =>
          decryptConversationDoc(uid, d.data() as Record<string, unknown>, encryptionKeyBase64, {
            id: d.id,
            language: lang,
          }),
        ),
      );
      const phrases = await Promise.all(
        phraseSnap.docs.map((d) =>
          decryptPhraseDoc(uid, d.data() as Record<string, unknown>, encryptionKeyBase64, {
            id: d.id,
            language: lang,
          }),
        ),
      );
      return { lang, conversations, phrases };
    }),
  );

  const remoteDialectConversations: PenpalConversation[] = [];
  const remoteDialectPhrases: SavedPhrase[] = [];
  for (const entry of perDialectSnaps) {
    remoteDialectConversations.push(...entry.conversations);
    remoteDialectPhrases.push(...entry.phrases);
  }

  const legacyConversationsRaw = await Promise.all(
    legacyConvSnap.docs.map((d) =>
      decryptConversationDoc(uid, d.data() as Record<string, unknown>, encryptionKeyBase64, {
        id: d.id,
      }),
    ),
  );
  const legacyConversations = legacyConversationsRaw.filter((conv) =>
    isSupportedLanguageCode(conv.language),
  );

  const legacyPhrasesRaw = await Promise.all(
    legacyPhraseSnap.docs.map((d) =>
      decryptPhraseDoc(uid, d.data() as Record<string, unknown>, encryptionKeyBase64, {
        id: d.id,
      }),
    ),
  );
  const legacyPhrases = legacyPhrasesRaw.filter((phrase) =>
    isSupportedLanguageCode(phrase.language),
  );

  const combinedRemoteConversations = mergeConversations(
    legacyConversations,
    remoteDialectConversations,
  );
  const combinedRemotePhrases = mergePhrases(legacyPhrases, remoteDialectPhrases);

  const mergedConversations = mergeConversations(localConversations, combinedRemoteConversations);
  const mergedPhrases = mergePhrases(localPhrases, combinedRemotePhrases);
  const mergedSettings = applyRemoteSettings(localSettings, remoteSettings);

  const localConvByDialect = groupConversationsByDialect(localConversations);
  const localPhraseByDialect = groupPhrasesByDialect(localPhrases);
  const mergedConvByDialect = groupConversationsByDialect(mergedConversations);
  const mergedPhraseByDialect = groupPhrasesByDialect(mergedPhrases);

  const dialectProgressByLanguage: Partial<Record<LanguageCode, DialectProgress>> = {};
  const cardFamiliarityByLanguage: Partial<
    Record<LanguageCode, Record<string, PhraseFamiliarity>>
  > = {};

  const nextLevels = { ...mergedSettings.levels };
  const nextLevelCheckedAt: Partial<Record<LanguageCode, string>> = {
    ...(mergedSettings.levelCheckedAt ?? {}),
  };

  const ops: BatchedSetOp[] = [];

  for (const lang of ALL_LANGUAGES) {
    const localDialectConvs = localConvByDialect[lang] ?? [];
    const localDialectPhrases = localPhraseByDialect[lang] ?? [];
    const mergedDialectConvs = mergedConvByDialect[lang] ?? [];
    const mergedDialectPhrases = mergedPhraseByDialect[lang] ?? [];
    const localCardFam = localCardFamiliarityByLanguage[lang];
    const localMem = localLearnerMemoryByLanguage[lang];
    const localHints = sanitizeLearnerMemoryList(localMem?.weakSoundHints);
    const localBridges = sanitizeLearnerMemoryList(localMem?.recentBridgedWords);
    const localFacts = sanitizePenpalFacts(localMem?.penpalFacts);
    const remoteProgress = remoteDialectProgressByLang[lang];
    const localLevel = localSettings.levels[lang] ?? 'seedling';
    const localCheckedAt = localSettings.levelCheckedAt?.[lang];
    const localLevelUpdatedAt = localSettings.levelUpdatedAt?.[lang];

    const localActive = hasDialectActivity({
      conversations: localDialectConvs,
      phrases: localDialectPhrases,
      level: localLevel,
      levelCheckedAt: localCheckedAt,
      levelUpdatedAt: localLevelUpdatedAt,
      cardFamiliarity: localCardFam,
      weakSoundHints: localHints,
      recentBridgedWords: localBridges,
      penpalFacts: localFacts,
    });

    const localProgressCandidate = localActive
      ? buildDialectProgressSummary(lang, {
          level: localLevel,
          levelCheckedAt: localCheckedAt,
          conversations: localDialectConvs,
          phrases: localDialectPhrases,
          cardFamiliarity: localCardFam,
          weakSoundHints: localHints,
          recentBridgedWords: localBridges,
          penpalFacts: localFacts,
          existingUpdatedAt: latestIso(localLevelUpdatedAt, localMem?.updatedAt),
        })
      : undefined;

    const mergedMeta = mergeDialectProgress(localProgressCandidate, remoteProgress);
    const mergedCards = mergeCardFamiliarity(localCardFam, mergedMeta?.cardFamiliarity);
    const mergedHints = mergeLearnerMemoryLists(mergedMeta?.weakSoundHints, localHints);
    const mergedBridges = mergeLearnerMemoryLists(mergedMeta?.recentBridgedWords, localBridges);
    const mergedFacts = mergePenpalFactLists(localFacts, mergedMeta?.penpalFacts ?? []);

    // When remote has a per-dialect summary doc, honor its merged level; otherwise fall back to mergedSettings.
    const effectiveLevel = remoteProgress
      ? (mergedMeta?.level ?? mergedSettings.levels[lang] ?? 'seedling')
      : (mergedSettings.levels[lang] ?? mergedMeta?.level ?? 'seedling');
    const effectiveCheckedAt = latestIso(
      mergedMeta?.levelCheckedAt,
      mergedSettings.levelCheckedAt?.[lang],
    );

    const canonicalSummary = buildDialectProgressSummary(lang, {
      level: effectiveLevel,
      levelCheckedAt: effectiveCheckedAt,
      conversations: mergedDialectConvs,
      phrases: mergedDialectPhrases,
      cardFamiliarity: mergedCards,
      weakSoundHints: mergedHints,
      recentBridgedWords: mergedBridges,
      penpalFacts: mergedFacts,
      existingUpdatedAt: mergedMeta?.updatedAt,
    });
    const finalProgress = mergeDialectProgress(canonicalSummary, mergedMeta) ?? canonicalSummary;

    dialectProgressByLanguage[lang] = finalProgress;
    if (Object.keys(mergedCards).length > 0) {
      cardFamiliarityByLanguage[lang] = mergedCards;
    }

    nextLevels[lang] = finalProgress.level;
    if (finalProgress.levelCheckedAt) {
      nextLevelCheckedAt[lang] = finalProgress.levelCheckedAt;
    }

    const shouldPersistDialectDoc =
      Boolean(remoteProgress) ||
      hasDialectActivity({
        conversations: mergedDialectConvs,
        phrases: mergedDialectPhrases,
        level: finalProgress.level,
        levelCheckedAt: finalProgress.levelCheckedAt,
        levelUpdatedAt: localLevelUpdatedAt,
        cardFamiliarity: finalProgress.cardFamiliarity,
        weakSoundHints: finalProgress.weakSoundHints,
        recentBridgedWords: finalProgress.recentBridgedWords,
        penpalFacts: finalProgress.penpalFacts,
      });

    if (shouldPersistDialectDoc) {
      const encryptedProgress = await encryptDialectProgressDoc(
        uid,
        finalProgress,
        encryptionKeyBase64,
      );
      ops.push({
        ref: dialectDocRef(uid, lang),
        data: encryptedProgress as unknown as Record<string, unknown>,
        merge: false,
      });
    }

    for (const conv of mergedDialectConvs) {
      if (isEmptyStarterConversation(conv)) continue;
      const encryptedConv = await encryptConversationDoc(uid, conv, encryptionKeyBase64);
      ops.push({
        ref: doc(db, 'users', uid, 'dialects', lang, 'conversations', conv.id),
        data: encryptedConv as unknown as Record<string, unknown>,
        merge: false,
      });
    }

    for (const phrase of mergedDialectPhrases) {
      const encryptedPhrase = await encryptPhraseDoc(uid, phrase, encryptionKeyBase64);
      ops.push({
        ref: doc(db, 'users', uid, 'dialects', lang, 'phrases', phrase.id),
        data: encryptedPhrase as unknown as Record<string, unknown>,
        merge: false,
      });
    }
  }

  const finalSettings: AppSettings = {
    ...mergedSettings,
    levels: nextLevels,
    ...(Object.keys(nextLevelCheckedAt).length > 0
      ? { levelCheckedAt: nextLevelCheckedAt }
      : { levelCheckedAt: undefined }),
  };

  ops.unshift({
    ref: preferencesDocRef(uid),
    data: stripUndefinedDeep(pickSyncableSettings(finalSettings)) as unknown as Record<
      string,
      unknown
    >,
    merge: true,
  });

  await commitBatchedSets(db, ops);

  // Clean up any legacy flat plaintext docs once safely migrated into encrypted subcollections.
  const legacyRefsToDelete: DocumentReference[] = [
    ...legacyConvSnap.docs.map((d) => d.ref),
    ...legacyPhraseSnap.docs.map((d) => d.ref),
  ];
  if (legacyRefsToDelete.length > 0) {
    await commitBatchedDeletes(db, legacyRefsToDelete).catch(() => {});
  }

  return {
    conversations: mergedConversations,
    phrases: mergedPhrases,
    settings: finalSettings,
    dialectProgressByLanguage,
    cardFamiliarityByLanguage,
    syncedAt: new Date().toISOString(),
  };
}
