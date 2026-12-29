export type LanguageCode = 'ja' | 'fr' | 'zh-TW' | 'zh-HEN';

export type ProficiencyLevel = 'seedling' | 'growing' | 'conversational';

export type PenpalId = 'haru' | 'camille' | 'an' | 'lei';

export interface TextSegment {
  /** Surface text to display (e.g. kanji "今日", kana "は", or French word "Bonjour"). */
  text: string;
  /** Optional Japanese hiragana (Furigana) or Traditional Chinese Pinyin reading displayed above characters. */
  reading?: string;
}

export interface LanguageBridge {
  /** English word or phrase the learner slipped in when stuck. */
  english: string;
  /** Natural expression in the target language. */
  target: string;
  segments?: TextSegment[];
}

export interface GentleRecast {
  text: string;
  segments: TextSegment[];
  meaning: string;
  /** Short, friendly non-textbook tip (e.g. "Sounds super natural with friends"). */
  note?: string;
}

export interface KeyPhrase {
  text: string;
  segments: TextSegment[];
  meaning: string;
}

export interface TurnMessage {
  id: string;
  role: 'user' | 'penpal';
  createdAt: string;
  /** Exact written-down transcription of what the user said, or what the penpal replied. */
  text: string;
  segments: TextSegment[];
  /** Natural English meaning (hidden behind "Peek meaning" by default for penpal replies). */
  meaning?: string;
  /** Gentle recast for a user message when phrasing was awkward or mixed with English. */
  recast?: GentleRecast;
  /** Words where the learner fell back to English and how to say them organically. */
  mixedLanguageBridges?: LanguageBridge[];
  /** Memorable phrases from the exchange that can be saved to the phrasebook. */
  keyPhrases?: KeyPhrase[];
  /** Local file URI (native) or data/blob URL (web) for replaying user or penpal audio. */
  audioUri?: string;
  durationMs?: number;
  inputMode?: 'voice' | 'text';
}

export interface PenpalConversation {
  id: string;
  language: LanguageCode;
  penpalId: PenpalId;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: TurnMessage[];
}

export interface SavedPhrase {
  id: string;
  language: LanguageCode;
  text: string;
  segments: TextSegment[];
  meaning: string;
  note?: string;
  source: 'recast' | 'penpal' | 'spoken';
  conversationId?: string;
  createdAt: string;
}

export interface AppSettings {
  geminiApiKey: string;
  chatModel: string;
  ttsModel: string;
  useGeminiVoice: boolean;
  autoPlayReply: boolean;
  showFurigana: boolean;
  showMeaningByDefault: boolean;
  levels: Record<LanguageCode, ProficiencyLevel>;
  activeLanguage: LanguageCode;
}

export interface GeminiTurnResponse {
  heardText: string;
  heardSegments: TextSegment[];
  heardMeaning?: string;
  recast?: GentleRecast;
  mixedLanguageBridges: LanguageBridge[];
  penpalReplyText: string;
  penpalReplySegments: TextSegment[];
  penpalReplyMeaning: string;
  keyPhrases: KeyPhrase[];
  letterTitle?: string;
}
