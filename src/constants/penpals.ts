import {
  pickStarterGreeting,
  pickVariedStarterGreeting,
  type StarterGreetingTopic,
} from '@/constants/starterGreetings';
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
  LocalContextSnapshot,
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

export const PROFICIENCY_LEVELS: readonly ProficiencyLevel[] = [
  'first_words',
  'seedling',
  'growing',
  'conversational',
  'local',
] as const;

export const LEVEL_DESCRIPTIONS: Record<
  ProficiencyLevel,
  { label: string; shortLabel: string; description: string }
> = {
  first_words: {
    label: '1 · First Words (Brand new)',
    shortLabel: 'First words',
    description:
      'Ultra-short 1-line replies (3–6 words), basic survival words, gentle repetition, and slower voice.',
  },
  seedling: {
    label: '2 · Seedling (Simple everyday)',
    shortLabel: 'Seedling',
    description:
      '1–2 short, single-clause sentences with concrete daily words and an unhurried speaking pace.',
  },
  growing: {
    label: '3 · Growing (Casual daily)',
    shortLabel: 'Growing',
    description:
      '2 relaxed sentences with simple connectors ("because", "but", "then") and friendly follow-ups.',
  },
  conversational: {
    label: '4 · Conversational (Storyteller)',
    shortLabel: 'Conversational',
    description:
      '2–3 expressive sentences with richer tenses, nuance, common idioms, and natural rhythm.',
  },
  local: {
    label: '5 · Local (Close friend)',
    shortLabel: 'Local',
    description:
      'Unfiltered native flow: playful banter, regional slang, cultural shortcuts, and full local speed.',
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
  quotaSaverMode: false,
  useLocalContext: false,
  manualCity: '',
  nativeLanguage: 'en',
  enabledLanguages: [...CORE_LANGUAGES],
  levels: buildDefaultLevels(),
  activeLanguage: 'ja',
};

export function createStarterConversation(
  language: LanguageCode,
  options?: {
    excludeTexts?: readonly string[];
    excludeTopics?: readonly StarterGreetingTopic[];
    varied?: boolean;
    randomFn?: () => number;
    localContext?: LocalContextSnapshot | null;
  },
): PenpalConversation {
  const { profile } = getLanguagePack(language);
  const useVariedPool = Boolean(
    options?.varied ||
      options?.localContext?.city?.trim() ||
      (options?.excludeTopics && options.excludeTopics.length > 0),
  );
  const hasExclusions = Boolean(options?.excludeTexts && options.excludeTexts.length > 0);
  const openingMessage = useVariedPool
    ? pickVariedStarterGreeting(language, {
        localContext: options?.localContext,
        excludeTexts: options?.excludeTexts,
        excludeTopics: options?.excludeTopics,
        randomFn: options?.randomFn,
      }).message
    : hasExclusions
      ? pickStarterGreeting(language, options?.excludeTexts, options?.randomFn).message
      : profile.greeting;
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
        ...openingMessage,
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
