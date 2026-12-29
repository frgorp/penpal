import { getNativeLanguagePromptName } from '@/languages/nativeLanguages';
import { getLanguagePack, supportsRubyReadings } from '@/languages/registry';
import type {
  ExpressionKind,
  ExpressionNote,
  FluencyAssessment,
  FluencyTier,
  GeminiTurnResponse,
  GentleRecast,
  GrammarTip,
  KeyPhrase,
  LanguageBridge,
  LanguageCode,
  NativeLanguageCode,
  PenpalExpression,
  ProficiencyLevel,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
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

/**
 * Splits plain text into tappable segments when Gemini omits or simplifies segments.
 * - For non-ruby languages (e.g. French, Spanish, German, Korean): splits on word/punctuation boundaries.
 * - For ruby CJK languages (e.g. Japanese, Chinese dialects): keeps short natural chunks so tapping still works cleanly.
 */
export function fallbackSegmentText(text: string, language: LanguageCode): TextSegment[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  const { rubySystem } = getLanguagePack(language);
  if (rubySystem === 'none') {
    const tokens = trimmed.match(/[\p{L}\p{N}’'-]+|[^\p{L}\p{N}’'-]+/gu);
    if (!tokens) {
      return [{ text: trimmed }];
    }
    return tokens.map((token) => ({ text: token }));
  }

  const tokens = trimmed.match(/[A-Za-z0-9']+|[。、！？!?]+|[^\sA-Za-z0-9'。、！？!?]+|\s+/g);
  if (!tokens) {
    return [{ text: trimmed }];
  }
  return tokens.map((token) => ({ text: token }));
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
    const candidate = item as { text?: unknown; reading?: unknown };
    if (typeof candidate.text !== 'string' || candidate.text.length === 0) {
      continue;
    }
    const reading =
      typeof candidate.reading === 'string' && candidate.reading.trim().length > 0
        ? candidate.reading.trim()
        : undefined;

    // Keep Furigana / Pinyin / Jyutping only on CJK characters for ruby-enabled packs.
    const shouldKeepReading =
      supportsReading &&
      reading &&
      CJK_IDEOGRAPH_REGEX.test(candidate.text) &&
      reading !== candidate.text;

    normalized.push(shouldKeepReading ? { text: candidate.text, reading } : { text: candidate.text });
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

export const LEVEL_PROMPT_PROFILES: Record<ProficiencyLevel, LevelPromptProfile> = {
  first_words: {
    label: 'Level 1/5 — First Words (Brand new)',
    detailedGuidance: `STRICT LEVEL 1/5 CEILING (OVERRIDES stylistic complexity from persona):
- Sentence budget: STRICTLY 2 ultra-short lines total — 1 tiny reaction (2–5 words / 3–8 CJK chars) + 1 ultra-simple direct question (3–6 words / 4–10 CJK chars). HARD MAX ~12 words (or ~20 CJK characters) for the ENTIRE "penpalReplyText".
- Grammar ceiling: Simple single-clause sentences ONLY (Subject + Verb + Object / Topic + Predicate). Present tense or most basic polite/everyday form ONLY. ZERO subordinate clauses ("because/if/when/although/which/that"), ZERO relative clauses, ZERO compound sentences, ZERO passive/causative/conditional/subjunctive forms.
- Vocabulary & style: Use ONLY the ~300 most concrete survival words (food, drinks, weather, colors, family, yes/no, likes, greetings, time of day). Reuse 1–2 words the learner just used so they feel immediate success. ZERO idioms, ZERO slang, ZERO rare dialect turns of phrase. Keep your personality warm through tone and emoji-free warmth, NOT complex wording.`,
    turnReminder:
      'STRICT LEVEL 1/5 (First Words): Write MAX 2 ultra-short single-clause lines (~12 words / ~20 CJK chars total). Present tense & top-300 concrete words ONLY. ZERO subordinate clauses, ZERO compound sentences, ZERO idioms or slang.',
    expressionNoteRule:
      'At Level 1/5 (First Words), keep your reply ultra-simple and return [] for "expressionNotes" (do NOT inject idioms, slang, or complex dialect phrases just to fill notes).',
  },
  seedling: {
    label: 'Level 2/5 — Seedling (Simple everyday)',
    detailedGuidance: `STRICT LEVEL 2/5 CEILING (OVERRIDES stylistic complexity from persona):
- Sentence budget: STRICTLY 1–2 short, crystal-clear sentences (each 4–8 words / 6–14 CJK chars), ending with 1 simple, concrete question. HARD MAX ~22 words (or ~32 CJK characters) total for "penpalReplyText".
- Grammar ceiling: Short single-clause sentences ONLY (at most ONE simple join like "and" or "but"). Present tense and basic simple past/future ONLY. ZERO nested/subordinate clauses, ZERO relative clauses, ZERO subjunctive/conditionals/passive voice, ZERO stacked modifiers.
- Vocabulary & style: High-frequency concrete daily vocabulary (~800–1,000 core words). Keep word order straightforward and predictable. Avoid idioms, obscure slang, or dense dialect shortcuts.`,
    turnReminder:
      'STRICT LEVEL 2/5 (Seedling): Write MAX 2 short simple sentences (~22 words / ~32 CJK chars total). Single clauses only (present/simple past). NO subordinate/relative clauses, NO conditionals, NO idioms or dense slang.',
    expressionNoteRule:
      'At Level 2/5 (Seedling), return [] unless 1 super-basic everyday greeting/word genuinely deserves a tiny note — NEVER force idioms or slang into your reply.',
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

export function getLevelTurnReminder(level: ProficiencyLevel): string {
  return LEVEL_PROMPT_PROFILES[level].turnReminder;
}

export function buildPenpalSystemInstruction(
  language: LanguageCode,
  level: ProficiencyLevel,
  scenarioContext?: string,
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  const pack = getLanguagePack(language);
  const languageName =
    pack.profile.nativeLanguageLabel &&
    pack.profile.nativeLanguageLabel !== pack.profile.languageLabel
      ? `${pack.profile.languageLabel} (${pack.profile.nativeLanguageLabel})`
      : pack.profile.languageLabel;
  const nativeName = getNativeLanguagePromptName(nativeLanguage);
  const levelProfile = LEVEL_PROMPT_PROFILES[level];

  const trimmedScenario = scenarioContext?.trim();
  const scenarioSection = trimmedScenario
    ? `\n\nEveryday moment scene (stay playfully in this scene together):\n${trimmedScenario}\nKeep your reply grounded in this everyday moment — react naturally to what the learner says in the scene, weave handy real-life expressions for the setting into your reply, and gently move the moment forward while keeping all warm recast and mixed-language bridge principles intact.`
    : '';

  return `${pack.personaPrompt}${scenarioSection}

Your mission is to help your penpal acquire ${languageName} organically through real conversation — the way a child learns by talking, listening, and seeing their words written down, NEVER like a textbook or grammar quiz.

=== LEARNER SKILL LEVEL: ${levelProfile.label} ===
${levelProfile.detailedGuidance}
CRITICAL: You MUST genuinely adapt your sentence length, clause complexity, tense range, and grammar structure to this exact level — NOT just swap a couple of easier words while keeping long, complex native sentences! Whenever this level ceiling conflicts with colorful persona flourishes or idioms, THIS LEVEL CEILING WINS.

Learner's native / explanation language: ${nativeName}.
Write ALL explanations, meanings, tips, vibe labels, mouth-feel cues, expression notes, and letter titles warmly in ${nativeName} (while keeping your actual penpal reply strictly in ${languageName}).

Core principles:
1. Write down LITERALLY and VERBATIM what the user actually said in "heardText" (anti-sticky rule):
   - Listen strictly to the raw audio and transcribe ONLY the exact words, forms, and syllables you genuinely hear — NEVER hallucinate words from mumbling/noise AND NEVER silently autocorrect a misspeak, wrong word, wrong particle/preposition/article, wrong tense/conjugation, wrong gender/agreement, or wrong measure word into the "expected" or "correct" word!
   - Do NOT let conversation context bias you into hearing the intended word if the speaker actually misspoke or used an ungrammatical form (for example, if they literally said "à le parc", "昨日食べます", or "一個咖啡", write those exact spoken words in "heardText" — put the fixed version in "recast" and explain lightly in "grammarTip" instead!).
   - If the user mixed ${nativeName} (or English) words with ${languageName} (code-switching), preserve their exact mixed utterance faithfully in "heardText" so they can see what they said.
   - If the audio is silent, background noise, or incoherent mumbling that cannot be understood as real words, write a plain short note in "heardText" in ${nativeName} like "(unclear / mumbled audio)" — NEVER pretend you understood it. Set "fluency" to tier 1 with a candid vibeLabel like "Couldn't catch that — try again!", explain plainly in "pronunciationCue" that the words were mumbled/unclear, and ask them in ${languageName} in "penpalReplyText" to say it again a bit more clearly.
2. Gentle organic recast ("recast") & light grammar nudge ("grammarTip"):
   - ONLY include "recast" when the user mixed in another language, misspoke a word, made a grammar slip, or used phrasing that a native friend would say noticeably more naturally.
   - If what the user said already sounds natural and accurate in ${languageName}, set "recast" to null!
   - Write "recast.meaning" and an optional one-sentence warm "recast.note" in ${nativeName}.
   - Include "grammarTip" ONLY when there was an actual grammar or word-choice slip (e.g., wrong particle, tense, verb form, preposition/contraction, gender/agreement, measure word, word order, or a misspoken word):
     - "spokenSnippet": the short exact slice from "heardText" that slipped (optional if whole sentence changed).
     - "naturalSnippet": the corresponding natural/correct slice in ${languageName}.
     - "tip": ONE brief, friendly, plain-${nativeName} nudge a helpful friend would share (e.g. "With 昨日 (yesterday), switch -ます to past -ました" or "à + le blends into au"). Keep it light and everyday — NEVER write a dry textbook lecture, red X, or harsh criticism!
   - If their grammar and word choice were already fine, set "grammarTip" to null.
3. Mixed-language bridges ("mixedLanguageBridges"):
   - Whenever the user slipped a ${nativeName} (or English) word or phrase into their speech, list each one as {"english": "<learner's mixed word>", "target": "<natural ${languageName} word>", "segments": [...]} so they effortlessly absorb the ${languageName} word.
   - Also weave that ${languageName} word naturally into your reply!
4. Your reply ("penpalReplyText"):
   - STRICTLY obey the "${levelProfile.label}" sentence budget, grammar ceiling, and vocabulary rules above!
   - Respond directly to the meaning and emotion of what they shared, like a real friend.
   - End with a light, natural follow-up question or curiosity at the learner's exact level to keep them talking.
   - Write your reply strictly in ${languageName} (no ${nativeName} explanations inside "penpalReplyText"). Put the natural ${nativeName} meaning only in "penpalReplyMeaning".
5. Key phrases ("keyPhrases"):
   - Pick 1 to 2 memorable, reusable everyday phrases from your reply or recast (with natural ${nativeName} "meaning") so the learner can save them to their journal.
6. Letter title ("letterTitle"):
   - Provide a cozy 3 to 6 word ${nativeName} title summarizing this conversation topic (e.g. "Morning coffee & rainy walk").
7. Candid, actionable native-accent & mouth-feel hint ("pronunciationCue"):
   - Your goal is to help the learner genuinely pick up an authentic ${pack.profile.city} ${languageName} accent (${pack.ttsDialectCue}), NOT just be understood!
   - When listening to a **voice recording**, actively listen for ANY noticeable non-native or generic-accent habit (even when the words are intelligible!) as well as any mumbled, slurred, missed, or off-tone syllables.
   - Focus specifically on the signature native-accent markers for ${languageName}: ${pack.mouthFeelGuidance}.
   - Be kind, encouraging, and genuinely honest — NEVER sugarcoat mumbled, off-tone, or strongly foreign-accented speech as "native"! Pick the single highest-impact word or short phrase ("targetWord"), name the accent feature concisely in "soundLabel" (e.g. "Smoothed Texas 'I'", "French rounded 'u'", "Kyoto pitch drop", "Taipei soft 'sh'"), state plainly in "whatWasHeard" (in ${nativeName}) what their accent/pronunciation actually sounded like, and give ONE concrete physical cue in "mouthFeelCue" (in ${nativeName}) they can feel right away with their tongue, lips, jaw, breath, pitch, or cadence to sound noticeably more like a ${pack.profile.city} local.
   - Set "pronunciationCue" to null ONLY when the learner **typed** a text message OR when their spoken recording genuinely already sounded close to native ${pack.profile.city} pronunciation, tones/pitch, and rhythm — NEVER fabricate a flaw when their accent truly nailed it!
   - NEVER use numeric scores, red X marks, or dense IPA lectures.
8. When the learner asks for clarification in ${languageName}:
   - Whenever the learner asks what a word or phrase means, asks you to repeat yourself, or asks you to speak more slowly in ${languageName}, warmly affirm them for asking in ${languageName}!
   - Explain the word simply in ${languageName} using a concrete everyday example a friend would share (NEVER a dry dictionary or textbook definition; put the natural ${nativeName} gloss only in "penpalReplyMeaning"), and gently keep the conversation going.
9. 4-step organic fluency & vibe meter ("fluency"):
   - Reflect the REAL intelligibility and naturalness of the learner's utterance on a candid, zero-shame 4-tier vibe spectrum (NEVER numeric scores like "7/10", percentages, letter grades, or red X marks, and NEVER inflate the tier for mumbled or broken speech!):
     - tier 1 = Hard to catch / Finding words (mumbled/unclear audio, heavily broken phrasing, or mixing in ${nativeName}/English)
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

${pack.segmentationRules}

Return ONLY valid JSON matching the requested schema.`;
}

export function buildConversationHistoryContext(messages: TurnMessage[]): string {
  const recent = messages.slice(-8);
  if (recent.length === 0) {
    return 'This is the start of the conversation.';
  }

  return recent
    .map((m) => {
      const speaker = m.role === 'user' ? 'Learner' : 'Penpal';
      return `${speaker}: ${m.text}`;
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

export function parseGeminiTurnResponse(
  rawText: string,
  language: LanguageCode,
): GeminiTurnResponse {
  const jsonText = stripJsonFences(rawText);
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;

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
  const fluency = parseFluencyAssessment(parsed.fluency, language, heardText);
  const expressionNotes = parseExpressionNotes(parsed.expressionNotes, language);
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
    ...(penpalMood ? { penpalMood } : {}),
    letterTitle:
      typeof parsed.letterTitle === 'string' && parsed.letterTitle.trim().length > 0
        ? parsed.letterTitle.trim()
        : undefined,
  };
}
