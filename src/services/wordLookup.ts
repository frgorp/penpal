import { DEFAULT_CHAT_MODEL, PENPALS } from '@/constants/penpals';
import { getNativeLanguagePromptName } from '@/languages/nativeLanguages';
import { getLanguagePack } from '@/languages/registry';
import type { LanguageCode, NativeLanguageCode, TextSegment } from '@/types/penpal';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const WORD_CACHE_STORAGE_KEY = 'penpal.wordTranslations.v2';
const MAX_CACHED_WORDS = 250;

const EDGE_PUNCTUATION_REGEX =
  /^[\s.,!?;:¿¡()«»「」『』“”"'、。！？…—–-]+|[\s.,!?;:¿¡()«»「」『』“”"'、。！？…—–-]+$/g;

interface AsyncStorageLike {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

let asyncStoragePromise: Promise<AsyncStorageLike | null> | null = null;

async function getAsyncStorage(): Promise<AsyncStorageLike | null> {
  if (!asyncStoragePromise) {
    asyncStoragePromise = import('@react-native-async-storage/async-storage')
      .then((mod) => (mod.default ?? mod) as AsyncStorageLike)
      .catch(() => null);
  }
  return asyncStoragePromise;
}

export interface WordLookupConfig {
  apiKey: string;
  chatModel: string;
  nativeLanguage: NativeLanguageCode;
  quotaSaverMode?: boolean;
}

export interface WordTranslationResult {
  word: string;
  reading?: string;
  meaning: string;
  literal?: string;
  /** Compact grammar tag such as noun gender+article ("f. · la boulangerie") or verb infinitive ("← prendre"). */
  grammarTag?: string;
  /** Accent pronunciation note, spoken shift, or standard-language equivalent. */
  pronunciationNote?: string;
}

let lookupConfig: WordLookupConfig = {
  apiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  chatModel: DEFAULT_CHAT_MODEL,
  nativeLanguage: 'en',
  quotaSaverMode: false,
};

let persistedCache: Record<string, WordTranslationResult> | null = null;
const inflightLookups = new Map<string, Promise<WordTranslationResult | null>>();

interface LocalWordIndex {
  exact: Map<string, WordTranslationResult>;
  phrases: { key: string; entry: WordTranslationResult }[];
}

const localIndexCache = new Map<LanguageCode, LocalWordIndex>();

export function configureWordLookup(config: Partial<WordLookupConfig>): void {
  lookupConfig = {
    ...lookupConfig,
    ...config,
  };
}

function stripEdgePunctuation(raw: string): string {
  return raw.replace(EDGE_PUNCTUATION_REGEX, '').trim();
}

function normalizeLookupKey(raw: string): string {
  return stripEdgePunctuation(raw)
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function deriveReadingFromSegments(segments: TextSegment[] | undefined): string | undefined {
  if (!segments || segments.length === 0) return undefined;
  const readings = segments
    .map((seg) => seg.reading?.trim())
    .filter((r): r is string => Boolean(r));
  if (readings.length === 0) return undefined;
  // Join Japanese hiragana readings seamlessly; space-join Latin ruby readings (Pinyin/Jyutping/phonetic).
  const isLatinReading = readings.some((r) => /[A-Za-z]/.test(r));
  return isLatinReading ? readings.join(' ') : readings.join('');
}

function inferGrammarTagFromFrontText(
  frontText: string,
  language: LanguageCode,
): { grammarTag?: string; bareNoun?: string } {
  const cleaned = stripEdgePunctuation(frontText);
  if (language === 'fr') {
    const match = cleaned.match(/^(le|la|un|une)\s+([\p{L}’'-]+)$/iu);
    if (match) {
      const art = match[1].toLowerCase();
      const gender = art === 'la' || art === 'une' ? 'f.' : 'm.';
      const defArt = gender === 'f.' ? 'la' : 'le';
      return { grammarTag: `${gender} · ${defArt} ${match[2]}`, bareNoun: match[2] };
    }
  } else if (language === 'es') {
    const match = cleaned.match(/^(el|la|un|una)\s+([\p{L}’'-]+)$/iu);
    if (match) {
      const art = match[1].toLowerCase();
      const gender = art === 'la' || art === 'una' ? 'f.' : 'm.';
      const defArt = gender === 'f.' ? 'la' : 'el';
      return { grammarTag: `${gender} · ${defArt} ${match[2]}`, bareNoun: match[2] };
    }
  } else if (language === 'de') {
    const match = cleaned.match(/^(der|die|das)\s+([\p{L}’'-]+)$/iu);
    if (match) {
      const art = match[1].toLowerCase();
      const gender = art === 'der' ? 'm.' : art === 'die' ? 'f.' : 'n.';
      return { grammarTag: `${gender} · ${art} ${match[2]}`, bareNoun: match[2] };
    }
  }
  return {};
}

function buildLocalWordIndex(language: LanguageCode): LocalWordIndex {
  const cached = localIndexCache.get(language);
  if (cached) return cached;

  const pack = getLanguagePack(language);
  const exact = new Map<string, WordTranslationResult>();
  const phrases: { key: string; entry: WordTranslationResult }[] = [];
  const seenPhraseKeys = new Set<string>();

  const register = (rawTerm: string, entry: WordTranslationResult, allowSubstringMatch = false) => {
    const key = normalizeLookupKey(rawTerm);
    if (!key || !entry.meaning.trim()) return;
    if (!exact.has(key)) {
      exact.set(key, entry);
    } else {
      // Enrich an existing entry with missing optional metadata without overwriting its meaning.
      const prev = exact.get(key)!;
      exact.set(key, {
        ...prev,
        reading: prev.reading ?? entry.reading,
        literal: prev.literal ?? entry.literal,
        grammarTag: prev.grammarTag ?? entry.grammarTag,
        pronunciationNote: prev.pronunciationNote ?? entry.pronunciationNote,
      });
    }
    if (allowSubstringMatch && !seenPhraseKeys.has(key)) {
      seenPhraseKeys.add(key);
      phrases.push({ key, entry });
    }
  };

  // 1. Vocab flashcards (highest specificity)
  for (const card of pack.flashcards) {
    const reading = deriveReadingFromSegments(card.frontSegments);
    const { grammarTag, bareNoun } = inferGrammarTagFromFrontText(card.frontText, language);
    const entry: WordTranslationResult = {
      word: stripEdgePunctuation(card.frontText) || card.frontText,
      ...(reading ? { reading } : {}),
      meaning: card.meaning,
      ...(card.note ? { literal: card.note } : {}),
      ...(grammarTag ? { grammarTag } : {}),
    };
    register(card.frontText, entry, true);

    if (bareNoun) {
      register(
        bareNoun,
        {
          ...entry,
          word: bareNoun,
        },
        false,
      );
    }

    // Also index slash-separated dual flashcards (e.g. "唔該 / 多謝")
    if (card.frontText.includes('/')) {
      for (const piece of card.frontText.split('/')) {
        const cleanedPiece = stripEdgePunctuation(piece);
        if (cleanedPiece) {
          register(cleanedPiece, { ...entry, word: cleanedPiece }, true);
        }
      }
    }
  }

  // 2. Conjugation cards (answer forms, mini-patterns, and full sentences)
  for (const card of pack.conjugationCards ?? []) {
    const grammarTag = `← ${card.infinitive}`;
    register(
      card.answerForm,
      {
        word: stripEdgePunctuation(card.answerForm) || card.answerForm,
        meaning: `${card.pronoun} ${card.answerForm} (${card.tenseLabel})`,
        literal: card.meaning,
        grammarTag,
      },
      false,
    );
    for (const pattern of card.miniPattern) {
      const cleanedPattern = stripEdgePunctuation(pattern);
      if (!cleanedPattern) continue;
      register(
        cleanedPattern,
        {
          word: cleanedPattern,
          meaning: `${card.infinitive} · ${card.tenseLabel}`,
          grammarTag,
        },
        false,
      );
      const parts = cleanedPattern.split(/\s+/);
      if (parts.length === 2 && parts[1].length >= 2) {
        register(
          parts[1],
          {
            word: parts[1],
            meaning: `${cleanedPattern} — ${card.infinitive}`,
            grammarTag,
          },
          false,
        );
      }
    }
    register(
      card.fullSentence,
      {
        word: stripEdgePunctuation(card.fullSentence) || card.fullSentence,
        meaning: card.meaning,
        grammarTag,
      },
      false,
    );
  }

  // 3. Accent drill cards
  for (const card of pack.accentCards ?? []) {
    const reading = card.phoneticCue || deriveReadingFromSegments(card.segments);
    register(
      card.targetPhrase,
      {
        word: stripEdgePunctuation(card.targetPhrase) || card.targetPhrase,
        ...(reading ? { reading } : {}),
        meaning: card.meaning,
        literal: card.contrastPair,
        pronunciationNote: card.mouthFeelCue,
      },
      true,
    );
    for (const seg of card.segments) {
      const segWord = stripEdgePunctuation(seg.text);
      if (segWord && seg.reading) {
        register(
          segWord,
          {
            word: segWord,
            reading: seg.reading,
            meaning: card.focusLabel,
            pronunciationNote: card.mouthFeelCue,
          },
          false,
        );
      }
    }
  }

  // 4. Sample conversation expressionNotes, keyPhrases, mixedLanguageBridges, recasts & greeting keyPhrases
  const sampleConv = pack.sampleConversation({ t1: '', t2: '', t3: '' });
  const sampleMessages = [pack.profile.greeting, ...sampleConv.messages];
  for (const msg of sampleMessages) {
    for (const note of msg.expressionNotes ?? []) {
      const reading = deriveReadingFromSegments(note.segments);
      const pronunciationNote =
        note.everydayEquivalent && note.everydayEquivalent.trim().length > 0
          ? `Everyday equivalent: ${note.everydayEquivalent.trim()}`
          : note.kind === 'accent'
            ? note.explanation
            : undefined;
      register(
        note.expression,
        {
          word: stripEdgePunctuation(note.expression) || note.expression,
          ...(reading ? { reading } : {}),
          meaning: note.explanation,
          ...(note.literalMeaning ? { literal: `Lit. "${note.literalMeaning}"` } : {}),
          ...(pronunciationNote ? { pronunciationNote } : {}),
        },
        true,
      );
      if (note.expression.includes('/')) {
        for (const piece of note.expression.split('/')) {
          const cleanedPiece = stripEdgePunctuation(piece);
          if (cleanedPiece) {
            register(
              cleanedPiece,
              {
                word: cleanedPiece,
                meaning: note.explanation,
                ...(note.literalMeaning ? { literal: `Lit. "${note.literalMeaning}"` } : {}),
                ...(pronunciationNote ? { pronunciationNote } : {}),
              },
              true,
            );
          }
        }
      }
    }

    for (const bridge of msg.mixedLanguageBridges ?? []) {
      const reading = deriveReadingFromSegments(bridge.segments);
      register(
        bridge.target,
        {
          word: stripEdgePunctuation(bridge.target) || bridge.target,
          ...(reading ? { reading } : {}),
          meaning: bridge.english,
        },
        true,
      );
    }

    for (const kp of msg.keyPhrases ?? []) {
      const reading = deriveReadingFromSegments(kp.segments);
      register(
        kp.text,
        {
          word: stripEdgePunctuation(kp.text) || kp.text,
          ...(reading ? { reading } : {}),
          meaning: kp.meaning,
        },
        true,
      );
    }

    if (msg.recast) {
      const reading = deriveReadingFromSegments(msg.recast.segments);
      register(
        msg.recast.text,
        {
          word: stripEdgePunctuation(msg.recast.text) || msg.recast.text,
          ...(reading ? { reading } : {}),
          meaning: msg.recast.meaning,
          ...(msg.recast.note ? { literal: msg.recast.note } : {}),
        },
        false,
      );
    }
  }

  // 5. Everyday Moments pocket phrases & opening keyPhrases
  for (const moment of pack.everydayMoments) {
    for (const pocket of moment.pocketPhrases) {
      const reading = deriveReadingFromSegments(pocket.segments);
      register(
        pocket.text,
        {
          word: stripEdgePunctuation(pocket.text) || pocket.text,
          ...(reading ? { reading } : {}),
          meaning: pocket.meaning,
        },
        true,
      );
    }
    for (const kp of moment.openingMessage.keyPhrases ?? []) {
      const reading = deriveReadingFromSegments(kp.segments);
      register(
        kp.text,
        {
          word: stripEdgePunctuation(kp.text) || kp.text,
          ...(reading ? { reading } : {}),
          meaning: kp.meaning,
        },
        true,
      );
    }
  }

  // 6. Curated Echo items
  for (const item of pack.curatedEchoItems) {
    const reading = deriveReadingFromSegments(item.segments);
    register(
      item.text,
      {
        word: stripEdgePunctuation(item.text) || item.text,
        ...(reading ? { reading } : {}),
        meaning: item.meaning,
        ...(item.contextHint ? { literal: item.contextHint } : {}),
      },
      false,
    );
  }

  // 7. Camera sample sign detected words (great single-word coverage for signs/menus)
  for (const sign of pack.cameraSampleSigns) {
    for (const w of sign.result.words) {
      register(
        w.text,
        {
          word: stripEdgePunctuation(w.text) || w.text,
          ...(w.reading ? { reading: w.reading } : {}),
          meaning: w.meaning,
          ...(w.note ? { literal: w.note } : {}),
        },
        true,
      );
    }
  }

  // 8. Flashcard example sentences & offline reply sparks (lowest priority)
  for (const card of pack.flashcards) {
    const reading = deriveReadingFromSegments(card.exampleSegments);
    register(
      card.exampleText,
      {
        word: stripEdgePunctuation(card.exampleText) || card.exampleText,
        ...(reading ? { reading } : {}),
        meaning: card.exampleMeaning,
      },
      false,
    );
  }

  for (const spark of pack.offlineReplySparks) {
    const reading = deriveReadingFromSegments(spark.segments);
    register(
      spark.text,
      {
        word: stripEdgePunctuation(spark.text) || spark.text,
        ...(reading ? { reading } : {}),
        meaning: spark.meaning,
        ...(spark.vibe ? { literal: spark.vibe } : {}),
      },
      false,
    );
  }

  const index: LocalWordIndex = { exact, phrases };
  localIndexCache.set(language, index);
  return index;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Pure-TS offline word lookup against the active pack's flashcards, conjugation cards,
 * accent drill cards, curated echo items, everyday moments, sample expressionNotes/keyPhrases,
 * and sample sign vocabulary. Returns instant glosses without an API call.
 */
export function lookupWordLocally(
  word: string,
  language: LanguageCode,
): WordTranslationResult | null {
  const key = normalizeLookupKey(word);
  if (!key) return null;

  const index = buildLocalWordIndex(language);
  const exactMatch = index.exact.get(key);
  if (exactMatch) {
    return { ...exactMatch };
  }

  // Gentle word-boundary match inside short pack expressions/flashcards (e.g. tapping "cuppa" matching "a cuppa")
  const hasCjk = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7a3]/u.test(key);
  if (hasCjk || key.length >= 3) {
    const wordBoundaryRegex = hasCjk
      ? null
      : new RegExp(`(^|[\\s'"(«-])(${escapeRegExp(key)})($|[\\s'")».,!?;:-])`, 'i');

    let bestCandidate: { key: string; entry: WordTranslationResult } | null = null;
    for (const item of index.phrases) {
      if (item.key.length > key.length + 20) continue;
      const matches = hasCjk ? item.key.includes(key) : wordBoundaryRegex!.test(item.key);
      if (!matches) continue;
      if (!bestCandidate || item.key.length < bestCandidate.key.length) {
        bestCandidate = item;
      }
    }
    if (bestCandidate) {
      return { ...bestCandidate.entry };
    }
  }

  return null;
}

function buildCacheKey(
  language: LanguageCode,
  nativeLanguage: NativeLanguageCode,
  word: string,
  contextSentence?: string,
): string {
  const normWord = normalizeLookupKey(word) || word.trim().toLowerCase();
  const normCtx = (contextSentence ?? '').trim().slice(0, 60).toLowerCase();
  return `${language}::${nativeLanguage}::${normWord}::${normCtx}`;
}

async function loadCache(): Promise<Record<string, WordTranslationResult>> {
  if (persistedCache) return persistedCache;
  try {
    const storage = await getAsyncStorage();
    const raw = storage ? await storage.getItem(WORD_CACHE_STORAGE_KEY) : null;
    if (raw) {
      persistedCache = JSON.parse(raw) as Record<string, WordTranslationResult>;
      return persistedCache;
    }
  } catch {
    // Ignore cache read failures.
  }
  persistedCache = {};
  return persistedCache;
}

async function saveToCache(key: string, entry: WordTranslationResult): Promise<void> {
  const cache = await loadCache();
  const next = { ...cache, [key]: entry };
  const keys = Object.keys(next);
  if (keys.length > MAX_CACHED_WORDS) {
    for (const staleKey of keys.slice(0, keys.length - MAX_CACHED_WORDS)) {
      delete next[staleKey];
    }
  }
  persistedCache = next;
  try {
    const storage = await getAsyncStorage();
    if (storage) {
      await storage.setItem(WORD_CACHE_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage write failures.
  }
}

export function getCachedWordTranslationSync(params: {
  word: string;
  language: LanguageCode;
  contextSentence?: string;
}): WordTranslationResult | null {
  if (persistedCache) {
    const key = buildCacheKey(
      params.language,
      lookupConfig.nativeLanguage,
      params.word,
      params.contextSentence,
    );
    if (persistedCache[key]) {
      return persistedCache[key];
    }
  }

  if (lookupConfig.quotaSaverMode || !lookupConfig.apiKey.trim()) {
    return lookupWordLocally(params.word, params.language);
  }

  return null;
}

function buildWordLookupPrompt(params: {
  cleanedWord: string;
  reading?: string;
  language: LanguageCode;
  nativeLabel: string;
  contextSentence?: string;
}): string {
  const pack = getLanguagePack(params.language);
  const profile = PENPALS[params.language];
  const contextLine =
    params.contextSentence && params.contextSentence.trim() !== params.cleanedWord
      ? `\nFull sentence for context: "${params.contextSentence.trim()}"`
      : '';

  const wantsGrammarTag =
    params.language === 'fr' || params.language === 'es' || params.language === 'de';

  const grammarTagRule = wantsGrammarTag
    ? `- "grammarTag": for a noun, return gender + definite article (e.g. "f. · la boulangerie", "m. · der Feierabend", "f. · la cuenta"); for a conjugated verb, return its infinitive with arrow (e.g. "← prendre", "← gehen", "← tener"); otherwise null.`
    : `- "grammarTag": optional compact base/dictionary form if the word is inflected (e.g. "← 食べる"), or null.`;

  let pronunciationNoteRule: string;
  if (pack.family === 'english') {
    pronunciationNoteRule = `- "pronunciationNote": brief ${profile.city} ${profile.languageLabel} spoken accent cue (e.g. "WAW-tuh · crisp t, non-rhotic end") or standard-English equivalent if dialect slang (at most 10 words, or null if ordinary).`;
  } else if (pack.family === 'chinese') {
    pronunciationNoteRule = `- "pronunciationNote": brief ${profile.languageLabel} pronunciation/tone shift note (e.g. erhua curl, tone sandhi, unreleased final stop) or Standard Mandarin equivalent if dialect/idiom (at most 10 words, or null if not needed).`;
  } else if (params.language === 'ja') {
    pronunciationNoteRule = `- "pronunciationNote": brief natural Japanese pitch-accent, long-vowel, or casual contraction note if helpful (at most 10 words, or null if straightforward).`;
  } else if (params.language === 'ko') {
    pronunciationNoteRule = `- "pronunciationNote": brief Seoul Korean spoken pronunciation shift (e.g. "[가치] palatalization" or batchim liaison) when spoken sound differs from spelling (at most 10 words, or null if pronounced as written).`;
  } else {
    pronunciationNoteRule = `- "pronunciationNote": optional brief spoken liaison, silent-letter, or accent note if notably tricky (at most 10 words, or null).`;
  }

  return `Translate this ${profile.languageLabel} word or phrase into concise, natural ${params.nativeLabel}.${contextLine}
Target word/phrase: "${params.cleanedWord}"${params.reading ? ` (reading: ${params.reading})` : ''}

Return ONLY valid JSON with:
- "meaning": a short, natural ${params.nativeLabel} translation as used in this context (2 to 8 words max).
- "literal": optional brief nuance, literal sense, or cultural note in ${params.nativeLabel} (at most 10 words, or null if not needed).
${grammarTagRule}
${pronunciationNoteRule}`;
}

/**
 * Looks up a crisp, context-aware translation for a tapped word or short phrase
 * using the user's configured Gemini chat model, with local AsyncStorage caching
 * and instant offline/quota-saver fallback via `lookupWordLocally()`.
 */
export async function lookupWordTranslation(params: {
  word: string;
  reading?: string;
  language: LanguageCode;
  contextSentence?: string;
}): Promise<WordTranslationResult | null> {
  const cleanedWord = stripEdgePunctuation(params.word) || params.word.trim();
  if (!cleanedWord) return null;

  const nativeLang = lookupConfig.nativeLanguage;
  const cacheKey = buildCacheKey(
    params.language,
    nativeLang,
    cleanedWord,
    params.contextSentence,
  );

  const cache = await loadCache();
  if (cache[cacheKey]) {
    return cache[cacheKey];
  }

  if (lookupConfig.quotaSaverMode) {
    const localHit = lookupWordLocally(cleanedWord, params.language);
    if (localHit) {
      return localHit;
    }
  }

  const apiKey = lookupConfig.apiKey.trim();
  if (!apiKey) {
    return lookupWordLocally(cleanedWord, params.language);
  }

  const existing = inflightLookups.get(cacheKey);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<WordTranslationResult | null> => {
    try {
      const nativeLabel = getNativeLanguagePromptName(nativeLang);
      const model = lookupConfig.chatModel.trim() || DEFAULT_CHAT_MODEL;
      const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const prompt = buildWordLookupPrompt({
        cleanedWord,
        reading: params.reading,
        language: params.language,
        nativeLabel,
        contextSentence: params.contextSentence,
      });

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 200,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                meaning: { type: 'STRING' },
                literal: { type: 'STRING', nullable: true },
                grammarTag: { type: 'STRING', nullable: true },
                pronunciationNote: { type: 'STRING', nullable: true },
              },
              required: ['meaning'],
            },
          },
        }),
      });

      if (!response.ok) {
        return lookupWordLocally(cleanedWord, params.language);
      }

      const data = (await response.json().catch(() => null)) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      } | null;

      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText) {
        return lookupWordLocally(cleanedWord, params.language);
      }

      const parsed = JSON.parse(rawText) as {
        meaning?: string;
        literal?: string | null;
        grammarTag?: string | null;
        pronunciationNote?: string | null;
      };
      const meaning = typeof parsed.meaning === 'string' ? parsed.meaning.trim() : '';
      if (!meaning) {
        return lookupWordLocally(cleanedWord, params.language);
      }

      const literal =
        typeof parsed.literal === 'string' && parsed.literal.trim().length > 0
          ? parsed.literal.trim()
          : undefined;
      const grammarTag =
        typeof parsed.grammarTag === 'string' && parsed.grammarTag.trim().length > 0
          ? parsed.grammarTag.trim()
          : undefined;
      const pronunciationNote =
        typeof parsed.pronunciationNote === 'string' &&
        parsed.pronunciationNote.trim().length > 0
          ? parsed.pronunciationNote.trim()
          : undefined;

      const result: WordTranslationResult = {
        word: cleanedWord,
        ...(params.reading ? { reading: params.reading } : {}),
        meaning,
        ...(literal ? { literal } : {}),
        ...(grammarTag ? { grammarTag } : {}),
        ...(pronunciationNote ? { pronunciationNote } : {}),
      };
      await saveToCache(cacheKey, result);
      return result;
    } catch {
      return lookupWordLocally(cleanedWord, params.language);
    } finally {
      inflightLookups.delete(cacheKey);
    }
  })();

  inflightLookups.set(cacheKey, promise);
  return promise;
}
