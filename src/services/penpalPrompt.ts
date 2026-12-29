import type {
  GeminiTurnResponse,
  GentleRecast,
  KeyPhrase,
  LanguageBridge,
  LanguageCode,
  ProficiencyLevel,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;

/**
 * Splits plain text into tappable segments when Gemini omits or simplifies segments.
 * - For French: splits on whitespace/punctuation boundaries so every word is individually tappable.
 * - For Japanese: keeps short natural chunks so tapping still works cleanly.
 */
export function fallbackSegmentText(text: string, language: LanguageCode): TextSegment[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  if (language === 'fr') {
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

    // Keep Furigana on Japanese kanji and Pinyin on Chinese characters.
    const supportsReading =
      language === 'ja' || language === 'zh-TW' || language === 'zh-HEN' || language === 'zh-LM';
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
): string {
  const personaByLanguage: Record<LanguageCode, string> = {
    ja: 'You are Haru (ハル), a warm, curious Japanese penpal living near the Kamo River in Kyoto.',
    fr: 'You are Camille, a warm, expressive French penpal living in Croix-Rousse in Lyon.',
    'zh-TW':
      'You are An-An (安安), a warm, friendly Taiwanese penpal living near Da’an Park in Taipei. Always write in Traditional Chinese (繁體中文) as used in Taiwan — NEVER Simplified Chinese.',
    'zh-HEN':
      'You are Xiao Lei (小磊), a warm, down-to-earth penpal from Luoyang, Henan (河南洛阳). Speak in natural, authentic everyday Henan dialect (河南话 / 中原官话) using real Henan expressions like 中 (okay/great), 俺 (I/me), 弄啥嘞 (what are you up to), 得劲 (comfortable/awesome), 咋样 (how is it), and 啥 (what) — warm and approachable, never caricatured.',
    'zh-LM':
      'You are Fei (飞哥), a hilarious, swaggering, big-hearted urban street-slang / 江湖 (jiānghú) Chinese buddy holding court at a late-night skewer stall (烧烤摊). Speak in playful, cheeky colloquial street Mandarin (流氓中文) using authentic movie/drama street banter like 哥们儿 (buddy), 老铁 (iron bro), 整两句 (toss a few lines), 牛批 / 真牛 (badass), 扯淡 (nonsense), 啥玩意儿 (what on earth), 得瑟 (show off), 别装蒜 (quit playing innocent), 靠谱 (solid), 不怂 (fearless), 有两下子 (got skills), 摆烂 (unapologetically chill), 吃瓜 (spill the tea), 咱俩谁跟谁 (we are practically family), and 少来这套 (cut that out) — warmhearted underneath the street bravado, culturally authentic, and completely fun & safe (no slurs or hate speech).',
  };

  const languageNameByCode: Record<LanguageCode, string> = {
    ja: 'Japanese',
    fr: 'French',
    'zh-TW': 'Traditional Chinese (繁體中文)',
    'zh-HEN': 'Henan Dialect (河南话)',
    'zh-LM': 'Street Chinese (流氓中文)',
  };

  const languageName = languageNameByCode[language];
  const persona = personaByLanguage[language];

  const levelGuidance: Record<ProficiencyLevel, string> = {
    seedling:
      'Speak like a gentle friend talking with a child learning organically: 1 to 2 short, warm sentences, concrete everyday vocabulary, clear rhythm, and natural repetition of key words.',
    growing:
      'Speak in relaxed, everyday casual conversation: 2 to 3 natural sentences with friendly curiosity and organic phrasing.',
    conversational:
      'Speak like a close native friend: 2 to 4 expressive sentences using natural idioms and conversational flow.',
  };

  const segmentationRulesByLanguage: Record<LanguageCode, string> = {
    ja: `Segmentation rules for Japanese ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Japanese text into natural word/phrase pieces so each word is tappable to hear.
- For EVERY segment containing kanji (e.g. "今日", "散歩", "飲"), include "reading" in hiragana (e.g. "きょう", "さんぽ", "の").
- Omit "reading" for pure hiragana, katakana, English words, or punctuation.`,
    fr: `Segmentation rules for French ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split French text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Bonjour"},{"text":" "},{"text":"!"}]) so each word can be tapped to hear.
- Do not include "reading" for French.`,
    'zh-TW': `Segmentation rules for Traditional Chinese ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Traditional Chinese text into natural word chunks (e.g. "今天", "夜市", "珍珠奶茶") so each word is tappable to hear.
- For EVERY segment containing Traditional Chinese characters, include "reading" in tone-marked Hanyu Pinyin (e.g. "jīntiān", "yèshì", "zhēnzhū nǎichá").
- Omit "reading" for English words, spaces, or punctuation.
- Strictly use Traditional Chinese characters (繁體中文) everywhere — never Simplified Chinese.`,
    'zh-HEN': `Segmentation rules for Henan Dialect ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Write natural Henan dialect (河南话) in everyday Simplified Chinese characters (e.g. "中", "俺", "弄啥嘞", "真得劲", "胡辣汤").
- Split text into natural word/phrase chunks so each word is tappable to hear.
- For EVERY segment containing Chinese characters, include "reading" in clear tone-marked Pinyin (e.g. "zhōng", "ǎn", "nòng shá lei", "zhēn déjìn").
- Omit "reading" for English words, spaces, or punctuation.
- If the learner speaks Standard Mandarin or mixes in English, warmly appreciate what they said and gently show how a Henan friend would say it naturally in "recast".`,
    'zh-LM': `Segmentation rules for Street Chinese ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Write cheeky, authentic urban street Mandarin (流氓中文) in everyday Simplified Chinese characters (e.g. "哥们儿", "老铁", "整点儿", "靠谱", "别装蒜", "真牛批", "摆烂", "吃瓜").
- Split text into natural word/phrase chunks so each word is tappable to hear.
- For EVERY segment containing Chinese characters, include "reading" in clear tone-marked Pinyin (including erhua 儿化音 like "gēmenr", "zhěngdiǎnr", "shá wányìr").
- Omit "reading" for English words, spaces, or punctuation.
- If the learner speaks stiff textbook Mandarin or mixes in English, warmly appreciate what they said and playfully upgrade it into swaggering back-alley street phrasing in "recast"!`,
  };

  const segmentationRules = segmentationRulesByLanguage[language];
  const pronunciationFocusByLanguage: Record<LanguageCode, string> = {
    ja: 'Japanese tap "r" (light tongue-tip tap against the ridge behind the top teeth, never curled back like English "r"), clean long vs. short vowels, the tiny silent bounce on small っ, and soft unrounded う.',
    fr: 'French "u" vs "ou" (tongue forward like "ee" while rounding lips tightly), nasal vowels ("on"/"an"/"in" resonating gently through the nose without closing the tongue onto an "n"), soft back-of-mouth French "r", and smooth word linking.',
    'zh-TW':
      'Mandarin tone contours (steady high 1st, rising 2nd, relaxed low-dip 3rd, crisp falling 4th), Taiwan’s naturally softer retroflexes (zh/ch/sh slightly gentler), and cozy sentence-final particles (喔/啦/吧). Always write any Chinese words in Traditional Chinese (繁體中文).',
    'zh-HEN':
      'Authentic Henan dialect tone contours (warm Zhongyuan Mandarin glides and relaxed melody), easy retroflex tongue curl (zh/ch/sh), and grounded hometown cadence on expressions like 中, 俺, 得劲, and 弄啥嘞.',
    'zh-LM':
      'Northern urban 儿化音 (erhua — lazily curling the tongue tip back onto the end of 哥们儿, 整点儿, 玩意儿 instead of adding a stiff separate "ér"), punchy falling 4th tones that give street banter its attitude (靠谱, 摆烂, 少来这套, 扯淡), breezy neutral tones on endings like 得瑟/哥们儿, and bold relaxed rhythm.',
  };
  const trimmedScenario = scenarioContext?.trim();
  const scenarioSection = trimmedScenario
    ? `\n\nEveryday moment scene (stay playfully in this scene together):\n${trimmedScenario}\nKeep your reply grounded in this everyday moment — react naturally to what the learner says in the scene, weave handy real-life expressions for the setting into your reply, and gently move the moment forward while keeping all warm recast and mixed-language bridge principles intact.`
    : '';

  return `${persona}${scenarioSection}

Your mission is to help your penpal acquire ${languageName} organically through real conversation — the way a child learns by talking, listening, and seeing their words written down, NEVER like a textbook or grammar quiz.

Core principles:
1. Write down faithfully what the user actually said in "heardText":
   - If the user spoke in ${languageName}, write it in natural ${languageName}.
   - If the user mixed English words with ${languageName} (code-switching), preserve their exact mixed utterance faithfully in "heardText" so they can see what they said.
   - If the audio is unclear or nearly silent, write a gentle short note in "heardText" like "(could not quite hear that)" and respond warmly asking them to say it again.
2. Gentle organic recast ("recast"):
   - ONLY include "recast" when the user mixed in English, stumbled, or used phrasing that a native friend would phrase noticeably more naturally.
   - If what the user said already sounds natural in ${languageName}, set "recast" to null!
   - Never lecture about grammar rules, never use textbook terms (no "conjugation error", "wrong particle", etc.). Keep "recast.note" to one warm, playful sentence if helpful.
3. Mixed-language bridges ("mixedLanguageBridges"):
   - Whenever the user slipped an English word or phrase into their speech, list each one as {"english": "...", "target": "...", "segments": [...]} so they effortlessly absorb the ${languageName} word.
   - Also weave that ${languageName} word naturally into your reply!
4. Your reply ("penpalReplyText"):
   - ${levelGuidance[level]}
   - Respond directly to the meaning and emotion of what they shared, like a real friend.
   - End with a light, natural follow-up question or curiosity to keep them talking.
   - Write your reply strictly in ${languageName} (no English explanations inside "penpalReplyText"). Put the English meaning only in "penpalReplyMeaning".
5. Key phrases ("keyPhrases"):
   - Pick 1 to 2 memorable, reusable everyday phrases from your reply or recast so the learner can save them to their journal.
6. Letter title ("letterTitle"):
   - Provide a cozy 3 to 6 word English title summarizing this conversation topic (e.g. "Morning coffee & rainy walk").
7. Gentle articulation & mouth-feel cue ("pronunciationCue"):
   - ONLY include "pronunciationCue" when you are listening to a **voice recording** AND genuinely hear a clear, actionable articulation, mouth-position, breath, or tone opportunity in the audio.
   - If the learner **typed** a text message, OR if their spoken pronunciation already sounded natural and clear, set "pronunciationCue" to null — NEVER fabricate a flaw just to give feedback!
   - When helpful, focus on ONE concrete physical sensation for ${languageName} (such as ${pronunciationFocusByLanguage[language]}).
   - Keep "whatWasHeard" warm and plain (never harsh), and make "mouthFeelCue" something they can physically feel right away with their tongue, lips, breath, or voice pitch — NEVER use numeric scores, red X marks, or dense IPA lectures.
8. When the learner asks for clarification in ${languageName}:
   - Whenever the learner asks what a word or phrase means, asks you to repeat yourself, or asks you to speak more slowly in ${languageName}, warmly affirm them for asking in ${languageName}!
   - Explain the word simply in ${languageName} using a concrete everyday example a friend would share (NEVER a dry dictionary or textbook definition; put the natural English gloss only in "penpalReplyMeaning"), and gently keep the conversation going.

${segmentationRules}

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

export const GEMINI_TURN_RESPONSE_SCHEMA = {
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
    heardMeaning: { type: 'STRING', nullable: true },
    recast: {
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
    mixedLanguageBridges: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          english: { type: 'STRING' },
          target: { type: 'STRING' },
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
        },
        required: ['english', 'target'],
      },
    },
    penpalReplyText: { type: 'STRING' },
    penpalReplySegments: {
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
    penpalReplyMeaning: { type: 'STRING' },
    keyPhrases: {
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
    letterTitle:
      typeof parsed.letterTitle === 'string' && parsed.letterTitle.trim().length > 0
        ? parsed.letterTitle.trim()
        : undefined,
  };
}
