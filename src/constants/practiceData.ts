import { ALL_LANGUAGE_PACKS, getLanguagePack } from '@/languages/registry';
import type { ClarificationHint } from '@/languages/types';
import type {
  ConjugationCard,
  EchoCoachResponse,
  EchoPracticeItem,
  EverydayMoment,
  LanguageCode,
  LevelCheckPrompt,
  ReplySpark,
  SavedPhrase,
  TextSegment,
  TurnMessage,
  VocabFlashcard,
} from '@/types/penpal';

export type { ClarificationHint };

function normalizePhraseKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export const EVERYDAY_MOMENTS: Record<LanguageCode, EverydayMoment[]> = ALL_LANGUAGE_PACKS.reduce(
  (acc, pack) => {
    acc[pack.code] = pack.everydayMoments;
    return acc;
  },
  {} as Record<LanguageCode, EverydayMoment[]>,
);

export const CURATED_ECHO_ITEMS: Record<LanguageCode, EchoPracticeItem[]> =
  ALL_LANGUAGE_PACKS.reduce(
    (acc, pack) => {
      acc[pack.code] = pack.curatedEchoItems;
      return acc;
    },
    {} as Record<LanguageCode, EchoPracticeItem[]>,
  );

export const OFFLINE_REPLY_SPARKS: Record<LanguageCode, ReplySpark[]> = ALL_LANGUAGE_PACKS.reduce(
  (acc, pack) => {
    acc[pack.code] = pack.offlineReplySparks;
    return acc;
  },
  {} as Record<LanguageCode, ReplySpark[]>,
);

export const LEVEL_CHECK_PROMPTS: Record<LanguageCode, LevelCheckPrompt[]> =
  ALL_LANGUAGE_PACKS.reduce(
    (acc, pack) => {
      acc[pack.code] = pack.levelCheckPrompts;
      return acc;
    },
    {} as Record<LanguageCode, LevelCheckPrompt[]>,
  );

export const VOCAB_FLASHCARDS: Record<LanguageCode, VocabFlashcard[]> = ALL_LANGUAGE_PACKS.reduce(
  (acc, pack) => {
    acc[pack.code] = pack.flashcards;
    return acc;
  },
  {} as Record<LanguageCode, VocabFlashcard[]>,
);

export const CONJUGATION_CARDS: Partial<Record<LanguageCode, ConjugationCard[]>> =
  ALL_LANGUAGE_PACKS.reduce(
    (acc, pack) => {
      if (pack.conjugationCards && pack.conjugationCards.length > 0) {
        acc[pack.code] = pack.conjugationCards;
      }
      return acc;
    },
    {} as Partial<Record<LanguageCode, ConjugationCard[]>>,
  );

function savedPhraseToEchoItem(phrase: SavedPhrase): EchoPracticeItem {
  const defaultHintBySource: Record<SavedPhrase['source'], string> = {
    recast: 'A natural way to say what you shared',
    penpal: 'Spotted in your penpal’s reply',
    spoken: 'From your own spoken moment',
    camera: 'Captured with Penpal Lens',
    practice: 'Saved from your practice sessions',
  };

  const trimmedText = phrase.text.trim();

  return {
    id: `phrase_${phrase.id}`,
    language: phrase.language,
    text: trimmedText,
    segments:
      phrase.segments && phrase.segments.length > 0 ? phrase.segments : [{ text: trimmedText }],
    meaning: phrase.meaning,
    contextHint:
      phrase.note?.trim() || defaultHintBySource[phrase.source] || 'From your phrasebook',
    source: 'phrasebook',
    phraseId: phrase.id,
  };
}

/**
 * Combines the user's saved phrases for a language with curated everyday phrases:
 * 1. Prioritizes `'new'` (or unset familiarity) phrases first, then `'warming_up'` phrases.
 * 2. Gently interleaves `'natural'` phrases with curated everyday items afterward.
 * 3. Deduplicates by normalized phrase text while keeping saved phrasebook items ahead of curated copies.
 */
export function buildPracticeDeck(
  language: LanguageCode,
  savedPhrases: SavedPhrase[],
): EchoPracticeItem[] {
  const forLanguage = savedPhrases.filter(
    (phrase) => phrase.language === language && phrase.text.trim().length > 0,
  );

  const newPhrases: SavedPhrase[] = [];
  const warmingUpPhrases: SavedPhrase[] = [];
  const naturalPhrases: SavedPhrase[] = [];

  for (const phrase of forLanguage) {
    if (!phrase.familiarity || phrase.familiarity === 'new') {
      newPhrases.push(phrase);
    } else if (phrase.familiarity === 'warming_up') {
      warmingUpPhrases.push(phrase);
    } else {
      naturalPhrases.push(phrase);
    }
  }

  newPhrases.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  warmingUpPhrases.sort((a, b) => {
    const aTime = a.lastPracticedAt ?? '';
    const bTime = b.lastPracticedAt ?? '';
    if (aTime !== bTime) {
      return aTime.localeCompare(bTime);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  naturalPhrases.sort((a, b) => {
    const aTime = a.lastPracticedAt ?? '';
    const bTime = b.lastPracticedAt ?? '';
    if (aTime !== bTime) {
      return aTime.localeCompare(bTime);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  const deck: EchoPracticeItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: EchoPracticeItem) => {
    const key = normalizePhraseKey(item.text);
    if (!key || seenKeys.has(key)) {
      return;
    }
    seenKeys.add(key);
    deck.push(item);
  };

  for (const phrase of newPhrases) {
    pushUnique(savedPhraseToEchoItem(phrase));
  }
  for (const phrase of warmingUpPhrases) {
    pushUnique(savedPhraseToEchoItem(phrase));
  }

  const naturalItems = naturalPhrases.map(savedPhraseToEchoItem);
  const curatedItems = CURATED_ECHO_ITEMS[language] ?? [];
  const maxTail = Math.max(naturalItems.length, curatedItems.length);

  for (let i = 0; i < maxTail; i += 1) {
    if (i < naturalItems.length) {
      pushUnique(naturalItems[i]);
    }
    if (i < curatedItems.length) {
      pushUnique(curatedItems[i]);
    }
  }

  return deck;
}

/**
 * Generates a warm, language-tailored Mouth-Feel Coaching preview when the learner
 * explores Echo & Shadow or Gentle Recall offline without a Gemini API key.
 */
export function getOfflineEchoDemoCoach(item: EchoPracticeItem): EchoCoachResponse {
  const pack = getLanguagePack(item.language);
  const chosen = pack.offlineEchoDemoCoach(item);

  return {
    heardText: item.text,
    heardSegments:
      item.segments && item.segments.length > 0 ? item.segments : [{ text: item.text }],
    warmFeedback: chosen.warmFeedback,
    rhythmTip: chosen.rhythmTip,
    soundSpotlights: chosen.soundSpotlights,
  };
}

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
const HIRAGANA_ONLY_REGEX = /^[\u3040-\u309fー]+$/;
const EDGE_PUNCTUATION_REGEX =
  /^[\s.,!?;:¿¡()「」『』«»“”"'、。！？…—–-]+|[\s.,!?;:¿¡()「」『』«»“”"'、。！？…—–-]+$/g;
const PURE_PUNCTUATION_REGEX = /^[\s.,!?;:¿¡()「」『』«»“”"'、。！？…—–-]+$/;

const LOW_PRIORITY_CLARIFICATION_TOKENS = new Set([
  // Japanese single-char particles
  'は',
  'が',
  'を',
  'に',
  'の',
  'で',
  'と',
  'も',
  'へ',
  'か',
  'ね',
  'よ',
  'な',
  // Common short French function words
  'a',
  'à',
  'au',
  'ce',
  'de',
  'du',
  'en',
  'et',
  'il',
  'je',
  'la',
  'le',
  'ma',
  'me',
  'on',
  'ou',
  'sa',
  'se',
  'si',
  'ta',
  'te',
  'tu',
  'un',
  'y',
  // Bare Chinese / Cantonese grammatical & filler single chars (keep rich dialect words like 中, 俺, 啥, 係, 冇)
  '的',
  '了',
  '嗎',
  '吗',
  '呢',
  '喔',
  '哦',
  '啊',
  '啦',
  '吧',
  '也',
  '是',
  '在',
  '我',
  '你',
  '他',
  '她',
  '哇',
  '嗨',
  '嘅',
  '咗',
  '呀',
  '喇',
  '囉',
  '喎',
  '㗎',
]);

function trimEdgePunctuation(raw: string): string {
  return raw.replace(EDGE_PUNCTUATION_REGEX, '').trim();
}

const KANA_ONLY_REGEX = /^[\u3040-\u309f\u30a0-\u30ffー]+$/;
const LATIN_LETTER_REGEX = /[A-Za-z]/;

function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

function derivePhraseReading(
  cleanedText: string,
  segments: TextSegment[] | undefined,
): string | undefined {
  if (!segments || segments.length === 0 || !CJK_IDEOGRAPH_REGEX.test(cleanedText)) {
    return undefined;
  }

  const contentSegs = segments
    .map((seg) => ({
      text: trimEdgePunctuation(seg.text),
      reading: seg.reading?.trim(),
    }))
    .filter((seg) => seg.text.length > 0 && !PURE_PUNCTUATION_REGEX.test(seg.text));

  if (contentSegs.length === 0) {
    return undefined;
  }

  if (contentSegs.length === 1 && contentSegs[0].reading) {
    return contentSegs[0].reading;
  }

  const anyReading = contentSegs.some((seg) => Boolean(seg.reading));
  if (!anyReading) {
    return undefined;
  }

  const isJapaneseReading = contentSegs.every(
    (seg) =>
      (seg.reading && HIRAGANA_ONLY_REGEX.test(seg.reading)) ||
      (!seg.reading && KANA_ONLY_REGEX.test(seg.text)),
  );
  if (isJapaneseReading) {
    const joined = contentSegs
      .map((seg) => seg.reading ?? katakanaToHiragana(seg.text))
      .join('');
    return HIRAGANA_ONLY_REGEX.test(joined) ? joined : undefined;
  }

  const hasLatinRubyReading = contentSegs.some(
    (seg) => Boolean(seg.reading && LATIN_LETTER_REGEX.test(seg.reading)),
  );
  const allCjkHaveRuby =
    hasLatinRubyReading &&
    contentSegs.every((seg) => !CJK_IDEOGRAPH_REGEX.test(seg.text) || Boolean(seg.reading));
  if (allCjkHaveRuby) {
    const joined = contentSegs
      .map((seg) => seg.reading ?? seg.text)
      .filter((part) => part.length > 0)
      .join(' ')
      .trim();
    return joined.length > 0 ? joined : undefined;
  }

  return undefined;
}

function cleanSegmentForClarification(seg: TextSegment): TextSegment | null {
  const cleaned = trimEdgePunctuation(seg.text);
  if (!cleaned || PURE_PUNCTUATION_REGEX.test(cleaned)) {
    return null;
  }
  const reading = seg.reading?.trim();
  const shouldKeepReading = Boolean(
    reading && CJK_IDEOGRAPH_REGEX.test(cleaned) && reading !== cleaned,
  );
  return shouldKeepReading ? { text: cleaned, reading } : { text: cleaned };
}

/**
 * Picks up to 5 clean, tappable words/phrases (preserving ruby readings) from
 * the penpal's latest message so the learner can ask what any of them means.
 */
export function extractClarificationWords(lastPenpalMessage?: TurnMessage): TextSegment[] {
  if (!lastPenpalMessage) {
    return [];
  }

  const results: TextSegment[] = [];
  const seen = new Set<string>();

  const pushUnique = (seg: TextSegment | null) => {
    if (!seg || results.length >= 5) return;
    const key = normalizePhraseKey(seg.text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push(seg);
  };

  if (Array.isArray(lastPenpalMessage.keyPhrases)) {
    for (const kp of lastPenpalMessage.keyPhrases) {
      const cleaned = trimEdgePunctuation(kp.text ?? '');
      if (!cleaned || PURE_PUNCTUATION_REGEX.test(cleaned)) continue;
      const reading = derivePhraseReading(cleaned, kp.segments);
      pushUnique(reading ? { text: cleaned, reading } : { text: cleaned });
      if (results.length >= 5) return results;
    }
  }

  const fallbackSegments: TextSegment[] = [];
  if (Array.isArray(lastPenpalMessage.segments)) {
    for (const seg of lastPenpalMessage.segments) {
      const cleanedSeg = cleanSegmentForClarification(seg);
      if (!cleanedSeg) continue;
      const lowerKey = normalizePhraseKey(cleanedSeg.text);
      const isLowPriority =
        LOW_PRIORITY_CLARIFICATION_TOKENS.has(lowerKey) ||
        (!CJK_IDEOGRAPH_REGEX.test(cleanedSeg.text) && cleanedSeg.text.length <= 1);
      if (isLowPriority) {
        fallbackSegments.push(cleanedSeg);
        continue;
      }
      pushUnique(cleanedSeg);
      if (results.length >= 5) return results;
    }
  }

  for (const seg of fallbackSegments) {
    pushUnique(seg);
    if (results.length >= 5) break;
  }

  return results;
}

function sanitizeWordForLanguage(word: TextSegment, language: LanguageCode): TextSegment {
  const cleaned = trimEdgePunctuation(word.text) || word.text.trim();
  const { rubySystem } = getLanguagePack(language);
  if (rubySystem === 'none') {
    return { text: cleaned };
  }
  const reading = word.reading?.trim();
  const keepReading = Boolean(
    reading &&
      CJK_IDEOGRAPH_REGEX.test(cleaned) &&
      reading !== cleaned &&
      (rubySystem !== 'furigana' || HIRAGANA_ONLY_REGEX.test(reading)),
  );
  return keepReading ? { text: cleaned, reading } : { text: cleaned };
}

function resolveTargetWord(
  language: LanguageCode,
  lastPenpalMessage?: TurnMessage,
  selectedWord?: TextSegment | string,
): { word: TextSegment; isFallback: boolean } {
  const extracted = extractClarificationWords(lastPenpalMessage);
  const { clarificationTemplates } = getLanguagePack(language);

  if (selectedWord !== undefined) {
    if (typeof selectedWord === 'string') {
      const cleaned = trimEdgePunctuation(selectedWord);
      if (cleaned) {
        const key = normalizePhraseKey(cleaned);
        const matched =
          extracted.find((item) => normalizePhraseKey(item.text) === key) ??
          lastPenpalMessage?.segments
            ?.map(cleanSegmentForClarification)
            .find((item) => item !== null && normalizePhraseKey(item.text) === key);
        if (matched) {
          return { word: sanitizeWordForLanguage(matched, language), isFallback: false };
        }
        return { word: sanitizeWordForLanguage({ text: cleaned }, language), isFallback: false };
      }
    } else {
      const cleaned = trimEdgePunctuation(selectedWord.text);
      if (cleaned) {
        return {
          word: sanitizeWordForLanguage(
            { text: cleaned, reading: selectedWord.reading },
            language,
          ),
          isFallback: false,
        };
      }
    }
  }

  if (extracted.length > 0) {
    return { word: sanitizeWordForLanguage(extracted[0], language), isFallback: false };
  }

  return { word: clarificationTemplates.defaultWord, isFallback: true };
}

/**
 * Builds 3 natural target-language clarification hints ("What does X mean?",
 * "Can you repeat that?", "Could you speak more slowly?") dynamically slotting
 * a word from the penpal's latest reply so learners stay in the target language.
 */
export function buildClarificationHints(
  language: LanguageCode,
  lastPenpalMessage?: TurnMessage,
  selectedWord?: TextSegment | string,
): ClarificationHint[] {
  const { word, isFallback } = resolveTargetWord(language, lastPenpalMessage, selectedWord);
  const meaningEnglish = isFallback
    ? 'What does that word mean?'
    : `What does “${word.text}” mean?`;
  const { clarificationTemplates } = getLanguagePack(language);

  return [
    clarificationTemplates.buildMeaningHint(word, meaningEnglish),
    clarificationTemplates.repeatHint,
    clarificationTemplates.slowerHint,
  ];
}
