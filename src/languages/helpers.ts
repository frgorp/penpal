import type { CameraDetectedWord, CameraTranslationResult, TextSegment } from '@/types/penpal';

const WORD_CHAR_REGEX = /[\p{L}\p{N}]/u;
const TRAILING_PUNCT_ONLY_REGEX = /^[?!.,;:…]+$/;
const FRENCH_SPACED_TRAILING_PUNCT_REGEX = /^[?!;:…]+$/;

/**
 * Splits space-delimited Latin/alphabetical/Hangul text (e.g. French, Spanish, German, Korean,
 * English) into individually tappable words while keeping trailing punctuation (`?`, `!`, `.`,
 * `,`, `;`, `:`, `…`, plus French spaced ` ?`/` !`/` ;`/` :`) attached to its preceding word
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
 * Builds a complete CameraTranslationResult by flattening & deduplicating words from blocks.
 */
export function buildCameraResultWithFlatWords(
  base: Omit<CameraTranslationResult, 'words'>,
): CameraTranslationResult {
  const seen = new Set<string>();
  const flatWords: CameraDetectedWord[] = [];
  for (const block of base.blocks) {
    for (const word of block.words) {
      const key = word.text.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        flatWords.push(word);
      }
    }
  }
  return {
    ...base,
    words: flatWords,
  };
}
