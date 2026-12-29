import {
  ALL_LANGUAGE_PACKS,
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  buildDefaultLevels,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getRubyLabel,
  getVisibleLanguages,
  supportsRubyReadings,
} from '@/languages/registry';
import type { PenpalProfile } from '@/languages/types';
import type {
  AppSettings,
  LanguageCode,
  PenpalConversation,
  ProficiencyLevel,
  SavedPhrase,
} from '@/types/penpal';

export type { PenpalProfile };
export {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  CORE_LANGUAGES,
  getPenpalAccent,
  getRubyLabel,
  getVisibleLanguages,
  supportsRubyReadings,
};

export const PENPALS: Record<LanguageCode, PenpalProfile> = ALL_LANGUAGE_PACKS.reduce(
  (acc, pack) => {
    acc[pack.code] = pack.profile;
    return acc;
  },
  {} as Record<LanguageCode, PenpalProfile>,
);

export const LEVEL_DESCRIPTIONS: Record<
  ProficiencyLevel,
  { label: string; shortLabel: string; description: string }
> = {
  seedling: {
    label: 'Seedling · Toddler-simple',
    shortLabel: 'Seedling',
    description: 'Short, warm sentences with everyday words and lots of gentle repetition.',
  },
  growing: {
    label: 'Growing · Everyday casual',
    shortLabel: 'Growing',
    description: 'Natural daily conversation with friendly follow-ups and organic recasts.',
  },
  conversational: {
    label: 'Conversational · Close friend',
    shortLabel: 'Friend',
    description: 'Richer stories, casual expressions, and natural native pacing.',
  },
};

export const DEFAULT_CHAT_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  chatModel: DEFAULT_CHAT_MODEL,
  ttsModel: DEFAULT_TTS_MODEL,
  useGeminiVoice: true,
  autoPlayReply: true,
  showFurigana: true,
  showMeaningByDefault: false,
  showPronunciationTips: true,
  echoBeforeReply: false,
  cameraLiveScanEnabled: true,
  unlockBonusLanguages: false,
  nativeLanguage: 'en',
  enabledLanguages: [...CORE_LANGUAGES],
  levels: buildDefaultLevels(),
  activeLanguage: 'ja',
};

export function createStarterConversation(language: LanguageCode): PenpalConversation {
  const { profile } = getLanguagePack(language);
  const now = new Date().toISOString();
  const id = `letter_${language}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    language,
    penpalId: profile.id,
    title: `New chat with ${profile.name}`,
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        ...profile.greeting,
        id: `msg_${Date.now()}_welcome`,
        createdAt: now,
      },
    ],
  };
}

export function createSampleConversations(): {
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
} {
  const now = Date.now();
  const total = ALL_LANGUAGE_PACKS.length;
  const conversations: PenpalConversation[] = [];
  const phrases: SavedPhrase[] = [];

  ALL_LANGUAGE_PACKS.forEach((pack, index) => {
    const minutesAgoBase = (total - index) * 3;
    const t1 = new Date(now - 1000 * 60 * (minutesAgoBase + 2)).toISOString();
    const t2 = new Date(now - 1000 * 60 * (minutesAgoBase + 1)).toISOString();
    const t3 = new Date(now - 1000 * 60 * minutesAgoBase).toISOString();

    const conversation = pack.sampleConversation({ t1, t2, t3 });
    conversations.push(conversation);
    phrases.push(pack.samplePhrase(t2, conversation.id));
  });

  return { conversations, phrases };
}
