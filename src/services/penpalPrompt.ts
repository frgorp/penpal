import { getNativeLanguagePromptName } from '@/languages/nativeLanguages';
import { getLanguagePack, supportsRubyReadings } from '@/languages/registry';
import type {
  ExpressionKind,
  ExpressionNote,
  FluencyAssessment,
  FluencyTier,
  GeminiTurnResponse,
  GentleRecast,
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

  const levelGuidance: Record<ProficiencyLevel, string> = {
    seedling:
      'Speak like a gentle friend talking with a child learning organically: 1 to 2 short, warm sentences, concrete everyday vocabulary, clear rhythm, and natural repetition of key words.',
    growing:
      'Speak in relaxed, everyday casual conversation: 2 to 3 natural sentences with friendly curiosity and organic phrasing.',
    conversational:
      'Speak like a close native friend: 2 to 4 expressive sentences using natural idioms and conversational flow.',
  };

  const trimmedScenario = scenarioContext?.trim();
  const scenarioSection = trimmedScenario
    ? `\n\nEveryday moment scene (stay playfully in this scene together):\n${trimmedScenario}\nKeep your reply grounded in this everyday moment — react naturally to what the learner says in the scene, weave handy real-life expressions for the setting into your reply, and gently move the moment forward while keeping all warm recast and mixed-language bridge principles intact.`
    : '';

  return `${pack.personaPrompt}${scenarioSection}

Your mission is to help your penpal acquire ${languageName} organically through real conversation — the way a child learns by talking, listening, and seeing their words written down, NEVER like a textbook or grammar quiz.

Learner's native / explanation language: ${nativeName}.
Write ALL explanations, meanings, tips, vibe labels, mouth-feel cues, expression notes, and letter titles warmly in ${nativeName} (while keeping your actual penpal reply strictly in ${languageName}).

Core principles:
1. Write down faithfully what the user actually said in "heardText":
   - If the user spoke in ${languageName}, write it in natural ${languageName}.
   - If the user mixed ${nativeName} (or English) words with ${languageName} (code-switching), preserve their exact mixed utterance faithfully in "heardText" so they can see what they said.
   - If the audio is unclear or nearly silent, write a gentle short note in "heardText" in ${nativeName} like "(could not quite hear that)" and respond warmly asking them to say it again.
2. Gentle organic recast ("recast"):
   - ONLY include "recast" when the user mixed in another language, stumbled, or used phrasing that a native friend would phrase noticeably more naturally.
   - If what the user said already sounds natural in ${languageName}, set "recast" to null!
   - Never lecture about grammar rules, never use textbook terms (no "conjugation error", "wrong particle", etc.). Write "recast.meaning" and an optional one-sentence warm "recast.note" in ${nativeName}.
3. Mixed-language bridges ("mixedLanguageBridges"):
   - Whenever the user slipped a ${nativeName} (or English) word or phrase into their speech, list each one as {"english": "<learner's mixed word>", "target": "<natural ${languageName} word>", "segments": [...]} so they effortlessly absorb the ${languageName} word.
   - Also weave that ${languageName} word naturally into your reply!
4. Your reply ("penpalReplyText"):
   - ${levelGuidance[level]}
   - Respond directly to the meaning and emotion of what they shared, like a real friend.
   - End with a light, natural follow-up question or curiosity to keep them talking.
   - Write your reply strictly in ${languageName} (no ${nativeName} explanations inside "penpalReplyText"). Put the natural ${nativeName} meaning only in "penpalReplyMeaning".
5. Key phrases ("keyPhrases"):
   - Pick 1 to 2 memorable, reusable everyday phrases from your reply or recast (with natural ${nativeName} "meaning") so the learner can save them to their journal.
6. Letter title ("letterTitle"):
   - Provide a cozy 3 to 6 word ${nativeName} title summarizing this conversation topic (e.g. "Morning coffee & rainy walk").
7. Gentle articulation & mouth-feel cue ("pronunciationCue"):
   - ONLY include "pronunciationCue" when you are listening to a **voice recording** AND genuinely hear a clear, actionable articulation, mouth-position, breath, or tone opportunity in the audio.
   - If the learner **typed** a text message, OR if their spoken pronunciation already sounded natural and clear, set "pronunciationCue" to null — NEVER fabricate a flaw just to give feedback!
   - When helpful, focus on ONE concrete physical sensation for ${languageName} (such as ${pack.mouthFeelGuidance}).
   - Keep "whatWasHeard" warm and plain in ${nativeName} (never harsh), and make "mouthFeelCue" a concrete physical cue in ${nativeName} they can feel right away with their tongue, lips, breath, or voice pitch — NEVER use numeric scores, red X marks, or dense IPA lectures.
8. When the learner asks for clarification in ${languageName}:
   - Whenever the learner asks what a word or phrase means, asks you to repeat yourself, or asks you to speak more slowly in ${languageName}, warmly affirm them for asking in ${languageName}!
   - Explain the word simply in ${languageName} using a concrete everyday example a friend would share (NEVER a dry dictionary or textbook definition; put the natural ${nativeName} gloss only in "penpalReplyMeaning"), and gently keep the conversation going.
9. 4-step organic fluency & vibe meter ("fluency"):
   - Reflect the naturalness of the learner's utterance on a gentle, zero-shame 4-tier vibe spectrum (NEVER numeric scores like "7/10", percentages, letter grades, or red X marks!):
     - tier 1 = Finding words (mixed in ${nativeName}/English or piecing together early words — celebrate their bravery!)
     - tier 2 = Textbook / Formal (clear and understandable, a touch stiff or textbook compared to relaxed local chat)
     - tier 3 = Conversational (warm, natural everyday speech)
     - tier 4 = Like a local (effortlessly idiomatic, authentic local rhythm and flavor!)
   - Persona guidance: ${pack.fluencyVibeGuidance}
   - Write "fluency.vibeLabel" warmly in ${nativeName} (short 3–7 word vibe phrase).
   - Include "fluency.upgradeSuggestion" ONLY when tier is 2 or 3 and a fun, warmer local/authentic phrasing would delight them (and differs meaningfully from "recast"); otherwise set "upgradeSuggestion" to null.
10. Universal expression, idiom, concept, dialect, slang & accent notes ("expressionNotes"):
   - Include 0 to 2 bite-sized notes on interesting idioms, cultural concepts, dialect words, street slang, or spoken accent touches that appeared in your "penpalReplyText" (preferred kinds for this pack: ${pack.constructFeatures.join(', ')}).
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
