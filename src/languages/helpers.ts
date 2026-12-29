import type { CameraDetectedWord, CameraTranslationResult, TextSegment } from '@/types/penpal';

/**
 * Splits space-delimited Latin/alphabetical text (e.g. French, Spanish, German, English)
 * into individually tappable words while preserving exact spaces and punctuation.
 */
export function wordTokenSegments(text: string): TextSegment[] {
  const tokens = text.match(/[\p{L}\p{N}’'-]+|[^\p{L}\p{N}’'-]+/gu);
  if (!tokens) {
    return [{ text }];
  }
  return tokens.map((token) => ({ text: token }));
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
