import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { DEFAULT_SETTINGS, PROFICIENCY_LEVELS } from '@/constants/penpals';
import { NATIVE_LANGUAGES } from '@/languages/nativeLanguages';
import { isSupportedLanguageCode } from '@/languages/registry';
import type {
  AppSettings,
  LanguageCode,
  NativeLanguageCode,
  PenpalConversation,
  PenpalFact,
  PhraseFamiliarity,
  SavedPhrase,
  SyncableSettingField,
} from '@/types/penpal';
import { pruneDecayedFacts, sanitizePenpalFacts } from '@/utils/penpalMemory';
import { detectSystemNativeLanguage } from '@/utils/systemLocale';
import {
  MAX_LEARNER_MEMORY_ITEMS,
  migrateChatModel,
  migrateTtsModel,
  parseUtcMillis,
  sanitizeLearnerMemoryList,
  stripInlineAudioDataUris,
  SYNCABLE_SETTING_FIELDS,
} from '@/utils/syncMerge';

const STORAGE_KEYS = {
  settings: 'penpal.settings.v1',
  conversations: 'penpal.conversations.v1',
  phrases: 'penpal.phrases.v1',
  cardFamiliarity: 'penpal.cardFamiliarity.v1',
  learnerMemory: 'penpal:learner_memory:v1',
  cloudEncryptionKeyPrefix: 'penpal.cloudEncKey.v1:',
} as const;

export type CardFamiliarityByLanguage = Partial<
  Record<LanguageCode, Record<string, PhraseFamiliarity>>
>;

export interface DialectLearnerMemory {
  weakSoundHints: string[];
  recentBridgedWords: string[];
  penpalFacts?: PenpalFact[];
  updatedAt: string;
}

export type LearnerMemoryByLanguage = Partial<Record<LanguageCode, DialectLearnerMemory>>;

export interface PersistedAppState {
  settings: AppSettings;
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
  cardFamiliarityByLanguage: CardFamiliarityByLanguage;
}

const VALID_NATIVE_LANGUAGE_CODES = new Set<string>(NATIVE_LANGUAGES.map((o) => o.code));
const VALID_PROFICIENCY_LEVELS = new Set<string>(PROFICIENCY_LEVELS);

function sanitizeLevels(
  raw: unknown,
): AppSettings['levels'] {
  const result = { ...DEFAULT_SETTINGS.levels };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return result;
  }
  for (const [lang, lvl] of Object.entries(raw as Record<string, unknown>)) {
    if (
      isSupportedLanguageCode(lang) &&
      typeof lvl === 'string' &&
      VALID_PROFICIENCY_LEVELS.has(lvl)
    ) {
      result[lang] = lvl as AppSettings['levels'][LanguageCode];
    }
  }
  return result;
}

function isValidNativeLanguageCode(value: unknown): value is NativeLanguageCode {
  return typeof value === 'string' && VALID_NATIVE_LANGUAGE_CODES.has(value);
}

function isValidFamiliarity(value: unknown): value is PhraseFamiliarity {
  return value === 'new' || value === 'warming_up' || value === 'natural';
}

function sanitizeEnabledLanguages(raw: unknown): LanguageCode[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_SETTINGS.enabledLanguages];
  }
  const seen = new Set<LanguageCode>();
  const valid: LanguageCode[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && isSupportedLanguageCode(entry) && !seen.has(entry)) {
      seen.add(entry);
      valid.push(entry);
    }
  }
  return valid.length > 0 ? valid : [...DEFAULT_SETTINGS.enabledLanguages];
}

function sanitizeLevelCheckedAt(raw: unknown): Partial<Record<LanguageCode, string>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const cleaned: Partial<Record<LanguageCode, string>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isSupportedLanguageCode(key) && typeof value === 'string' && value.length > 0) {
      cleaned[key] = value;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

function sanitizeLevelUpdatedAt(raw: unknown): Partial<Record<LanguageCode, string>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const nowMs = Date.now();
  const cleaned: Partial<Record<LanguageCode, string>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isSupportedLanguageCode(key) || typeof value !== 'string') continue;
    const parsed = parseUtcMillis(value, nowMs);
    if (parsed !== null) {
      cleaned[key] = new Date(parsed).toISOString();
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

function sanitizeLearnerMemory(raw: unknown): LearnerMemoryByLanguage {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const nowMs = Date.now();
  const result: LearnerMemoryByLanguage = {};
  for (const [lang, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (
      !isSupportedLanguageCode(lang) ||
      !entry ||
      typeof entry !== 'object' ||
      Array.isArray(entry)
    ) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const weakSoundHints = sanitizeLearnerMemoryList(
      record.weakSoundHints,
      MAX_LEARNER_MEMORY_ITEMS,
    );
    const recentBridgedWords = sanitizeLearnerMemoryList(
      record.recentBridgedWords,
      MAX_LEARNER_MEMORY_ITEMS,
    );
    const penpalFacts = pruneDecayedFacts(sanitizePenpalFacts(record.penpalFacts, nowMs), nowMs);
    if (
      weakSoundHints.length === 0 &&
      recentBridgedWords.length === 0 &&
      penpalFacts.length === 0
    ) {
      continue;
    }
    const updatedAt =
      typeof record.updatedAt === 'string' && record.updatedAt.trim().length > 0
        ? record.updatedAt.trim()
        : new Date().toISOString();
    result[lang] = {
      weakSoundHints,
      recentBridgedWords,
      ...(penpalFacts.length > 0 ? { penpalFacts } : {}),
      updatedAt,
    };
  }
  return result;
}

function sanitizeCardFamiliarityByLanguage(raw: unknown): CardFamiliarityByLanguage {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: CardFamiliarityByLanguage = {};
  for (const [lang, map] of Object.entries(raw as Record<string, unknown>)) {
    if (!isSupportedLanguageCode(lang) || !map || typeof map !== 'object' || Array.isArray(map)) {
      continue;
    }
    const cleanedMap: Record<string, PhraseFamiliarity> = {};
    for (const [cardId, familiarity] of Object.entries(map as Record<string, unknown>)) {
      if (cardId.length > 0 && isValidFamiliarity(familiarity)) {
        cleanedMap[cardId] = familiarity;
      }
    }
    if (Object.keys(cleanedMap).length > 0) {
      result[lang] = cleanedMap;
    }
  }
  return result;
}

function sanitizeSettingUpdatedAt(
  raw: unknown,
): Partial<Record<SyncableSettingField, string>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const nowMs = Date.now();
  const result: Partial<Record<SyncableSettingField, string>> = {};
  const record = raw as Record<string, unknown>;
  for (const field of SYNCABLE_SETTING_FIELDS) {
    const val = record[field];
    const parsed = typeof val === 'string' ? parseUtcMillis(val, nowMs) : null;
    if (parsed !== null) {
      result[field] = new Date(parsed).toISOString();
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export async function loadPersistedState(): Promise<PersistedAppState> {
  const [rawSettings, rawConversations, rawPhrases, rawCardFamiliarity] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.settings),
    AsyncStorage.getItem(STORAGE_KEYS.conversations),
    AsyncStorage.getItem(STORAGE_KEYS.phrases),
    AsyncStorage.getItem(STORAGE_KEYS.cardFamiliarity),
  ]);

  const inferredFirstLaunchLanguage = rawSettings ? DEFAULT_SETTINGS.nativeLanguage : detectSystemNativeLanguage();

  let settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    nativeLanguage: inferredFirstLaunchLanguage,
    enabledLanguages: [...DEFAULT_SETTINGS.enabledLanguages],
    levels: { ...DEFAULT_SETTINGS.levels },
  };

  if (rawSettings) {
    try {
      const parsed = JSON.parse(rawSettings) as Partial<AppSettings>;
      const levelCheckedAt = sanitizeLevelCheckedAt(parsed.levelCheckedAt);
      const levelUpdatedAt = sanitizeLevelUpdatedAt(parsed.levelUpdatedAt);
      const settingUpdatedAt = sanitizeSettingUpdatedAt(parsed.settingUpdatedAt);
      const parsedSettingsUpdatedAt = parseUtcMillis(parsed.settingsUpdatedAt);
      const settingsUpdatedAt =
        parsedSettingsUpdatedAt !== null
          ? new Date(parsedSettingsUpdatedAt).toISOString()
          : undefined;
      settings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        chatModel: migrateChatModel(parsed.chatModel),
        ttsModel: migrateTtsModel(parsed.ttsModel),
        useGeminiVoice: true,
        showPronunciationTips:
          typeof parsed.showPronunciationTips === 'boolean'
            ? parsed.showPronunciationTips
            : DEFAULT_SETTINGS.showPronunciationTips,
        echoBeforeReply:
          typeof parsed.echoBeforeReply === 'boolean'
            ? parsed.echoBeforeReply
            : DEFAULT_SETTINGS.echoBeforeReply,
        cameraLiveScanEnabled:
          typeof parsed.cameraLiveScanEnabled === 'boolean'
            ? parsed.cameraLiveScanEnabled
            : DEFAULT_SETTINGS.cameraLiveScanEnabled,
        unlockBonusLanguages:
          typeof parsed.unlockBonusLanguages === 'boolean'
            ? parsed.unlockBonusLanguages
            : DEFAULT_SETTINGS.unlockBonusLanguages,
        quotaSaverMode:
          typeof parsed.quotaSaverMode === 'boolean'
            ? parsed.quotaSaverMode
            : (DEFAULT_SETTINGS.quotaSaverMode ?? false),
        useLocalContext:
          typeof parsed.useLocalContext === 'boolean'
            ? parsed.useLocalContext
            : (DEFAULT_SETTINGS.useLocalContext ?? false),
        manualCity:
          typeof parsed.manualCity === 'string'
            ? parsed.manualCity.trim().slice(0, 80)
            : (DEFAULT_SETTINGS.manualCity ?? ''),
        nativeLanguage: isValidNativeLanguageCode(parsed.nativeLanguage)
          ? parsed.nativeLanguage
          : detectSystemNativeLanguage(),
        enabledLanguages: sanitizeEnabledLanguages(parsed.enabledLanguages),
        ...(levelCheckedAt ? { levelCheckedAt } : { levelCheckedAt: undefined }),
        ...(levelUpdatedAt ? { levelUpdatedAt } : { levelUpdatedAt: undefined }),
        ...(settingUpdatedAt ? { settingUpdatedAt } : { settingUpdatedAt: undefined }),
        ...(settingsUpdatedAt ? { settingsUpdatedAt } : { settingsUpdatedAt: undefined }),
        activeLanguage:
          typeof parsed.activeLanguage === 'string' &&
          isSupportedLanguageCode(parsed.activeLanguage)
            ? parsed.activeLanguage
            : DEFAULT_SETTINGS.activeLanguage,
        levels: sanitizeLevels(parsed.levels),
        geminiApiKey:
          typeof parsed.geminiApiKey === 'string' && parsed.geminiApiKey.length > 0
            ? parsed.geminiApiKey
            : DEFAULT_SETTINGS.geminiApiKey,
      };
    } catch {
      // Keep default settings if stored JSON is malformed.
    }
  }

  let conversations: PenpalConversation[] = [];
  if (rawConversations) {
    try {
      const parsed = JSON.parse(rawConversations);
      if (Array.isArray(parsed)) {
        conversations = parsed as PenpalConversation[];
      }
    } catch {
      conversations = [];
    }
  }

  let phrases: SavedPhrase[] = [];
  if (rawPhrases) {
    try {
      const parsed = JSON.parse(rawPhrases);
      if (Array.isArray(parsed)) {
        phrases = parsed as SavedPhrase[];
      }
    } catch {
      phrases = [];
    }
  }

  let cardFamiliarityByLanguage: CardFamiliarityByLanguage = {};
  if (rawCardFamiliarity) {
    try {
      const parsed = JSON.parse(rawCardFamiliarity);
      cardFamiliarityByLanguage = sanitizeCardFamiliarityByLanguage(parsed);
    } catch {
      cardFamiliarityByLanguage = {};
    }
  }

  return { settings, conversations, phrases, cardFamiliarityByLanguage };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export async function saveConversations(conversations: PenpalConversation[]): Promise<void> {
  // On Web, strip base64 `data:` audio URIs before localStorage serialization so voice turns
  // cannot blow past the ~5MB Web storage quota while keeping live-session audio in React memory.
  const toPersist =
    Platform.OS === 'web' ? stripInlineAudioDataUris(conversations) : conversations;
  await AsyncStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(toPersist));
}

export async function savePhrases(phrases: SavedPhrase[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.phrases, JSON.stringify(phrases));
}

export async function saveCardFamiliarity(
  cardFamiliarityByLanguage: CardFamiliarityByLanguage,
): Promise<void> {
  await AsyncStorage.setItem(
    STORAGE_KEYS.cardFamiliarity,
    JSON.stringify(cardFamiliarityByLanguage),
  );
}

export async function loadLearnerMemory(): Promise<LearnerMemoryByLanguage> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.learnerMemory);
    if (!raw) return {};
    return sanitizeLearnerMemory(JSON.parse(raw));
  } catch {
    return {};
  }
}

export async function saveLearnerMemory(memory: LearnerMemoryByLanguage): Promise<void> {
  const sanitized = sanitizeLearnerMemory(memory);
  await AsyncStorage.setItem(STORAGE_KEYS.learnerMemory, JSON.stringify(sanitized));
}

export async function loadCachedCloudEncryptionKey(uid: string): Promise<string | null> {
  if (!uid) return null;
  try {
    const val = await AsyncStorage.getItem(`${STORAGE_KEYS.cloudEncryptionKeyPrefix}${uid}`);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export async function saveCachedCloudEncryptionKey(
  uid: string,
  keyBase64: string,
): Promise<void> {
  if (!uid || !keyBase64) return;
  await AsyncStorage.setItem(`${STORAGE_KEYS.cloudEncryptionKeyPrefix}${uid}`, keyBase64);
}

export async function clearCachedCloudEncryptionKey(uid: string): Promise<void> {
  if (!uid) return;
  try {
    await AsyncStorage.removeItem(`${STORAGE_KEYS.cloudEncryptionKeyPrefix}${uid}`);
  } catch {
    // Ignore storage removal failures.
  }
}

/**
 * Permanently removes all persisted Penpal local data from AsyncStorage (conversations,
 * phrases, flashcard mastery, learner/penpal memories, settings, local context cache,
 * and any cached cloud encryption keys).
 */
export async function clearAllLocalStorage(uid?: string): Promise<void> {
  const keysToRemove: string[] = [
    STORAGE_KEYS.settings,
    STORAGE_KEYS.conversations,
    STORAGE_KEYS.phrases,
    STORAGE_KEYS.cardFamiliarity,
    STORAGE_KEYS.learnerMemory,
    'penpal:local_context:v1',
  ];
  if (uid) {
    keysToRemove.push(`${STORAGE_KEYS.cloudEncryptionKeyPrefix}${uid}`);
  }
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    for (const key of allKeys) {
      if (
        key.startsWith(STORAGE_KEYS.cloudEncryptionKeyPrefix) &&
        !keysToRemove.includes(key)
      ) {
        keysToRemove.push(key);
      }
    }
  } catch {
    // Ignore getAllKeys failures and still remove known keys.
  }
  await AsyncStorage.multiRemove(keysToRemove);
}
