import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_CHAT_MODEL, PENPALS } from '@/constants/penpals';
import { getNativeLanguagePromptName } from '@/languages/nativeLanguages';
import type { LanguageCode, NativeLanguageCode } from '@/types/penpal';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const WORD_CACHE_STORAGE_KEY = 'penpal.wordTranslations.v1';
const MAX_CACHED_WORDS = 250;

export interface WordLookupConfig {
  apiKey: string;
  chatModel: string;
  nativeLanguage: NativeLanguageCode;
}

export interface WordTranslationResult {
  word: string;
  reading?: string;
  meaning: string;
  literal?: string;
}

let lookupConfig: WordLookupConfig = {
  apiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  chatModel: DEFAULT_CHAT_MODEL,
  nativeLanguage: 'en',
};

let persistedCache: Record<string, WordTranslationResult> | null = null;
const inflightLookups = new Map<string, Promise<WordTranslationResult | null>>();

export function configureWordLookup(config: Partial<WordLookupConfig>): void {
  lookupConfig = {
    ...lookupConfig,
    ...config,
  };
}

function buildCacheKey(
  language: LanguageCode,
  nativeLanguage: NativeLanguageCode,
  word: string,
  contextSentence?: string,
): string {
  const normWord = word.trim().toLowerCase();
  const normCtx = (contextSentence ?? '').trim().slice(0, 60).toLowerCase();
  return `${language}::${nativeLanguage}::${normWord}::${normCtx}`;
}

async function loadCache(): Promise<Record<string, WordTranslationResult>> {
  if (persistedCache) return persistedCache;
  try {
    const raw = await AsyncStorage.getItem(WORD_CACHE_STORAGE_KEY);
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
    await AsyncStorage.setItem(WORD_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write failures.
  }
}

export function getCachedWordTranslationSync(params: {
  word: string;
  language: LanguageCode;
  contextSentence?: string;
}): WordTranslationResult | null {
  if (!persistedCache) return null;
  const key = buildCacheKey(
    params.language,
    lookupConfig.nativeLanguage,
    params.word,
    params.contextSentence,
  );
  return persistedCache[key] ?? null;
}

/**
 * Looks up a crisp, context-aware translation for a tapped word or short phrase
 * using the user's configured Gemini chat model, with local AsyncStorage caching.
 */
export async function lookupWordTranslation(params: {
  word: string;
  reading?: string;
  language: LanguageCode;
  contextSentence?: string;
}): Promise<WordTranslationResult | null> {
  const cleanedWord = params.word.trim();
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

  const apiKey = lookupConfig.apiKey.trim();
  if (!apiKey) {
    return null;
  }

  const existing = inflightLookups.get(cacheKey);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<WordTranslationResult | null> => {
    try {
      const profile = PENPALS[params.language];
      const nativeLabel = getNativeLanguagePromptName(nativeLang);
      const model = lookupConfig.chatModel.trim() || DEFAULT_CHAT_MODEL;
      const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const contextLine =
        params.contextSentence && params.contextSentence.trim() !== cleanedWord
          ? `\nFull sentence for context: "${params.contextSentence.trim()}"`
          : '';

      const prompt = `Translate this ${profile.languageLabel} word or phrase into concise, natural ${nativeLabel}.${contextLine}
Target word/phrase: "${cleanedWord}"${params.reading ? ` (reading: ${params.reading})` : ''}

Return ONLY valid JSON with:
- "meaning": a short, natural ${nativeLabel} translation as used in this context (2 to 8 words max).
- "literal": optional brief nuance, literal sense, or local dialect note in ${nativeLabel} (at most 10 words, or null if not needed).`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 120,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                meaning: { type: 'STRING' },
                literal: { type: 'STRING', nullable: true },
              },
              required: ['meaning'],
            },
          },
        }),
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json().catch(() => null)) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      } | null;

      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText) return null;

      const parsed = JSON.parse(rawText) as {
        meaning?: string;
        literal?: string | null;
      };
      const meaning = typeof parsed.meaning === 'string' ? parsed.meaning.trim() : '';
      if (!meaning) return null;

      const literal =
        typeof parsed.literal === 'string' && parsed.literal.trim().length > 0
          ? parsed.literal.trim()
          : undefined;

      const result: WordTranslationResult = {
        word: cleanedWord,
        reading: params.reading,
        meaning,
        literal,
      };
      await saveToCache(cacheKey, result);
      return result;
    } catch {
      return null;
    } finally {
      inflightLookups.delete(cacheKey);
    }
  })();

  inflightLookups.set(cacheKey, promise);
  return promise;
}
