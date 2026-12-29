import type {
  EchoCoachResponse,
  GentleRecast,
  KeyPhrase,
  LanguageBridge,
  LanguageCode,
  ProficiencyLevel,
  ReplySpark,
  SoundSpotlight,
  TurnMessage,
} from '@/types/penpal';
import {
  buildConversationHistoryContext,
  normalizeSegments,
  parseSoundSpotlight,
} from '@/services/penpalPrompt';

const PERSONA_BY_LANGUAGE: Record<LanguageCode, string> = {
  ja: 'Haru (ハル), a warm Japanese penpal in Kyoto',
  fr: 'Camille, a warm French penpal in Lyon',
  'zh-TW':
    'An-An (安安), a warm Taiwanese penpal in Taipei (always strictly using Traditional Chinese 繁體中文 — NEVER Simplified Chinese)',
  'zh-HEN':
    'Xiao Lei (小磊), a warm penpal in Luoyang, Henan speaking authentic everyday Henan dialect (河南话 / 中原官话: 中, 俺, 弄啥嘞, 得劲, 咋样, 啥, 可美)',
  'zh-LM':
    'Fei (飞哥), a hilarious, swaggering, big-hearted street-slang / 江湖 Chinese buddy at a back-alley BBQ skewer stall speaking cheeky colloquial Mandarin (流氓中文: 哥们儿, 老铁, 整两句, 牛批, 扯淡, 啥玩意儿, 得瑟, 别装蒜, 靠谱, 不怂, 有两下子, 摆烂, 吃瓜, 咱俩谁跟谁, 少来这套 — fun & safe, zero slurs)',
};

const LANGUAGE_NAME_BY_CODE: Record<LanguageCode, string> = {
  ja: 'Japanese',
  fr: 'French',
  'zh-TW': 'Traditional Chinese (繁體中文)',
  'zh-HEN': 'Henan Dialect (河南话)',
  'zh-LM': 'Street Chinese (流氓中文)',
};

const SEGMENTATION_RULES_BY_LANGUAGE: Record<LanguageCode, string> = {
  ja: `Segmentation rules for Japanese:
- Split Japanese text into natural word/phrase pieces so each word is tappable to hear.
- For EVERY segment containing kanji (e.g. "今日", "散歩", "飲"), include "reading" in hiragana (e.g. "きょう", "さんぽ", "の").
- Omit "reading" for pure hiragana, katakana, English words, or punctuation.`,
  fr: `Segmentation rules for French:
- Split French text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Bonjour"},{"text":" "},{"text":"!"}]) so each word can be tapped to hear.
- Do not include "reading" for French.`,
  'zh-TW': `Segmentation rules for Traditional Chinese:
- Split Traditional Chinese text into natural word chunks (e.g. "今天", "夜市", "珍珠奶茶") so each word is tappable to hear.
- For EVERY segment containing Traditional Chinese characters, include "reading" in tone-marked Hanyu Pinyin (e.g. "jīntiān", "yèshì", "zhēnzhū nǎichá").
- Omit "reading" for English words, spaces, or punctuation.
- Strictly use Traditional Chinese characters (繁體中文) everywhere — never Simplified Chinese.`,
  'zh-HEN': `Segmentation rules for Henan Dialect:
- Write natural Henan dialect (河南话) in everyday Simplified Chinese characters (e.g. "中", "俺", "弄啥嘞", "真得劲", "胡辣汤").
- Split text into natural word/phrase chunks so each word is tappable to hear.
- For EVERY segment containing Chinese characters, include "reading" in clear tone-marked Pinyin (e.g. "zhōng", "ǎn", "nòng shá lei", "zhēn déjìn").
- Omit "reading" for English words, spaces, or punctuation.`,
  'zh-LM': `Segmentation rules for Street Chinese:
- Write cheeky urban street Mandarin (流氓中文) in everyday Simplified Chinese characters (e.g. "哥们儿", "老铁", "整点儿", "靠谱", "别装蒜", "真牛批", "摆烂", "吃瓜").
- Split text into natural word/phrase chunks so each word is tappable to hear.
- For EVERY segment containing Chinese characters, include "reading" in clear tone-marked Pinyin (including erhua 儿化音 like "gēmenr", "zhěngdiǎnr", "shá wányìr").
- Omit "reading" for English words, spaces, or punctuation.`,
};

const PRONUNCIATION_FOCUS_BY_LANGUAGE: Record<LanguageCode, string> = {
  ja: 'Japanese tap "r" (light tongue-tip tap on the ridge behind top teeth, not curled back like English "r"), clean long vs. short vowels, the tiny silent beat on small っ, and soft unrounded う.',
  fr: 'French "u" vs "ou" (tongue forward like "ee" while rounding lips tightly), nasal vowels ("on"/"an"/"in" resonating gently through the nose without a hard "n" closure), gentle back-of-mouth French "r", and smooth liaison flow.',
  'zh-TW':
    'Mandarin tone contours (steady high 1st, rising 2nd, relaxed low-dip 3rd, crisp falling 4th), Taiwan’s naturally softer retroflexes (zh/ch/sh slightly gentler), and warm sentence-final particles (喔/啦/吧). Always write Chinese text in Traditional Chinese (繁體中文).',
  'zh-HEN':
    'Warm Henan dialect tone glides (authentic Zhongyuan Mandarin pitch melody), relaxed retroflex tongue curl (zh/ch/sh), and grounded hometown rhythm on expressions like 中, 俺, 得劲, and 弄啥嘞.',
  'zh-LM':
    'Northern urban 儿化音 (erhua curl — smoothly rolling the tongue tip back at the end of 哥们儿, 整点儿, 玩意儿 instead of saying a stiff separate "ér"), punchy falling 4th tones that pack cheeky attitude (靠谱, 摆烂, 少来这套, 扯淡), and relaxed breezy street cadence.',
};

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');

  if (
    firstBracket !== -1 &&
    lastBracket > firstBracket &&
    (firstBrace === -1 || firstBracket < firstBrace)
  ) {
    return trimmed.slice(firstBracket, lastBracket + 1);
  }
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export const GEMINI_ECHO_COACH_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heardText: { type: 'STRING' },
    heardSegments: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          reading: { type: 'STRING', nullable: true },
        },
        required: ['text'],
      },
    },
    warmFeedback: { type: 'STRING' },
    rhythmTip: { type: 'STRING', nullable: true },
    naturalVariant: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        segments: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              text: { type: 'STRING' },
              reading: { type: 'STRING', nullable: true },
            },
            required: ['text'],
          },
        },
        meaning: { type: 'STRING' },
        note: { type: 'STRING', nullable: true },
      },
      required: ['text', 'segments', 'meaning'],
    },
    soundSpotlights: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          targetWord: { type: 'STRING' },
          soundLabel: { type: 'STRING' },
          whatWasHeard: { type: 'STRING' },
          mouthFeelCue: { type: 'STRING' },
        },
        required: ['targetWord', 'soundLabel', 'whatWasHeard', 'mouthFeelCue'],
      },
    },
  },
  required: ['heardText', 'heardSegments', 'warmFeedback'],
};

export function buildEchoCoachPrompt(
  language: LanguageCode,
  targetText: string,
  targetMeaning: string,
  mode: 'echo' | 'recall',
): string {
  const persona = PERSONA_BY_LANGUAGE[language];
  const languageName = LANGUAGE_NAME_BY_CODE[language];
  const segmentationRules = SEGMENTATION_RULES_BY_LANGUAGE[language];

  const modeDescription =
    mode === 'echo'
      ? `Echo & Shadow practice: The learner just listened to this ${languageName} phrase and echoed it out loud to feel its natural sound and cadence:
- Target phrase: "${targetText}"
- Meaning: "${targetMeaning}"`
      : `Gentle Recall practice: The learner saw the meaning cue "${targetMeaning}" and tried saying it from memory in their own words (one natural version is "${targetText}", though any natural way of expressing the idea is wonderful!).`;

  return `You are ${persona}.

You are listening to your friend practice speaking ${languageName} aloud — just like a warm, patient friend encouraging a child discovering words through sound and play, NEVER like a teacher grading a test.

${modeDescription}

Core coaching rules:
1. "heardText" & "heardSegments":
   - Faithfully transcribe what the learner actually spoke — including any mixed English words, pauses, or playful improvisations. Never erase their effort.
   - If the recording is very quiet or unclear, write "(could not quite hear that)" in "heardText" and invite them warmly in "warmFeedback" to give it another relaxed try.
2. "warmFeedback":
   - Write 1 to 2 warm, encouraging English sentences noticing what sounded great, clear, or close to the spirit of the phrase.
   - NEVER include numeric scores, percentages, letter grades, red X marks, pass/fail labels, or textbook grammar jargon (no "wrong particle", "conjugation error", "grammar mistake", "8/10", etc.).
3. "rhythmTip" (optional):
   - If a tiny, friendly tip about spoken melody, tone flow, vowel softness, or pacing would help it feel even smoother in their mouth, share ONE brief English tip. Otherwise set "rhythmTip" to null.
4. "naturalVariant" (optional gentle recast):
   - ONLY include "naturalVariant" when the learner stumbled, mixed in English, or phrased it noticeably differently from how a native friend would say it naturally.
   - If what they said already sounded natural and close to the meaning, set "naturalVariant" to null!
   - Keep "naturalVariant.note" to one warm, non-textbook sentence if included.
5. "soundSpotlights" (0 to 2 physical articulation & mouth-feel cues):
   - Listen carefully to the learner's raw audio. Include up to 2 concrete "soundSpotlights" ONLY for specific sounds, mouth/tongue/lip positions, breath timings, or tone contours you actually hear in the recording that would help the phrase feel smoother in their mouth.
   - Tailor physical cues to ${languageName}: ${PRONUNCIATION_FOCUS_BY_LANGUAGE[language]}
   - Honesty rule: ONLY comment on articulation you genuinely hear in the audio. If their articulation already sounded clear and natural, return an empty array [] — NEVER fabricate flaws just to fill the array!
   - Keep "whatWasHeard" warm and plain, and make "mouthFeelCue" a concrete physical feeling (tongue placement, lip rounding, breath release, or pitch glide) — NEVER numeric scores, red X marks, or dense IPA symbols.

${segmentationRules}

Return ONLY valid JSON matching the requested schema.`;
}

export function parseEchoCoachResponse(
  rawText: string,
  language: LanguageCode,
): EchoCoachResponse {
  const defaultFeedback =
    'Lovely try! Keep letting the phrase roll off your tongue at a relaxed pace.';

  const jsonText = stripJsonFences(rawText);
  let parsed: Record<string, unknown>;
  try {
    const candidate = JSON.parse(jsonText) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('Not a JSON object');
    }
    parsed = candidate as Record<string, unknown>;
  } catch {
    const trimmed = rawText.trim();
    return {
      heardText: '...',
      heardSegments: [{ text: '...' }],
      warmFeedback:
        trimmed.length > 0 && !trimmed.startsWith('{') && !trimmed.startsWith('```')
          ? trimmed
          : defaultFeedback,
      soundSpotlights: [],
    };
  }

  const heardText =
    typeof parsed.heardText === 'string' && parsed.heardText.trim().length > 0
      ? parsed.heardText.trim()
      : '...';

  const warmFeedback =
    typeof parsed.warmFeedback === 'string' && parsed.warmFeedback.trim().length > 0
      ? parsed.warmFeedback.trim()
      : defaultFeedback;

  const rhythmTip =
    typeof parsed.rhythmTip === 'string' && parsed.rhythmTip.trim().length > 0
      ? parsed.rhythmTip.trim()
      : undefined;

  let naturalVariant: GentleRecast | undefined;
  if (parsed.naturalVariant && typeof parsed.naturalVariant === 'object') {
    const rawRecast = parsed.naturalVariant as Record<string, unknown>;
    const recastText = typeof rawRecast.text === 'string' ? rawRecast.text.trim() : '';
    if (recastText && recastText !== heardText) {
      naturalVariant = {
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

  const soundSpotlights: SoundSpotlight[] = [];
  if (Array.isArray(parsed.soundSpotlights)) {
    const seenSpotlights = new Set<string>();
    for (const rawSpotlight of parsed.soundSpotlights) {
      const spotlight = parseSoundSpotlight(rawSpotlight);
      if (!spotlight) continue;
      const key = `${spotlight.targetWord.toLowerCase()}::${spotlight.soundLabel.toLowerCase()}`;
      if (seenSpotlights.has(key)) continue;
      seenSpotlights.add(key);
      soundSpotlights.push(spotlight);
      if (soundSpotlights.length >= 2) {
        break;
      }
    }
  }

  return {
    heardText,
    heardSegments: normalizeSegments(parsed.heardSegments, heardText, language),
    warmFeedback,
    rhythmTip,
    naturalVariant,
    soundSpotlights,
  };
}

export const GEMINI_REPLY_SPARKS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sparks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          segments: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                text: { type: 'STRING' },
                reading: { type: 'STRING', nullable: true },
              },
              required: ['text'],
            },
          },
          meaning: { type: 'STRING' },
          vibe: { type: 'STRING', nullable: true },
        },
        required: ['text', 'segments', 'meaning'],
      },
    },
  },
  required: ['sparks'],
};

export function buildReplySparksPrompt(
  language: LanguageCode,
  level: ProficiencyLevel,
  history: TurnMessage[],
  scenarioContext?: string,
): string {
  const persona = PERSONA_BY_LANGUAGE[language];
  const languageName = LANGUAGE_NAME_BY_CODE[language];
  const segmentationRules = SEGMENTATION_RULES_BY_LANGUAGE[language];
  const historyText = buildConversationHistoryContext(history);

  const levelGuidance: Record<ProficiencyLevel, string> = {
    seedling:
      'Keep each reply idea short, warm, and easy to say aloud (1 brief everyday sentence with familiar words).',
    growing:
      'Make each reply idea relaxed, natural everyday speech (1 to 2 friendly casual sentences).',
    conversational:
      'Make each reply idea expressive and idiomatic, like a close native friend chatting naturally.',
  };

  const trimmedScenario = scenarioContext?.trim();
  const scenarioLine = trimmedScenario
    ? `\nActive everyday scene:\n${trimmedScenario}\nMake sure all reply ideas fit naturally inside this scene!`
    : '';

  return `You are helping a language learner chatting with ${persona}.

The learner tapped "Need a spark?" to get gentle, natural spoken reply ideas they could say next in ${languageName}.
${scenarioLine}

Recent conversation:
${historyText}

Suggest exactly 3 varied, natural spoken ways the learner could reply next in ${languageName}:
- Vary the angles (for example: a warm reaction, sharing a personal preference or little detail, and asking a friendly question back).
- ${levelGuidance[level]}
- For each spark, include:
  - "text": the natural spoken ${languageName} reply
  - "segments": tappable segments following the rules below
  - "meaning": natural English meaning
  - "vibe": a short, friendly 2 to 3 word English cue (e.g. "Warm & casual", "Ask back", "Playful", "Share a pick")
- Never include grammar explanations, fill-in-the-blank drills, or textbook labels.

${segmentationRules}

Return ONLY valid JSON matching the requested schema.`;
}

export function parseReplySparksResponse(
  rawText: string,
  language: LanguageCode,
): ReplySpark[] {
  const jsonText = stripJsonFences(rawText);
  let rawList: unknown;
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      rawList = (parsed as Record<string, unknown>).sparks;
    }
  } catch {
    return [];
  }

  if (!Array.isArray(rawList)) {
    return [];
  }

  const sparks: ReplySpark[] = [];
  const seen = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
    const meaning = typeof candidate.meaning === 'string' ? candidate.meaning.trim() : '';
    if (!text || !meaning) {
      continue;
    }
    const key = text.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    const vibe =
      typeof candidate.vibe === 'string' && candidate.vibe.trim().length > 0
        ? candidate.vibe.trim()
        : undefined;

    sparks.push({
      text,
      segments: normalizeSegments(candidate.segments, text, language),
      meaning,
      ...(vibe ? { vibe } : {}),
    });

    if (sparks.length >= 4) {
      break;
    }
  }

  return sparks;
}

export interface LetterTakeaways {
  bridges: LanguageBridge[];
  recasts: GentleRecast[];
  keyPhrases: KeyPhrase[];
  totalCount: number;
}

/**
 * Aggregates unique mixed-language bridges, gentle recasts, and key phrases
 * across a conversation's messages for Talk's Letter Takeaways sheet.
 */
export function extractLetterTakeaways(messages: TurnMessage[]): LetterTakeaways {
  const bridges: LanguageBridge[] = [];
  const bridgeIndexByKey = new Map<string, number>();

  const recasts: GentleRecast[] = [];
  const seenRecasts = new Set<string>();

  const keyPhrases: KeyPhrase[] = [];
  const seenKeyPhrases = new Set<string>();

  for (const message of messages) {
    if (Array.isArray(message.mixedLanguageBridges)) {
      for (const bridge of message.mixedLanguageBridges) {
        const english = bridge.english?.trim() ?? '';
        const target = bridge.target?.trim() ?? '';
        if (!english || !target) continue;
        const key = `${english.toLowerCase()}::${target.toLowerCase()}`;
        const existingIndex = bridgeIndexByKey.get(key);
        if (existingIndex === undefined) {
          bridgeIndexByKey.set(key, bridges.length);
          bridges.push({
            english,
            target,
            ...(bridge.segments && bridge.segments.length > 0
              ? { segments: bridge.segments }
              : {}),
          });
        } else if (
          (!bridges[existingIndex].segments || bridges[existingIndex].segments?.length === 0) &&
          bridge.segments &&
          bridge.segments.length > 0
        ) {
          bridges[existingIndex] = {
            english,
            target,
            segments: bridge.segments,
          };
        }
      }
    }

    if (message.recast && message.recast.text.trim().length > 0) {
      const text = message.recast.text.trim();
      const key = text.toLowerCase();
      if (!seenRecasts.has(key)) {
        seenRecasts.add(key);
        recasts.push({
          ...message.recast,
          text,
        });
      }
    }

    if (Array.isArray(message.keyPhrases)) {
      for (const phrase of message.keyPhrases) {
        const text = phrase.text?.trim() ?? '';
        const meaning = phrase.meaning?.trim() ?? '';
        if (!text || !meaning) continue;
        const key = text.toLowerCase();
        if (!seenKeyPhrases.has(key)) {
          seenKeyPhrases.add(key);
          keyPhrases.push({
            ...phrase,
            text,
            meaning,
          });
        }
      }
    }
  }

  return {
    bridges,
    recasts,
    keyPhrases,
    totalCount: bridges.length + recasts.length + keyPhrases.length,
  };
}
