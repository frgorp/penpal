import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  createSampleConversations,
  createStarterConversation,
  DEFAULT_SETTINGS,
  PENPALS,
} from '@/constants/penpals';
import { useAuth } from '@/context/AuthContext';
import {
  deleteConversationFromCloud,
  deletePhraseFromCloud,
  pushConversationToCloud,
  pushPhraseToCloud,
  pushSettingsToCloud,
  syncFullProgressWithCloud,
} from '@/services/firebaseSync';
import {
  loadPersistedState,
  saveConversations,
  savePhrases,
  saveSettings,
} from '@/services/storage';
import type {
  AppSettings,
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
  activeLanguage: LanguageCode;
  activeConversation: PenpalConversation;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;
  setActiveLanguage: (language: LanguageCode) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setLanguageLevel: (language: LanguageCode, level: ProficiencyLevel) => void;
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

export function PenpalProvider({ children }: { children: React.ReactNode }) {
  const { user, firebaseConfigured } = useAuth();

  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [conversations, setConversations] = useState<PenpalConversation[]>(() =>
    ALL_LANGUAGES.map((lang) => createStarterConversation(lang)),
  );
  const [phrases, setPhrases] = useState<SavedPhrase[]>([]);
  const [activeConversationIds, setActiveConversationIds] = useState<Record<LanguageCode, string>>({
    ja: '',
    fr: '',
    'zh-TW': '',
    'zh-HEN': '',
    'zh-LM': '',
  });

  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingTalkPrompt, setPendingTalkPrompt] = useState<PendingTalkPrompt | null>(null);
  const [focusedPracticePhraseId, setFocusedPracticePhraseId] = useState<string | null>(null);

  const latestStateRef = useRef({ conversations, phrases, settings });
  latestStateRef.current = { conversations, phrases, settings };
  const lastSyncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    loadPersistedState()
      .then((persisted) => {
        if (!active) return;

        const loadedConversations = ensureAllLanguageStarters(persisted.conversations);
        const sanitizedSettings: AppSettings =
          !persisted.settings.unlockBonusLanguages &&
          BONUS_LANGUAGES.includes(persisted.settings.activeLanguage)
            ? { ...persisted.settings, activeLanguage: 'ja' }
            : persisted.settings;
        setSettings(sanitizedSettings);
        setConversations(loadedConversations);
        setPhrases(persisted.phrases);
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
      });

      const withStarters = ensureAllLanguageStarters(result.conversations);
      const nextSettings: AppSettings =
        !result.settings.unlockBonusLanguages &&
        BONUS_LANGUAGES.includes(result.settings.activeLanguage)
          ? { ...result.settings, activeLanguage: 'ja' }
          : result.settings;
      setConversations(withStarters);
      setPhrases(result.phrases);
      setSettings(nextSettings);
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

  const setActiveLanguage = (language: LanguageCode) => {
    setSettings((prev) => {
      const next = { ...prev, activeLanguage: language };
      syncSettingsIfSignedIn(next);
      return next;
    });
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const nextUnlockBonus =
        typeof patch.unlockBonusLanguages === 'boolean'
          ? patch.unlockBonusLanguages
          : prev.unlockBonusLanguages;
      const candidateLanguage = patch.activeLanguage ?? prev.activeLanguage;
      const nextActiveLanguage: LanguageCode =
        !nextUnlockBonus && BONUS_LANGUAGES.includes(candidateLanguage)
          ? 'ja'
          : candidateLanguage;
      const next: AppSettings = {
        ...prev,
        ...patch,
        activeLanguage: nextActiveLanguage,
        levels: patch.levels ? { ...prev.levels, ...patch.levels } : prev.levels,
      };
      // Only push to cloud if non-secret preferences changed (never push geminiApiKey).
      const hasSyncableChange = Object.keys(patch).some((k) => k !== 'geminiApiKey');
      if (hasSyncableChange) {
        syncSettingsIfSignedIn(next);
      }
      return next;
    });
  };

  const setLanguageLevel = (language: LanguageCode, level: ProficiencyLevel) => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        levels: {
          ...prev.levels,
          [language]: level,
        },
      };
      syncSettingsIfSignedIn(next);
      return next;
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
    setConversations((prev) => {
      const target = prev.find((c) => c.id === conversationId);
      const remaining = prev.filter((c) => c.id !== conversationId);
      if (!target) return remaining;

      const stillHasLanguage = remaining.some((c) => c.language === target.language);
      if (!stillHasLanguage) {
        const replacement = createStarterConversation(target.language);
        setActiveConversationIds((ids) => ({ ...ids, [target.language]: replacement.id }));
        return [replacement, ...remaining];
      }

      const nextForLanguage = remaining.find((c) => c.language === target.language);
      if (activeConversationIds[target.language] === conversationId && nextForLanguage) {
        setActiveConversationIds((ids) => ({ ...ids, [target.language]: nextForLanguage.id }));
      }
      return remaining;
    });

    if (firebaseConfigured && user?.uid) {
      deleteConversationFromCloud(user.uid, conversationId).catch(() => {});
    }
  };

  const appendExchange = (
    conversationId: string,
    userTurn: TurnMessage,
    penpalTurn: TurnMessage,
    suggestedTitle?: string,
  ) => {
    let updatedConversation: PenpalConversation | null = null;

    setConversations((prev) => {
      const updated = prev.map((conv) => {
        if (conv.id !== conversationId) return conv;
        const isDefaultTitle =
          conv.title === 'New chat with Haru' ||
          conv.title === 'New chat with Camille' ||
          conv.title === 'New chat with An' ||
          conv.title === 'New chat with Lei' ||
          conv.title === 'New chat with Fei';
        updatedConversation = {
          ...conv,
          title: isDefaultTitle && suggestedTitle ? suggestedTitle : conv.title,
          updatedAt: penpalTurn.createdAt,
          messages: [...conv.messages, userTurn, penpalTurn],
        };
        return updatedConversation;
      });
      return updated.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });

    if (firebaseConfigured && user?.uid && updatedConversation) {
      const toPush = updatedConversation;
      pushConversationToCloud(user.uid, toPush)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {
          setCloudSyncStatus('error');
        });
    }
  };

  const isPhraseSaved = (language: LanguageCode, text: string) => {
    const normalized = text.trim();
    return phrases.some((p) => p.language === language && p.text.trim() === normalized);
  };

  const toggleSavedPhrase = (input: AddPhraseInput): boolean => {
    const normalized = input.text.trim();
    const existing = phrases.find(
      (p) => p.language === input.language && p.text.trim() === normalized,
    );
    if (existing) {
      setPhrases((prev) => prev.filter((p) => p.id !== existing.id));
      if (firebaseConfigured && user?.uid) {
        deletePhraseFromCloud(user.uid, existing.id).catch(() => {});
      }
      return false;
    }

    const newPhrase: SavedPhrase = {
      id: `phrase_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      language: input.language,
      text: normalized,
      segments: input.segments,
      meaning: input.meaning,
      note: input.note,
      source: input.source,
      conversationId: input.conversationId,
      createdAt: new Date().toISOString(),
    };
    setPhrases((prev) => [newPhrase, ...prev]);

    if (firebaseConfigured && user?.uid) {
      pushPhraseToCloud(user.uid, newPhrase)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
    }
    return true;
  };

  const removeSavedPhrase = (phraseId: string) => {
    setPhrases((prev) => prev.filter((p) => p.id !== phraseId));
    if (firebaseConfigured && user?.uid) {
      deletePhraseFromCloud(user.uid, phraseId).catch(() => {});
    }
  };

  const updatePhraseFamiliarity = (phraseId: string, familiarity: PhraseFamiliarity) => {
    let updatedPhrase: SavedPhrase | null = null;
    const now = new Date().toISOString();
    setPhrases((prev) =>
      prev.map((phrase) => {
        if (phrase.id !== phraseId) return phrase;
        updatedPhrase = {
          ...phrase,
          familiarity,
          lastPracticedAt: now,
        };
        return updatedPhrase;
      }),
    );

    if (firebaseConfigured && user?.uid && updatedPhrase) {
      pushPhraseToCloud(user.uid, updatedPhrase)
        .then(() => {
          setLastSyncedAt(new Date().toISOString());
          setCloudSyncStatus('synced');
        })
        .catch(() => {});
    }
  };

  const loadSampleJournal = () => {
    const sample = createSampleConversations();
    setConversations((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const newOnes = sample.conversations.filter((c) => !existingIds.has(c.id));
      return [...newOnes, ...prev];
    });
    setPhrases((prev) => {
      const existingKeys = new Set(prev.map((p) => `${p.language}:${p.text}`));
      const newPhrases = sample.phrases.filter((p) => !existingKeys.has(`${p.language}:${p.text}`));
      return [...newPhrases, ...prev];
    });
    setActiveConversationIds({
      ja: sample.conversations[0].id,
      fr: sample.conversations[1].id,
      'zh-TW': sample.conversations[2].id,
      'zh-HEN': sample.conversations[3].id,
      'zh-LM': sample.conversations[4].id,
    });

    if (firebaseConfigured && user?.uid) {
      for (const conv of sample.conversations) {
        pushConversationToCloud(user.uid, conv).catch(() => {});
      }
      for (const phrase of sample.phrases) {
        pushPhraseToCloud(user.uid, phrase).catch(() => {});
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
        activeLanguage,
        activeConversation,
        cloudSyncStatus,
        cloudSyncError,
        lastSyncedAt,
        syncNow,
        setActiveLanguage,
        updateSettings,
        setLanguageLevel,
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
