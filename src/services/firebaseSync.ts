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
  sanitizeConversationForCloud,
  sanitizeLearnerMemoryList,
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

interface BatchedSetOp {
  ref: DocumentReference;
  data: Record<string, unknown>;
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

function dialectsCollectionRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'dialects');
}

function dialectDocRef(uid: string, language: LanguageCode) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return doc(db, 'users', uid, 'dialects', language);
}

function dialectConversationsCollectionRef(uid: string, language: LanguageCode) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  return collection(db, 'users', uid, 'dialects', language, 'conversations');
}

function dialectPhrasesCollectionRef(uid: string, language: LanguageCode) {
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
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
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

export async function pushDialectProgressToCloud(
  uid: string,
  progress: DialectProgress,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const weakSoundHints = sanitizeLearnerMemoryList(progress.weakSoundHints);
  const recentBridgedWords = sanitizeLearnerMemoryList(progress.recentBridgedWords);
  const penpalFacts = sanitizePenpalFacts(progress.penpalFacts);
  const sanitizedProgress: DialectProgress = {
    ...progress,
    weakSoundHints: weakSoundHints.length > 0 ? weakSoundHints : undefined,
    recentBridgedWords: recentBridgedWords.length > 0 ? recentBridgedWords : undefined,
    penpalFacts: penpalFacts.length > 0 ? penpalFacts : undefined,
  };

  await setDoc(dialectDocRef(uid, progress.language), stripUndefinedDeep(sanitizedProgress), {
    merge: true,
  });
}

export async function pushConversationToCloud(
  uid: string,
  conversation: PenpalConversation,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  if (isEmptyStarterConversation(conversation)) return;

  const ref = doc(db, 'users', uid, 'dialects', conversation.language, 'conversations', conversation.id);
  await setDoc(ref, sanitizeConversationForCloud(conversation), { merge: true });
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

export async function pushPhraseToCloud(uid: string, phrase: SavedPhrase): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const ref = doc(db, 'users', uid, 'dialects', phrase.language, 'phrases', phrase.id);
  await setDoc(ref, sanitizePhraseForCloud(phrase), { merge: true });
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
 * Fast, isolated bidirectional sync for a single dialect under `users/{uid}/dialects/{language}/...`.
 * Used when dynamically re-enabling a dialect in the user's active roster so remote conversations,
 * phrases, level check-in state, and flashcard mastery restore cleanly without touching other dialects.
 */
export async function syncDialectProgressWithCloud(params: {
  uid: string;
  language: LanguageCode;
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
    ? normalizeRemoteDialectProgress(language, dialectSnap.data() as Partial<DialectProgress>)
    : undefined;
  const remoteConversations: PenpalConversation[] = convSnap.docs.map(
    (d) => d.data() as PenpalConversation,
  );
  const remotePhrases: SavedPhrase[] = phraseSnap.docs.map((d) => d.data() as SavedPhrase);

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
    ops.push({
      ref: dialectDocRef(uid, language),
      data: stripUndefinedDeep(finalProgress) as unknown as Record<string, unknown>,
    });
  }

  for (const conv of mergedConversations) {
    if (isEmptyStarterConversation(conv)) continue;
    ops.push({
      ref: doc(db, 'users', uid, 'dialects', language, 'conversations', conv.id),
      data: sanitizeConversationForCloud(conv) as unknown as Record<string, unknown>,
    });
  }

  for (const phrase of mergedPhrases) {
    ops.push({
      ref: doc(db, 'users', uid, 'dialects', language, 'phrases', phrase.id),
      data: sanitizePhraseForCloud(phrase) as unknown as Record<string, unknown>,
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
 * Bidirectional merge-sync between local AsyncStorage progress and Cloud Firestore.
 * - Reads `users/{uid}/meta/preferences`
 * - Reads all per-dialect `users/{uid}/dialects/{language}` summaries plus nested
 *   `conversations` and `phrases` subcollections
 * - Also reads legacy flat `users/{uid}/conversations` and `users/{uid}/phrases` (if any exist)
 *   so pre-existing accounts migrate seamlessly into per-dialect subcollections
 * - Preserves local device `audioUri` references and local `geminiApiKey`
 * - Batch-writes merged records partitioned cleanly per dialect
 */
export async function syncFullProgressWithCloud(params: {
  uid: string;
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
    const normalized = normalizeRemoteDialectProgress(
      dialectDoc.id,
      dialectDoc.data() as Partial<DialectProgress>,
    );
    if (normalized) {
      remoteDialectProgressByLang[dialectDoc.id] = normalized;
    }
  }

  // Only query `conversations` + `phrases` subcollections for dialects that actually exist
  // remotely or are active/present locally — avoiding the 32-read fan-out over untouched dialects.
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
      return {
        lang,
        conversations: convSnap.docs.map((d) => d.data() as PenpalConversation),
        phrases: phraseSnap.docs.map((d) => d.data() as SavedPhrase),
      };
    }),
  );

  const remoteDialectConversations: PenpalConversation[] = [];
  const remoteDialectPhrases: SavedPhrase[] = [];
  for (const entry of perDialectSnaps) {
    remoteDialectConversations.push(...entry.conversations);
    remoteDialectPhrases.push(...entry.phrases);
  }

  const legacyConversations: PenpalConversation[] = legacyConvSnap.docs
    .map((d) => d.data() as PenpalConversation)
    .filter((conv) => isSupportedLanguageCode(conv.language));
  const legacyPhrases: SavedPhrase[] = legacyPhraseSnap.docs
    .map((d) => d.data() as SavedPhrase)
    .filter((phrase) => isSupportedLanguageCode(phrase.language));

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
      ops.push({
        ref: dialectDocRef(uid, lang),
        data: stripUndefinedDeep(finalProgress) as unknown as Record<string, unknown>,
      });
    }

    for (const conv of mergedDialectConvs) {
      if (isEmptyStarterConversation(conv)) continue;
      ops.push({
        ref: doc(db, 'users', uid, 'dialects', lang, 'conversations', conv.id),
        data: sanitizeConversationForCloud(conv) as unknown as Record<string, unknown>,
      });
    }

    for (const phrase of mergedDialectPhrases) {
      ops.push({
        ref: doc(db, 'users', uid, 'dialects', lang, 'phrases', phrase.id),
        data: sanitizePhraseForCloud(phrase) as unknown as Record<string, unknown>,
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
  });

  await commitBatchedSets(db, ops);

  return {
    conversations: mergedConversations,
    phrases: mergedPhrases,
    settings: finalSettings,
    dialectProgressByLanguage,
    cardFamiliarityByLanguage,
    syncedAt: new Date().toISOString(),
  };
}
