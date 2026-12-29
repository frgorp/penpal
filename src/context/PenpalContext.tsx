import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  createSampleConversations,
  createStarterConversation,
  DEFAULT_SETTINGS,
  PENPALS,
} from '@/constants/penpals';
import { useAuth } from '@/context/AuthContext';
import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  CORE_LANGUAGES,
  getVisibleLanguages,
} from '@/languages/registry';
import {
  deleteConversationFromCloud,
  deletePhraseFromCloud,
  pushConversationToCloud,
  pushDialectProgressToCloud,
  pushPhraseToCloud,
  pushSettingsToCloud,
  syncDialectProgressWithCloud,
  syncFullProgressWithCloud,
} from '@/services/firebaseSync';
import { resolveGeminiVoiceForLanguage } from '@/services/geminiVoices';
import { configureSpeechEngine } from '@/services/speech';
import { configureWordLookup } from '@/services/wordLookup';
import {
  loadPersistedState,
  saveCardFamiliarity,
  saveConversations,
  savePhrases,
  saveSettings,
  type CardFamiliarityByLanguage,
} from '@/services/storage';
import type {
  AppSettings,
  DialectProgress,
  EverydayMoment,
  LanguageCode,
  PendingTalkPrompt,
  PenpalConversation,
  PhraseFamiliarity,
  ProficiencyLevel,
  SavedPhrase,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';
import { detectSystemNativeLanguage } from '@/utils/systemLocale';
import {
  buildDialectProgressSummary,
  mergeCardFamiliarity,
  mergeConversations,
  mergePhrases,
  stampUpdatedSettings,
  SYNCABLE_SETTING_FIELDS,
} from '@/utils/syncMerge';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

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
  activeLanguage: LanguageCode;
  activeConversation: PenpalConversation;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;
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
  for (const lang of ALL_LANGUAGES) {
    if (!next.some((c) => c.language === lang)) {
      next.push(createStarterConversation(lang));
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
  const { user, firebaseConfigured } = useAuth();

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
  const [activeConversationIds, setActiveConversationIds] = useState<Record<LanguageCode, string>>(
    () => buildEmptyActiveIdsMap(),
  );

  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingTalkPrompt, setPendingTalkPrompt] = useState<PendingTalkPrompt | null>(null);
  const [focusedPracticePhraseId, setFocusedPracticePhraseId] = useState<string | null>(null);

  const latestStateRef = useRef({
    conversations,
    phrases,
    settings,
    cardFamiliarityByLanguage,
  });
  latestStateRef.current = {
    conversations,
    phrases,
    settings,
    cardFamiliarityByLanguage,
  };
  const lastSyncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    loadPersistedState()
      .then((persisted) => {
        if (!active) return;

        const loadedConversations = ensureAllLanguageStarters(persisted.conversations);
        const sanitizedSettings = sanitizeSettingsWithVisibility(persisted.settings);
        setSettings(sanitizedSettings);
        setConversations(loadedConversations);
        setPhrases(persisted.phrases);
        setCardFamiliarityByLanguage(persisted.cardFamiliarityByLanguage);
        setActiveConversationIds(buildActiveIdsMap(loadedConversations));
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
    });
  }, [
    settings.chatModel,
    settings.geminiApiKey,
    settings.nativeLanguage,
    settings.ttsModel,
  ]);

  // Pre-warm designed dialect voices (e.g. Henan, Taiwanese, Cajun) quietly on switch so Listen is snappy.
  useEffect(() => {
    if (!hydrated || !settings.geminiApiKey.trim()) return;
    const lang = settings.activeLanguage;
    void resolveGeminiVoiceForLanguage({
      apiKey: settings.geminiApiKey,
      ttsModel: settings.ttsModel,
      language: lang,
      fallbackVoiceName: PENPALS[lang].geminiVoiceName,
      gender: PENPALS[lang].gender,
    }).catch(() => {});
  }, [hydrated, settings.activeLanguage, settings.geminiApiKey, settings.ttsModel]);

  useEffect(() => {
    if (!hydrated) return;
    saveSettings(settings).catch(() => {});
  }, [hydrated, settings]);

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

  const syncSettingsIfSignedIn = useCallback(
    (nextSettings: AppSettings) => {
      if (!firebaseConfigured || !user?.uid) return;
      pushSettingsToCloud(user.uid, nextSettings)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
    },
    [firebaseConfigured, user?.uid],
  );

  const pushDialectProgressSnapshot = useCallback(
    (
      language: LanguageCode,
      overrides?: {
        conversations?: PenpalConversation[];
        phrases?: SavedPhrase[];
        settings?: AppSettings;
        cardFamiliarityByLanguage?: CardFamiliarityByLanguage;
        updatedAt?: string;
      },
    ) => {
      if (!firebaseConfigured || !user?.uid) return;
      const snapshot = latestStateRef.current;
      const nextSettings = overrides?.settings ?? snapshot.settings;
      const nextConversations = overrides?.conversations ?? snapshot.conversations;
      const nextPhrases = overrides?.phrases ?? snapshot.phrases;
      const nextCardFamiliarity =
        overrides?.cardFamiliarityByLanguage ?? snapshot.cardFamiliarityByLanguage;

      const progress = buildDialectProgressSummary(language, {
        level: nextSettings.levels[language] ?? 'seedling',
        levelCheckedAt: nextSettings.levelCheckedAt?.[language],
        conversations: nextConversations,
        phrases: nextPhrases,
        cardFamiliarity: nextCardFamiliarity[language],
        existingUpdatedAt: overrides?.updatedAt,
      });

      pushDialectProgressToCloud(user.uid, progress)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
    },
    [firebaseConfigured, user?.uid],
  );

  const syncNow = useCallback(async () => {
    if (!firebaseConfigured || !user?.uid) return;

    setCloudSyncStatus('syncing');
    setCloudSyncError(null);

    try {
      const snapshot = latestStateRef.current;
      const result = await syncFullProgressWithCloud({
        uid: user.uid,
        localConversations: snapshot.conversations,
        localPhrases: snapshot.phrases,
        localSettings: snapshot.settings,
        localCardFamiliarityByLanguage: snapshot.cardFamiliarityByLanguage,
      });

      const withStarters = ensureAllLanguageStarters(result.conversations);
      const nextSettings = sanitizeSettingsWithVisibility(result.settings);
      setConversations(withStarters);
      setPhrases(result.phrases);
      setSettings(nextSettings);
      setCardFamiliarityByLanguage(result.cardFamiliarityByLanguage);
      setActiveConversationIds((prev) => buildActiveIdsMap(withStarters, prev));
      setLastSyncedAt(result.syncedAt);
      setCloudSyncStatus('synced');
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(
        err instanceof Error ? err.message : 'Cloud sync failed. Local progress is safe.',
      );
    }
  }, [firebaseConfigured, user?.uid]);

  // Automatically merge & sync progress whenever a signed-in Google user is ready.
  useEffect(() => {
    if (!hydrated || !firebaseConfigured) return;

    if (!user?.uid) {
      lastSyncedUidRef.current = null;
      setCloudSyncStatus('idle');
      setCloudSyncError(null);
      return;
    }

    if (lastSyncedUidRef.current === user.uid) return;
    lastSyncedUidRef.current = user.uid;
    void syncNow();
  }, [firebaseConfigured, hydrated, syncNow, user?.uid]);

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
    setSettings(next);
    syncSettingsIfSignedIn(next);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    const snapshot = latestStateRef.current;
    const prev = snapshot.settings;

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

    const mergedCandidate: AppSettings = {
      ...prev,
      ...patch,
      unlockBonusLanguages: nextUnlockBonus,
      enabledLanguages: nextEnabledLanguages,
      levels: patch.levels ? { ...prev.levels, ...patch.levels } : prev.levels,
      levelCheckedAt: patch.levelCheckedAt
        ? { ...(prev.levelCheckedAt ?? {}), ...patch.levelCheckedAt }
        : prev.levelCheckedAt,
    };

    const changedFields = SYNCABLE_SETTING_FIELDS.filter(
      (field) =>
        Object.prototype.hasOwnProperty.call(patch, field) ||
        (field === 'enabledLanguages' &&
          patch.unlockBonusLanguages === true &&
          !patch.enabledLanguages),
    );
    const stamped = stampUpdatedSettings(prev, mergedCandidate, changedFields);
    const next = sanitizeSettingsWithVisibility(stamped);
    latestStateRef.current = { ...snapshot, settings: next };
    setSettings(next);

    // Only push to cloud if non-secret preferences changed (never push geminiApiKey).
    const hasSyncableChange = Object.keys(patch).some((k) => k !== 'geminiApiKey');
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

    // When re-enabling a dialect while signed in, pull & merge any remote progress for it.
    if (firebaseConfigured && user?.uid) {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      syncDialectProgressWithCloud({
        uid: user.uid,
        language,
        localConversations: snapshot.conversations,
        localPhrases: snapshot.phrases,
        localLevel: next.levels[language] ?? 'seedling',
        localLevelCheckedAt: next.levelCheckedAt?.[language],
        localCardFamiliarity: snapshot.cardFamiliarityByLanguage[language],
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
          };

          setConversations(nextConversations);
          setActiveConversationIds((ids) => buildActiveIdsMap(nextConversations, ids));
          setPhrases(nextPhrases);
          setCardFamiliarityByLanguage(nextCardFam);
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
      }),
    [cardFamiliarityByLanguage, conversations, phrases, settings.levelCheckedAt, settings.levels],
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

  const startNewConversation = (language: LanguageCode = activeLanguage) => {
    const fresh = createStarterConversation(language);
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationIds((prev) => ({ ...prev, [language]: fresh.id }));
    setSettings((prev) => ({ ...prev, activeLanguage: language }));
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
    setConversations((prev) => [scenarioConversation, ...prev]);
    setActiveConversationIds((prev) => ({ ...prev, [moment.language]: scenarioConversation.id }));
    setSettings((prev) => ({ ...prev, activeLanguage: moment.language }));
    return scenarioConversation;
  };

  const openConversation = (conversationId: string) => {
    const target = conversations.find((c) => c.id === conversationId);
    if (!target) return;
    setActiveConversationIds((prev) => ({ ...prev, [target.language]: target.id }));
    setSettings((prev) => ({ ...prev, activeLanguage: target.language }));
  };

  const deleteConversation = (conversationId: string) => {
    const snapshot = latestStateRef.current;
    const target = snapshot.conversations.find((c) => c.id === conversationId);
    if (!target) return;

    const remaining = snapshot.conversations.filter((c) => c.id !== conversationId);
    const stillHasLanguage = remaining.some((c) => c.language === target.language);

    let nextConversations: PenpalConversation[];
    if (!stillHasLanguage) {
      const replacement = createStarterConversation(target.language);
      nextConversations = [replacement, ...remaining];
      setActiveConversationIds((ids) => ({ ...ids, [target.language]: replacement.id }));
    } else {
      nextConversations = remaining;
      const nextForLanguage = remaining.find((c) => c.language === target.language);
      if (activeConversationIds[target.language] === conversationId && nextForLanguage) {
        setActiveConversationIds((ids) => ({ ...ids, [target.language]: nextForLanguage.id }));
      }
    }

    latestStateRef.current = { ...snapshot, conversations: nextConversations };
    setConversations(nextConversations);

    if (firebaseConfigured && user?.uid) {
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

    if (firebaseConfigured && user?.uid && updatedConversation) {
      const toPush: PenpalConversation = updatedConversation;
      pushConversationToCloud(user.uid, toPush)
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
      if (firebaseConfigured && user?.uid) {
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

    if (firebaseConfigured && user?.uid) {
      pushPhraseToCloud(user.uid, newPhrase)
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

    if (firebaseConfigured && user?.uid) {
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

    if (firebaseConfigured && user?.uid && updatedPhrase) {
      const toPush: SavedPhrase = updatedPhrase;
      pushPhraseToCloud(user.uid, toPush)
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

    const existingConvIds = new Set(snapshot.conversations.map((c) => c.id));
    const newConversations = sample.conversations.filter((c) => !existingConvIds.has(c.id));
    const nextConversations = [...newConversations, ...snapshot.conversations];

    const existingPhraseKeys = new Set(snapshot.phrases.map((p) => `${p.language}:${p.text}`));
    const newPhrases = sample.phrases.filter(
      (p) => !existingPhraseKeys.has(`${p.language}:${p.text}`),
    );
    const nextPhrases = [...newPhrases, ...snapshot.phrases];

    latestStateRef.current = {
      ...snapshot,
      conversations: nextConversations,
      phrases: nextPhrases,
    };

    setConversations(nextConversations);
    setPhrases(nextPhrases);
    setActiveConversationIds((prev) => {
      const next = { ...prev };
      for (const conv of sample.conversations) {
        next[conv.language] = conv.id;
      }
      return next;
    });

    if (firebaseConfigured && user?.uid) {
      const now = new Date().toISOString();
      const touchedDialects = new Set<LanguageCode>();
      for (const conv of sample.conversations) {
        touchedDialects.add(conv.language);
        pushConversationToCloud(user.uid, conv).catch(() => {});
      }
      for (const phrase of sample.phrases) {
        touchedDialects.add(phrase.language);
        pushPhraseToCloud(user.uid, phrase).catch(() => {});
      }
      for (const lang of touchedDialects) {
        pushDialectProgressSnapshot(lang, {
          conversations: nextConversations,
          phrases: nextPhrases,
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
        activeLanguage,
        activeConversation,
        cloudSyncStatus,
        cloudSyncError,
        lastSyncedAt,
        syncNow,
        setActiveLanguage,
        updateSettings,
        setLanguageLevel,
        markLevelChecked,
        toggleLanguageEnabled,
        getDialectProgress,
        updateCardFamiliarity,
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
