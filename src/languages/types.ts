import type {
  AccentDrillCard,
  CameraTranslationResult,
  ConjugationCard,
  EchoPracticeItem,
  EverydayMoment,
  ExpressionKind,
  LanguageCategory,
  LanguageCode,
  LanguageFamily,
  LevelCheckPrompt,
  PenpalConversation,
  PenpalGender,
  PenpalId,
  ProficiencyLevel,
  ReplySpark,
  RubySystem,
  SavedPhrase,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
  VocabFlashcard,
} from '@/types/penpal';

export interface PenpalProfile {
  id: PenpalId;
  language: LanguageCode;
  name: string;
  nativeName: string;
  languageLabel: string;
  nativeLanguageLabel: string;
  city: string;
  gender: PenpalGender;
  speechLocale: string;
  geminiVoiceName: string;
  /** Light-mode accent hex. */
  accent: string;
  /** Dark-mode high-contrast accent hex. */
  accentDark: string;
  accentSoft: string;
  accentSoftDark: string;
  monogram: string;
  bio: string;
  starterPromptHint: string;
  greeting: Omit<TurnMessage, 'id' | 'createdAt'>;
}

export interface CameraSampleSignPalette {
  background: string;
  surface: string;
  border: string;
  ink: string;
  mutedInk: string;
  accent: string;
}

export interface CameraSampleSign {
  id: string;
  language: LanguageCode;
  title: string;
  subtitle: string;
  location: string;
  headerTag: string;
  palette: CameraSampleSignPalette;
  aspectRatio: number;
  result: CameraTranslationResult;
}

export interface ClarificationHint {
  id: string;
  label: string;
  text: string;
  segments: TextSegment[];
  meaning: string;
  kind: 'meaning' | 'repeat' | 'slower';
}

export interface ClarificationTemplates {
  /** Fallback word/phrase when no penpal message is available yet. */
  defaultWord: TextSegment;
  /** Builds the "What does X mean?" hint in the target language. */
  buildMeaningHint: (word: TextSegment, meaningGloss: string) => ClarificationHint;
  /** Static "Could you repeat that?" hint in the target language. */
  repeatHint: ClarificationHint;
  /** Static "Could you speak more slowly?" hint in the target language. */
  slowerHint: ClarificationHint;
}

export interface SampleConversationTimestamps {
  t1: string;
  t2: string;
  t3: string;
}

export interface OfflineEchoDemoResult {
  warmFeedback: string;
  rhythmTip: string;
  soundSpotlights: SoundSpotlight[];
}

export interface LanguagePack {
  code: LanguageCode;
  family: LanguageFamily;
  familyLabel: string;
  category: LanguageCategory;
  hiddenByDefault?: boolean;
  rubySystem: RubySystem;
  rubyLabel?: string;
  constructFeatures: ExpressionKind[];
  profile: PenpalProfile;
  /** Dialect/accent/tone cue injected into Gemini TTS prompts. */
  ttsDialectCue: string;
  /** Full persona description used in Talk system instructions. */
  personaPrompt: string;
  /** Concise one-line persona used in Practice / Echo / Sparks / Level Check prompts. */
  shortPersonaPrompt: string;
  /** Language-specific segmentation & ruby-reading rules for Gemini prompts. */
  segmentationRules: string;
  /** Concrete physical tongue/lip/breath/tone articulation focus areas for this language/dialect. */
  mouthFeelGuidance: string;
  /** Optional learner-facing summary of accent/pronunciation tips (sanitized; never raw LLM instructions). */
  userAccentGuide?: string;
  /** Optional high-frequency everyday dialect markers allowed even at Levels 1–2. */
  dialectStarterMarkers?: string[];
  /** Optional default proficiency level for this pack (defaults to 'seedling'). */
  defaultLevel?: ProficiencyLevel;
  /** Persona-aware guidance for the 4-tier organic fluency/vibe meter. */
  fluencyVibeGuidance: string;
  /** Tailored guidance for surfacing expressionNotes (idioms, concepts, dialect, slang, accent). */
  expressionNoteGuidance: string;
  /** Language-specific Camera Lens Vision guidance. */
  cameraPromptNote: string;
  /** Level-1 target-language clarification hint templates. */
  clarificationTemplates: ClarificationTemplates;
  /** Builds the rich offline sample conversation for this pack. */
  sampleConversation: (timestamps: SampleConversationTimestamps) => PenpalConversation;
  /** Builds the sample saved phrase tied to this pack's sample conversation. */
  samplePhrase: (createdAt: string, conversationId: string) => SavedPhrase;
  /** 4 cozy Everyday Moments roleplays for Practice Studio. */
  everydayMoments: EverydayMoment[];
  /** 5 curated Echo & Shadow practice items. */
  curatedEchoItems: EchoPracticeItem[];
  /** 4 offline Level-2 reply sparks. */
  offlineReplySparks: ReplySpark[];
  /** 2 offline Camera Lens sample signs. */
  cameraSampleSigns: CameraSampleSign[];
  /** 3 escalating 1-minute voice level check-in prompts (seedling, growing, conversational). */
  levelCheckPrompts: LevelCheckPrompt[];
  /** 6–8 high-frequency everyday vocabulary flashcards for Practice Studio. */
  flashcards: VocabFlashcard[];
  /** Optional everyday spoken conjugation muscle cards (for inflected/Latin languages like fr, es, de). */
  conjugationCards?: ConjugationCard[];
  /** Optional accent contrast drill cards for Practice Studio. */
  accentCards?: AccentDrillCard[];
  /** Warm offline mouth-feel coaching preview generator for Practice Studio. */
  offlineEchoDemoCoach: (item: EchoPracticeItem) => OfflineEchoDemoResult;
}
