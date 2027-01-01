import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import {
  createSampleConversations,
  createStarterConversation,
  DEFAULT_SETTINGS,
  PENPALS,
} from '@/constants/penpals';
import {
  pickVariedStarterGreeting,
  type StarterGreetingTopic,
} from '@/constants/starterGreetings';
import {
  pickStarterPrompt,
  type StarterPromptCategory,
} from '@/constants/starterPrompts';
import { useAuth } from '@/context/AuthContext';
import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  CORE_LANGUAGES,
  getVisibleLanguages,
} from '@/languages/registry';
import {
  deleteAllCloudUserData,
  deleteConversationFromCloud,
  deletePhraseFromCloud,
  fetchCloudEncryptionEnvelope,
  fetchSharedGeminiApiKey,
  pushConversationToCloud,
  pushDialectProgressToCloud,
  pushPhraseToCloud,
  pushSettingsToCloud,
  saveCloudEncryptionEnvelope,
  syncDialectProgressWithCloud,
  syncFullProgressWithCloud,
} from '@/services/firebaseSync';
import { generateStarterGreetingWithGemini } from '@/services/gemini';
import { prewarmDesignedVoiceForLanguage } from '@/services/geminiVoices';
import {
  clearCachedLocalContext,
  loadCachedLocalContext,
  refreshLocalContext,
  type LocalContextErrorReason,
} from '@/services/localContext';
import type { LearnerMemoryContext } from '@/services/penpalPrompt';
import { configureSpeechEngine } from '@/services/speech';
import {
  clearWebGeminiKeyCookie,
  readWebGeminiKeyCookie,
  writeWebGeminiKeyCookie,
} from '@/services/webKeyCookie';
import { configureWordLookup } from '@/services/wordLookup';
import {
  clearAllLocalStorage,
  clearCachedCloudEncryptionKey,
  loadCachedCloudEncryptionKey,
  loadLearnerMemory,
  loadPersistedState,
  saveCachedCloudEncryptionKey,
  saveCardFamiliarity,
  saveConversations,
  saveLearnerMemory,
  savePhrases,
  saveSettings,
  type CardFamiliarityByLanguage,
  type LearnerMemoryByLanguage,
} from '@/services/storage';
import type {
  AppSettings,
  DialectProgress,
  EverydayMoment,
  ExtractedPenpalFact,
  LanguageBridge,
  LanguageCode,
  LocalContextSnapshot,
  PendingTalkPrompt,
  PenpalConversation,
  PenpalFact,
  PhraseFamiliarity,
  ProficiencyLevel,
  SavedPhrase,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';
import {
  CloudEncryptionError,
  createCloudEncryptionEnvelope,
  unlockCloudEncryptionEnvelope,
  verifyCloudEncryptionKey,
  type CloudEncryptionEnvelope,
} from '@/utils/cloudEncryption';
import { isLocalContextFresh } from '@/utils/localContextHelpers';
import {
  getStarterPenpalFacts,
  mergePenpalFactLists,
  pruneDecayedFacts,
  removePenpalFact as removePenpalFactFromList,
  togglePinPenpalFact as togglePinPenpalFactInList,
  upsertPenpalFact,
} from '@/utils/penpalMemory';
import { detectSystemNativeLanguage } from '@/utils/systemLocale';
import {
  buildDialectProgressSummary,
  MAX_LEARNER_MEMORY_ITEMS,
  mergeCardFamiliarity,
  mergeConversations,
  mergeLearnerMemoryLists,
  mergePhrases,
  sanitizeLearnerMemoryList,
  stampUpdatedSettings,
  SYNCABLE_SETTING_FIELDS,
} from '@/utils/syncMerge';
import {
  isWebAuthGateActive,
  isWebAuthGatePending,
} from '@/utils/webAuthGate';

export type CloudSyncStatus = 'idle' | 'locked' | 'syncing' | 'synced' | 'error';

export type WebSharedKeyStatus =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'unauthorized'
  | 'missing'
  | 'error';

export type CloudEncryptionState =
  | 'none'
  | 'checking'
  | 'needs_setup'
  | 'needs_unlock'
  | 'unlocked';

export interface CloudEncryptionActionResult {
  ok: boolean;
  errorCode?: 'invalid_passphrase' | 'wrong_passphrase' | 'failed';
  error?: string;
}

interface AddPhraseInput {
  language: LanguageCode;
  text: string;
  segments: TextSegment[];
  meaning: string;
  note?: string;
  source: SavedPhrase['source'];
  conversationId?: string;
}

interface PenpalContextValue {
  hydrated: boolean;
  settings: AppSettings;
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
  cardFamiliarityByLanguage: CardFamiliarityByLanguage;
  learnerMemory: LearnerMemoryByLanguage;
  activeLanguage: LanguageCode;
  activeConversation: PenpalConversation;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  lastSyncedAt: string | null;
  cloudEncryptionState: CloudEncryptionState;
  webSharedKeyStatus: WebSharedKeyStatus;
  syncNow: () => Promise<void>;
  setupCloudEncryption: (passphrase: string) => Promise<CloudEncryptionActionResult>;
  unlockCloudSync: (passphrase: string) => Promise<CloudEncryptionActionResult>;
  lockCloudSync: () => Promise<void>;
  deleteAllUserData: () => Promise<{ ok: boolean; error?: string }>;
  localContext: LocalContextSnapshot | null;
  isRefreshingLocalContext: boolean;
  localContextError: LocalContextErrorReason | null;
  isGeneratingStarterTopic: boolean;
  generatingStarterConversationId: string | null;
  refreshLocalContextNow: (opts?: {
    useGps?: boolean;
    manualCity?: string;
    force?: boolean;
  }) => Promise<LocalContextSnapshot | null>;
  setActiveLanguage: (language: LanguageCode) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setLanguageLevel: (language: LanguageCode, level: ProficiencyLevel) => void;
  markLevelChecked: (language: LanguageCode, level: ProficiencyLevel) => void;
  toggleLanguageEnabled: (language: LanguageCode, enabled?: boolean) => void;
  getDialectProgress: (language: LanguageCode) => DialectProgress;
  updateCardFamiliarity: (
    language: LanguageCode,
    cardId: string,
    familiarity: PhraseFamiliarity,
  ) => void;
  recordLearnerTurnMemory: (
    language: LanguageCode,
    pronunciationCue?: SoundSpotlight,
    mixedLanguageBridges?: LanguageBridge[],
  ) => void;
  getPenpalFacts: (language: LanguageCode) => PenpalFact[];
  getLearnerMemoryForPrompt: (language: LanguageCode) => LearnerMemoryContext | undefined;
  recordPenpalFact: (language: LanguageCode, fact: ExtractedPenpalFact) => void;
  togglePinPenpalFact: (language: LanguageCode, factId: string) => void;
  removePenpalFact: (language: LanguageCode, factId: string) => void;
  startNewConversation: (language?: LanguageCode) => PenpalConversation;
  startScenarioConversation: (moment: EverydayMoment) => PenpalConversation;
  openConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  appendExchange: (
    conversationId: string,
    userTurn: TurnMessage,
    penpalTurn: TurnMessage,
    suggestedTitle?: string,
  ) => void;
  toggleSavedPhrase: (input: AddPhraseInput) => boolean;
  isPhraseSaved: (language: LanguageCode, text: string) => boolean;
  removeSavedPhrase: (phraseId: string) => void;
  updatePhraseFamiliarity: (phraseId: string, familiarity: PhraseFamiliarity) => void;
  pendingTalkPrompt: PendingTalkPrompt | null;
  setPendingTalkPrompt: (prompt: PendingTalkPrompt | null) => void;
  focusedPracticePhraseId: string | null;
  setFocusedPracticePhraseId: (phraseId: string | null) => void;
  loadSampleJournal: () => void;
}

const PenpalContext = createContext<PenpalContextValue | null>(null);

function ensureAllLanguageStarters(list: PenpalConversation[]): PenpalConversation[] {
  const next = [...list];
  const recentTopics: StarterGreetingTopic[] = [];
  for (const lang of ALL_LANGUAGES) {
    if (!next.some((c) => c.language === lang)) {
      const picked = pickVariedStarterGreeting(lang, {
        excludeTopics: recentTopics,
      });
      recentTopics.unshift(picked.topic);
      if (recentTopics.length > 4) recentTopics.pop();
      const conv = createStarterConversation(lang);
      next.push({
        ...conv,
        messages: [
          {
            ...picked.message,
            id: conv.messages[0].id,
            createdAt: conv.messages[0].createdAt,
          },
        ],
      });
    }
  }
  return next;
}

function buildActiveIdsMap(
  list: PenpalConversation[],
  current?: Record<LanguageCode, string>,
): Record<LanguageCode, string> {
  const result = {} as Record<LanguageCode, string>;
  for (const lang of ALL_LANGUAGES) {
    const preferred = current?.[lang];
    const kept = preferred ? list.find((c) => c.id === preferred && c.language === lang) : undefined;
    const latest = kept ?? list.find((c) => c.language === lang);
    result[lang] = latest?.id ?? '';
  }
  return result;
}

function buildEmptyActiveIdsMap(): Record<LanguageCode, string> {
  const result = {} as Record<LanguageCode, string>;
  for (const lang of ALL_LANGUAGES) {
    result[lang] = '';
  }
  return result;
}

function resolveSafeActiveLanguage(nextSettings: AppSettings): LanguageCode {
  const visible = getVisibleLanguages(
    nextSettings.unlockBonusLanguages,
    nextSettings.enabledLanguages,
  );
  if (visible.includes(nextSettings.activeLanguage)) {
    return nextSettings.activeLanguage;
  }
  return visible[0] ?? ALL_LANGUAGES[0];
}

function sanitizeSettingsWithVisibility(candidate: AppSettings): AppSettings {
  return {
    ...candidate,
    activeLanguage: resolveSafeActiveLanguage(candidate),
  };
}

export function PenpalProvider({ children }: { children: React.ReactNode }) {
  const { user, firebaseConfigured, authReady } = useAuth();

  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    nativeLanguage: detectSystemNativeLanguage(),
  }));
  const [conversations, setConversations] = useState<PenpalConversation[]>(() =>
    ALL_LANGUAGES.map((lang) => createStarterConversation(lang)),
  );
  const [phrases, setPhrases] = useState<SavedPhrase[]>([]);
  const [cardFamiliarityByLanguage, setCardFamiliarityByLanguage] =
    useState<CardFamiliarityByLanguage>({});
  const [learnerMemory, setLearnerMemory] = useState<LearnerMemoryByLanguage>({});
  const [activeConversationIds, setActiveConversationIds] = useState<Record<LanguageCode, string>>(
    () => buildEmptyActiveIdsMap(),
  );

  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudEncryptionState, setCloudEncryptionState] = useState<CloudEncryptionState>('none');
  const [webSharedKeyStatus, setWebSharedKeyStatus] = useState<WebSharedKeyStatus>('idle');
  const [localContext, setLocalContext] = useState<LocalContextSnapshot | null>(null);
  const [isRefreshingLocalContext, setIsRefreshingLocalContext] = useState(false);
  const [localContextError, setLocalContextError] = useState<LocalContextErrorReason | null>(null);
  const [generatingStarterConversationId, setGeneratingStarterConversationId] = useState<
    string | null
  >(null);
  const isGeneratingStarterTopic = generatingStarterConversationId !== null;
  const [pendingTalkPrompt, setPendingTalkPrompt] = useState<PendingTalkPrompt | null>(null);
  const [focusedPracticePhraseId, setFocusedPracticePhraseId] = useState<string | null>(null);

  const latestStateRef = useRef({
    conversations,
    phrases,
    settings,
    cardFamiliarityByLanguage,
    learnerMemory,
  });
  latestStateRef.current = {
    conversations,
    phrases,
    settings,
    cardFamiliarityByLanguage,
    learnerMemory,
  };
  const latestLocalContextRef = useRef<LocalContextSnapshot | null>(null);
  latestLocalContextRef.current = localContext;
  const localContextRequestIdRef = useRef(0);
  const isRefreshingLocalContextRef = useRef(false);
  const autoRefreshAttemptedKeyRef = useRef<string | null>(null);
  const lastSyncedUidRef = useRef<string | null>(null);
  const recentStarterTextsRef = useRef<Partial<Record<LanguageCode, string[]>>>({});
  const recentStarterTopicsRef = useRef<StarterGreetingTopic[]>([]);
  const recentStarterPromptIdsRef = useRef<string[]>([]);
  const recentStarterCategoriesRef = useRef<StarterPromptCategory[]>([]);
  const starterGenerationIdRef = useRef(0);
  const appliedLocalStarterKeysRef = useRef<Set<string>>(new Set());
  const cloudEncryptionKeyRef = useRef<string | null>(null);
  const cloudEncryptionEnvelopeRef = useRef<CloudEncryptionEnvelope | null>(null);
  const encryptionCheckGenerationRef = useRef(0);
  const webKeyFromCookieRef = useRef(false);
  const lastWebKeyUidRef = useRef<string | null>(null);
  const webKeyFetchGenerationRef = useRef(0);
  const webSharedKeyNeedsRefreshAfterResetRef = useRef(false);

  useEffect(() => {
    let active = true;
    Promise.all([loadPersistedState(), loadLearnerMemory(), loadCachedLocalContext()])
      .then(([persisted, persistedLearnerMemory, cachedLocalContext]) => {
        if (!active) return;

        const loadedConversations = ensureAllLanguageStarters(persisted.conversations);
        const sanitizedSettings = sanitizeSettingsWithVisibility(persisted.settings);
        const initialLocalContext = sanitizedSettings.useLocalContext
          ? cachedLocalContext
          : null;
        const initialActiveMap = buildActiveIdsMap(loadedConversations);
        const initialActiveConv = loadedConversations.find(
          (c) => c.id === initialActiveMap[sanitizedSettings.activeLanguage],
        );
        const willEnhanceInitialStarter = Boolean(
          initialLocalContext?.city?.trim() &&
            sanitizedSettings.geminiApiKey.trim() &&
            !sanitizedSettings.quotaSaverMode &&
            initialActiveConv &&
            !initialActiveConv.scenarioId &&
            initialActiveConv.messages.length === 1 &&
            initialActiveConv.messages[0]?.role === 'penpal',
        );
        latestLocalContextRef.current = initialLocalContext;
        setSettings(sanitizedSettings);
        setConversations(loadedConversations);
        setPhrases(persisted.phrases);
        setCardFamiliarityByLanguage(persisted.cardFamiliarityByLanguage);
        setLearnerMemory(persistedLearnerMemory);
        setLocalContext(initialLocalContext);
        setActiveConversationIds(initialActiveMap);
        if (willEnhanceInitialStarter && initialActiveConv) {
          setGeneratingStarterConversationId(initialActiveConv.id);
        }
        setHydrated(true);
      })
      .catch(() => {
        if (active) {
          setHydrated(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    configureSpeechEngine({
      apiKey: settings.geminiApiKey,
      ttsModel: settings.ttsModel,
      useGeminiVoice: true,
    });
    configureWordLookup({
      apiKey: settings.geminiApiKey,
      chatModel: settings.chatModel,
      nativeLanguage: settings.nativeLanguage,
      quotaSaverMode: Boolean(settings.quotaSaverMode),
    });
  }, [
    settings.chatModel,
    settings.geminiApiKey,
    settings.nativeLanguage,
    settings.quotaSaverMode,
    settings.ttsModel,
  ]);

  const effectiveWebSharedKeyStatus: WebSharedKeyStatus =
    Platform.OS === 'web' &&
    firebaseConfigured &&
    hydrated &&
    authReady &&
    Boolean(user?.uid) &&
    lastWebKeyUidRef.current !== user?.uid &&
    webSharedKeyStatus === 'idle' &&
    !settings.geminiApiKey.trim()
      ? 'loading'
      : webSharedKeyStatus;

  const effectiveCloudEncryptionState: CloudEncryptionState =
    firebaseConfigured &&
    hydrated &&
    authReady &&
    Boolean(user?.uid) &&
    lastSyncedUidRef.current !== user?.uid &&
    cloudEncryptionState === 'none'
      ? 'checking'
      : cloudEncryptionState;

  const isWebAuthPending = isWebAuthGatePending({
    isGateActive: isWebAuthGateActive({
      platformOs: Platform.OS,
      firebaseConfigured,
      requireAuthEnv: process.env.EXPO_PUBLIC_WEB_REQUIRE_AUTH,
    }),
    authReady,
    hasUser: Boolean(user),
    webSharedKeyStatus: effectiveWebSharedKeyStatus,
    cloudEncryptionState: effectiveCloudEncryptionState,
  });

  // Pre-warm designed dialect voices (e.g. Henan, Taiwanese, Cajun) quietly on switch so Listen is snappy.
  useEffect(() => {
    if (!hydrated || isWebAuthPending || !settings.geminiApiKey.trim() || settings.quotaSaverMode) {
      return;
    }
    void prewarmDesignedVoiceForLanguage(
      settings.geminiApiKey,
      settings.activeLanguage,
      settings.ttsModel,
    );
  }, [
    hydrated,
    isWebAuthPending,
    settings.activeLanguage,
    settings.geminiApiKey,
    settings.quotaSaverMode,
    settings.ttsModel,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    // Never persist a Web shared-key cookie value into localStorage; keep it memory + cookie only.
    const settingsToPersist =
      Platform.OS === 'web' && webKeyFromCookieRef.current
        ? { ...settings, geminiApiKey: '' }
        : settings;
    saveSettings(settingsToPersist).catch(() => {});
  }, [hydrated, settings]);

  const applyWebCookieGeminiKeyInMemory = useCallback((apiKey: string) => {
    const trimmed = apiKey.trim();
    if (!trimmed) return;
    const latest = latestStateRef.current;
    if (!webKeyFromCookieRef.current && latest.settings.geminiApiKey.trim().length > 0) {
      return;
    }
    webKeyFromCookieRef.current = true;
    const nextSettings: AppSettings = {
      ...latest.settings,
      geminiApiKey: trimmed,
    };
    latestStateRef.current = { ...latest, settings: nextSettings };
    setSettings(nextSettings);
    configureSpeechEngine({
      apiKey: trimmed,
      ttsModel: nextSettings.ttsModel,
      useGeminiVoice: true,
    });
    configureWordLookup({
      apiKey: trimmed,
      chatModel: nextSettings.chatModel,
      nativeLanguage: nextSettings.nativeLanguage,
      quotaSaverMode: Boolean(nextSettings.quotaSaverMode),
    });
  }, []);

  const clearWebCookieKeyFromMemory = useCallback(() => {
    if (Platform.OS !== 'web') return;
    clearWebGeminiKeyCookie();
    if (webKeyFromCookieRef.current) {
      webKeyFromCookieRef.current = false;
      const latest = latestStateRef.current;
      const nextSettings: AppSettings = {
        ...latest.settings,
        geminiApiKey: '',
      };
      latestStateRef.current = { ...latest, settings: nextSettings };
      setSettings(nextSettings);
      configureSpeechEngine({
        apiKey: '',
        ttsModel: nextSettings.ttsModel,
        useGeminiVoice: true,
      });
      configureWordLookup({
        apiKey: '',
        chatModel: nextSettings.chatModel,
        nativeLanguage: nextSettings.nativeLanguage,
        quotaSaverMode: Boolean(nextSettings.quotaSaverMode),
      });
    }
  }, []);

  const loadWebSharedKeyForUser = useCallback(
    async (options?: { silent?: boolean }) => {
      if (Platform.OS !== 'web' || !firebaseConfigured) return;

      const currentKey = latestStateRef.current.settings.geminiApiKey.trim();
      if (currentKey && !webKeyFromCookieRef.current) {
        setWebSharedKeyStatus('loaded');
        return;
      }

      const cookieKey = readWebGeminiKeyCookie().trim();
      if (cookieKey) {
        applyWebCookieGeminiKeyInMemory(cookieKey);
        setWebSharedKeyStatus('loaded');
        return;
      }

      const generation = ++webKeyFetchGenerationRef.current;
      if (!options?.silent) {
        setWebSharedKeyStatus('loading');
      }
      try {
        const res = await fetchSharedGeminiApiKey();
        if (webKeyFetchGenerationRef.current !== generation) return;
        if (res.status === 'ok') {
          const latest = latestStateRef.current;
          if (!webKeyFromCookieRef.current && latest.settings.geminiApiKey.trim().length > 0) {
            setWebSharedKeyStatus('loaded');
            return;
          }
          writeWebGeminiKeyCookie(res.apiKey);
          applyWebCookieGeminiKeyInMemory(res.apiKey);
          setWebSharedKeyStatus('loaded');
        } else if (res.status === 'unauthorized') {
          clearWebCookieKeyFromMemory();
          setWebSharedKeyStatus('unauthorized');
        } else if (res.status === 'missing') {
          setWebSharedKeyStatus('missing');
        } else {
          setWebSharedKeyStatus('error');
        }
      } catch {
        if (webKeyFetchGenerationRef.current !== generation) return;
        setWebSharedKeyStatus('error');
      }
    },
    [applyWebCookieGeminiKeyInMemory, clearWebCookieKeyFromMemory, firebaseConfigured],
  );

  // Web shared Gemini key lifecycle: hydrate from SameSite=Strict cookie or fetch from Firestore
  // once Firebase auth settles, and immediately wipe both cookie & in-memory key on sign-out.
  useEffect(() => {
    if (Platform.OS !== 'web' || !hydrated || !authReady || !firebaseConfigured) return;

    if (!user?.uid) {
      webKeyFetchGenerationRef.current += 1;
      lastWebKeyUidRef.current = null;
      webSharedKeyNeedsRefreshAfterResetRef.current = false;
      clearWebCookieKeyFromMemory();
      setWebSharedKeyStatus('idle');
      return;
    }

    if (lastWebKeyUidRef.current === user.uid) {
      return;
    }

    const switchedAccount =
      lastWebKeyUidRef.current !== null && lastWebKeyUidRef.current !== user.uid;
    lastWebKeyUidRef.current = user.uid;
    webSharedKeyNeedsRefreshAfterResetRef.current = false;
    if (switchedAccount) {
      clearWebCookieKeyFromMemory();
    }

    void loadWebSharedKeyForUser();
  }, [
    authReady,
    clearWebCookieKeyFromMemory,
    firebaseConfigured,
    hydrated,
    loadWebSharedKeyForUser,
    user?.uid,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    saveConversations(conversations).catch(() => {});
  }, [hydrated, conversations]);

  useEffect(() => {
    if (!hydrated) return;
    savePhrases(phrases).catch(() => {});
  }, [hydrated, phrases]);

  useEffect(() => {
    if (!hydrated) return;
    saveCardFamiliarity(cardFamiliarityByLanguage).catch(() => {});
  }, [hydrated, cardFamiliarityByLanguage]);

  useEffect(() => {
    if (!hydrated) return;
    saveLearnerMemory(learnerMemory).catch(() => {});
  }, [hydrated, learnerMemory]);

  const syncSettingsIfSignedIn = useCallback(
    (nextSettings: AppSettings) => {
      const encKey = cloudEncryptionKeyRef.current;
      if (!firebaseConfigured || !user?.uid || !encKey) return;
      pushSettingsToCloud(user.uid, nextSettings)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
    },
    [firebaseConfigured, user?.uid],
  );

  const clearLocalContextState = useCallback(() => {
    localContextRequestIdRef.current += 1;
    autoRefreshAttemptedKeyRef.current = null;
    isRefreshingLocalContextRef.current = false;
    latestLocalContextRef.current = null;
    setLocalContext(null);
    setLocalContextError(null);
    setIsRefreshingLocalContext(false);
    void clearCachedLocalContext().catch(() => {});
  }, []);

  const refreshLocalContextNow = useCallback(
    async (opts?: {
      useGps?: boolean;
      manualCity?: string;
      force?: boolean;
    }): Promise<LocalContextSnapshot | null> => {
      const currentSettings = latestStateRef.current.settings;
      const useGps = Boolean(opts?.useGps);
      const explicitManualCity =
        opts && Object.prototype.hasOwnProperty.call(opts, 'manualCity')
          ? opts.manualCity?.trim() || ''
          : undefined;

      const cached = latestLocalContextRef.current;
      const knownCachedCity = cached?.city?.trim()
        ? cached.region?.trim() &&
          cached.region.trim().toLowerCase() !== cached.city.trim().toLowerCase()
          ? `${cached.city.trim()}, ${cached.region.trim()}`
          : cached.city.trim()
        : '';

      const effectiveManualCity = useGps
        ? undefined
        : explicitManualCity !== undefined
          ? explicitManualCity || undefined
          : currentSettings.manualCity?.trim() || knownCachedCity || undefined;

      if (!useGps && !effectiveManualCity) {
        return latestLocalContextRef.current;
      }

      const requestId = ++localContextRequestIdRef.current;
      if (effectiveManualCity) {
        autoRefreshAttemptedKeyRef.current = effectiveManualCity.toLowerCase();
      }
      isRefreshingLocalContextRef.current = true;
      setIsRefreshingLocalContext(true);
      setLocalContextError(null);

      try {
        const result = await refreshLocalContext({
          manualCity: effectiveManualCity,
          useGps,
          force: opts?.force,
          apiKey: currentSettings.geminiApiKey,
          chatModel: currentSettings.chatModel,
          quotaSaverMode: Boolean(currentSettings.quotaSaverMode),
        });

        if (
          requestId !== localContextRequestIdRef.current ||
          !latestStateRef.current.settings.useLocalContext
        ) {
          if (!latestStateRef.current.settings.useLocalContext) {
            void clearCachedLocalContext().catch(() => {});
          }
          return null;
        }

        if (result.snapshot) {
          latestLocalContextRef.current = result.snapshot;
          setLocalContext(result.snapshot);
          setLocalContextError(null);
          autoRefreshAttemptedKeyRef.current = (
            result.snapshot.city +
            (result.snapshot.region ? `, ${result.snapshot.region}` : '')
          ).toLowerCase();

          // When the learner explicitly switches to GPS, clear any stale saved manualCity
          // so future freshness checks honor the newly detected GPS city.
          if (useGps && latestStateRef.current.settings.manualCity?.trim()) {
            const snap = latestStateRef.current;
            const nextSettings = stampUpdatedSettings(
              snap.settings,
              { ...snap.settings, manualCity: '' },
              ['manualCity'],
            );
            latestStateRef.current = { ...snap, settings: nextSettings };
            setSettings(nextSettings);
            syncSettingsIfSignedIn(nextSettings);
          }
          return result.snapshot;
        }

        if (result.errorReason) {
          setLocalContextError(result.errorReason);
        }
        return latestLocalContextRef.current;
      } catch {
        if (requestId === localContextRequestIdRef.current) {
          setLocalContextError('unavailable');
        }
        return latestLocalContextRef.current;
      } finally {
        if (requestId === localContextRequestIdRef.current) {
          isRefreshingLocalContextRef.current = false;
          setIsRefreshingLocalContext(false);
        }
      }
    },
    [syncSettingsIfSignedIn],
  );

  // Privacy-first background refresh: NEVER prompt GPS on startup.
  // Only refresh silently when opt-in is enabled, the cache is stale, and we already know a city.
  useEffect(() => {
    if (!hydrated || isWebAuthPending || !settings.useLocalContext) return;
    if (isRefreshingLocalContextRef.current) return;

    const savedManualCity = settings.manualCity?.trim() || '';
    const cachedCity = localContext?.city?.trim()
      ? localContext.region?.trim() &&
        localContext.region.trim().toLowerCase() !== localContext.city.trim().toLowerCase()
        ? `${localContext.city.trim()}, ${localContext.region.trim()}`
        : localContext.city.trim()
      : '';
    const knownCity = savedManualCity || cachedCity;
    if (!knownCity) return;

    if (
      isLocalContextFresh(localContext, {
        expectedManualCity: savedManualCity || undefined,
      })
    ) {
      return;
    }

    const attemptKey = knownCity.toLowerCase();
    if (autoRefreshAttemptedKeyRef.current === attemptKey) {
      return;
    }
    autoRefreshAttemptedKeyRef.current = attemptKey;
    void refreshLocalContextNow({
      manualCity: knownCity,
      useGps: false,
      force: true,
    });
  }, [
    hydrated,
    localContext,
    refreshLocalContextNow,
    settings.manualCity,
    settings.useLocalContext,
    isWebAuthPending,
  ]);

  const pushDialectProgressSnapshot = useCallback(
    (
      language: LanguageCode,
      overrides?: {
        conversations?: PenpalConversation[];
        phrases?: SavedPhrase[];
        settings?: AppSettings;
        cardFamiliarityByLanguage?: CardFamiliarityByLanguage;
        learnerMemory?: LearnerMemoryByLanguage;
        updatedAt?: string;
      },
    ) => {
      const encKey = cloudEncryptionKeyRef.current;
      if (!firebaseConfigured || !user?.uid || !encKey) return;
      const snapshot = latestStateRef.current;
      const nextSettings = overrides?.settings ?? snapshot.settings;
      const nextConversations = overrides?.conversations ?? snapshot.conversations;
      const nextPhrases = overrides?.phrases ?? snapshot.phrases;
      const nextCardFamiliarity =
        overrides?.cardFamiliarityByLanguage ?? snapshot.cardFamiliarityByLanguage;
      const nextLearnerMemory = overrides?.learnerMemory ?? snapshot.learnerMemory;
      const dialectMemory = nextLearnerMemory[language];
      const prunedFacts = pruneDecayedFacts(dialectMemory?.penpalFacts ?? []);

      const progress = buildDialectProgressSummary(language, {
        level: nextSettings.levels[language] ?? 'seedling',
        levelCheckedAt: nextSettings.levelCheckedAt?.[language],
        conversations: nextConversations,
        phrases: nextPhrases,
        cardFamiliarity: nextCardFamiliarity[language],
        weakSoundHints: dialectMemory?.weakSoundHints,
        recentBridgedWords: dialectMemory?.recentBridgedWords,
        penpalFacts: prunedFacts,
        existingUpdatedAt: overrides?.updatedAt,
      });

      pushDialectProgressToCloud(user.uid, progress, encKey)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
    },
    [firebaseConfigured, user?.uid],
  );

  const runEncryptedFullSync = useCallback(
    async (uid: string, encKey: string) => {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);

      try {
        const snapshot = latestStateRef.current;
        const result = await syncFullProgressWithCloud({
          uid,
          encryptionKeyBase64: encKey,
          localConversations: snapshot.conversations,
          localPhrases: snapshot.phrases,
          localSettings: snapshot.settings,
          localCardFamiliarityByLanguage: snapshot.cardFamiliarityByLanguage,
          localLearnerMemoryByLanguage: snapshot.learnerMemory,
        });

        const withStarters = ensureAllLanguageStarters(result.conversations);
        const syncedSettings = sanitizeSettingsWithVisibility(result.settings);
        const latestAfterSync = latestStateRef.current;
        const nextSettings: AppSettings =
          !syncedSettings.geminiApiKey.trim() && latestAfterSync.settings.geminiApiKey.trim()
            ? { ...syncedSettings, geminiApiKey: latestAfterSync.settings.geminiApiKey }
            : syncedSettings;
        const nextLearnerMemory: LearnerMemoryByLanguage = { ...snapshot.learnerMemory };
        for (const [lang, prog] of Object.entries(result.dialectProgressByLanguage) as [
          LanguageCode,
          DialectProgress | undefined,
        ][]) {
          if (!prog) continue;
          const weakSoundHints = mergeLearnerMemoryLists(
            prog.weakSoundHints,
            nextLearnerMemory[lang]?.weakSoundHints,
            MAX_LEARNER_MEMORY_ITEMS,
          );
          const recentBridgedWords = mergeLearnerMemoryLists(
            prog.recentBridgedWords,
            nextLearnerMemory[lang]?.recentBridgedWords,
            MAX_LEARNER_MEMORY_ITEMS,
          );
          const penpalFacts = mergePenpalFactLists(
            nextLearnerMemory[lang]?.penpalFacts ?? [],
            prog.penpalFacts ?? [],
          );
          if (
            weakSoundHints.length > 0 ||
            recentBridgedWords.length > 0 ||
            penpalFacts.length > 0
          ) {
            nextLearnerMemory[lang] = {
              weakSoundHints,
              recentBridgedWords,
              ...(penpalFacts.length > 0 ? { penpalFacts } : {}),
              updatedAt: prog.updatedAt || result.syncedAt,
            };
          }
        }

        latestStateRef.current = {
          conversations: withStarters,
          phrases: result.phrases,
          settings: nextSettings,
          cardFamiliarityByLanguage: result.cardFamiliarityByLanguage,
          learnerMemory: nextLearnerMemory,
        };
        setConversations(withStarters);
        setPhrases(result.phrases);
        setSettings(nextSettings);
        if (!nextSettings.useLocalContext && snapshot.settings.useLocalContext) {
          clearLocalContextState();
        }
        setCardFamiliarityByLanguage(result.cardFamiliarityByLanguage);
        setLearnerMemory(nextLearnerMemory);
        setActiveConversationIds((prev) => buildActiveIdsMap(withStarters, prev));
        setLastSyncedAt(result.syncedAt);
        setCloudSyncStatus('synced');
      } catch (err) {
        if (err instanceof CloudEncryptionError && err.code === 'decrypt_failed') {
          cloudEncryptionKeyRef.current = null;
          void clearCachedCloudEncryptionKey(uid);
          setCloudEncryptionState('needs_unlock');
          setCloudSyncStatus('locked');
          setCloudSyncError('Sync encryption key mismatch. Please enter your sync passphrase.');
          return;
        }
        setCloudSyncStatus('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'Cloud sync failed. Local progress is safe.',
        );
      }
    },
    [clearLocalContextState],
  );

  const checkCloudEncryptionForUser = useCallback(
    async (uid: string) => {
      const generation = ++encryptionCheckGenerationRef.current;
      setCloudEncryptionState('checking');
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);

      try {
        const [envelope, cachedKey] = await Promise.all([
          fetchCloudEncryptionEnvelope(uid),
          loadCachedCloudEncryptionKey(uid),
        ]);
        if (encryptionCheckGenerationRef.current !== generation) return;

        cloudEncryptionEnvelopeRef.current = envelope;

        if (!envelope) {
          cloudEncryptionKeyRef.current = null;
          if (cachedKey) {
            void clearCachedCloudEncryptionKey(uid);
          }
          setCloudEncryptionState('needs_setup');
          setCloudSyncStatus('locked');
          return;
        }

        if (cachedKey) {
          const valid = await verifyCloudEncryptionKey(uid, cachedKey, envelope);
          if (encryptionCheckGenerationRef.current !== generation) return;
          if (valid) {
            cloudEncryptionKeyRef.current = cachedKey;
            setCloudEncryptionState('unlocked');
            await runEncryptedFullSync(uid, cachedKey);
            return;
          }
          void clearCachedCloudEncryptionKey(uid);
        }

        cloudEncryptionKeyRef.current = null;
        setCloudEncryptionState('needs_unlock');
        setCloudSyncStatus('locked');
      } catch (err) {
        if (encryptionCheckGenerationRef.current !== generation) return;
        cloudEncryptionKeyRef.current = null;
        setCloudSyncStatus('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'Could not check cloud encryption status.',
        );
      }
    },
    [runEncryptedFullSync],
  );

  const syncNow = useCallback(async () => {
    if (!firebaseConfigured || !user?.uid) return;
    const encKey = cloudEncryptionKeyRef.current;
    if (!encKey) {
      await checkCloudEncryptionForUser(user.uid);
      return;
    }
    // Verify cached key against remote envelope before syncing so rotated keys are caught cleanly.
    try {
      const envelope =
        cloudEncryptionEnvelopeRef.current ?? (await fetchCloudEncryptionEnvelope(user.uid));
      cloudEncryptionEnvelopeRef.current = envelope;
      if (!envelope) {
        cloudEncryptionKeyRef.current = null;
        void clearCachedCloudEncryptionKey(user.uid);
        setCloudEncryptionState('needs_setup');
        setCloudSyncStatus('locked');
        return;
      }
      const valid = await verifyCloudEncryptionKey(user.uid, encKey, envelope);
      if (!valid) {
        cloudEncryptionKeyRef.current = null;
        void clearCachedCloudEncryptionKey(user.uid);
        setCloudEncryptionState('needs_unlock');
        setCloudSyncStatus('locked');
        return;
      }
    } catch {
      // Let runEncryptedFullSync surface network/offline errors cleanly.
    }
    await runEncryptedFullSync(user.uid, encKey);
  }, [checkCloudEncryptionForUser, firebaseConfigured, runEncryptedFullSync, user?.uid]);

  const setupCloudEncryption = useCallback(
    async (passphrase: string): Promise<CloudEncryptionActionResult> => {
      if (!firebaseConfigured || !user?.uid) {
        return { ok: false, errorCode: 'failed', error: 'Sign in first to enable encrypted sync.' };
      }
      setCloudSyncError(null);
      try {
        // Double-check remote envelope first in case another device set one up already.
        const existing = await fetchCloudEncryptionEnvelope(user.uid);
        if (existing) {
          const existingMsg =
            'Encrypted sync is already set up on another device. Enter your passphrase to unlock.';
          cloudEncryptionEnvelopeRef.current = existing;
          setCloudEncryptionState('needs_unlock');
          setCloudSyncStatus('locked');
          setCloudSyncError(existingMsg);
          return {
            ok: false,
            errorCode: 'failed',
            error: existingMsg,
          };
        }

        const { envelope, keyBase64 } = await createCloudEncryptionEnvelope(user.uid, passphrase);
        await saveCloudEncryptionEnvelope(user.uid, envelope);
        await saveCachedCloudEncryptionKey(user.uid, keyBase64);
        cloudEncryptionEnvelopeRef.current = envelope;
        cloudEncryptionKeyRef.current = keyBase64;
        if (Platform.OS === 'web' && webSharedKeyNeedsRefreshAfterResetRef.current) {
          webSharedKeyNeedsRefreshAfterResetRef.current = false;
          await loadWebSharedKeyForUser({ silent: true });
        }
        setCloudEncryptionState('unlocked');
        await runEncryptedFullSync(user.uid, keyBase64);
        return { ok: true };
      } catch (err) {
        if (err instanceof CloudEncryptionError && err.code === 'invalid_passphrase') {
          return { ok: false, errorCode: 'invalid_passphrase', error: err.message };
        }
        return {
          ok: false,
          errorCode: 'failed',
          error: err instanceof Error ? err.message : 'Could not set up encrypted sync.',
        };
      }
    },
    [firebaseConfigured, loadWebSharedKeyForUser, runEncryptedFullSync, user?.uid],
  );

  const unlockCloudSync = useCallback(
    async (passphrase: string): Promise<CloudEncryptionActionResult> => {
      if (!firebaseConfigured || !user?.uid) {
        return { ok: false, errorCode: 'failed', error: 'Sign in first to unlock encrypted sync.' };
      }
      setCloudSyncError(null);
      try {
        const envelope =
          cloudEncryptionEnvelopeRef.current ?? (await fetchCloudEncryptionEnvelope(user.uid));
        if (!envelope) {
          cloudEncryptionEnvelopeRef.current = null;
          setCloudEncryptionState('needs_setup');
          setCloudSyncStatus('locked');
          return { ok: false, errorCode: 'failed', error: 'No encrypted sync vault found yet.' };
        }
        cloudEncryptionEnvelopeRef.current = envelope;

        const keyBase64 = await unlockCloudEncryptionEnvelope(user.uid, passphrase, envelope);
        await saveCachedCloudEncryptionKey(user.uid, keyBase64);
        cloudEncryptionKeyRef.current = keyBase64;
        if (Platform.OS === 'web' && webSharedKeyNeedsRefreshAfterResetRef.current) {
          webSharedKeyNeedsRefreshAfterResetRef.current = false;
          await loadWebSharedKeyForUser({ silent: true });
        }
        setCloudEncryptionState('unlocked');
        await runEncryptedFullSync(user.uid, keyBase64);
        return { ok: true };
      } catch (err) {
        if (err instanceof CloudEncryptionError && err.code === 'wrong_passphrase') {
          return { ok: false, errorCode: 'wrong_passphrase', error: err.message };
        }
        return {
          ok: false,
          errorCode: 'failed',
          error: err instanceof Error ? err.message : 'Could not unlock encrypted sync.',
        };
      }
    },
    [firebaseConfigured, loadWebSharedKeyForUser, runEncryptedFullSync, user?.uid],
  );

  const lockCloudSync = useCallback(async () => {
    const uid = user?.uid;
    cloudEncryptionKeyRef.current = null;
    if (uid) {
      await clearCachedCloudEncryptionKey(uid);
      setCloudEncryptionState(cloudEncryptionEnvelopeRef.current ? 'needs_unlock' : 'needs_setup');
      setCloudSyncStatus('locked');
    } else {
      setCloudEncryptionState('none');
      setCloudSyncStatus('idle');
    }
    setCloudSyncError(null);
  }, [user?.uid]);

  const deleteAllUserData = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const uid = user?.uid;
    try {
      if (firebaseConfigured && uid) {
        await deleteAllCloudUserData(uid);
      }

      encryptionCheckGenerationRef.current += 1;
      starterGenerationIdRef.current += 1;
      setGeneratingStarterConversationId(null);
      appliedLocalStarterKeysRef.current.clear();
      recentStarterTextsRef.current = {};
      recentStarterTopicsRef.current = [];
      recentStarterPromptIdsRef.current = [];
      recentStarterCategoriesRef.current = [];
      setPendingTalkPrompt(null);
      setFocusedPracticePhraseId(null);
      cloudEncryptionKeyRef.current = null;
      cloudEncryptionEnvelopeRef.current = null;
      clearLocalContextState();
      if (Platform.OS === 'web') {
        webKeyFetchGenerationRef.current += 1;
        clearWebGeminiKeyCookie();
        webKeyFromCookieRef.current = false;
        webSharedKeyNeedsRefreshAfterResetRef.current = Boolean(firebaseConfigured && uid);
      }
      await clearAllLocalStorage(uid);

      const freshSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(Platform.OS === 'web' ? { geminiApiKey: '' } : {}),
        nativeLanguage: detectSystemNativeLanguage(),
        enabledLanguages: [...DEFAULT_SETTINGS.enabledLanguages],
        levels: { ...DEFAULT_SETTINGS.levels },
      };
      if (Platform.OS === 'web') {
        configureSpeechEngine({
          apiKey: '',
          ttsModel: freshSettings.ttsModel,
          useGeminiVoice: true,
        });
        configureWordLookup({
          apiKey: '',
          chatModel: freshSettings.chatModel,
          nativeLanguage: freshSettings.nativeLanguage,
          quotaSaverMode: Boolean(freshSettings.quotaSaverMode),
        });
        setWebSharedKeyStatus('idle');
      }
      const freshConversations = ensureAllLanguageStarters([]);
      latestStateRef.current = {
        conversations: freshConversations,
        phrases: [],
        settings: freshSettings,
        cardFamiliarityByLanguage: {},
        learnerMemory: {},
      };
      setSettings(freshSettings);
      setConversations(freshConversations);
      setPhrases([]);
      setCardFamiliarityByLanguage({});
      setLearnerMemory({});
      setActiveConversationIds(buildActiveIdsMap(freshConversations));
      setLastSyncedAt(null);
      setCloudSyncError(null);

      if (firebaseConfigured && uid) {
        setCloudEncryptionState('needs_setup');
        setCloudSyncStatus('locked');
      } else {
        setCloudEncryptionState('none');
        setCloudSyncStatus('idle');
      }

      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not delete all data. Please try again.',
      };
    }
  }, [clearLocalContextState, firebaseConfigured, user?.uid]);

  // Automatically check E2EE status & unlock/sync whenever a signed-in Google user is ready.
  useEffect(() => {
    if (!hydrated || !firebaseConfigured) return;

    if (!user?.uid) {
      const prevUid = lastSyncedUidRef.current;
      lastSyncedUidRef.current = null;
      encryptionCheckGenerationRef.current += 1;
      cloudEncryptionKeyRef.current = null;
      cloudEncryptionEnvelopeRef.current = null;
      if (prevUid) {
        void clearCachedCloudEncryptionKey(prevUid);
      }
      setCloudEncryptionState('none');
      setCloudSyncStatus('idle');
      setCloudSyncError(null);
      return;
    }

    if (lastSyncedUidRef.current === user.uid) return;
    lastSyncedUidRef.current = user.uid;
    void checkCloudEncryptionForUser(user.uid);
  }, [checkCloudEncryptionForUser, firebaseConfigured, hydrated, user?.uid]);

  const activeLanguage = settings.activeLanguage;

  const activeConversation = useMemo(() => {
    const preferredId = activeConversationIds[activeLanguage];
    const found =
      conversations.find((c) => c.id === preferredId && c.language === activeLanguage) ??
      conversations.find((c) => c.language === activeLanguage);
    return found ?? createStarterConversation(activeLanguage);
  }, [activeConversationIds, activeLanguage, conversations]);

  const setActiveLanguage = (language: LanguageCode) => {
    const snapshot = latestStateRef.current;
    const next = stampUpdatedSettings(
      snapshot.settings,
      { ...snapshot.settings, activeLanguage: language },
      ['activeLanguage'],
    );
    latestStateRef.current = { ...snapshot, settings: next };

    // If switching to a penpal whose active chat is an untouched 1-message starter about to be
    // enhanced by Gemini via Local Context, mark it generating synchronously so the offline
    // fallback never flashes for a frame before the loading card appears.
    const activeLoc = next.useLocalContext ? latestLocalContextRef.current : null;
    if (activeLoc?.city?.trim() && next.geminiApiKey.trim() && !next.quotaSaverMode) {
      const preferredId = activeConversationIds[language];
      const targetConv =
        snapshot.conversations.find((c) => c.id === preferredId && c.language === language) ??
        snapshot.conversations.find((c) => c.language === language);
      if (
        targetConv &&
        !targetConv.scenarioId &&
        targetConv.messages.length === 1 &&
        targetConv.messages[0]?.role === 'penpal'
      ) {
        const applyKey = `${targetConv.id}:${activeLoc.city.trim().toLowerCase()}:${activeLoc.fetchedAt}`;
        if (!appliedLocalStarterKeysRef.current.has(applyKey)) {
          setGeneratingStarterConversationId(targetConv.id);
        }
      }
    }

    setSettings(next);
    syncSettingsIfSignedIn(next);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    const snapshot = latestStateRef.current;
    const prev = snapshot.settings;
    const now = new Date().toISOString();

    const nextUnlockBonus =
      typeof patch.unlockBonusLanguages === 'boolean'
        ? patch.unlockBonusLanguages
        : prev.unlockBonusLanguages;

    let nextEnabledLanguages = patch.enabledLanguages ?? prev.enabledLanguages;
    // When unlocking bonus languages via Settings without specifying enabledLanguages,
    // automatically make bonus dialects visible in the active roster.
    if (patch.unlockBonusLanguages === true && !patch.enabledLanguages) {
      const enabledSet = new Set<LanguageCode>([...nextEnabledLanguages, ...BONUS_LANGUAGES]);
      nextEnabledLanguages = ALL_LANGUAGES.filter((code) => enabledSet.has(code));
    }

    // Turning Save API quota ON also cleanly disables auto-play speech.
    const autoTurnOffAutoPlay =
      patch.quotaSaverMode === true &&
      patch.autoPlayReply === undefined &&
      prev.autoPlayReply !== false;

    const nextLevelUpdatedAt =
      patch.levelUpdatedAt || patch.levels
        ? {
            ...(prev.levelUpdatedAt ?? {}),
            ...(patch.levelUpdatedAt ?? {}),
            ...(patch.levels
              ? Object.keys(patch.levels).reduce(
                  (acc, lang) => {
                    acc[lang as LanguageCode] = now;
                    return acc;
                  },
                  {} as Partial<Record<LanguageCode, string>>,
                )
              : {}),
          }
        : prev.levelUpdatedAt;

    const mergedCandidate: AppSettings = {
      ...prev,
      ...patch,
      ...(autoTurnOffAutoPlay ? { autoPlayReply: false } : {}),
      unlockBonusLanguages: nextUnlockBonus,
      enabledLanguages: nextEnabledLanguages,
      levels: patch.levels ? { ...prev.levels, ...patch.levels } : prev.levels,
      levelCheckedAt: patch.levelCheckedAt
        ? { ...(prev.levelCheckedAt ?? {}), ...patch.levelCheckedAt }
        : prev.levelCheckedAt,
      levelUpdatedAt: nextLevelUpdatedAt,
    };

    const sanitizedCandidate = sanitizeSettingsWithVisibility(mergedCandidate);
    const activeLanguageFellBack = sanitizedCandidate.activeLanguage !== prev.activeLanguage;

    const changedFields = SYNCABLE_SETTING_FIELDS.filter(
      (field) =>
        Object.prototype.hasOwnProperty.call(patch, field) ||
        (field === 'enabledLanguages' &&
          patch.unlockBonusLanguages === true &&
          !patch.enabledLanguages) ||
        (field === 'activeLanguage' && activeLanguageFellBack) ||
        (field === 'autoPlayReply' && autoTurnOffAutoPlay),
    );
    const hasManualGeminiKeyPatch = Object.prototype.hasOwnProperty.call(patch, 'geminiApiKey');
    if (hasManualGeminiKeyPatch) {
      webKeyFromCookieRef.current = false;
      if (Platform.OS === 'web') {
        const nextManualKey =
          typeof patch.geminiApiKey === 'string' ? patch.geminiApiKey.trim() : '';
        if (nextManualKey.length > 0) {
          setWebSharedKeyStatus('loaded');
        } else {
          setWebSharedKeyStatus((prevStatus) =>
            prevStatus === 'loaded' ? 'missing' : prevStatus,
          );
        }
      }
    }

    const next = stampUpdatedSettings(prev, sanitizedCandidate, changedFields, now);
    latestStateRef.current = { ...snapshot, settings: next };
    setSettings(next);

    if (patch.useLocalContext === false) {
      clearLocalContextState();
    }

    // Only push to cloud if non-secret preferences changed (never push geminiApiKey).
    const hasSyncableChange =
      changedFields.length > 0 || Object.keys(patch).some((k) => k !== 'geminiApiKey');
    if (hasSyncableChange) {
      syncSettingsIfSignedIn(next);
    }
  };

  const setLanguageLevel = (language: LanguageCode, level: ProficiencyLevel) => {
    const now = new Date().toISOString();
    const snapshot = latestStateRef.current;
    const next: AppSettings = {
      ...snapshot.settings,
      levels: {
        ...snapshot.settings.levels,
        [language]: level,
      },
      levelUpdatedAt: {
        ...(snapshot.settings.levelUpdatedAt ?? {}),
        [language]: now,
      },
      settingsUpdatedAt: now,
    };
    latestStateRef.current = { ...snapshot, settings: next };
    setSettings(next);
    syncSettingsIfSignedIn(next);
    pushDialectProgressSnapshot(language, { settings: next, updatedAt: now });
  };

  const markLevelChecked = (language: LanguageCode, level: ProficiencyLevel) => {
    const now = new Date().toISOString();
    const snapshot = latestStateRef.current;
    const next: AppSettings = {
      ...snapshot.settings,
      levels: {
        ...snapshot.settings.levels,
        [language]: level,
      },
      levelCheckedAt: {
        ...(snapshot.settings.levelCheckedAt ?? {}),
        [language]: now,
      },
      levelUpdatedAt: {
        ...(snapshot.settings.levelUpdatedAt ?? {}),
        [language]: now,
      },
      settingsUpdatedAt: now,
    };
    latestStateRef.current = { ...snapshot, settings: next };
    setSettings(next);
    syncSettingsIfSignedIn(next);
    pushDialectProgressSnapshot(language, { settings: next, updatedAt: now });
  };

  const toggleLanguageEnabled = (language: LanguageCode, enabled?: boolean) => {
    const snapshot = latestStateRef.current;
    const prev = snapshot.settings;
    const currentEnabled =
      prev.enabledLanguages.length > 0 ? prev.enabledLanguages : [...CORE_LANGUAGES];
    const currentlyEnabled = currentEnabled.includes(language);
    const shouldEnable = typeof enabled === 'boolean' ? enabled : !currentlyEnabled;

    if (shouldEnable === currentlyEnabled) {
      return;
    }

    if (!shouldEnable) {
      const remaining = currentEnabled.filter((code) => code !== language);
      const allowed = prev.unlockBonusLanguages ? ALL_LANGUAGES : CORE_LANGUAGES;
      const remainingVisible = remaining.filter((code) => allowed.includes(code));
      if (remaining.length === 0 || remainingVisible.length === 0) {
        return;
      }

      const nextActiveLanguage: LanguageCode =
        prev.activeLanguage === language ? remainingVisible[0] : prev.activeLanguage;

      const next = stampUpdatedSettings(
        prev,
        {
          ...prev,
          enabledLanguages: remaining,
          activeLanguage: nextActiveLanguage,
        },
        nextActiveLanguage !== prev.activeLanguage
          ? ['enabledLanguages', 'activeLanguage']
          : ['enabledLanguages'],
      );
      latestStateRef.current = { ...snapshot, settings: next };
      setSettings(next);
      syncSettingsIfSignedIn(next);
      return;
    }

    const nextSet = new Set<LanguageCode>([...currentEnabled, language]);
    const nextEnabled = ALL_LANGUAGES.filter((code) => nextSet.has(code));
    const nextUnlockBonus = BONUS_LANGUAGES.includes(language) ? true : prev.unlockBonusLanguages;

    const next = stampUpdatedSettings(
      prev,
      {
        ...prev,
        unlockBonusLanguages: nextUnlockBonus,
        enabledLanguages: nextEnabled,
      },
      nextUnlockBonus !== prev.unlockBonusLanguages
        ? ['enabledLanguages', 'unlockBonusLanguages']
        : ['enabledLanguages'],
    );
    latestStateRef.current = { ...snapshot, settings: next };
    setSettings(next);
    syncSettingsIfSignedIn(next);

    // When re-enabling a dialect while signed in & unlocked, pull & merge any remote progress for it.
    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey) {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      syncDialectProgressWithCloud({
        uid: user.uid,
        language,
        encryptionKeyBase64: encKey,
        localConversations: snapshot.conversations,
        localPhrases: snapshot.phrases,
        localLevel: next.levels[language] ?? 'seedling',
        localLevelCheckedAt: next.levelCheckedAt?.[language],
        localLevelUpdatedAt: next.levelUpdatedAt?.[language],
        localCardFamiliarity: snapshot.cardFamiliarityByLanguage[language],
        localWeakSoundHints: snapshot.learnerMemory[language]?.weakSoundHints,
        localRecentBridgedWords: snapshot.learnerMemory[language]?.recentBridgedWords,
        localPenpalFacts: pruneDecayedFacts(snapshot.learnerMemory[language]?.penpalFacts ?? []),
      })
        .then((result) => {
          const latest = latestStateRef.current;

          const otherConvs = latest.conversations.filter((c) => c.language !== language);
          const currentLangConvs = latest.conversations.filter((c) => c.language === language);
          const mergedLangConvs = mergeConversations(currentLangConvs, result.conversations);
          const nextConversations = ensureAllLanguageStarters([
            ...otherConvs,
            ...mergedLangConvs,
          ]).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

          const otherPhrases = latest.phrases.filter((p) => p.language !== language);
          const currentLangPhrases = latest.phrases.filter((p) => p.language === language);
          const mergedLangPhrases = mergePhrases(currentLangPhrases, result.phrases);
          const nextPhrases = [...otherPhrases, ...mergedLangPhrases].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );

          const mergedLangCards = mergeCardFamiliarity(
            latest.cardFamiliarityByLanguage[language],
            result.progress.cardFamiliarity,
          );
          const nextCardFam: CardFamiliarityByLanguage =
            Object.keys(mergedLangCards).length > 0
              ? { ...latest.cardFamiliarityByLanguage, [language]: mergedLangCards }
              : latest.cardFamiliarityByLanguage;

          const mergedHints = mergeLearnerMemoryLists(
            result.progress.weakSoundHints,
            latest.learnerMemory[language]?.weakSoundHints,
            MAX_LEARNER_MEMORY_ITEMS,
          );
          const mergedBridges = mergeLearnerMemoryLists(
            result.progress.recentBridgedWords,
            latest.learnerMemory[language]?.recentBridgedWords,
            MAX_LEARNER_MEMORY_ITEMS,
          );
          const mergedFacts = mergePenpalFactLists(
            latest.learnerMemory[language]?.penpalFacts ?? [],
            result.progress.penpalFacts ?? [],
          );
          const nextLearnerMemory: LearnerMemoryByLanguage =
            mergedHints.length > 0 || mergedBridges.length > 0 || mergedFacts.length > 0
              ? {
                  ...latest.learnerMemory,
                  [language]: {
                    weakSoundHints: mergedHints,
                    recentBridgedWords: mergedBridges,
                    ...(mergedFacts.length > 0 ? { penpalFacts: mergedFacts } : {}),
                    updatedAt: result.progress.updatedAt || result.syncedAt,
                  },
                }
              : latest.learnerMemory;

          const nextSyncedSettings: AppSettings = {
            ...latest.settings,
            levels: {
              ...latest.settings.levels,
              [language]: result.progress.level,
            },
            ...(result.progress.levelCheckedAt
              ? {
                  levelCheckedAt: {
                    ...(latest.settings.levelCheckedAt ?? {}),
                    [language]: result.progress.levelCheckedAt,
                  },
                }
              : {}),
          };

          latestStateRef.current = {
            conversations: nextConversations,
            phrases: nextPhrases,
            settings: nextSyncedSettings,
            cardFamiliarityByLanguage: nextCardFam,
            learnerMemory: nextLearnerMemory,
          };

          setConversations(nextConversations);
          setActiveConversationIds((ids) => buildActiveIdsMap(nextConversations, ids));
          setPhrases(nextPhrases);
          setCardFamiliarityByLanguage(nextCardFam);
          setLearnerMemory(nextLearnerMemory);
          setSettings(nextSyncedSettings);
          setLastSyncedAt(result.syncedAt);
          setCloudSyncStatus('synced');
        })
        .catch((err) => {
          setCloudSyncStatus('error');
          setCloudSyncError(
            err instanceof Error
              ? err.message
              : 'Dialect sync failed. Local progress is safe.',
          );
        });
    }
  };

  const getDialectProgress = useCallback(
    (language: LanguageCode): DialectProgress =>
      buildDialectProgressSummary(language, {
        level: settings.levels[language] ?? 'seedling',
        levelCheckedAt: settings.levelCheckedAt?.[language],
        conversations,
        phrases,
        cardFamiliarity: cardFamiliarityByLanguage[language],
        weakSoundHints: learnerMemory[language]?.weakSoundHints,
        recentBridgedWords: learnerMemory[language]?.recentBridgedWords,
        penpalFacts: pruneDecayedFacts(learnerMemory[language]?.penpalFacts ?? []),
      }),
    [
      cardFamiliarityByLanguage,
      conversations,
      learnerMemory,
      phrases,
      settings.levelCheckedAt,
      settings.levels,
    ],
  );

  const updateCardFamiliarity = (
    language: LanguageCode,
    cardId: string,
    familiarity: PhraseFamiliarity,
  ) => {
    const now = new Date().toISOString();
    const snapshot = latestStateRef.current;
    const nextForLang: Record<string, PhraseFamiliarity> = {
      ...(snapshot.cardFamiliarityByLanguage[language] ?? {}),
      [cardId]: familiarity,
    };
    const nextAll: CardFamiliarityByLanguage = {
      ...snapshot.cardFamiliarityByLanguage,
      [language]: nextForLang,
    };
    latestStateRef.current = { ...snapshot, cardFamiliarityByLanguage: nextAll };
    setCardFamiliarityByLanguage(nextAll);
    pushDialectProgressSnapshot(language, {
      cardFamiliarityByLanguage: nextAll,
      updatedAt: now,
    });
  };

  const recordLearnerTurnMemory = useCallback(
    (
      language: LanguageCode,
      pronunciationCue?: SoundSpotlight,
      mixedLanguageBridges?: LanguageBridge[],
    ) => {
      const incomingHints: string[] = [];
      if (pronunciationCue) {
        const label = pronunciationCue.soundLabel?.trim() ?? '';
        const word = pronunciationCue.targetWord?.trim() ?? '';
        const isGenericUnclear =
          !word && /\b(unclear|mumbled|inaudible|silent)\b/i.test(label);
        if (!isGenericUnclear) {
          if (label && word) {
            incomingHints.push(
              label.toLowerCase().includes(word.toLowerCase()) ? label : `${label} (${word})`,
            );
          } else if (label) {
            incomingHints.push(label);
          } else if (word) {
            incomingHints.push(word);
          }
        }
      }

      const incomingBridges = (mixedLanguageBridges ?? [])
        .map((bridge) => bridge.target?.trim() ?? '')
        .filter((target) => target.length > 0);

      const cleanNewHints = sanitizeLearnerMemoryList(incomingHints, MAX_LEARNER_MEMORY_ITEMS);
      const cleanNewBridges = sanitizeLearnerMemoryList(
        incomingBridges,
        MAX_LEARNER_MEMORY_ITEMS,
      );
      if (cleanNewHints.length === 0 && cleanNewBridges.length === 0) {
        return;
      }

      const now = new Date().toISOString();
      const snapshot = latestStateRef.current;
      const prevEntry = snapshot.learnerMemory[language];
      const weakSoundHints = mergeLearnerMemoryLists(
        cleanNewHints,
        prevEntry?.weakSoundHints,
        MAX_LEARNER_MEMORY_ITEMS,
      );
      const recentBridgedWords = mergeLearnerMemoryLists(
        cleanNewBridges,
        prevEntry?.recentBridgedWords,
        MAX_LEARNER_MEMORY_ITEMS,
      );

      const existingFacts = pruneDecayedFacts(prevEntry?.penpalFacts ?? []);

      const nextAll: LearnerMemoryByLanguage = {
        ...snapshot.learnerMemory,
        [language]: {
          weakSoundHints,
          recentBridgedWords,
          ...(existingFacts.length > 0 ? { penpalFacts: existingFacts } : {}),
          updatedAt: now,
        },
      };
      latestStateRef.current = { ...snapshot, learnerMemory: nextAll };
      setLearnerMemory(nextAll);
      pushDialectProgressSnapshot(language, {
        learnerMemory: nextAll,
        updatedAt: now,
      });
    },
    [pushDialectProgressSnapshot],
  );

  const getPenpalFacts = useCallback(
    (language: LanguageCode): PenpalFact[] =>
      pruneDecayedFacts(learnerMemory[language]?.penpalFacts ?? []),
    [learnerMemory],
  );

  const getLearnerMemoryForPrompt = useCallback(
    (language: LanguageCode): LearnerMemoryContext | undefined => {
      const entry = latestStateRef.current.learnerMemory[language] ?? learnerMemory[language];
      const weakSoundHints = entry?.weakSoundHints ?? [];
      const recentBridgedWords = entry?.recentBridgedWords ?? [];
      const penpalFacts = pruneDecayedFacts(entry?.penpalFacts ?? []).map((f) => f.text);
      const activeLocalContext = latestStateRef.current.settings.useLocalContext
        ? latestLocalContextRef.current
        : null;
      if (
        weakSoundHints.length === 0 &&
        recentBridgedWords.length === 0 &&
        penpalFacts.length === 0 &&
        !activeLocalContext
      ) {
        return undefined;
      }
      return {
        ...(weakSoundHints.length > 0 ? { weakSoundHints } : {}),
        ...(recentBridgedWords.length > 0 ? { recentBridgedWords } : {}),
        ...(penpalFacts.length > 0 ? { penpalFacts } : {}),
        localContext: activeLocalContext,
      };
    },
    [learnerMemory, localContext, settings.useLocalContext],
  );

  const recordPenpalFact = useCallback(
    (language: LanguageCode, fact: ExtractedPenpalFact) => {
      if (!fact || typeof fact.text !== 'string' || !fact.text.trim()) {
        return;
      }
      const now = new Date().toISOString();
      const snapshot = latestStateRef.current;
      const prevEntry = snapshot.learnerMemory[language];
      const nextFacts = upsertPenpalFact(prevEntry?.penpalFacts ?? [], fact, now);

      const nextAll: LearnerMemoryByLanguage = {
        ...snapshot.learnerMemory,
        [language]: {
          weakSoundHints: prevEntry?.weakSoundHints ?? [],
          recentBridgedWords: prevEntry?.recentBridgedWords ?? [],
          ...(nextFacts.length > 0 ? { penpalFacts: nextFacts } : {}),
          updatedAt: now,
        },
      };
      latestStateRef.current = { ...snapshot, learnerMemory: nextAll };
      setLearnerMemory(nextAll);
      pushDialectProgressSnapshot(language, {
        learnerMemory: nextAll,
        updatedAt: now,
      });
    },
    [pushDialectProgressSnapshot],
  );

  const togglePinPenpalFact = useCallback(
    (language: LanguageCode, factId: string) => {
      const now = new Date().toISOString();
      const snapshot = latestStateRef.current;
      const prevEntry = snapshot.learnerMemory[language];
      const currentFacts = pruneDecayedFacts(prevEntry?.penpalFacts ?? []);
      if (!currentFacts.some((f) => f.id === factId)) {
        return;
      }
      const nextFacts = pruneDecayedFacts(togglePinPenpalFactInList(currentFacts, factId));

      const nextAll: LearnerMemoryByLanguage = {
        ...snapshot.learnerMemory,
        [language]: {
          weakSoundHints: prevEntry?.weakSoundHints ?? [],
          recentBridgedWords: prevEntry?.recentBridgedWords ?? [],
          ...(nextFacts.length > 0 ? { penpalFacts: nextFacts } : {}),
          updatedAt: now,
        },
      };
      latestStateRef.current = { ...snapshot, learnerMemory: nextAll };
      setLearnerMemory(nextAll);
      pushDialectProgressSnapshot(language, {
        learnerMemory: nextAll,
        updatedAt: now,
      });
    },
    [pushDialectProgressSnapshot],
  );

  const removePenpalFact = useCallback(
    (language: LanguageCode, factId: string) => {
      const now = new Date().toISOString();
      const snapshot = latestStateRef.current;
      const prevEntry = snapshot.learnerMemory[language];
      const currentFacts = pruneDecayedFacts(prevEntry?.penpalFacts ?? []);
      if (!currentFacts.some((f) => f.id === factId)) {
        return;
      }
      const nextFacts = pruneDecayedFacts(removePenpalFactFromList(currentFacts, factId));

      const nextAll: LearnerMemoryByLanguage = {
        ...snapshot.learnerMemory,
        [language]: {
          weakSoundHints: prevEntry?.weakSoundHints ?? [],
          recentBridgedWords: prevEntry?.recentBridgedWords ?? [],
          ...(nextFacts.length > 0 ? { penpalFacts: nextFacts } : {}),
          updatedAt: now,
        },
      };
      latestStateRef.current = { ...snapshot, learnerMemory: nextAll };
      setLearnerMemory(nextAll);
      pushDialectProgressSnapshot(language, {
        learnerMemory: nextAll,
        updatedAt: now,
      });
    },
    [pushDialectProgressSnapshot],
  );

  const applyStarterOpeningIfUntouched = useCallback(
    (
      conversationId: string,
      language: LanguageCode,
      opening: Omit<TurnMessage, 'id' | 'createdAt'>,
    ) => {
      const latest = latestStateRef.current;
      const target = latest.conversations.find((c) => c.id === conversationId);
      // Only update if the conversation is still an untouched 1-message free-chat starter.
      if (
        !target ||
        target.scenarioId ||
        target.messages.length !== 1 ||
        target.messages[0]?.role !== 'penpal'
      ) {
        return;
      }

      const existingMsg = target.messages[0];
      const nextOpening: TurnMessage = {
        ...opening,
        id: existingMsg.id,
        createdAt: existingMsg.createdAt,
      };
      const nextConversations = latest.conversations.map((c) =>
        c.id === conversationId ? { ...c, messages: [nextOpening] } : c,
      );
      latestStateRef.current = { ...latest, conversations: nextConversations };
      setConversations(nextConversations);

      const chosenText = opening.text.trim();
      if (chosenText) {
        const prevHistory = recentStarterTextsRef.current[language] ?? [];
        recentStarterTextsRef.current = {
          ...recentStarterTextsRef.current,
          [language]: [chosenText, ...prevHistory.filter((t) => t !== chosenText)].slice(0, 6),
        };
      }
    },
    [],
  );

  const enhanceStarterWithGeminiTopic = useCallback(
    (
      conversationId: string,
      language: LanguageCode,
      contextSnapshot: LocalContextSnapshot | null,
      excludeTexts: readonly string[],
      fallbackOfflineMessage?: Omit<TurnMessage, 'id' | 'createdAt'>,
    ) => {
      const currentSettings = latestStateRef.current.settings;
      if (!currentSettings.geminiApiKey.trim() || currentSettings.quotaSaverMode) {
        if (fallbackOfflineMessage) {
          applyStarterOpeningIfUntouched(conversationId, language, fallbackOfflineMessage);
        }
        return;
      }

      const effectiveLocalContext =
        currentSettings.useLocalContext && contextSnapshot?.city?.trim()
          ? contextSnapshot
          : null;

      const chosenPrompt = pickStarterPrompt(language, {
        localContext: effectiveLocalContext,
        excludeIds: recentStarterPromptIdsRef.current,
        excludeCategories: recentStarterCategoriesRef.current,
      });
      recentStarterPromptIdsRef.current = [
        chosenPrompt.id,
        ...recentStarterPromptIdsRef.current.filter((id) => id !== chosenPrompt.id),
      ].slice(0, 14);
      recentStarterCategoriesRef.current = [
        chosenPrompt.category,
        ...recentStarterCategoriesRef.current.filter((c) => c !== chosenPrompt.category),
      ].slice(0, 3);

      const genId = ++starterGenerationIdRef.current;
      setGeneratingStarterConversationId(conversationId);

      generateStarterGreetingWithGemini({
        apiKey: currentSettings.geminiApiKey,
        model: currentSettings.chatModel,
        language,
        level: currentSettings.levels[language] ?? 'seedling',
        localContext: effectiveLocalContext,
        nativeLanguage: currentSettings.nativeLanguage,
        excludeTexts,
        starterPrompt: chosenPrompt,
      })
        .then((generated) => {
          if (genId !== starterGenerationIdRef.current) return;
          if (generated) {
            applyStarterOpeningIfUntouched(conversationId, language, generated);
          } else if (fallbackOfflineMessage) {
            applyStarterOpeningIfUntouched(conversationId, language, fallbackOfflineMessage);
          }
        })
        .catch(() => {
          // Offline or transient API error: reveal the offline starter seamlessly.
          if (genId === starterGenerationIdRef.current && fallbackOfflineMessage) {
            applyStarterOpeningIfUntouched(conversationId, language, fallbackOfflineMessage);
          }
        })
        .finally(() => {
          if (genId === starterGenerationIdRef.current) {
            setGeneratingStarterConversationId(null);
          }
        });
    },
    [applyStarterOpeningIfUntouched],
  );

  // When Local Context is enabled and a city snapshot arrives while the active chat is still an
  // untouched 1-message free-chat starter, upgrade it once to a location-aware starter topic.
  useEffect(() => {
    if (!hydrated || isWebAuthPending || !settings.useLocalContext || !localContext?.city?.trim()) {
      return;
    }
    const conv = activeConversation;
    if (
      !conv ||
      conv.scenarioId ||
      conv.messages.length !== 1 ||
      conv.messages[0]?.role !== 'penpal'
    ) {
      return;
    }

    const applyKey = `${conv.id}:${localContext.city.trim().toLowerCase()}:${localContext.fetchedAt}`;
    if (appliedLocalStarterKeysRef.current.has(applyKey)) {
      return;
    }
    appliedLocalStarterKeysRef.current.add(applyKey);

    const currentOpeningText = conv.messages[0].text;
    const prevHistory = recentStarterTextsRef.current[conv.language] ?? [];
    const excludeTexts = [
      ...(currentOpeningText.trim() ? [currentOpeningText.trim()] : []),
      ...prevHistory,
    ];

    const offlinePicked = pickVariedStarterGreeting(conv.language, {
      localContext,
      excludeTexts,
      excludeTopics: recentStarterTopicsRef.current,
    });
    recentStarterTopicsRef.current = [
      offlinePicked.topic,
      ...recentStarterTopicsRef.current.filter((t) => t !== offlinePicked.topic),
    ].slice(0, 5);

    // Defer revealing the offline local fallback when Gemini is enabled so the user never sees
    // an offline message flash before the generated opener arrives.
    enhanceStarterWithGeminiTopic(
      conv.id,
      conv.language,
      localContext,
      excludeTexts,
      offlinePicked.message,
    );
  }, [
    activeConversation,
    enhanceStarterWithGeminiTopic,
    hydrated,
    isWebAuthPending,
    localContext,
    settings.useLocalContext,
  ]);

  const createVariedStarter = (
    language: LanguageCode,
    immediatePrevText?: string,
  ): { conversation: PenpalConversation; excludeTexts: string[]; activeLocalContext: LocalContextSnapshot | null } => {
    const prevHistory = recentStarterTextsRef.current[language] ?? [];
    const excludeTexts = [
      ...(immediatePrevText?.trim() ? [immediatePrevText.trim()] : []),
      ...prevHistory,
    ];
    const activeLocalContext =
      latestStateRef.current.settings.useLocalContext && latestLocalContextRef.current?.city?.trim()
        ? latestLocalContextRef.current
        : null;
    const picked = pickVariedStarterGreeting(language, {
      localContext: activeLocalContext,
      excludeTexts: excludeTexts.length > 0 ? excludeTexts : [PENPALS[language].greeting.text],
      excludeTopics: recentStarterTopicsRef.current,
    });
    recentStarterTopicsRef.current = [
      picked.topic,
      ...recentStarterTopicsRef.current.filter((t) => t !== picked.topic),
    ].slice(0, 5);
    const baseFresh = createStarterConversation(language);
    const fresh: PenpalConversation = {
      ...baseFresh,
      messages: [
        {
          ...picked.message,
          id: baseFresh.messages[0].id,
          createdAt: baseFresh.messages[0].createdAt,
        },
      ],
    };
    if (activeLocalContext?.city?.trim()) {
      const applyKey = `${fresh.id}:${activeLocalContext.city.trim().toLowerCase()}:${activeLocalContext.fetchedAt}`;
      appliedLocalStarterKeysRef.current.add(applyKey);
    }
    const chosenText = fresh.messages[0]?.text?.trim() ?? '';
    if (chosenText) {
      const nextHistory = [chosenText, ...excludeTexts.filter((t) => t !== chosenText)].slice(0, 6);
      recentStarterTextsRef.current = {
        ...recentStarterTextsRef.current,
        [language]: nextHistory,
      };
    }
    return { conversation: fresh, excludeTexts, activeLocalContext };
  };

  const startNewConversation = (language: LanguageCode = activeLanguage) => {
    const snapshot = latestStateRef.current;
    const currentId = activeConversationIds[language];
    const currentConv =
      snapshot.conversations.find((c) => c.id === currentId && c.language === language) ??
      snapshot.conversations.find((c) => c.language === language);
    const currentOpeningText = currentConv?.messages[0]?.text;
    const {
      conversation: fresh,
      excludeTexts,
      activeLocalContext,
    } = createVariedStarter(language, currentOpeningText);

    // If the active chat for this penpal is still an untouched 1-message free-chat starter,
    // replace it in-place with the fresh topic instead of accumulating empty starter drafts.
    const replaceUntouchedStarter = Boolean(
      currentConv &&
        !currentConv.scenarioId &&
        currentConv.messages.length <= 1 &&
        currentConv.messages[0]?.role === 'penpal',
    );
    const nextConversations = replaceUntouchedStarter && currentConv
      ? [fresh, ...snapshot.conversations.filter((c) => c.id !== currentConv.id)]
      : [fresh, ...snapshot.conversations];

    const nextSettings = stampUpdatedSettings(
      snapshot.settings,
      { ...snapshot.settings, activeLanguage: language },
      ['activeLanguage'],
    );
    latestStateRef.current = {
      ...snapshot,
      conversations: nextConversations,
      settings: nextSettings,
    };
    setConversations(nextConversations);
    setActiveConversationIds((prev) => ({ ...prev, [language]: fresh.id }));
    setSettings(nextSettings);
    syncSettingsIfSignedIn(nextSettings);

    enhanceStarterWithGeminiTopic(fresh.id, language, activeLocalContext, excludeTexts);

    return fresh;
  };

  const startScenarioConversation = (moment: EverydayMoment) => {
    const profile = PENPALS[moment.language];
    const now = new Date().toISOString();
    const id = `moment_${moment.language}_${moment.id}_${Date.now()}`;
    const scenarioConversation: PenpalConversation = {
      id,
      language: moment.language,
      penpalId: profile.id,
      title: moment.title,
      createdAt: now,
      updatedAt: now,
      scenarioId: moment.id,
      scenarioTitle: moment.title,
      scenarioContext: moment.scenarioPrompt,
      scenarioPocketPhrases: moment.pocketPhrases,
      messages: [
        {
          ...moment.openingMessage,
          id: `msg_${Date.now()}_moment_open`,
          createdAt: now,
        },
      ],
    };
    const snapshot = latestStateRef.current;
    const nextConversations = [scenarioConversation, ...snapshot.conversations];
    const nextSettings = stampUpdatedSettings(
      snapshot.settings,
      { ...snapshot.settings, activeLanguage: moment.language },
      ['activeLanguage'],
      now,
    );
    latestStateRef.current = {
      ...snapshot,
      conversations: nextConversations,
      settings: nextSettings,
    };
    setConversations(nextConversations);
    setActiveConversationIds((prev) => ({ ...prev, [moment.language]: scenarioConversation.id }));
    setSettings(nextSettings);
    syncSettingsIfSignedIn(nextSettings);
    return scenarioConversation;
  };

  const openConversation = (conversationId: string) => {
    const snapshot = latestStateRef.current;
    const target = snapshot.conversations.find((c) => c.id === conversationId);
    if (!target) return;
    const nextSettings = stampUpdatedSettings(
      snapshot.settings,
      { ...snapshot.settings, activeLanguage: target.language },
      ['activeLanguage'],
    );
    latestStateRef.current = { ...snapshot, settings: nextSettings };
    setActiveConversationIds((prev) => ({ ...prev, [target.language]: target.id }));
    setSettings(nextSettings);
    syncSettingsIfSignedIn(nextSettings);
  };

  const deleteConversation = (conversationId: string) => {
    const snapshot = latestStateRef.current;
    const target = snapshot.conversations.find((c) => c.id === conversationId);
    if (!target) return;

    const remaining = snapshot.conversations.filter((c) => c.id !== conversationId);
    const stillHasLanguage = remaining.some((c) => c.language === target.language);

    let nextConversations: PenpalConversation[];
    let pendingStarterEnhancement: {
      convId: string;
      language: LanguageCode;
      context: LocalContextSnapshot | null;
      excludeTexts: string[];
    } | null = null;
    if (!stillHasLanguage) {
      const {
        conversation: replacement,
        excludeTexts,
        activeLocalContext,
      } = createVariedStarter(target.language, target.messages[0]?.text);
      nextConversations = [replacement, ...remaining];
      setActiveConversationIds((ids) => ({ ...ids, [target.language]: replacement.id }));
      pendingStarterEnhancement = {
        convId: replacement.id,
        language: target.language,
        context: activeLocalContext,
        excludeTexts,
      };
    } else {
      nextConversations = remaining;
      const nextForLanguage = remaining.find((c) => c.language === target.language);
      if (activeConversationIds[target.language] === conversationId && nextForLanguage) {
        setActiveConversationIds((ids) => ({ ...ids, [target.language]: nextForLanguage.id }));
      }
    }

    latestStateRef.current = { ...snapshot, conversations: nextConversations };
    setConversations(nextConversations);

    if (pendingStarterEnhancement) {
      enhanceStarterWithGeminiTopic(
        pendingStarterEnhancement.convId,
        pendingStarterEnhancement.language,
        pendingStarterEnhancement.context,
        pendingStarterEnhancement.excludeTexts,
      );
    }

    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey) {
      deleteConversationFromCloud(user.uid, conversationId, target.language).catch(() => {});
      pushDialectProgressSnapshot(target.language, {
        conversations: nextConversations,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const appendExchange = (
    conversationId: string,
    userTurn: TurnMessage,
    penpalTurn: TurnMessage,
    suggestedTitle?: string,
  ) => {
    const snapshot = latestStateRef.current;
    let updatedConversation: PenpalConversation | null = null;

    const nextConversations = snapshot.conversations
      .map((conv) => {
        if (conv.id !== conversationId) return conv;
        const isDefaultTitle = Object.values(PENPALS).some(
          (profile) => conv.title === `New chat with ${profile.name}`,
        );
        updatedConversation = {
          ...conv,
          title: isDefaultTitle && suggestedTitle ? suggestedTitle : conv.title,
          updatedAt: penpalTurn.createdAt,
          messages: [...conv.messages, userTurn, penpalTurn],
        };
        return updatedConversation;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    latestStateRef.current = { ...snapshot, conversations: nextConversations };
    setConversations(nextConversations);

    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey && updatedConversation) {
      const toPush: PenpalConversation = updatedConversation;
      pushConversationToCloud(user.uid, toPush, encKey)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {
          setCloudSyncStatus('error');
        });
      pushDialectProgressSnapshot(toPush.language, {
        conversations: nextConversations,
        updatedAt: toPush.updatedAt,
      });
    }
  };

  const isPhraseSaved = (language: LanguageCode, text: string) => {
    const normalized = text.trim();
    return phrases.some((p) => p.language === language && p.text.trim() === normalized);
  };

  const toggleSavedPhrase = (input: AddPhraseInput): boolean => {
    const snapshot = latestStateRef.current;
    const normalized = input.text.trim();
    const existing = snapshot.phrases.find(
      (p) => p.language === input.language && p.text.trim() === normalized,
    );
    if (existing) {
      const nextPhrases = snapshot.phrases.filter((p) => p.id !== existing.id);
      latestStateRef.current = { ...snapshot, phrases: nextPhrases };
      setPhrases(nextPhrases);
      const encKey = cloudEncryptionKeyRef.current;
      if (firebaseConfigured && user?.uid && encKey) {
        deletePhraseFromCloud(user.uid, existing.id, existing.language).catch(() => {});
        pushDialectProgressSnapshot(existing.language, {
          phrases: nextPhrases,
          updatedAt: new Date().toISOString(),
        });
      }
      return false;
    }

    const now = new Date().toISOString();
    const newPhrase: SavedPhrase = {
      id: `phrase_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      language: input.language,
      text: normalized,
      segments: input.segments,
      meaning: input.meaning,
      note: input.note,
      source: input.source,
      conversationId: input.conversationId,
      createdAt: now,
    };
    const nextPhrases = [newPhrase, ...snapshot.phrases];
    latestStateRef.current = { ...snapshot, phrases: nextPhrases };
    setPhrases(nextPhrases);

    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey) {
      pushPhraseToCloud(user.uid, newPhrase, encKey)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
      pushDialectProgressSnapshot(newPhrase.language, {
        phrases: nextPhrases,
        updatedAt: now,
      });
    }
    return true;
  };

  const removeSavedPhrase = (phraseId: string) => {
    const snapshot = latestStateRef.current;
    const target = snapshot.phrases.find((p) => p.id === phraseId);
    const nextPhrases = snapshot.phrases.filter((p) => p.id !== phraseId);
    latestStateRef.current = { ...snapshot, phrases: nextPhrases };
    setPhrases(nextPhrases);

    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey) {
      deletePhraseFromCloud(user.uid, phraseId, target?.language).catch(() => {});
      if (target) {
        pushDialectProgressSnapshot(target.language, {
          phrases: nextPhrases,
          updatedAt: new Date().toISOString(),
        });
      }
    }
  };

  const updatePhraseFamiliarity = (phraseId: string, familiarity: PhraseFamiliarity) => {
    const snapshot = latestStateRef.current;
    let updatedPhrase: SavedPhrase | null = null;
    const now = new Date().toISOString();
    const nextPhrases = snapshot.phrases.map((phrase) => {
      if (phrase.id !== phraseId) return phrase;
      updatedPhrase = {
        ...phrase,
        familiarity,
        lastPracticedAt: now,
      };
      return updatedPhrase;
    });
    latestStateRef.current = { ...snapshot, phrases: nextPhrases };
    setPhrases(nextPhrases);

    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey && updatedPhrase) {
      const toPush: SavedPhrase = updatedPhrase;
      pushPhraseToCloud(user.uid, toPush, encKey)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
      pushDialectProgressSnapshot(toPush.language, {
        phrases: nextPhrases,
        updatedAt: now,
      });
    }
  };

  const loadSampleJournal = () => {
    const snapshot = latestStateRef.current;
    const sample = createSampleConversations();
    const now = new Date().toISOString();

    const existingConvIds = new Set(snapshot.conversations.map((c) => c.id));
    const newConversations = sample.conversations.filter((c) => !existingConvIds.has(c.id));
    const nextConversations = [...newConversations, ...snapshot.conversations];

    const existingPhraseKeys = new Set(snapshot.phrases.map((p) => `${p.language}:${p.text}`));
    const newPhrases = sample.phrases.filter(
      (p) => !existingPhraseKeys.has(`${p.language}:${p.text}`),
    );
    const nextPhrases = [...newPhrases, ...snapshot.phrases];

    const nextLearnerMemory: LearnerMemoryByLanguage = { ...snapshot.learnerMemory };
    let seededFacts = false;
    for (const lang of ALL_LANGUAGES) {
      const prevEntry = nextLearnerMemory[lang];
      const existingFacts = pruneDecayedFacts(prevEntry?.penpalFacts ?? []);
      if (existingFacts.length === 0) {
        nextLearnerMemory[lang] = {
          weakSoundHints: prevEntry?.weakSoundHints ?? [],
          recentBridgedWords: prevEntry?.recentBridgedWords ?? [],
          penpalFacts: getStarterPenpalFacts(lang, now),
          updatedAt: prevEntry?.updatedAt ?? now,
        };
        seededFacts = true;
      }
    }

    latestStateRef.current = {
      ...snapshot,
      conversations: nextConversations,
      phrases: nextPhrases,
      learnerMemory: nextLearnerMemory,
    };

    setConversations(nextConversations);
    setPhrases(nextPhrases);
    if (seededFacts) {
      setLearnerMemory(nextLearnerMemory);
    }
    setActiveConversationIds((prev) => {
      const next = { ...prev };
      for (const conv of sample.conversations) {
        next[conv.language] = conv.id;
      }
      return next;
    });

    const encKey = cloudEncryptionKeyRef.current;
    if (firebaseConfigured && user?.uid && encKey) {
      const touchedDialects = new Set<LanguageCode>();
      for (const conv of sample.conversations) {
        touchedDialects.add(conv.language);
        pushConversationToCloud(user.uid, conv, encKey).catch(() => {});
      }
      for (const phrase of sample.phrases) {
        touchedDialects.add(phrase.language);
        pushPhraseToCloud(user.uid, phrase, encKey).catch(() => {});
      }
      for (const lang of touchedDialects) {
        pushDialectProgressSnapshot(lang, {
          conversations: nextConversations,
          phrases: nextPhrases,
          learnerMemory: nextLearnerMemory,
          updatedAt: now,
        });
      }
    }
  };

  return (
    <PenpalContext.Provider
      value={{
        hydrated,
        settings,
        conversations,
        phrases,
        cardFamiliarityByLanguage,
        learnerMemory,
        activeLanguage,
        activeConversation,
        cloudSyncStatus,
        cloudSyncError,
        lastSyncedAt,
        cloudEncryptionState: effectiveCloudEncryptionState,
        webSharedKeyStatus: effectiveWebSharedKeyStatus,
        syncNow,
        setupCloudEncryption,
        unlockCloudSync,
        lockCloudSync,
        deleteAllUserData,
        localContext,
        isRefreshingLocalContext,
        localContextError,
        isGeneratingStarterTopic,
        generatingStarterConversationId,
        refreshLocalContextNow,
        setActiveLanguage,
        updateSettings,
        setLanguageLevel,
        markLevelChecked,
        toggleLanguageEnabled,
        getDialectProgress,
        updateCardFamiliarity,
        recordLearnerTurnMemory,
        getPenpalFacts,
        getLearnerMemoryForPrompt,
        recordPenpalFact,
        togglePinPenpalFact,
        removePenpalFact,
        startNewConversation,
        startScenarioConversation,
        openConversation,
        deleteConversation,
        appendExchange,
        toggleSavedPhrase,
        isPhraseSaved,
        removeSavedPhrase,
        updatePhraseFamiliarity,
        pendingTalkPrompt,
        setPendingTalkPrompt,
        focusedPracticePhraseId,
        setFocusedPracticePhraseId,
        loadSampleJournal,
      }}>
      {children}
    </PenpalContext.Provider>
  );
}

export function usePenpal(): PenpalContextValue {
  const ctx = useContext(PenpalContext);
  if (!ctx) {
    throw new Error('usePenpal must be used within a PenpalProvider');
  }
  return ctx;
}
