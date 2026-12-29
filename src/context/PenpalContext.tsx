import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

import {
  createSampleConversations,
  createStarterConversation,
  DEFAULT_SETTINGS,
} from '@/constants/penpals';
import {
  loadPersistedState,
  saveConversations,
  savePhrases,
  saveSettings,
} from '@/services/storage';
import type {
  AppSettings,
  LanguageCode,
  PenpalConversation,
  ProficiencyLevel,
  SavedPhrase,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';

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
  setActiveLanguage: (language: LanguageCode) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setLanguageLevel: (language: LanguageCode, level: ProficiencyLevel) => void;
  startNewConversation: (language?: LanguageCode) => PenpalConversation;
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
  loadSampleJournal: () => void;
}

const PenpalContext = createContext<PenpalContextValue | null>(null);

export function PenpalProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [conversations, setConversations] = useState<PenpalConversation[]>(() => [
    createStarterConversation('ja'),
    createStarterConversation('fr'),
    createStarterConversation('zh-TW'),
    createStarterConversation('zh-HEN'),
  ]);
  const [phrases, setPhrases] = useState<SavedPhrase[]>([]);
  const [activeConversationIds, setActiveConversationIds] = useState<Record<LanguageCode, string>>({
    ja: '',
    fr: '',
    'zh-TW': '',
    'zh-HEN': '',
  });

  useEffect(() => {
    let active = true;
    loadPersistedState()
      .then((persisted) => {
        if (!active) return;

        let loadedConversations = persisted.conversations;
        const hasJa = loadedConversations.some((c) => c.language === 'ja');
        const hasFr = loadedConversations.some((c) => c.language === 'fr');
        const hasZhTw = loadedConversations.some((c) => c.language === 'zh-TW');
        const hasZhHen = loadedConversations.some((c) => c.language === 'zh-HEN');

        if (!hasJa) {
          loadedConversations = [createStarterConversation('ja'), ...loadedConversations];
        }
        if (!hasFr) {
          loadedConversations = [...loadedConversations, createStarterConversation('fr')];
        }
        if (!hasZhTw) {
          loadedConversations = [...loadedConversations, createStarterConversation('zh-TW')];
        }
        if (!hasZhHen) {
          loadedConversations = [...loadedConversations, createStarterConversation('zh-HEN')];
        }

        const latestJa = loadedConversations.find((c) => c.language === 'ja');
        const latestFr = loadedConversations.find((c) => c.language === 'fr');
        const latestZhTw = loadedConversations.find((c) => c.language === 'zh-TW');
        const latestZhHen = loadedConversations.find((c) => c.language === 'zh-HEN');

        setSettings(persisted.settings);
        setConversations(loadedConversations);
        setPhrases(persisted.phrases);
        setActiveConversationIds({
          ja: latestJa?.id ?? '',
          fr: latestFr?.id ?? '',
          'zh-TW': latestZhTw?.id ?? '',
          'zh-HEN': latestZhHen?.id ?? '',
        });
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

  const activeLanguage = settings.activeLanguage;

  const activeConversation = useMemo(() => {
    const preferredId = activeConversationIds[activeLanguage];
    const found =
      conversations.find((c) => c.id === preferredId && c.language === activeLanguage) ??
      conversations.find((c) => c.language === activeLanguage);
    return found ?? createStarterConversation(activeLanguage);
  }, [activeConversationIds, activeLanguage, conversations]);

  const setActiveLanguage = (language: LanguageCode) => {
    setSettings((prev) => ({ ...prev, activeLanguage: language }));
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...patch,
      levels: patch.levels ? { ...prev.levels, ...patch.levels } : prev.levels,
    }));
  };

  const setLanguageLevel = (language: LanguageCode, level: ProficiencyLevel) => {
    setSettings((prev) => ({
      ...prev,
      levels: {
        ...prev.levels,
        [language]: level,
      },
    }));
  };

  const startNewConversation = (language: LanguageCode = activeLanguage) => {
    const fresh = createStarterConversation(language);
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationIds((prev) => ({ ...prev, [language]: fresh.id }));
    setSettings((prev) => ({ ...prev, activeLanguage: language }));
    return fresh;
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
  };

  const appendExchange = (
    conversationId: string,
    userTurn: TurnMessage,
    penpalTurn: TurnMessage,
    suggestedTitle?: string,
  ) => {
    setConversations((prev) => {
      const updated = prev.map((conv) => {
        if (conv.id !== conversationId) return conv;
        const isDefaultTitle =
          conv.title === 'New chat with Haru' ||
          conv.title === 'New chat with Camille' ||
          conv.title === 'New chat with An' ||
          conv.title === 'New chat with Lei';
        return {
          ...conv,
          title: isDefaultTitle && suggestedTitle ? suggestedTitle : conv.title,
          updatedAt: penpalTurn.createdAt,
          messages: [...conv.messages, userTurn, penpalTurn],
        };
      });
      return updated.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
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
    return true;
  };

  const removeSavedPhrase = (phraseId: string) => {
    setPhrases((prev) => prev.filter((p) => p.id !== phraseId));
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
    });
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
        setActiveLanguage,
        updateSettings,
        setLanguageLevel,
        startNewConversation,
        openConversation,
        deleteConversation,
        appendExchange,
        toggleSavedPhrase,
        isPhraseSaved,
        removeSavedPhrase,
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
