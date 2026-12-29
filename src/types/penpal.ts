export type LanguageCode = 'ja' | 'fr' | 'zh-TW' | 'zh-HEN' | 'zh-LM';

export type ProficiencyLevel = 'seedling' | 'growing' | 'conversational';

export type PenpalId = 'haru' | 'camille' | 'an' | 'lei' | 'fei';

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

export interface SoundSpotlight {
  /** Specific word or sound focused on (e.g. "散歩", "boulangerie", "珍珠", "得劲"). */
  targetWord: string;
  /** Optional short sound focus label (e.g. "French 'u'", "Japanese tap 'r'", "3rd tone dip"). */
  soundLabel: string;
  /** Warm, plain observation of what Gemini heard in the audio (never harsh). */
  whatWasHeard: string;
  /** Concrete physical mouth/tongue/lip/breath/pitch cue the learner can feel immediately. */
  mouthFeelCue: string;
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
  /** Gentle physical articulation/tone cue heard in a user voice recording (omitted when clear or typed). */
  pronunciationCue?: SoundSpotlight;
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
  /** Optional Everyday Moment roleplay metadata when started from Practice. */
  scenarioId?: string;
  scenarioTitle?: string;
  scenarioContext?: string;
  scenarioPocketPhrases?: KeyPhrase[];
}

export type PhraseFamiliarity = 'new' | 'warming_up' | 'natural';

export interface SavedPhrase {
  id: string;
  language: LanguageCode;
  text: string;
  segments: TextSegment[];
  meaning: string;
  note?: string;
  source: 'recast' | 'penpal' | 'spoken' | 'camera' | 'practice';
  conversationId?: string;
  createdAt: string;
  /** Gentle non-punitive familiarity state updated during organic practice. */
  familiarity?: PhraseFamiliarity;
  lastPracticedAt?: string;
}

export interface AppSettings {
  geminiApiKey: string;
  chatModel: string;
  ttsModel: string;
  useGeminiVoice: boolean;
  autoPlayReply: boolean;
  showFurigana: boolean;
  showMeaningByDefault: boolean;
  showPronunciationTips: boolean;
  cameraLiveScanEnabled: boolean;
  unlockBonusLanguages: boolean;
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
  pronunciationCue?: SoundSpotlight;
  letterTitle?: string;
}

/** Normalized 0..1000 bounding box [ymin, xmin, ymax, xmax] matching Gemini Vision coordinates. */
export interface NormalizedBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface CameraDetectedWord {
  id: string;
  /** Surface word or short phrase in the target language. */
  text: string;
  /** Optional Japanese hiragana Furigana or Chinese tone-marked Pinyin. */
  reading?: string;
  /** Natural English translation of this word/phrase. */
  meaning: string;
  /** Friendly contextual or cultural note (never textbook grammar jargon). */
  note?: string;
  /** Optional normalized bounding box on the image (0..1000). */
  box?: NormalizedBox;
}

export interface CameraDetectedBlock {
  id: string;
  /** Full detected text in this region (e.g. one line of a sign or menu). */
  originalText: string;
  segments: TextSegment[];
  /** Natural English translation of the text block. */
  translation: string;
  /** Normalized bounding box covering this text region (0..1000). */
  box: NormalizedBox;
  /** Selectable words extracted from this text block. */
  words: CameraDetectedWord[];
}

export interface CameraTranslationResult {
  detectedLanguage: LanguageCode | 'other';
  /** Short cozy scene description (e.g. "Kyoto café chalkboard menu"). */
  sceneSummary: string;
  /** Overall natural English translation of visible text. */
  fullTranslation: string;
  blocks: CameraDetectedBlock[];
  /** Flat deduplicated list of selectable words across all detected blocks. */
  words: CameraDetectedWord[];
}

export type PracticeMode = 'echo' | 'moments' | 'recall' | 'listen';

export interface EverydayMoment {
  id: string;
  language: LanguageCode;
  title: string;
  location: string;
  settingSummary: string;
  /** Conversational scene context sent to Gemini so the penpal stays in scene. */
  scenarioPrompt: string;
  /** Opening turn from the penpal when stepping into this everyday moment. */
  openingMessage: Omit<TurnMessage, 'id' | 'createdAt'>;
  /** Tap-to-hear pocket phrases handy for this situation. */
  pocketPhrases: KeyPhrase[];
}

export interface EchoPracticeItem {
  id: string;
  language: LanguageCode;
  text: string;
  segments: TextSegment[];
  meaning: string;
  contextHint: string;
  source: 'phrasebook' | 'curated';
  phraseId?: string;
}

export interface EchoCoachResponse {
  heardText: string;
  heardSegments: TextSegment[];
  /** Warm, encouraging observation (never a score or red X). */
  warmFeedback: string;
  /** Optional gentle cadence/pronunciation tip if helpful. */
  rhythmTip?: string;
  /** Optional natural recast if the learner improvised or stumbled. */
  naturalVariant?: GentleRecast;
  /** Up to 2 concrete physical tongue/lip/breath/tone cues heard in the recording (empty if already natural). */
  soundSpotlights?: SoundSpotlight[];
}

export interface ReplySpark {
  text: string;
  segments: TextSegment[];
  meaning: string;
  /** Short friendly cue (e.g. "Warm & casual", "Ask back"). */
  vibe?: string;
}

export interface PendingTalkPrompt {
  language: LanguageCode;
  /** Text the user wants to bring up with their penpal. */
  promptText: string;
  /** Friendly context badge shown in Talk (e.g. "Spotted with Lens"). */
  contextLabel: string;
  segments?: TextSegment[];
  meaning?: string;
}
