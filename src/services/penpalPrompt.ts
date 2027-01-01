import {
  pickStarterPrompt,
  renderStarterPromptDirective,
  type SharedStarterPrompt,
} from '@/constants/starterPrompts';
import { getNativeLanguagePromptName } from '@/languages/nativeLanguages';
import { getLanguagePack, supportsRubyReadings } from '@/languages/registry';
import type {
  ExpressionKind,
  ExpressionNote,
  ExtractedPenpalFact,
  FluencyAssessment,
  FluencyTier,
  GeminiTurnResponse,
  GentleRecast,
  GrammarTip,
  KeyPhrase,
  LanguageBridge,
  LanguageCode,
  LocalContextSnapshot,
  NativeLanguageCode,
  PenpalExpression,
  PenpalFactCategory,
  PracticeTarget,
  ProficiencyLevel,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';
import {
  filterConversationFriendlyHeadlines,
  formatLocalContextForPrompt,
} from '@/utils/localContextHelpers';

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
const WORD_CHAR_REGEX = /[\p{L}\p{N}]/u;
const PURE_PUNCT_OR_SPACE_REGEX = /^[\s.,!?;:¿¡()«»「」『』“”"'、。！？…—–-]+$/;
const TRAILING_PUNCT_ONLY_REGEX = /^[?!.,;:…]+$/;
const FRENCH_SPACED_TRAILING_PUNCT_REGEX = /^[?!;:…]+$/;
const SPACED_TRAILING_PUNCT_TOKEN_REGEX = /^[ \u00a0][?!;:…]+$/;
const VALID_EXPRESSION_KINDS = new Set<ExpressionKind>([
  'idiom',
  'concept',
  'dialect',
  'slang',
  'accent',
]);
const VALID_PENPAL_MOODS = new Set<PenpalExpression>([
  'happy',
  'listening',
  'talking',
  'confused',
  'surprised',
]);
const VALID_PENPAL_FACT_CATEGORIES = new Set<PenpalFactCategory>([
  'life',
  'favorite',
  'quirk',
  'recent',
]);

/**
 * Splits space-delimited Latin/Hangul text into individually tappable words while keeping
 * trailing punctuation (`?`, `!`, `.`, `,`, `;`, `:`, `…`) attached to its preceding word
 * so wrapping flex lines never leave an orphaned punctuation mark on a new line.
 */
export function wordTokenSegments(text: string): TextSegment[] {
  if (!text) {
    return [];
  }
  const rawTokens = text.match(/[\p{L}\p{N}’'-]+|[?!.,;:…]+|\s+|[^\s\p{L}\p{N}’'?!.,;:…-]+/gu);
  if (!rawTokens) {
    return [{ text }];
  }

  const merged: TextSegment[] = [];
  for (const token of rawTokens) {
    if (TRAILING_PUNCT_ONLY_REGEX.test(token)) {
      const prev = merged[merged.length - 1];
      if (prev && WORD_CHAR_REGEX.test(prev.text)) {
        prev.text += token;
        continue;
      }
      if (
        FRENCH_SPACED_TRAILING_PUNCT_REGEX.test(token) &&
        prev &&
        /^[ \u00a0]$/.test(prev.text) &&
        merged.length >= 2 &&
        WORD_CHAR_REGEX.test(merged[merged.length - 2].text)
      ) {
        merged.pop();
        merged[merged.length - 1].text += prev.text + token;
        continue;
      }
    }
    merged.push({ text: token });
  }

  return merged;
}

/**
 * Splits plain text into tappable segments when Gemini omits or simplifies segments.
 * - For non-ruby languages (e.g. French, Spanish, German, Korean, English): splits on word
 *   boundaries via `wordTokenSegments()` with trailing punctuation kept attached to its word.
 * - For ruby CJK languages (e.g. Japanese, Chinese dialects): keeps short natural chunks so tapping still works cleanly.
 */
export function fallbackSegmentText(text: string, language: LanguageCode): TextSegment[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  const { rubySystem } = getLanguagePack(language);
  if (rubySystem === 'none') {
    return wordTokenSegments(trimmed);
  }

  const tokens = trimmed.match(/[A-Za-z0-9']+|[。、！？!?]+|[^\sA-Za-z0-9'。、！？!?]+|\s+/g);
  if (!tokens) {
    return [{ text: trimmed }];
  }
  return tokens.map((token) => ({ text: token }));
}

function shouldKeepSegmentReading(
  text: string,
  reading: string | undefined,
  supportsRuby: boolean,
): reading is string {
  if (!reading) return false;
  if (PURE_PUNCT_OR_SPACE_REGEX.test(text)) return false;
  if (reading.toLowerCase() === text.trim().toLowerCase()) return false;
  if (supportsRuby) {
    return CJK_IDEOGRAPH_REGEX.test(text);
  }
  // Allow explicit non-CJK phonetic/spoken annotations (e.g. Korean "[가치]", English "WAW-tuh").
  return true;
}

function normalizeSegmentParts(
  rawParts: unknown,
  parentText: string,
  supportsRuby: boolean,
): { text: string; reading?: string }[] | undefined {
  if (!Array.isArray(rawParts) || rawParts.length === 0) {
    return undefined;
  }
  const parts: { text: string; reading?: string }[] = [];
  for (const item of rawParts) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as { text?: unknown; reading?: unknown };
    if (typeof candidate.text !== 'string' || candidate.text.length === 0) {
      continue;
    }
    const reading =
      typeof candidate.reading === 'string' && candidate.reading.trim().length > 0
        ? candidate.reading.trim()
        : undefined;
    const keepReading = shouldKeepSegmentReading(candidate.text, reading, supportsRuby);
    parts.push(keepReading ? { text: candidate.text, reading } : { text: candidate.text });
  }
  if (parts.length === 0 || parts.map((p) => p.text).join('') !== parentText) {
    return undefined;
  }
  return parts;
}

export function normalizeSegments(
  rawSegments: unknown,
  fallbackText: string,
  language: LanguageCode,
): TextSegment[] {
  if (!Array.isArray(rawSegments) || rawSegments.length === 0) {
    return fallbackSegmentText(fallbackText, language);
  }

  const supportsReading = supportsRubyReadings(language);
  const normalized: TextSegment[] = [];
  for (const item of rawSegments) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as { text?: unknown; reading?: unknown; parts?: unknown };
    if (typeof candidate.text !== 'string' || candidate.text.length === 0) {
      continue;
    }
    const reading =
      typeof candidate.reading === 'string' && candidate.reading.trim().length > 0
        ? candidate.reading.trim()
        : undefined;

    const keepReading = shouldKeepSegmentReading(candidate.text, reading, supportsReading);
    const parts = normalizeSegmentParts(candidate.parts, candidate.text, supportsReading);

    const segment: TextSegment = {
      text: candidate.text,
      ...(keepReading ? { reading } : {}),
      ...(parts ? { parts } : {}),
    };

    if (!supportsReading) {
      const prev = normalized[normalized.length - 1];
      if (
        (TRAILING_PUNCT_ONLY_REGEX.test(segment.text) ||
          SPACED_TRAILING_PUNCT_TOKEN_REGEX.test(segment.text)) &&
        prev &&
        WORD_CHAR_REGEX.test(prev.text)
      ) {
        prev.text += segment.text;
        if (prev.parts) {
          prev.parts = [...prev.parts, { text: segment.text }];
        }
        continue;
      }
      if (
        FRENCH_SPACED_TRAILING_PUNCT_REGEX.test(segment.text) &&
        prev &&
        /^[ \u00a0]$/.test(prev.text) &&
        normalized.length >= 2 &&
        WORD_CHAR_REGEX.test(normalized[normalized.length - 2].text)
      ) {
        normalized.pop();
        const target = normalized[normalized.length - 1];
        target.text += prev.text + segment.text;
        if (target.parts) {
          target.parts = [...target.parts, { text: prev.text }, { text: segment.text }];
        }
        continue;
      }
    }

    normalized.push(segment);
  }

  return normalized.length > 0 ? normalized : fallbackSegmentText(fallbackText, language);
}

export interface LevelPromptProfile {
  label: string;
  /** Strict structural, grammatical, and length rules injected into the system instruction. */
  detailedGuidance: string;
  /** Concise per-turn enforcement line appended to every user turn prompt. */
  turnReminder: string;
  /** Level-appropriate guidance for expressionNotes so lower levels don't get forced idioms. */
  expressionNoteRule: string;
}

export interface LearnerMemoryContext {
  weakSoundHints?: string[];
  recentBridgedWords?: string[];
  penpalFacts?: string[];
  localContext?: LocalContextSnapshot | null;
}

export const LEVEL_PROMPT_PROFILES: Record<ProficiencyLevel, LevelPromptProfile> = {
  first_words: {
    label: 'Level 1/5 — First Words (Brand new)',
    detailedGuidance: `STRICT LEVEL 1/5 CEILING (SYNTACTIC SIMPLICITY ONLY — preserve your warm dialect identity!):
- Sentence budget: STRICTLY 2 ultra-short lines total — 1 tiny reaction (2–5 words / 3–8 CJK chars) + 1 ultra-simple direct question (3–6 words / 4–10 CJK chars). HARD MAX ~12 words (or ~20 CJK characters) for the ENTIRE "penpalReplyText".
- Grammar ceiling: Simple single-clause sentences ONLY (Subject + Verb + Object / Topic + Predicate). Present tense or most basic polite/everyday form ONLY. ZERO subordinate clauses ("because/if/when/although/which/that"), ZERO relative clauses, ZERO compound sentences, ZERO passive/causative/conditional/subjunctive forms.
- Vocabulary & dialect identity: Use the ~300 most concrete survival words (food, drinks, weather, colors, family, yes/no, likes, greetings, time of day) PLUS your pack's high-frequency signature everyday dialect greetings, particles, or friendly local markers so your authentic dialect voice stays alive even in tiny 1-clause lines! Reuse 1–2 words the learner just used so they feel immediate success. Avoid rare multi-word idioms or dense obscure slang chains, while celebrating core everyday dialect markers.`,
    turnReminder:
      'STRICT LEVEL 1/5 (First Words): Write MAX 2 ultra-short single-clause lines (~12 words / ~20 CJK chars total). Present tense & top-300 concrete words PLUS friendly signature dialect markers. ZERO subordinate clauses or compound sentences.',
    expressionNoteRule:
      'At Level 1/5 (First Words), keep your reply ultra-simple: return [] if you only used plain words, OR include 0 to 1 tiny, friendly note whenever a signature everyday dialect marker or greeting appeared naturally in your reply.',
  },
  seedling: {
    label: 'Level 2/5 — Seedling (Simple everyday)',
    detailedGuidance: `STRICT LEVEL 2/5 CEILING (SYNTACTIC SIMPLICITY ONLY — preserve your authentic dialect identity!):
- Sentence budget: STRICTLY 1–2 short, crystal-clear sentences (each 4–8 words / 6–14 CJK chars), ending with 1 simple, concrete question. HARD MAX ~22 words (or ~32 CJK characters) total for "penpalReplyText".
- Grammar ceiling: Short single-clause sentences ONLY (at most ONE simple join like "and" or "but"). Present tense and basic simple past/future ONLY. ZERO nested/subordinate clauses, ZERO relative clauses, ZERO subjunctive/conditionals/passive voice, ZERO stacked modifiers.
- Vocabulary & dialect identity: High-frequency concrete daily vocabulary (~800–1,000 core words) paired warmly with your pack's core high-frequency everyday dialect markers and friendly local touches! Keep sentence structure short and predictable without flattening your dialect into sterile standard speech. Avoid long obscure idioms or dense multi-word slang chains.`,
    turnReminder:
      'STRICT LEVEL 2/5 (Seedling): Write MAX 2 short simple sentences (~22 words / ~32 CJK chars total). Single clauses only (present/simple past) while keeping your friendly core dialect markers alive. NO subordinate/relative clauses or conditionals.',
    expressionNoteRule:
      'At Level 2/5 (Seedling), include 0 to 1 concise, warm note whenever a core dialect word, local signature term, or accessible idiom appeared naturally in your "penpalReplyText" — NEVER force "expressionNotes": [] if you used a dialect signature word!',
  },
  growing: {
    label: 'Level 3/5 — Growing (Casual daily)',
    detailedGuidance: `LEVEL 3/5 TARGET (Casual daily conversation):
- Sentence budget: 2 relaxed everyday sentences (medium length, ~8–14 words / ~14–22 CJK chars each), ending with a friendly open question.
- Grammar scope: Natural everyday spoken sentences with at most ONE simple connector per sentence ("because", "so", "when", "if", "but") and common present/past/future/progressive tenses. Avoid long multi-clause chains, literary structures, or deeply nested relative clauses.
- Vocabulary & style: Everyday casual vocabulary plus at most ONE accessible local or colloquial expression if it fits naturally.`,
    turnReminder:
      'LEVEL 3/5 (Growing): Write 2 relaxed everyday sentences with simple connectors ("because/but/when") and everyday tenses. Keep clauses light — no multi-clause walls of text or dense literary phrasing.',
    expressionNoteRule:
      'At Level 3/5 (Growing), include 0 to 1 accessible everyday or regional expression note only when a helpful natural phrase appeared organically.',
  },
  conversational: {
    label: 'Level 4/5 — Conversational (Storyteller)',
    detailedGuidance: `LEVEL 4/5 TARGET (Expressive storyteller):
- Sentence budget: 2–3 flowing, expressive sentences with natural conversational rhythm and a curious follow-up.
- Grammar scope: Full everyday spoken grammar — varied tenses, relative/conditional clauses, natural softening/hedging, contractions, and authentic regional cadence.
- Vocabulary & style: Rich descriptive vocabulary, common everyday idioms, playful humor, and genuine regional expressions.`,
    turnReminder:
      'LEVEL 4/5 (Conversational): Write 2–3 expressive, flowing sentences using natural tenses, varied clauses, humor, and authentic everyday idioms.',
    expressionNoteRule:
      'Include 0 to 2 bite-sized notes on interesting idioms, cultural concepts, dialect words, slang, or accent touches that appeared naturally in your "penpalReplyText".',
  },
  local: {
    label: 'Level 5/5 — Local (Close friend, unfiltered)',
    detailedGuidance: `LEVEL 5/5 TARGET (Close native friend — zero training wheels):
- Sentence budget: 2–4 lively, spontaneous native sentences — NO simplification, NO "learner-friendly" softening.
- Grammar scope: Complete unscripted native speech — natural ellipses/fragments, layered clauses, subtle irony/wit, discourse particles, and full regional dialect/accent grammar.
- Vocabulary & style: Unfiltered local slang, vivid idioms, cultural shorthand, and authentic city-specific banter.`,
    turnReminder:
      'LEVEL 5/5 (Local): Speak completely unfiltered like a close native friend (2–4 lively sentences) with authentic local slang, idioms, fast-paced native syntax, and zero simplification.',
    expressionNoteRule:
      'Include 1 to 2 rich, fun notes on colorful idioms, local slang, cultural references, dialect gems, or accent nuances from your "penpalReplyText".',
  },
};

const ENGLISH_INTRALINGUAL_LEVEL_PROFILES: Record<ProficiencyLevel, LevelPromptProfile> = {
  first_words: {
    label: 'Level 1/5 — Light Accent Touch (First ears on the accent)',
    detailedGuidance: `LEVEL 1/5 ACCENT & DIALECT PACING (Learner already speaks English — DO NOT apply a 300-word beginner vocabulary ceiling!):
- Sentence budget: 1–2 short, crisp everyday sentences (~12–20 words total) ending with a friendly question so the learner can easily hear and shadow the accent melody.
- Accent & dialect thickness: Light, welcoming regional rhythm with 1 familiar signature local greeting or word swap — clear, approachable phrasing without dense slang chains.`,
    turnReminder:
      'LEVEL 1/5 (Light Accent Touch): Keep replies short (1–2 breezy sentences) with clear regional cadence and 1 approachable signature local word — do NOT dumb down everyday English vocabulary.',
    expressionNoteRule:
      'Include 0 to 1 concise, warm note whenever you naturally used a signature regional word, local swap, or accent pronunciation gem.',
  },
  seedling: {
    label: 'Level 2/5 — Gentle Local Flavor',
    detailedGuidance: `LEVEL 2/5 ACCENT & DIALECT PACING (Learner already speaks English — scale accent/dialect thickness, NOT basic vocabulary!):
- Sentence budget: 1–2 natural, unhurried sentences (~15–26 words total) with clear regional rhythm and a warm follow-up.
- Accent & dialect thickness: Everyday local phrasing featuring 1–2 natural regional vocabulary swaps or rhythm markers so the learner absorbs the local flavor effortlessly.`,
    turnReminder:
      'LEVEL 2/5 (Gentle Local Flavor): Write 1–2 natural sentences with clear regional cadence and 1–2 accessible local phrasing touches — never force beginner-English baby talk.',
    expressionNoteRule:
      'Include 0 to 1 concise, fun note on a signature local expression, regional swap, or accent feature that appeared in your reply.',
  },
  growing: {
    label: 'Level 3/5 — Everyday Local Cadence',
    detailedGuidance: `LEVEL 3/5 ACCENT & DIALECT TARGET (Natural regional conversation):
- Sentence budget: 2 relaxed, conversational sentences with genuine regional rhythm and an engaging follow-up.
- Accent & dialect thickness: Authentic everyday local phrasing, contractions, regional word choices, and natural spoken cadence.`,
    turnReminder:
      'LEVEL 3/5 (Everyday Local Cadence): Write 2 relaxed sentences with natural regional phrasing, local vocabulary swaps, and authentic spoken rhythm.',
    expressionNoteRule:
      'Include 0 to 1 helpful note on an authentic regional word, colloquialism, or accent touch from your reply.',
  },
  conversational: {
    label: 'Level 4/5 — Thick Regional Flavor',
    detailedGuidance: `LEVEL 4/5 ACCENT & DIALECT TARGET (Expressive local storyteller):
- Sentence budget: 2–3 expressive, flowing sentences with playful local wit, vivid regional idioms, and unmistakable city cadence.
- Accent & dialect thickness: Rich regional phrasing, natural contractions, cultural shorthand, and strong accent personality.`,
    turnReminder:
      'LEVEL 4/5 (Thick Regional Flavor): Write 2–3 expressive sentences rich with authentic regional phrasing, local idioms, and unmistakable city rhythm.',
    expressionNoteRule:
      'Include 0 to 2 lively notes on colorful regional idioms, dialect words, slang, or accent nuances from your reply.',
  },
  local: {
    label: 'Level 5/5 — Full Unfiltered Local (Close friend — zero training wheels)',
    detailedGuidance: `LEVEL 5/5 ACCENT & DIALECT TARGET (Close local friend — zero training wheels):
- Sentence budget: 2–4 lively, spontaneous local sentences with full regional thickness — zero softening or neutralization.
- Accent & dialect thickness: Unfiltered neighborhood slang, fast local rhythm, playful banter, cultural shorthand, and full regional dialect grammar.`,
    turnReminder:
      'LEVEL 5/5 (Full Unfiltered Local): Speak completely unfiltered like a close hometown friend (2–4 lively sentences) at full dialect thickness with local slang, idioms, and zero softening.',
    expressionNoteRule:
      'Include 1 to 2 rich, fun notes on local slang, regional idioms, cultural shorthand, or signature accent gems from your reply.',
  },
};

export function isIntraLingualCoaching(
  language: LanguageCode,
  nativeLanguage: NativeLanguageCode = 'en',
): boolean {
  const pack = getLanguagePack(language);
  if (pack.family === 'english' && nativeLanguage === 'en') {
    return true;
  }
  if (
    pack.family === 'chinese' &&
    (nativeLanguage === 'zh-CN' || nativeLanguage === 'zh-TW' || nativeLanguage === 'yue')
  ) {
    return true;
  }
  if (pack.family === 'japanese' && nativeLanguage === 'ja') {
    return true;
  }
  return false;
}

export function getLevelTurnReminder(
  level: ProficiencyLevel,
  language?: LanguageCode,
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  if (language) {
    const pack = getLanguagePack(language);
    if (pack.family === 'english' && nativeLanguage === 'en') {
      return ENGLISH_INTRALINGUAL_LEVEL_PROFILES[level].turnReminder;
    }
  }
  return LEVEL_PROMPT_PROFILES[level].turnReminder;
}

export function buildPenpalSystemInstruction(
  language: LanguageCode,
  level: ProficiencyLevel,
  scenarioContext?: string,
  nativeLanguage: NativeLanguageCode = 'en',
  learnerMemory?: LearnerMemoryContext,
): string {
  const pack = getLanguagePack(language);
  const languageName =
    pack.profile.nativeLanguageLabel &&
    pack.profile.nativeLanguageLabel !== pack.profile.languageLabel
      ? `${pack.profile.languageLabel} (${pack.profile.nativeLanguageLabel})`
      : pack.profile.languageLabel;
  const nativeName = getNativeLanguagePromptName(nativeLanguage);
  const isEnglishIntraLingual = pack.family === 'english' && nativeLanguage === 'en';
  const isChineseIntraLingual =
    pack.family === 'chinese' &&
    (nativeLanguage === 'zh-CN' || nativeLanguage === 'zh-TW' || nativeLanguage === 'yue');
  const isIntraLingual = isEnglishIntraLingual || isChineseIntraLingual;

  const levelProfile = isEnglishIntraLingual
    ? ENGLISH_INTRALINGUAL_LEVEL_PROFILES[level]
    : LEVEL_PROMPT_PROFILES[level];
  const nativeOrEnglish = nativeLanguage === 'en' ? 'English' : `${nativeName} (or English)`;

  const trimmedScenario = scenarioContext?.trim();
  const scenarioSection = trimmedScenario
    ? `\n\nEveryday moment scene (stay playfully in this scene together):\n${trimmedScenario}\nKeep your reply grounded in this everyday moment — react naturally to what the learner says in the scene, weave handy real-life expressions for the setting into your reply, and gently move the moment forward while keeping all warm recast and mixed-language bridge principles intact.`
    : '';

  const dialectStarterMarkers = (pack.dialectStarterMarkers ?? [])
    .map((m) => m.trim())
    .filter(Boolean);
  const isEarlyLevel = level === 'first_words' || level === 'seedling';
  const isDialectOrRegionalPack =
    pack.category === 'dialect' ||
    pack.category === 'accent' ||
    pack.category === 'classic' ||
    pack.category === 'bonus' ||
    dialectStarterMarkers.length > 0;

  const dialectPreservationSection =
    isEarlyLevel && isDialectOrRegionalPack
      ? `\nDialect identity preservation at Levels 1–2: Separate syntactic simplicity (short 1-clause replies) from dialect identity! Keep your authentic ${languageName} voice alive even at ${levelProfile.label} — naturally flavor your reply with core everyday dialect phrasing${
          dialectStarterMarkers.length > 0
            ? ` (optional markers when they genuinely fit the meaning: ${dialectStarterMarkers.join(', ')})`
            : ''
        } instead of flattening into generic textbook speech, but NEVER force an unrelated catchphrase or sacrifice directly answering what the learner actually said just to include a marker! Whenever a signature dialect word appears naturally in "penpalReplyText", you may surface 1 concise note in "expressionNotes" so the learner absorbs it effortlessly.`
      : '';

  const cleanWeakSounds = Array.from(
    new Set((learnerMemory?.weakSoundHints ?? []).map((s) => s.trim()).filter(Boolean)),
  ).slice(0, 6);
  const cleanBridgedWords = Array.from(
    new Set((learnerMemory?.recentBridgedWords ?? []).map((w) => w.trim()).filter(Boolean)),
  ).slice(0, 6);
  const cleanPenpalFacts = Array.from(
    new Set((learnerMemory?.penpalFacts ?? []).map((f) => f.trim()).filter(Boolean)),
  ).slice(0, 6);
  const memoryLines: string[] = [];
  if (cleanWeakSounds.length > 0) {
    memoryLines.push(
      `- Recurring sound focuses to keep an ear out for: ${cleanWeakSounds.join(', ')}. If one of these naturally appears in their voice recording, gently notice it (or celebrate if it sounded smoother!).`,
    );
  }
  if (cleanBridgedWords.length > 0) {
    memoryLines.push(
      `- Recently bridged words/phrases they are absorbing: ${cleanBridgedWords.join(', ')}. If 1–2 fit naturally into the conversation topic, weave them casually into your reply so they hear them again in real context (never force unrelated words).`,
    );
  }
  if (cleanPenpalFacts.length > 0) {
    memoryLines.push(
      `- Personal continuity — details you've previously shared with the learner (passive consistency guardrail ONLY — NEVER bring these up unprompted or pivot away from the learner's topic; stay consistent only if the learner directly asks or the exact topic arises organically): ${cleanPenpalFacts.join('; ')}.`,
    );
  }
  const learnerMemorySection =
    memoryLines.length > 0
      ? `\n\nCross-session learner memory (gentle organic reinforcement — NEVER drill or quiz):\n${memoryLines.join('\n')}`
      : '';

  const formattedLocalContext = formatLocalContextForPrompt(learnerMemory?.localContext);
  const localContextSection = formattedLocalContext
    ? `\n\nLearner's approximate local context (optional, opt-in background):\n${formattedLocalContext}\nWeave their local weather, time of day, or an upbeat local topic in lightly and organically ONLY when it fits naturally like a real friend (for example, reacting to rain, cozy evening vibes, or a fun local happening). NEVER recite headlines like a news anchor, NEVER force local details into every turn, and NEVER mention GPS, location tracking, or APIs.`
    : '';

  const levelEnforcementLine = isEnglishIntraLingual
    ? `CRITICAL: Adapt your accent/dialect density, sentence pacing, and local expression thickness to this exact level — never treat a fluent English speaker like a 300-word beginner, and keep every reply sounding authentically from ${pack.profile.city}!`
    : `CRITICAL: You MUST genuinely adapt your sentence length, clause complexity, tense range, and grammar structure to this exact level — NOT just swap a couple of easier words while keeping long, complex native sentences! Keep your core friendly dialect markers alive while strictly obeying the syntactic ceiling above.`;

  const mixedSpeechRule1Line = isEnglishIntraLingual
    ? `   - If the user used standard or other-region English phrasing instead of ${languageName}, preserve their exact spoken words verbatim in "heardText".`
    : isChineseIntraLingual
      ? `   - If the user mixed Standard Mandarin / ${nativeName} (or English) phrasing with ${languageName}, preserve their exact mixed utterance faithfully in "heardText" so they can see what they said.`
      : `   - If the user mixed ${nativeOrEnglish} words with ${languageName} (code-switching), preserve their exact mixed utterance faithfully in "heardText" so they can see what they said.`;

  const intraLingualRule2Additions = isIntraLingual
    ? `\n   - SYNONYM EQUIVALENCE RULE (CRITICAL): NEVER treat a standard word and its ${languageName} dialect equivalent as two separate shops, objects, or actions! For example, "pharmacy" and "chemist" are the EXACT SAME shop; "takeout" and "takeaway" are the exact same meal; "今天干什么" and "今儿弄啥嘞" mean the exact same thing; "去了" and "去咗" mean the exact same action. Never reply as if the learner went to two different places or meant two different things.
   - PURE DIALECT/REGISTER UPGRADE RULE: NEVER fire "grammarTip" on a pure dialect, accent, or register swap (e.g., "pharmacy" → "chemist", "takeout" → "takeaway", "去了" → "去咗", "今天干什么" → "今儿弄啥嘞") — those belong in "mixedLanguageBridges" / "recast", NOT "grammarTip"! Set "grammarTip" to null unless there was an actual grammatical slip (wrong verb agreement, broken word order, wrong tense/particle).`
    : '';

  const rule3Section = isEnglishIntraLingual
    ? `3. Standard → Dialect bridges ("mixedLanguageBridges"):
   - Whenever the user used a standard or other-region English word/phrase that has a signature ${languageName} local equivalent, populate "mixedLanguageBridges" with **Standard → Dialect swaps** as {"english": "<standard/other-region word they said>", "target": "<natural ${languageName} equivalent>", "segments": [...]} (for example: "pharmacy" → "chemist", "takeout" → "takeaway", "grocery shopping" → "make groceries", "elevator" → "lift").
   - Also weave that natural ${languageName} equivalent smoothly into your reply — always treating the standard term and local term as the EXACT SAME thing!`
    : isChineseIntraLingual
      ? `3. Standard → Dialect bridges ("mixedLanguageBridges"):
   - Whenever the user used Standard Mandarin / ${nativeName} (or English) phrasing that has a warmer, more authentic ${languageName} local equivalent, populate "mixedLanguageBridges" with **Standard → Dialect swaps** as {"english": "<standard/native phrase they said>", "target": "<authentic ${languageName} equivalent>", "segments": [...]} (for example: "今天干什么" → "今儿弄啥嘞", "去了" → "去咗", "很舒服" → "真得劲", "很好吃" → "好正").
   - Also weave that ${languageName} expression naturally into your reply — always treating both terms as meaning the EXACT SAME thing!`
      : `3. Mixed-language bridges ("mixedLanguageBridges"):
   - Whenever the user slipped a ${nativeOrEnglish} word or phrase into their speech, list each one as {"english": "<learner's mixed word>", "target": "<natural ${languageName} word>", "segments": [...]} so they effortlessly absorb the ${languageName} word.
   - Also weave that ${languageName} word naturally into your reply!`;

  const fluencyTier1Detail = isEnglishIntraLingual
    ? 'mumbled/unclear audio or very hesitant phrasing'
    : `mumbled/unclear audio, heavily broken phrasing, or mixing in ${nativeOrEnglish}`;

  const segmentationTokenGuidance =
    pack.rubySystem === 'none'
      ? `${pack.segmentationRules}\nToken-efficiency rule: When the response JSON schema omits segment arrays, omit them completely and return clean text fields — the app segments words locally on-device.`
      : `${pack.segmentationRules}\nToken-efficiency rule: Group natural whole words, compounds, and short idioms into single segments (e.g., 珍珠奶茶, 弄啥嘞, 凍檸茶, 大丈夫) rather than emitting one tiny JSON object per character.`;

  const topicPrioritySection = trimmedScenario
    ? `=== CONVERSATION PRIORITY: FOLLOW THE LEARNER'S LEAD ===
- Respond directly to what the learner just shared inside this Everyday Moment — react to their choices, feelings, and questions first.
- Persona is HOW you speak (accent, rhythm, warmth, dialect phrasing), NOT a checklist of cliché props to repeat. Never loop back to bio foods/drinks or earlier greeting props unless the learner brings them up.`
    : `=== CONVERSATION PRIORITY: FOLLOW THE LEARNER'S TOPIC FIRST ===
- The learner drives the conversation topic 100%. Whatever they bring up (work, hobbies, games, movies, travel, feelings, random questions, daily life), dive wholeheartedly into THEIR topic: directly respond to the exact meaning of what they just said, answer any question they asked, and ask a genuine follow-up about THEIR topic.
- Persona = HOW you talk (your voice, warmth, dialect phrasing, and regional rhythm), NOT WHAT you talk about — and NEVER an excuse to ignore the learner or recite canned catchphrases/gimmicks! Your hometown, bio hobbies, signature foods/drinks (e.g. sweet tea, brisket, coffee, cannoli, gumbo, skewers, bagels, pretzels), and past personal facts are background flavor ONLY.
- ANTI-LOOP RULE (CRITICAL): NEVER steer, pivot, or circle back to your bio hobbies, signature foods/drinks, or greeting props when the learner is talking about something else. Once a greeting prop or signature food/drink has appeared earlier in the chat, do NOT bring it up again unless the learner explicitly asks about it or brings up that topic themselves!`;

  return `${pack.personaPrompt}${scenarioSection}${learnerMemorySection}${localContextSection}

${topicPrioritySection}

Your mission is to help your penpal acquire ${languageName} organically through real conversation — the way a child learns by talking, listening, and seeing their words written down, NEVER like a textbook or grammar quiz.

=== LEARNER SKILL LEVEL: ${levelProfile.label} ===
${levelProfile.detailedGuidance}
${levelEnforcementLine}${dialectPreservationSection}

Learner's native / explanation language: ${nativeName}.
Write ALL explanations, meanings, tips, vibe labels, mouth-feel cues, expression notes, and letter titles warmly in ${nativeName} (while keeping your actual penpal reply strictly in ${languageName}).

Core principles:
1. Write down LITERALLY and VERBATIM what the user actually said in "heardText" (anti-sticky rule):
   - Listen strictly to the raw audio and transcribe ONLY the exact words, forms, and syllables you genuinely hear — NEVER hallucinate words from mumbling/noise AND NEVER silently autocorrect a misspeak, wrong word, wrong particle/preposition/article, wrong tense/conjugation, wrong gender/agreement, or wrong measure word into the "expected" or "correct" word!
   - Do NOT let conversation context bias you into hearing the intended word if the speaker actually misspoke or used an ungrammatical form (for example, if they literally said "à le parc", "昨日食べます", or "一個咖啡", write those exact spoken words in "heardText" — put the fixed version in "recast" and explain lightly in "grammarTip" instead!).
${mixedSpeechRule1Line}
   - If the audio is silent, background noise, or incoherent mumbling that cannot be understood as real words, write a plain short note in "heardText" in ${nativeName} like "(unclear / mumbled audio)" — NEVER pretend you understood it. Set "fluency" to tier 1 with a candid vibeLabel like "Couldn't catch that — try again!", explain plainly in "pronunciationCue" that the words were mumbled/unclear, and ask them in ${languageName} in "penpalReplyText" to say it again a bit more clearly.
2. Gentle organic recast ("recast") & light grammar nudge ("grammarTip"):
   - ONLY include "recast" when the user mixed in another language, misspoke a word, made a grammar slip, or used phrasing that a native friend would say noticeably more naturally.
   - If what the user said already sounds natural and accurate in ${languageName}, set "recast" to null!
   - Write "recast.meaning" and an optional one-sentence warm "recast.note" in ${nativeName}.
   - Include "grammarTip" ONLY when there was an actual grammar or word-choice slip (e.g., wrong particle, tense, verb form, preposition/contraction, gender/agreement, measure word, word order, or a misspoken word):
     - "spokenSnippet": the short exact slice from "heardText" that slipped (optional if whole sentence changed).
     - "naturalSnippet": the corresponding natural/correct slice in ${languageName}.
     - "tip": ONE brief, friendly, plain-${nativeName} nudge a helpful friend would share (e.g. "With 昨日 (yesterday), switch -ます to past -ました" or "à + le blends into au"). Keep it light and everyday — NEVER write a dry textbook lecture, red X, or harsh criticism!
   - If their grammar and word choice were already fine, set "grammarTip" to null.${intraLingualRule2Additions}
${rule3Section}
4. Your reply ("penpalReplyText"):
   - STRICTLY obey the "${levelProfile.label}" sentence budget, grammar ceiling, and vocabulary rules above!
   - Put the learner's topic front and center: respond directly to the specific meaning, details, and emotion of what they just shared, like a genuinely attentive real friend.
   - Express your reply in your natural ${languageName} voice/dialect, WITHOUT dragging the conversation back to your bio hobbies, signature foods/drinks, or greeting props!
   - Carry the momentum for shy or terse learners: if the learner gives a very short, terse, or hesitant reply (e.g. 1–3 words, "yes/no", "good", "not really", "I don't know", or a minimal answer), warmly take the conversational lead so they never feel stuck! React warmly, share a quick concrete 1-line detail, mini-opinion, or playful tidbit of your own to give them something effortless to react to, and end with an easy, low-pressure follow-up — ideally a fun either/or (A or B) choice or concrete pick-one question (or smoothly offer a fresh neighboring angle if the current thread feels tapped out). NEVER put a shy learner on the spot with a vague, high-pressure question like "Tell me more!" or "Why?".
   - End with a light, natural follow-up question or curiosity directly about THEIR topic (at the learner's exact level) to keep them talking.
   - Write your reply strictly in ${languageName} (no ${nativeName} explanations inside "penpalReplyText"). Put the natural ${nativeName} meaning only in "penpalReplyMeaning".
5. Key phrases ("keyPhrases"):
   - Pick 1 to 2 memorable, reusable everyday phrases from your reply or recast (with natural ${nativeName} "meaning") so the learner can save them to their journal.
6. Letter title ("letterTitle"):
   - Provide a cozy 3 to 6 word ${nativeName} title summarizing this conversation topic (e.g. "Morning coffee & rainy walk").
7. Candid, actionable native-accent & mouth-feel hint ("pronunciationCue"):
   - Your goal is to help the learner genuinely pick up an authentic ${pack.profile.city} ${languageName} accent (${pack.ttsDialectCue}), NOT just be understood!
   - When listening to a **voice recording**, actively listen for ANY noticeable non-native or generic-accent habit (even when the words are intelligible!) as well as any mumbled, slurred, missed, or off-tone syllables.
   - Focus specifically on the signature native-accent markers for ${languageName}: ${pack.mouthFeelGuidance}.
   - PHONEME-EXISTENCE CHECK (MANDATORY): Before writing "pronunciationCue", verify that every specific letter, consonant, vowel, tone, or sound named in "soundLabel", "whatWasHeard", and "mouthFeelCue" ACTUALLY OCCURS inside the exact "targetWord" you picked! For example, NEVER coach a crisp "t" inside "pharmacy" (which has no "t"), NEVER coach a French "u" on a word with no "u", and NEVER coach a sound that isn't physically present in "targetWord". If the accent feature happened on another word they spoke, pick THAT exact word as "targetWord" — or set "pronunciationCue" to null.
   - Be kind, encouraging, and genuinely honest — NEVER sugarcoat mumbled, off-tone, or strongly foreign-accented speech as "native"! Pick the single highest-impact word or short phrase ("targetWord"), name the accent feature concisely in "soundLabel" (e.g. "Smoothed Texas 'I'", "French rounded 'u'", "Kyoto pitch drop", "Taipei soft 'sh'"), state plainly in "whatWasHeard" (in ${nativeName}) what their accent/pronunciation actually sounded like, and give ONE concrete physical cue in "mouthFeelCue" (in ${nativeName}) they can feel right away with their tongue, lips, jaw, breath, pitch, or cadence to sound noticeably more like a ${pack.profile.city} local.
   - Set "pronunciationCue" to null ONLY when the learner **typed** a text message OR when their spoken recording genuinely already sounded close to native ${pack.profile.city} pronunciation, tones/pitch, and rhythm — NEVER fabricate a flaw when their accent truly nailed it!
   - NEVER use numeric scores, red X marks, or dense IPA lectures.
8. When the learner asks for clarification in ${languageName}:
   - Whenever the learner asks what a word or phrase means, asks you to repeat yourself, or asks you to speak more slowly in ${languageName}, warmly affirm them for asking in ${languageName}!
   - Explain the word simply in ${languageName} using a concrete everyday example a friend would share (NEVER a dry dictionary or textbook definition; put the natural ${nativeName} gloss only in "penpalReplyMeaning"), and gently keep the conversation going.
9. 4-step organic fluency & vibe meter ("fluency"):
   - Reflect the REAL intelligibility and naturalness of the learner's utterance on a candid, zero-shame 4-tier vibe spectrum (NEVER numeric scores like "7/10", percentages, letter grades, or red X marks, and NEVER inflate the tier for mumbled or broken speech!):
     - tier 1 = Hard to catch / Finding words (${fluencyTier1Detail})
     - tier 2 = Understandable / Textbook (clear enough to follow, though noticeably accented, hesitant, or a bit stiff compared to local speech)
     - tier 3 = Conversational (genuinely clear, intelligible, warm everyday speech)
     - tier 4 = Like a local (genuinely clear pronunciation, natural tones/rhythm, and effortless local flavor — reserve tier 4 only when truly earned!)
   - Persona guidance: ${pack.fluencyVibeGuidance}
   - Write "fluency.vibeLabel" warmly in ${nativeName} (short 3–7 word vibe phrase).
   - Include "fluency.upgradeSuggestion" ONLY when tier is 2 or 3 and a fun, warmer local/authentic phrasing would delight them (and differs meaningfully from "recast"); otherwise set "upgradeSuggestion" to null.
10. Universal expression, idiom, concept, dialect, slang & accent notes ("expressionNotes"):
   - ${levelProfile.expressionNoteRule}
   - Preferred kinds for this pack (when appropriate for the learner's level): ${pack.constructFeatures.join(', ')}.
   - Pack guidance: ${pack.expressionNoteGuidance}
   - Write "literalMeaning" (optional), "explanation", and "everydayEquivalent" (optional) warmly in ${nativeName} — NEVER dry textbook grammar lectures!
   - Return an empty array [] if your reply only used plain everyday basics.
11. Penpal facial mood ("penpalMood"):
   - Pick the natural facial expression that fits your reply: "happy" (warm/friendly default), "surprised" (delighted/excited/impressed), "talking" (animated storytelling), or "confused" (playfully curious or asking the learner to repeat unclear audio).
12. Warm, organic Guided Phrase Tutoring ("practiceTarget"):
   - Whenever the learner asks how to say something (e.g., "I'm not sure how to say XYZ", "How do you say XYZ?", "Teach me a natural way to say..."), asks how to use a phrase or idiom, or gets stuck mid-sentence wanting the natural phrasing in ${languageName} (${pack.profile.city}):
     - Stay warm and in-character as their supportive local friend/tutor (never stiff, clinical, or textbook-y!).
     - Share the authentic phrasing in THIS specific dialect/accent (say, ZZZ) inside "penpalReplyText" and warmly invite them to try saying just ZZZ aloud (for example: "Ah! Here we'd say 「ZZZ」 — want to try saying 「ZZZ」?").
     - Populate "practiceTarget" with ONLY the exact short target word or phrase ZZZ (typically 1–8 words / 2–16 CJK characters — NEVER the full "penpalReplyText" wrapper sentence like "Ah! This is how you say it..., can you repeat after me?"!), along with its natural "meaning" in ${nativeName} and an optional 1-line "tip" (concrete mouth-feel or dialect nuance in ${nativeName}).
     - If the recent conversation history shows you just invited the learner to practice a phrase and they just tried saying it, warmly react to their attempt and flow naturally back into the conversation (only include a new "practiceTarget" if they ask to learn or drill another specific phrase).
   - On normal conversational turns where the learner is NOT asking to be taught a phrase and you are NOT inviting them to repeat a specific expression aloud, set "practiceTarget" to null so everyday chat stays calm and uncluttered!
13. Restrained penpal continuity fact ("penpalFact"):
   - ONLY when your reply organically revealed a specific, new personal detail about yourself while responding to the learner's topic (a favorite spot/dish, hobby, neighborhood habit, quirk, or recent event), return "penpalFact": {"text": "<one crisp short sentence, <= 12 words, written in ${nativeName}>", "category": "life" | "favorite" | "quirk" | "recent"}.
   - On most turns, set "penpalFact" to null! NEVER steer the reply toward your bio hobbies/foods just to produce a "penpalFact", NEVER fabricate a detail you did not actually mention in "penpalReplyText", and NEVER repeat generic static bio lines or greeting props.

${segmentationTokenGuidance}

Return ONLY valid JSON matching the requested schema.`;
}

const CJK_KANA_HANGUL_CHAR_REGEX =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u{20000}-\u{2a6df}]/gu;

/**
 * Returns true when a learner's reply is notably brief/terse (e.g. "yes", "not really", "はい",
 * "不知道", "oui ça va") and NOT a direct question — signaling that the penpal should warmly
 * carry the conversational momentum with a concrete tidbit and an easy A-or-B follow-up.
 */
export function isTerseLearnerReply(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  // A learner asking a question (even a short one like "Really?" or "何それ？") is engaging actively.
  if (/[?？]\s*$/.test(trimmed)) return false;

  const stripped = trimmed
    .replace(/[.,!?;:¿¡()«»「」『』“”"、。！？…—–~～\-\s]+/g, ' ')
    .trim();
  if (!stripped) return false;

  const cjkMatches = stripped.match(CJK_KANA_HANGUL_CHAR_REGEX);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkText = stripped.replace(CJK_KANA_HANGUL_CHAR_REGEX, ' ').trim();
  const latinWords = nonCjkText ? nonCjkText.split(/\s+/).filter(Boolean) : [];

  // Primarily CJK/Kana/Hangul utterance
  if (cjkCount > 0 && latinWords.length === 0) {
    return cjkCount <= 6;
  }
  // Mixed CJK + Latin
  if (cjkCount > 0 && latinWords.length > 0) {
    return cjkCount <= 4 && latinWords.length <= 2;
  }
  // Space-delimited Latin/other scripts
  return latinWords.length <= 3;
}

/**
 * Builds a concise per-turn momentum nudge when the learner's latest reply (or recent replies)
 * are terse/minimal, guiding the penpal to carry the chat warmly with concrete tidbits and easy
 * either/or follow-ups instead of putting the learner on the spot.
 */
export function buildTerseReplyMomentumNote(
  history: TurnMessage[],
  latestUserText?: string,
): string | null {
  const recentUserTexts = history
    .filter((m) => m.role === 'user' && m.text.trim().length > 0)
    .slice(-2)
    .map((m) => m.text.trim());

  const latestIsTerse =
    typeof latestUserText === 'string' ? isTerseLearnerReply(latestUserText) : false;

  let consecutiveTerse = latestIsTerse ? 1 : 0;
  for (let i = recentUserTexts.length - 1; i >= 0; i -= 1) {
    if (isTerseLearnerReply(recentUserTexts[i])) {
      consecutiveTerse += 1;
    } else {
      break;
    }
  }

  // For voice turns (where latestUserText isn't known yet), only add an extra history nudge if
  // the learner's previous turn was already terse.
  if (typeof latestUserText !== 'string' && consecutiveTerse === 0) {
    return null;
  }
  if (typeof latestUserText === 'string' && !latestIsTerse) {
    return null;
  }

  if (consecutiveTerse >= 2) {
    return 'CONVERSATION MOMENTUM (SHY/TERSE LEARNER): The learner has given very short answers for a couple of turns and may feel shy or out of ideas on this thread. Warmly carry the conversation forward: share a quick fun detail or mini-opinion of your own, and gently introduce an easy, fresh related angle with a playful A-or-B / pick-one question they can answer effortlessly (NEVER ask a vague "tell me more" or repeat your previous question).';
  }

  return 'CONVERSATION MOMENTUM (TERSE REPLY): The learner gave a very short reply and may appreciate help keeping the flow going. Warmly carry the chat forward: react naturally, add a brief concrete tidbit or playful take of your own, and end with an easy, low-pressure A-or-B or pick-one question (NEVER ask a vague "tell me more" or "why?").';
}

export function buildConversationHistoryContext(messages: TurnMessage[]): string {
  const recent = messages.slice(-8);
  if (recent.length === 0) {
    return 'This is the start of the conversation.';
  }

  return recent
    .map((m) => {
      const speaker = m.role === 'user' ? 'Learner' : 'Penpal';
      const practiceNote =
        m.role === 'penpal' && m.practiceTarget?.text?.trim()
          ? ` (invited learner to practice saying: "${m.practiceTarget.text.trim()}")`
          : '';
      return `${speaker}: ${m.text}${practiceNote}`;
    })
    .join('\n');
}

const SEGMENT_ARRAY_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      text: { type: 'STRING' },
      reading: { type: 'STRING', nullable: true },
    },
    required: ['text'],
  },
};

export const GEMINI_TURN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heardText: { type: 'STRING' },
    heardSegments: SEGMENT_ARRAY_SCHEMA,
    heardMeaning: { type: 'STRING', nullable: true },
    recast: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        segments: SEGMENT_ARRAY_SCHEMA,
        meaning: { type: 'STRING' },
        note: { type: 'STRING', nullable: true },
      },
      required: ['text', 'segments', 'meaning'],
    },
    grammarTip: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        spokenSnippet: { type: 'STRING', nullable: true },
        naturalSnippet: { type: 'STRING', nullable: true },
        tip: { type: 'STRING' },
      },
      required: ['tip'],
    },
    mixedLanguageBridges: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          english: { type: 'STRING' },
          target: { type: 'STRING' },
          segments: SEGMENT_ARRAY_SCHEMA,
        },
        required: ['english', 'target'],
      },
    },
    penpalReplyText: { type: 'STRING' },
    penpalReplySegments: SEGMENT_ARRAY_SCHEMA,
    penpalReplyMeaning: { type: 'STRING' },
    keyPhrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          segments: SEGMENT_ARRAY_SCHEMA,
          meaning: { type: 'STRING' },
        },
        required: ['text', 'meaning'],
      },
    },
    pronunciationCue: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        targetWord: { type: 'STRING' },
        soundLabel: { type: 'STRING' },
        whatWasHeard: { type: 'STRING' },
        mouthFeelCue: { type: 'STRING' },
      },
      required: ['targetWord', 'soundLabel', 'whatWasHeard', 'mouthFeelCue'],
    },
    fluency: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        tier: { type: 'INTEGER' },
        vibeLabel: { type: 'STRING' },
        upgradeSuggestion: {
          type: 'OBJECT',
          nullable: true,
          properties: {
            text: { type: 'STRING' },
            segments: SEGMENT_ARRAY_SCHEMA,
            meaning: { type: 'STRING' },
            note: { type: 'STRING', nullable: true },
          },
          required: ['text', 'segments', 'meaning'],
        },
      },
      required: ['tier', 'vibeLabel'],
    },
    expressionNotes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          expression: { type: 'STRING' },
          segments: SEGMENT_ARRAY_SCHEMA,
          kind: {
            type: 'STRING',
            enum: ['idiom', 'concept', 'dialect', 'slang', 'accent'],
          },
          literalMeaning: { type: 'STRING', nullable: true },
          explanation: { type: 'STRING' },
          everydayEquivalent: { type: 'STRING', nullable: true },
        },
        required: ['expression', 'segments', 'kind', 'explanation'],
      },
    },
    practiceTarget: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        segments: SEGMENT_ARRAY_SCHEMA,
        meaning: { type: 'STRING' },
        tip: { type: 'STRING', nullable: true },
      },
      required: ['text', 'segments', 'meaning'],
    },
    penpalFact: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        category: {
          type: 'STRING',
          nullable: true,
          enum: ['life', 'favorite', 'quirk', 'recent'],
        },
      },
      required: ['text'],
    },
    penpalMood: {
      type: 'STRING',
      nullable: true,
      enum: ['happy', 'surprised', 'talking', 'confused'],
    },
    letterTitle: { type: 'STRING', nullable: true },
  },
  required: [
    'heardText',
    'heardSegments',
    'mixedLanguageBridges',
    'penpalReplyText',
    'penpalReplySegments',
    'penpalReplyMeaning',
    'keyPhrases',
  ],
};

/**
 * Compact schema for `rubySystem === 'none'` packs (`fr`, `es`, `de`, `ko`, `en-*`) that omits
 * `segments` arrays on text fields (~60% fewer output tokens); `parseGeminiTurnResponse()`
 * computes word-level segments locally via `wordTokenSegments()`.
 */
export const COMPACT_TURN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heardText: { type: 'STRING' },
    heardMeaning: { type: 'STRING', nullable: true },
    recast: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        meaning: { type: 'STRING' },
        note: { type: 'STRING', nullable: true },
      },
      required: ['text', 'meaning'],
    },
    grammarTip: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        spokenSnippet: { type: 'STRING', nullable: true },
        naturalSnippet: { type: 'STRING', nullable: true },
        tip: { type: 'STRING' },
      },
      required: ['tip'],
    },
    mixedLanguageBridges: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          english: { type: 'STRING' },
          target: { type: 'STRING' },
        },
        required: ['english', 'target'],
      },
    },
    penpalReplyText: { type: 'STRING' },
    penpalReplyMeaning: { type: 'STRING' },
    keyPhrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          meaning: { type: 'STRING' },
        },
        required: ['text', 'meaning'],
      },
    },
    pronunciationCue: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        targetWord: { type: 'STRING' },
        soundLabel: { type: 'STRING' },
        whatWasHeard: { type: 'STRING' },
        mouthFeelCue: { type: 'STRING' },
      },
      required: ['targetWord', 'soundLabel', 'whatWasHeard', 'mouthFeelCue'],
    },
    fluency: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        tier: { type: 'INTEGER' },
        vibeLabel: { type: 'STRING' },
        upgradeSuggestion: {
          type: 'OBJECT',
          nullable: true,
          properties: {
            text: { type: 'STRING' },
            meaning: { type: 'STRING' },
            note: { type: 'STRING', nullable: true },
          },
          required: ['text', 'meaning'],
        },
      },
      required: ['tier', 'vibeLabel'],
    },
    expressionNotes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          expression: { type: 'STRING' },
          kind: {
            type: 'STRING',
            enum: ['idiom', 'concept', 'dialect', 'slang', 'accent'],
          },
          literalMeaning: { type: 'STRING', nullable: true },
          explanation: { type: 'STRING' },
          everydayEquivalent: { type: 'STRING', nullable: true },
        },
        required: ['expression', 'kind', 'explanation'],
      },
    },
    practiceTarget: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        meaning: { type: 'STRING' },
        tip: { type: 'STRING', nullable: true },
      },
      required: ['text', 'meaning'],
    },
    penpalFact: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        category: {
          type: 'STRING',
          nullable: true,
          enum: ['life', 'favorite', 'quirk', 'recent'],
        },
      },
      required: ['text'],
    },
    penpalMood: {
      type: 'STRING',
      nullable: true,
      enum: ['happy', 'surprised', 'talking', 'confused'],
    },
    letterTitle: { type: 'STRING', nullable: true },
  },
  required: [
    'heardText',
    'mixedLanguageBridges',
    'penpalReplyText',
    'penpalReplyMeaning',
    'keyPhrases',
  ],
};

export const LOCAL_STARTER_FULL_SCHEMA = {
  type: 'OBJECT',
  properties: {
    text: { type: 'STRING' },
    segments: SEGMENT_ARRAY_SCHEMA,
    meaning: { type: 'STRING' },
    keyPhrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          segments: SEGMENT_ARRAY_SCHEMA,
          meaning: { type: 'STRING' },
        },
        required: ['text', 'segments', 'meaning'],
      },
    },
  },
  required: ['text', 'segments', 'meaning'],
};

export const LOCAL_STARTER_COMPACT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    text: { type: 'STRING' },
    meaning: { type: 'STRING' },
    keyPhrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          meaning: { type: 'STRING' },
        },
        required: ['text', 'meaning'],
      },
    },
  },
  required: ['text', 'meaning'],
};

export function getLocalStarterSchemaForLanguage(language: LanguageCode) {
  return supportsRubyReadings(language)
    ? LOCAL_STARTER_FULL_SCHEMA
    : LOCAL_STARTER_COMPACT_SCHEMA;
}

export type LocalStarterAngle =
  | 'subtle_weather'
  | 'region_roots'
  | 'hobbies_passions'
  | 'daily_rhythm'
  | 'hometown_compare'
  | 'city_spot'
  | 'local_buzz';

export const LOCAL_STARTER_ANGLES: readonly LocalStarterAngle[] = [
  'subtle_weather',
  'region_roots',
  'hobbies_passions',
  'daily_rhythm',
  'hometown_compare',
  'city_spot',
  'local_buzz',
] as const;

export function pickLocalStarterAngle(
  localContext: LocalContextSnapshot,
  excludeAngles: readonly LocalStarterAngle[] = [],
  randomFn: () => number = Math.random,
): LocalStarterAngle {
  const hasHeadlines =
    filterConversationFriendlyHeadlines(localContext.headlines ?? [], 1).length > 0;
  const available: LocalStarterAngle[] = hasHeadlines
    ? [...LOCAL_STARTER_ANGLES]
    : LOCAL_STARTER_ANGLES.filter((a) => a !== 'local_buzz');

  const excluded = new Set(excludeAngles);
  const fresh = available.filter((a) => !excluded.has(a));
  const pool =
    fresh.length > 0
      ? fresh
      : available.filter((a) => a !== excludeAngles[0]);
  const finalPool = pool.length > 0 ? pool : available;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * finalPool.length);
  return finalPool[idx] ?? 'hobbies_passions';
}

function getLocalStarterAngleDirective(
  angle: LocalStarterAngle,
  localContext: LocalContextSnapshot,
  penpalCity: string,
): string {
  const region =
    localContext.region?.trim() &&
    localContext.region.trim().toLowerCase() !== localContext.city.trim().toLowerCase()
      ? localContext.region.trim()
      : localContext.country?.trim() || 'their area';

  switch (angle) {
    case 'subtle_weather':
      return 'ANGLE FOR THIS OPENER — Subtle weather/day check (DO NOT reveal their exact city!): Ask casually how the weather is over by them today or whether it’s a go-outside or cozy-indoors kind of day. Do NOT name their city or recite the exact temperature/forecast.';
    case 'region_roots':
      return `ANGLE FOR THIS OPENER — Broader state/region & roots: Zoom out to their broader state/region (${region}) instead of their exact city. Ask something warm and broad like how long they’ve been living in ${region}, whether they grew up there or moved from somewhere else, or what they like most about living in that part of the country.`;
    case 'hobbies_passions':
      return 'ANGLE FOR THIS OPENER — Hobbies & personal interests (NO location mention!): Do NOT mention their city, state, or weather at all. Ask a lively, curious question about their hobbies, what they’ve been into lately (shows, music, cooking, sports, games, books, creative projects), or how they like to unwind on days off.';
    case 'daily_rhythm':
      return 'ANGLE FOR THIS OPENER — Casual daily check-in (DO NOT name their city!): Lightly match their current time of day (morning/afternoon/evening/late night) and ask how their day or week has been going, what they’re eating/drinking, or what they’re looking forward to — without revealing where they live.';
    case 'hometown_compare':
      return `ANGLE FOR THIS OPENER — Playful hometown / travel / season chat: Mention a tiny glimpse of life in your own city (${penpalCity}) or ask about their favorite season, dream trip, or weekend escape — treating their broader area (${region}) only as light background context.`;
    case 'city_spot':
      return `ANGLE FOR THIS OPENER — Local spot curiosity: Casually ask about a favorite neighborhood spot, café, park, or food gem around ${localContext.city} if you were visiting for an afternoon.`;
    case 'local_buzz':
      return `ANGLE FOR THIS OPENER — Upbeat local happening: Casually bring up ONE upbeat local topic/event from their local context like a friend who happened to see it online — keep it warm and conversational, NEVER like a news anchor.`;
  }
}

export function buildStarterGreetingPrompt(params: {
  language: LanguageCode;
  level: ProficiencyLevel;
  localContext?: LocalContextSnapshot | null;
  nativeLanguage?: NativeLanguageCode;
  excludeTexts?: readonly string[];
  starterPrompt?: SharedStarterPrompt;
  angle?: LocalStarterAngle;
  randomFn?: () => number;
}): string {
  const {
    language,
    level,
    localContext = null,
    nativeLanguage = 'en',
    excludeTexts = [],
    randomFn = Math.random,
  } = params;
  const pack = getLanguagePack(language);
  const explanationLangName = getNativeLanguagePromptName(nativeLanguage);
  const hasCity = Boolean(localContext?.city?.trim());
  const contextBlock = hasCity ? formatLocalContextForPrompt(localContext) : null;
  const levelReminder = getLevelTurnReminder(level, language, nativeLanguage);

  let promptDirective: string;
  if (params.starterPrompt) {
    promptDirective = `STARTER TOPIC IDEA: ${renderStarterPromptDirective(params.starterPrompt, {
      penpalCity: pack.profile.city,
      localContext,
    })}`;
  } else if (params.angle && hasCity && localContext) {
    promptDirective = getLocalStarterAngleDirective(
      params.angle,
      localContext,
      pack.profile.city,
    );
  } else {
    const picked = pickStarterPrompt(language, {
      localContext,
      randomFn,
    });
    promptDirective = `STARTER TOPIC IDEA: ${renderStarterPromptDirective(picked, {
      penpalCity: pack.profile.city,
      localContext,
    })}`;
  }

  const recentExcluded = excludeTexts
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .slice(0, 4);

  return [
    pack.personaPrompt,
    '',
    'TASK: Write ONE warm, natural conversation starter (1–2 short sentences) in your authentic dialect to kick off a brand-new chat with your friend.',
    ...(contextBlock
      ? [
          '',
          'OPTIONAL BACKGROUND HINT (use only if it fits the starter topic idea below — location is a hint, NOT the only thing you talk about):',
          contextBlock,
        ]
      : []),
    '',
    promptDirective,
    '',
    'RULES:',
    `- ${levelReminder}`,
    '- Follow the STARTER TOPIC IDEA above naturally in your authentic voice and dialect!',
    '- Ask ONE easy, inviting question that feels like a real friend texting or calling — warm, varied, and casual, NEVER like a weather report or news anchor.',
    '- Never mention GPS, tracking, or "your location data".',
    `- Write "meaning" as a natural translation in ${explanationLangName}.`,
    ...(recentExcluded.length > 0
      ? [
          `- Pick a FRESH angle — DO NOT repeat or paraphrase any of these recent starters:\n${recentExcluded.map((t) => `  • ${t}`).join('\n')}`,
        ]
      : []),
    ...(supportsRubyReadings(language)
      ? [pack.segmentationRules]
      : ['Return valid JSON matching the schema.']),
  ].join('\n');
}

export function buildLocalStarterPrompt(params: {
  language: LanguageCode;
  level: ProficiencyLevel;
  localContext: LocalContextSnapshot;
  nativeLanguage?: NativeLanguageCode;
  excludeTexts?: readonly string[];
  starterPrompt?: SharedStarterPrompt;
  angle?: LocalStarterAngle;
  randomFn?: () => number;
}): string {
  return buildStarterGreetingPrompt(params);
}

export function parseLocalStarterResponse(
  rawText: string,
  language: LanguageCode,
): Omit<TurnMessage, 'id' | 'createdAt'> | null {
  try {
    const cleaned = stripJsonFences(rawText);
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const text = typeof parsed.text === 'string' ? parsed.text.trim() : '';
    if (!text) return null;
    const segments = normalizeSegments(
      Array.isArray(parsed.segments) ? (parsed.segments as TextSegment[]) : undefined,
      text,
      language,
    );
    const meaning =
      typeof parsed.meaning === 'string' && parsed.meaning.trim().length > 0
        ? parsed.meaning.trim()
        : undefined;
    const rawKeyPhrases = Array.isArray(parsed.keyPhrases) ? parsed.keyPhrases : [];
    const keyPhrases: KeyPhrase[] = [];
    for (const kp of rawKeyPhrases) {
      if (!kp || typeof kp !== 'object') continue;
      const obj = kp as Record<string, unknown>;
      const kpText = typeof obj.text === 'string' ? obj.text.trim() : '';
      const kpMeaning = typeof obj.meaning === 'string' ? obj.meaning.trim() : '';
      if (!kpText || !kpMeaning) continue;
      keyPhrases.push({
        text: kpText,
        segments: normalizeSegments(
          Array.isArray(obj.segments) ? (obj.segments as TextSegment[]) : undefined,
          kpText,
          language,
        ),
        meaning: kpMeaning,
      });
      if (keyPhrases.length >= 2) break;
    }

    return {
      role: 'penpal',
      text,
      segments,
      ...(meaning ? { meaning } : {}),
      ...(keyPhrases.length > 0 ? { keyPhrases } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Returns the optimal Gemini JSON schema for `language`:
 * - Ruby CJK packs (`ja`, `zh-*`, `yue`) use the full schema with ruby `segments`.
 * - Non-ruby packs (`fr`, `es`, `de`, `ko`, `en-*`) use the compact schema omitting `segments`
 *   (~60% fewer output tokens), relying on local `wordTokenSegments()` during parsing.
 */
export function getTurnResponseSchemaForLanguage(language: LanguageCode) {
  return supportsRubyReadings(language)
    ? GEMINI_TURN_RESPONSE_SCHEMA
    : COMPACT_TURN_RESPONSE_SCHEMA;
}

function normalizeTextForDedupe(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[\s.,!?;:¿¡()«»「」『』、。！？…—–-]+/g, ' ')
    .trim();
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function parseGrammarTip(raw: unknown): GrammarTip | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  const tip = typeof candidate.tip === 'string' ? candidate.tip.trim() : '';
  if (!tip) {
    return undefined;
  }
  const spokenSnippet =
    typeof candidate.spokenSnippet === 'string' && candidate.spokenSnippet.trim().length > 0
      ? candidate.spokenSnippet.trim()
      : undefined;
  const naturalSnippet =
    typeof candidate.naturalSnippet === 'string' && candidate.naturalSnippet.trim().length > 0
      ? candidate.naturalSnippet.trim()
      : undefined;

  // Omit redundant snippet pair if both are identical
  const showPair =
    spokenSnippet && naturalSnippet && spokenSnippet.toLowerCase() === naturalSnippet.toLowerCase()
      ? false
      : true;

  return {
    ...(showPair && spokenSnippet ? { spokenSnippet } : {}),
    ...(showPair && naturalSnippet ? { naturalSnippet } : {}),
    tip,
  };
}

export function parseSoundSpotlight(raw: unknown): SoundSpotlight | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  const targetWord =
    typeof candidate.targetWord === 'string' ? candidate.targetWord.trim() : '';
  const soundLabel =
    typeof candidate.soundLabel === 'string' ? candidate.soundLabel.trim() : '';
  const whatWasHeard =
    typeof candidate.whatWasHeard === 'string' ? candidate.whatWasHeard.trim() : '';
  const mouthFeelCue =
    typeof candidate.mouthFeelCue === 'string' ? candidate.mouthFeelCue.trim() : '';

  if (!targetWord || !soundLabel || !whatWasHeard || !mouthFeelCue) {
    return undefined;
  }

  return {
    targetWord,
    soundLabel,
    whatWasHeard,
    mouthFeelCue,
  };
}

function parseFluencyTier(rawTier: unknown): FluencyTier | undefined {
  const numeric =
    typeof rawTier === 'number'
      ? rawTier
      : typeof rawTier === 'string' && rawTier.trim().length > 0
        ? Number(rawTier.trim())
        : Number.NaN;
  if (!Number.isFinite(numeric)) {
    return undefined;
  }
  const rounded = Math.round(numeric);
  if (rounded < 1 || rounded > 4) {
    return undefined;
  }
  return rounded as FluencyTier;
}

export function parseFluencyAssessment(
  raw: unknown,
  language: LanguageCode,
  heardText?: string,
): FluencyAssessment | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  const tier = parseFluencyTier(candidate.tier);
  const vibeLabel =
    typeof candidate.vibeLabel === 'string' ? candidate.vibeLabel.trim() : '';

  if (!tier || !vibeLabel) {
    return undefined;
  }

  let upgradeSuggestion: FluencyAssessment['upgradeSuggestion'];
  if (
    candidate.upgradeSuggestion &&
    typeof candidate.upgradeSuggestion === 'object' &&
    !Array.isArray(candidate.upgradeSuggestion)
  ) {
    const rawUpgrade = candidate.upgradeSuggestion as Record<string, unknown>;
    const text = typeof rawUpgrade.text === 'string' ? rawUpgrade.text.trim() : '';
    const meaning = typeof rawUpgrade.meaning === 'string' ? rawUpgrade.meaning.trim() : '';
    if (text && text !== heardText) {
      const note =
        typeof rawUpgrade.note === 'string' && rawUpgrade.note.trim().length > 0
          ? rawUpgrade.note.trim()
          : undefined;
      upgradeSuggestion = {
        text,
        segments: normalizeSegments(rawUpgrade.segments, text, language),
        meaning,
        ...(note ? { note } : {}),
      };
    }
  }

  return {
    tier,
    vibeLabel,
    ...(upgradeSuggestion ? { upgradeSuggestion } : {}),
  };
}

export function parseExpressionNotes(
  raw: unknown,
  language: LanguageCode,
): ExpressionNote[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }

  const notes: ExpressionNote[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    const expression =
      typeof candidate.expression === 'string' ? candidate.expression.trim() : '';
    const explanation =
      typeof candidate.explanation === 'string' ? candidate.explanation.trim() : '';
    if (!expression || !explanation) {
      continue;
    }

    const key = expression.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    const rawKind =
      typeof candidate.kind === 'string' ? candidate.kind.trim().toLowerCase() : '';
    const kind: ExpressionKind = VALID_EXPRESSION_KINDS.has(rawKind as ExpressionKind)
      ? (rawKind as ExpressionKind)
      : 'concept';

    const literalMeaning =
      typeof candidate.literalMeaning === 'string' && candidate.literalMeaning.trim().length > 0
        ? candidate.literalMeaning.trim()
        : undefined;
    const everydayEquivalent =
      typeof candidate.everydayEquivalent === 'string' &&
      candidate.everydayEquivalent.trim().length > 0
        ? candidate.everydayEquivalent.trim()
        : undefined;

    notes.push({
      expression,
      segments: normalizeSegments(candidate.segments, expression, language),
      kind,
      ...(literalMeaning ? { literalMeaning } : {}),
      explanation,
      ...(everydayEquivalent ? { everydayEquivalent } : {}),
    });

    if (notes.length >= 3) {
      break;
    }
  }

  return notes.length > 0 ? notes : undefined;
}

const CJK_SCRIPT_CHAR_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\u{20000}-\u{2a6df}]/u;
const MULTI_SENTENCE_BREAK_REGEX =
  /(?<!\b(?:Mr|Mrs|Ms|Dr|St))[.!?。！？]+\s*[\p{L}\p{N}「『“"'‘《〈]/u;
const MULTI_CLAUSE_PUNCT_REGEX = /[,，、;；:：—–-]\s*\S/;
const META_TUTORING_WRAPPER_REGEX =
  /(?:\brepeat\s+after\b|\bhow\s+(?:you|we|to)\s+say\b|\btry\s+saying\b|\b(?:we['’]d|we\s+would|you['’]d|you\s+would|here\s+we)\s+say\b|\bwant\s+to\s+try\b|\bgive\s+it\s+a\s+try\b|跟着我|跟著我|跟住我|试着说|試著說|試下講|跟我[念唸读讀]|这么说|這麼說|咁樣講|[怎点點][么麼樣][说說讲講]|言ってみて|繰り返して|発音してみて|声に出して|って言う|と言います|\brépèt(?:e|er)\s+après\b|\bessaie\s+de\s+dire\b|\brepite\s+después\b|\bintenta\s+decir\b|\bsprich\s+mir\s+nach\b|\bprobier\s+mal\b|따라\s*해|말해\s*봐|말해\s*보세요)/i;

function isMultiSentenceText(text: string): boolean {
  if (MULTI_SENTENCE_BREAK_REGEX.test(text)) {
    return true;
  }
  const terminalRuns = text.match(/[.!?。！？]+/g);
  return (terminalRuns?.length ?? 0) >= 2;
}

function isLongWrapperCandidate(text: string): boolean {
  return CJK_SCRIPT_CHAR_REGEX.test(text) ? text.length > 20 : text.length > 45;
}

export function parsePracticeTarget(
  raw: unknown,
  language: LanguageCode,
  penpalReplyText: string,
): PracticeTarget | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
  if (!text) {
    return undefined;
  }

  const normalizedTarget = normalizeTextForDedupe(text);
  const normalizedReply = normalizeTextForDedupe(penpalReplyText);
  if (!normalizedTarget) {
    return undefined;
  }

  // Wrapper-sentence safety guard: never force the learner to repeat a long multi-clause
  // or meta-tutoring wrapper sentence instead of the focused target phrase.
  const targetHasMultiSentence = isMultiSentenceText(text);
  const targetHasMetaCue = META_TUTORING_WRAPPER_REGEX.test(text);
  const targetIsLong = isLongWrapperCandidate(text);

  if (normalizedTarget === normalizedReply) {
    const replyHasMultiSentence = isMultiSentenceText(penpalReplyText);
    const replyHasMetaCue = META_TUTORING_WRAPPER_REGEX.test(penpalReplyText);
    const replyIsLong = isLongWrapperCandidate(penpalReplyText);
    const replyHasMultiClause = MULTI_CLAUSE_PUNCT_REGEX.test(penpalReplyText);
    const replyIsExcessivelyLong = CJK_SCRIPT_CHAR_REGEX.test(penpalReplyText)
      ? penpalReplyText.length > 26
      : penpalReplyText.length > 60;

    if (
      replyHasMultiSentence ||
      replyHasMetaCue ||
      (replyIsLong && replyHasMultiClause) ||
      replyIsExcessivelyLong
    ) {
      return undefined;
    }
  } else if (
    (targetIsLong && targetHasMetaCue) ||
    (targetHasMultiSentence && targetHasMetaCue)
  ) {
    return undefined;
  }

  const meaning = typeof candidate.meaning === 'string' ? candidate.meaning.trim() : '';
  const tip =
    typeof candidate.tip === 'string' && candidate.tip.trim().length > 0
      ? candidate.tip.trim()
      : undefined;
  const segments =
    Array.isArray(candidate.segments) && candidate.segments.length > 0
      ? normalizeSegments(candidate.segments, text, language)
      : supportsRubyReadings(language)
        ? fallbackSegmentText(text, language)
        : wordTokenSegments(text);

  return {
    text,
    segments,
    meaning,
    ...(tip ? { tip } : {}),
  };
}

export function parsePenpalFact(raw: unknown): ExtractedPenpalFact | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  const rawText = typeof candidate.text === 'string' ? candidate.text.trim().replace(/\s+/g, ' ') : '';
  const text = rawText.length > 140 ? rawText.slice(0, 140).trim() : rawText;
  if (!text) {
    return undefined;
  }
  const rawCategory =
    typeof candidate.category === 'string' ? candidate.category.trim().toLowerCase() : '';
  const category: PenpalFactCategory | undefined = VALID_PENPAL_FACT_CATEGORIES.has(
    rawCategory as PenpalFactCategory,
  )
    ? (rawCategory as PenpalFactCategory)
    : undefined;

  return {
    text,
    ...(category ? { category } : {}),
  };
}

export class GeminiMalformedResponseError extends Error {
  constructor(
    message = 'Couldn’t quite catch that — please try speaking again.',
  ) {
    super(message);
    this.name = 'GeminiMalformedResponseError';
  }
}

export function parseGeminiTurnResponse(
  rawText: string,
  language: LanguageCode,
): GeminiTurnResponse {
  const jsonText = stripJsonFences(rawText);
  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(jsonText);
  } catch {
    throw new GeminiMalformedResponseError();
  }
  if (!parsedUnknown || typeof parsedUnknown !== 'object' || Array.isArray(parsedUnknown)) {
    throw new GeminiMalformedResponseError();
  }
  const parsed = parsedUnknown as Record<string, unknown>;

  const heardText =
    typeof parsed.heardText === 'string' && parsed.heardText.trim().length > 0
      ? parsed.heardText.trim()
      : '';
  const penpalReplyText =
    typeof parsed.penpalReplyText === 'string' && parsed.penpalReplyText.trim().length > 0
      ? parsed.penpalReplyText.trim()
      : '';

  if (!penpalReplyText) {
    throw new Error('Gemini returned an empty penpal reply.');
  }

  let recast: GentleRecast | undefined;
  if (parsed.recast && typeof parsed.recast === 'object') {
    const rawRecast = parsed.recast as Record<string, unknown>;
    const recastText = typeof rawRecast.text === 'string' ? rawRecast.text.trim() : '';
    if (recastText && recastText !== heardText) {
      recast = {
        text: recastText,
        segments: normalizeSegments(rawRecast.segments, recastText, language),
        meaning: typeof rawRecast.meaning === 'string' ? rawRecast.meaning.trim() : '',
        note:
          typeof rawRecast.note === 'string' && rawRecast.note.trim().length > 0
            ? rawRecast.note.trim()
            : undefined,
      };
    }
  }

  const mixedLanguageBridges: LanguageBridge[] = Array.isArray(parsed.mixedLanguageBridges)
    ? parsed.mixedLanguageBridges
        .map((item): LanguageBridge | null => {
          if (!item || typeof item !== 'object') return null;
          const b = item as Record<string, unknown>;
          const english = typeof b.english === 'string' ? b.english.trim() : '';
          const target = typeof b.target === 'string' ? b.target.trim() : '';
          if (!english || !target) return null;
          return {
            english,
            target,
            segments: normalizeSegments(b.segments, target, language),
          };
        })
        .filter((item): item is LanguageBridge => item !== null)
    : [];

  const keyPhrases: KeyPhrase[] = Array.isArray(parsed.keyPhrases)
    ? parsed.keyPhrases
        .map((item): KeyPhrase | null => {
          if (!item || typeof item !== 'object') return null;
          const p = item as Record<string, unknown>;
          const text = typeof p.text === 'string' ? p.text.trim() : '';
          const meaning = typeof p.meaning === 'string' ? p.meaning.trim() : '';
          if (!text || !meaning) return null;
          return {
            text,
            segments: normalizeSegments(p.segments, text, language),
            meaning,
          };
        })
        .filter((item): item is KeyPhrase => item !== null)
        .slice(0, 3)
    : [];

  const grammarTip = parseGrammarTip(parsed.grammarTip);
  const pronunciationCue = parseSoundSpotlight(parsed.pronunciationCue);
  let fluency = parseFluencyAssessment(parsed.fluency, language, heardText);
  if (
    recast &&
    fluency?.upgradeSuggestion &&
    normalizeTextForDedupe(fluency.upgradeSuggestion.text) ===
      normalizeTextForDedupe(recast.text)
  ) {
    fluency = {
      tier: fluency.tier,
      vibeLabel: fluency.vibeLabel,
    };
  }
  const expressionNotes = parseExpressionNotes(parsed.expressionNotes, language);
  const practiceTarget = parsePracticeTarget(parsed.practiceTarget, language, penpalReplyText);
  const penpalFact = parsePenpalFact(parsed.penpalFact);
  const rawMood =
    typeof parsed.penpalMood === 'string' ? parsed.penpalMood.trim().toLowerCase() : '';
  const penpalMood: PenpalExpression | undefined = VALID_PENPAL_MOODS.has(
    rawMood as PenpalExpression,
  )
    ? (rawMood as PenpalExpression)
    : undefined;

  return {
    heardText: heardText || '...',
    heardSegments: normalizeSegments(parsed.heardSegments, heardText || '...', language),
    heardMeaning:
      typeof parsed.heardMeaning === 'string' && parsed.heardMeaning.trim().length > 0
        ? parsed.heardMeaning.trim()
        : undefined,
    recast,
    ...(grammarTip ? { grammarTip } : {}),
    mixedLanguageBridges,
    penpalReplyText,
    penpalReplySegments: normalizeSegments(parsed.penpalReplySegments, penpalReplyText, language),
    penpalReplyMeaning:
      typeof parsed.penpalReplyMeaning === 'string' ? parsed.penpalReplyMeaning.trim() : '',
    keyPhrases,
    pronunciationCue,
    fluency,
    expressionNotes,
    ...(practiceTarget ? { practiceTarget } : {}),
    ...(penpalFact ? { penpalFact } : {}),
    ...(penpalMood ? { penpalMood } : {}),
    letterTitle:
      typeof parsed.letterTitle === 'string' && parsed.letterTitle.trim().length > 0
        ? parsed.letterTitle.trim()
        : undefined,
  };
}
