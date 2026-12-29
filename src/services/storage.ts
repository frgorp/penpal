import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SETTINGS } from '@/constants/penpals';
import type { AppSettings, PenpalConversation, SavedPhrase } from '@/types/penpal';

const STORAGE_KEYS = {
  settings: 'penpal.settings.v1',
  conversations: 'penpal.conversations.v1',
  phrases: 'penpal.phrases.v1',
} as const;

export interface PersistedAppState {
  settings: AppSettings;
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
}

export async function loadPersistedState(): Promise<PersistedAppState> {
  const [rawSettings, rawConversations, rawPhrases] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.settings),
    AsyncStorage.getItem(STORAGE_KEYS.conversations),
    AsyncStorage.getItem(STORAGE_KEYS.phrases),
  ]);

  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  if (rawSettings) {
    try {
      const parsed = JSON.parse(rawSettings) as Partial<AppSettings>;
      settings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        levels: {
          ...DEFAULT_SETTINGS.levels,
          ...(parsed.levels ?? {}),
        },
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

  return { settings, conversations, phrases };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export async function saveConversations(conversations: PenpalConversation[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
}

export async function savePhrases(phrases: SavedPhrase[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.phrases, JSON.stringify(phrases));
}
