export type LanguageCode =
  | 'ja'
  | 'ja-TYO'
  | 'ja-OSA'
  | 'ja-KYU'
  | 'fr'
  | 'zh-TW'
  | 'zh-HEN'
  | 'yue'
  | 'ko'
  | 'es'
  | 'de'
  | 'en-US'
  | 'en-GB'
  | 'en-CAJ'
  | 'en-TX'
  | 'en-VAL'
  | 'en-STR'
  | 'en-MOB'
  | 'zh-CL'
  | 'zh-LM'
  | 'zh-DJ';

export type NativeLanguageCode =
  | 'en'
  | 'zh-TW'
  | 'zh-CN'
  | 'ja'
  | 'fr'
  | 'ko'
  | 'es'
  | 'de'
  | 'yue';

export type LanguageFamily =
  | 'japanese'
  | 'french'
  | 'chinese'
  | 'korean'
  | 'spanish'
  | 'german'
  | 'english';

export type LanguageCategory = 'core' | 'dialect' | 'accent' | 'classic' | 'bonus';

export type RubySystem = 'furigana' | 'pinyin' | 'jyutping' | 'none';

export type ProficiencyLevel =
  | 'first_words'
  | 'seedling'
  | 'growing'
  | 'conversational'
  | 'local';

export type PenpalId =
  | 'haru'
  | 'aoi'
  | 'daiki'
  | 'mio'
  | 'camille'
  | 'an'
  | 'lei'
  | 'wing'
  | 'minji'
  | 'sofia'
  | 'lukas'
  | 'maya'
  | 'oliver'
  | 'beau'
  | 'wyatt'
  | 'becky'
  | 'trey'
  | 'sal'
  | 'moqing'
  | 'fei'
  | 'shen';

export type PenpalExpression = 'happy' | 'listening' | 'talking' | 'confused' | 'surprised';

export type PenpalGender = 'female' | 'male' | 'neutral';

export type PenpalFactCategory = 'life' | 'favorite' | 'quirk' | 'recent';

export interface PenpalFact {
  id: string;
  text: string;
  category?: PenpalFactCategory;
  learnedAt: string;
  lastMentionedAt: string;
  mentions: number;
  pinned?: boolean;
}

export type ExtractedPenpalFact = {
  text: string;
  category?: PenpalFactCategory;
};

export interface TextSegment {
  /** Surface text to display (e.g. kanji "今日", kana "は", or French word "Bonjour"). */
  text: string;
  /** Optional ruby reading (Japanese Furigana, Chinese Pinyin, or Cantonese Jyutping) displayed above characters. */
  reading?: string;
  /** Optional inner spans (e.g. kanji + okurigana) so tapping speaks/translates the full word while rendering ruby over specific characters. */
  parts?: { text: string; reading?: string }[];
}

export interface LanguageBridge {
  /** Native-language (or English) word or phrase the learner slipped in when stuck. */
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

export interface GrammarTip {
  /** The exact part the learner actually said that slipped (e.g. "à le parc", "食べます"). */
  spokenSnippet?: string;
  /** The natural/correct pattern to use instead (e.g. "au parc", "食べました"). */
  naturalSnippet?: string;
  /** One short, friendly, plain-language nudge explaining the tweak (never harsh or textbook-heavy). */
  tip: string;
}

export interface KeyPhrase {
  text: string;
  segments: TextSegment[];
  meaning: string;
}

export interface PracticeTarget {
  /** ONLY the short target-language/dialect word or phrase to practice aloud (NEVER the penpal's wrapper sentence!). */
  text: string;
  segments: TextSegment[];
  /** Meaning in settings.nativeLanguage. */
  meaning: string;
  /** Optional short physical mouth-feel or dialect usage cue in settings.nativeLanguage. */
  tip?: string;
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

/** 1 = Finding words, 2 = Textbook/Formal, 3 = Conversational, 4 = Like a local. */
export type FluencyTier = 1 | 2 | 3 | 4;

export interface FluencyAssessment {
  /** 1 = Finding words, 2 = Textbook/Formal, 3 = Conversational, 4 = Like a local (never a score or red X). */
  tier: FluencyTier;
  /** Warm, persona-aware label describing the spoken vibe. */
  vibeLabel: string;
  /** Optional playful phrasing upgrade toward warmer local or dialect flavor. */
  upgradeSuggestion?: {
    text: string;
    segments: TextSegment[];
    meaning: string;
    note?: string;
  };
}

export type ExpressionKind = 'idiom' | 'concept' | 'dialect' | 'slang' | 'accent';

export interface ExpressionNote {
  /** Highlighted idiom, cultural concept, dialect word, slang, or spoken accent expression. */
  expression: string;
  segments: TextSegment[];
  kind: ExpressionKind;
  /** Optional playful literal translation (e.g. "blow up a cow" for 吹牛). */
  literalMeaning?: string;
  /** Warm, non-textbook explanation written in the learner's nativeLanguage. */
  explanation: string;
  /** Optional standard or everyday equivalent phrasing. */
  everydayEquivalent?: string;
}

export interface LevelCheckPrompt {
  id: string;
  tier: ProficiencyLevel;
  promptText: string;
  segments: TextSegment[];
  meaning: string;
  /** Warm cue guiding the learner on how to respond naturally. */
  cue: string;
}

export interface LevelCheckAssessment {
  recommendedLevel: ProficiencyLevel;
  summary: string;
  strengths: string[];
  nextFocus?: string;
}

export interface TurnMessage {
  id: string;
  role: 'user' | 'penpal';
  createdAt: string;
  /** Exact written-down transcription of what the user said, or what the penpal replied. */
  text: string;
  segments: TextSegment[];
  /** Natural meaning in the learner's native language (hidden behind "Peek meaning" by default for penpal replies). */
  meaning?: string;
  /** Gentle recast for a user message when phrasing was awkward or mixed with native language. */
  recast?: GentleRecast;
  /** Light, friendly grammar or word-choice nudge when a specific slip occurred. */
  grammarTip?: GrammarTip;
  /** Words where the learner fell back to their native language and how to say them organically. */
  mixedLanguageBridges?: LanguageBridge[];
  /** Memorable phrases from the exchange that can be saved to the phrasebook. */
  keyPhrases?: KeyPhrase[];
  /** Gentle physical articulation/tone cue heard in a user voice recording (omitted when clear or typed). */
  pronunciationCue?: SoundSpotlight;
  /** Warm 4-tier organic fluency/vibe reflection on a user turn (never numeric scores or red X marks). */
  fluency?: FluencyAssessment;
  /** Cultural concepts, idioms, dialect words, slang, or accent notes surfaced on penpal replies. */
  expressionNotes?: ExpressionNote[];
  /** Short target-language/dialect word or phrase the penpal explicitly invited the learner to try saying aloud. */
  practiceTarget?: PracticeTarget;
  /** Optional expressive facial mood for the penpal avatar on this turn (gracefully falls back to happy/default). */
  mood?: PenpalExpression;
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

export interface DialectProgress {
  language: LanguageCode;
  level: ProficiencyLevel;
  levelCheckedAt?: string;
  lastPracticedAt?: string;
  conversationCount: number;
  phraseCount: number;
  naturalPhraseCount: number;
  /** Per-dialect flashcard / conjugation familiarity synced to Firestore. */
  cardFamiliarity?: Record<string, PhraseFamiliarity>;
  /** Recurring weak-sound hints observed across voice sessions to gently reinforce later. */
  weakSoundHints?: string[];
  /** Recently bridged target/dialect words to gently weave back into conversation. */
  recentBridgedWords?: string[];
  /** Organically decaying personal details learned about this penpal across letters. */
  penpalFacts?: PenpalFact[];
  updatedAt: string;
}

export interface LocalContextSnapshot {
  city: string;
  region?: string;
  country?: string;
  countryCode?: string;
  /** Rounded to 1 decimal place (~11km city accuracy only — never exact coordinates). */
  latitude?: number;
  longitude?: number;
  weatherSummary?: string;
  headlines: string[];
  source: 'gps' | 'manual';
  fetchedAt: string;
}

export type SyncableSettingField =
  | 'chatModel'
  | 'ttsModel'
  | 'autoPlayReply'
  | 'showFurigana'
  | 'showMeaningByDefault'
  | 'showPronunciationTips'
  | 'echoBeforeReply'
  | 'cameraLiveScanEnabled'
  | 'unlockBonusLanguages'
  | 'quotaSaverMode'
  | 'useLocalContext'
  | 'manualCity'
  | 'nativeLanguage'
  | 'enabledLanguages'
  | 'activeLanguage';

export interface AppSettings {
  geminiApiKey: string;
  chatModel: string;
  ttsModel: string;
  useGeminiVoice: boolean;
  autoPlayReply: boolean;
  showFurigana: boolean;
  showMeaningByDefault: boolean;
  showPronunciationTips: boolean;
  echoBeforeReply: boolean;
  cameraLiveScanEnabled: boolean;
  unlockBonusLanguages: boolean;
  quotaSaverMode?: boolean;
  useLocalContext?: boolean;
  manualCity?: string;
  nativeLanguage: NativeLanguageCode;
  enabledLanguages: LanguageCode[];
  levelCheckedAt?: Partial<Record<LanguageCode, string>>;
  levelUpdatedAt?: Partial<Record<LanguageCode, string>>;
  levels: Record<LanguageCode, ProficiencyLevel>;
  activeLanguage: LanguageCode;
  /** Per-setting UTC ISO-8601 timestamps (e.g. "2026-12-29T09:48:24.123Z") for conflict-free cloud sync. */
  settingUpdatedAt?: Partial<Record<SyncableSettingField, string>>;
  /** Overall UTC ISO-8601 timestamp of the most recent settings change. */
  settingsUpdatedAt?: string;
}

export interface GeminiTurnResponse {
  heardText: string;
  heardSegments: TextSegment[];
  heardMeaning?: string;
  recast?: GentleRecast;
  grammarTip?: GrammarTip;
  mixedLanguageBridges: LanguageBridge[];
  penpalReplyText: string;
  penpalReplySegments: TextSegment[];
  penpalReplyMeaning: string;
  keyPhrases: KeyPhrase[];
  pronunciationCue?: SoundSpotlight;
  fluency?: FluencyAssessment;
  expressionNotes?: ExpressionNote[];
  practiceTarget?: PracticeTarget;
  penpalFact?: ExtractedPenpalFact;
  penpalMood?: PenpalExpression;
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
  /** Optional Japanese hiragana Furigana, Chinese Pinyin, or Cantonese Jyutping. */
  reading?: string;
  /** Natural translation of this word/phrase in the learner's native language. */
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
  /** Natural translation of the text block. */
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
  /** Overall natural translation of visible text. */
  fullTranslation: string;
  blocks: CameraDetectedBlock[];
  /** Flat deduplicated list of selectable words across all detected blocks. */
  words: CameraDetectedWord[];
}

export type PracticeMode = 'echo' | 'cards' | 'moments' | 'recall' | 'listen';

export interface VocabFlashcard {
  id: string;
  language: LanguageCode;
  frontText: string;
  frontSegments: TextSegment[];
  meaning: string;
  /** Natural spoken example sentence showing the word in real life. */
  exampleText: string;
  exampleSegments: TextSegment[];
  exampleMeaning: string;
  note?: string;
}

export interface ConjugationCard {
  id: string;
  language: LanguageCode;
  /** Infinitive verb + gloss, e.g. "aller (to go)". */
  infinitive: string;
  /** Friendly tense/vibe cue, e.g. "Right now (Present)" or "Yesterday (Past)". */
  tenseLabel: string;
  /** Everyday subject pronoun cue, e.g. "tu", "nous", "yo". */
  pronoun: string;
  /** Sentence with blank, e.g. "Tu ___ au marché ?". */
  promptSentence: string;
  /** Target conjugated form, e.g. "vas". */
  answerForm: string;
  /** Full completed natural sentence, e.g. "Tu vas au marché ?". */
  fullSentence: string;
  fullSegments: TextSegment[];
  meaning: string;
  /** 3–4 most-used spoken forms so the learner hears the live pattern (e.g. ["je vais", "tu vas", "on va", "ils vont"]). */
  miniPattern: string[];
}

export interface AccentDrillCard {
  id: string;
  focusLabel: string;
  contrastPair: string;
  targetPhrase: string;
  segments: TextSegment[];
  phoneticCue?: string;
  mouthFeelCue: string;
  meaning: string;
}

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
