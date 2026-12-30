import type { LanguageCode, TurnMessage } from '@/types/penpal';

const CJK_KANA_HANGUL_REGEX =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u{20000}-\u{2a6df}]/u;
const NON_WORD_REGEX = /[^\p{L}\p{N}\s']/gu;

const LATIN_STOPWORDS = new Set([
  // English
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'so', 'to', 'of', 'in', 'on', 'at', 'for', 'with',
  'by', 'from', 'as', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'can', 'may', 'might', 'i',
  "i'm", "i've", "i'll", "i'd", 'you', "you're", "you've", "you'll", 'we', "we're", 'they',
  'he', 'she', 'it', "it's", "that's", "what's", "how's", "there's", 'this', 'that', 'these',
  'those', 'my', 'your', 'our', 'their', 'his', 'her', 'me', 'us', 'them', 'not', "don't",
  "didn't", "can't", "won't", 'just', 'very', 'really', 'too', 'also', 'like', 'about', 'out',
  'up', 'down', 'over', 'then', 'now', 'here', 'there', 'well', 'oh', 'hey', 'yeah', 'yes',
  'no', 'what', 'how', 'why', 'when', 'where', 'who', 'some', 'any', 'all', 'one', 'got', 'get',
  // French
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'ou', 'mais', 'je', 'tu', 'il',
  'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'est', 'sont', 'suis', 'es', 'ai', 'as', 'pas',
  'ne', 'que', 'qui', 'pour', 'dans', 'sur', 'avec', 'très', 'bien', 'ça', 'ce', 'cette', 'ces',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes',
  // Spanish
  'el', 'los', 'las', 'unos', 'unas', 'y', 'pero', 'si', 'en', 'con', 'por', 'para', 'del',
  'al', 'es', 'son', 'soy', 'eres', 'está', 'estás', 'muy', 'más', 'como', 'qué', 'cómo',
  'cuando', 'donde', 'yo', 'tú', 'él', 'ella', 'mi', 'tu', 'su', 'me', 'te', 'se', 'lo',
  // German
  'der', 'die', 'das', 'ein', 'eine', 'und', 'oder', 'aber', 'ich', 'du', 'er', 'sie', 'es',
  'wir', 'ihr', 'ist', 'sind', 'bin', 'bist', 'hat', 'habe', 'hast', 'nicht', 'auch', 'mit',
  'für', 'auf', 'an', 'zu', 'von', 'wie', 'was', 'wo', 'wann', 'sehr', 'gut', 'mal', 'ja',
  'nein', 'na', 'so', 'da',
]);

const REPEAT_REQUEST_PATTERNS: readonly RegExp[] = [
  // English
  /\b(repeat|say\s+that\s+again|come\s+again|one\s+more\s+time|say\s+it\s+again|slower|slow\s+down|didn'?t\s+(?:catch|hear|get)|say\s+again|pardon)\b/i,
  // Japanese
  /(もう一回|もういちど|もう一度|ゆっくり|聞き取れ|ききとれ|言って)/u,
  // Chinese / Cantonese
  /(再说一遍|再說一遍|再说一次|再說一次|再講一次|再讲一次|慢一点|慢一點|慢啲|没听清|沒聽清|聽唔清|听不清|听不懂|聽唔明)/u,
  // French
  /\b(répète|répéter|plus\s+lentement|encore\s+une\s+fois|pas\s+compris|redire)\b/i,
  // Spanish
  /\b(repite|repetir|más\s+despacio|otra\s+vez|no\s+entendí)\b/i,
  // German
  /\b(wiederhol\w*|noch\s+einmal|nochmal|langsamer|nicht\s+verstanden)\b/i,
  // Korean
  /(다시\s*한\s*번|천천히|못\s*들었|한\s*번\s*더)/u,
];

export type RepetitionReason =
  | 'internal_loop'
  | 'duplicate_reply'
  | 'repeated_question'
  | 'repeated_sentence'
  | 'overused_phrase';

export interface RepetitionDetectionResult {
  isRepetitive: boolean;
  reason?: RepetitionReason;
  matchedSnippet?: string;
  similarity?: number;
}

export interface DetectRepetitionOptions {
  /** Learner's latest message (words mentioned by the learner are allowed to be echoed). */
  learnerText?: string;
  language?: LanguageCode;
  /** How many recent penpal turns to compare against (default 4). */
  lookbackPenpalTurns?: number;
}

export function normalizeTextForRepetition(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(NON_WORD_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces normalized comparison tokens:
 * - Space-delimited Latin/Korean words -> word tokens
 * - Unspaced CJK/Kana runs -> overlapping 2-char bigrams (or whole token if <= 2 chars)
 */
export function tokenizeForComparison(text: string): string[] {
  const normalized = normalizeTextForRepetition(text);
  if (!normalized) return [];

  const tokens: string[] = [];
  for (const part of normalized.split(' ')) {
    if (!part) continue;
    if (CJK_KANA_HANGUL_REGEX.test(part)) {
      const chars = Array.from(part);
      if (chars.length <= 2) {
        tokens.push(part);
      } else {
        for (let i = 0; i < chars.length - 1; i += 1) {
          tokens.push(chars[i] + chars[i + 1]);
        }
      }
    } else {
      tokens.push(part);
    }
  }
  return tokens;
}

function jaccardSimilarity(tokensA: readonly string[], tokensB: readonly string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function containmentRatio(candidateTokens: readonly string[], referenceTokens: readonly string[]): number {
  if (candidateTokens.length === 0 || referenceTokens.length === 0) return 0;
  const candSet = new Set(candidateTokens);
  const refSet = new Set(referenceTokens);
  let matched = 0;
  for (const token of candSet) {
    if (refSet.has(token)) matched += 1;
  }
  return candSet.size > 0 ? matched / candSet.size : 0;
}

interface ExtractedSentence {
  raw: string;
  normalized: string;
  tokens: string[];
  isQuestion: boolean;
  isSubstantive: boolean;
}

function extractSentences(text: string): ExtractedSentence[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const matches = trimmed.match(/[^.!?。！？\n]+[.!?。！？]?/g) ?? [trimmed];
  const sentences: ExtractedSentence[] = [];
  for (const rawPiece of matches) {
    const raw = rawPiece.trim();
    if (!raw) continue;
    const normalized = normalizeTextForRepetition(raw);
    if (!normalized) continue;
    const tokens = tokenizeForComparison(raw);
    const isQuestion = /[?？]\s*$/.test(raw);
    const nonSpaceLen = normalized.replace(/\s+/g, '').length;
    const hasCjk = CJK_KANA_HANGUL_REGEX.test(normalized);
    const wordCount = normalized.split(' ').filter(Boolean).length;
    const isSubstantive = hasCjk ? nonSpaceLen >= 7 : wordCount >= 4;
    sentences.push({
      raw,
      normalized,
      tokens,
      isQuestion,
      isSubstantive,
    });
  }
  return sentences;
}

/**
 * Extracts content-bearing multi-word Latin bigrams (e.g. "sweet tea", "sunday gravy",
 * "iced latte") and 2–3 char CJK content substrings so we can spot phrases a penpal
 * keeps repeating turn after turn even when surrounding words change.
 */
function extractContentPhrases(text: string): Set<string> {
  const normalized = normalizeTextForRepetition(text);
  const phrases = new Set<string>();
  if (!normalized) return phrases;

  const words = normalized.split(' ').filter(Boolean);
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (CJK_KANA_HANGUL_REGEX.test(w)) {
      const chars = Array.from(w);
      if (chars.length >= 3) {
        // 3-char CJK/Kana windows catch specific repeated topics (e.g. 珍珠奶茶, 胡辣汤, 烧烤摊)
        for (let j = 0; j <= chars.length - 3; j += 1) {
          phrases.add(chars.slice(j, j + 3).join(''));
        }
      }
    } else if (i + 1 < words.length && !CJK_KANA_HANGUL_REGEX.test(words[i + 1])) {
      const w1 = w;
      const w2 = words[i + 1];
      if (
        w1.length >= 3 &&
        w2.length >= 3 &&
        !LATIN_STOPWORDS.has(w1) &&
        !LATIN_STOPWORDS.has(w2)
      ) {
        phrases.add(`${w1} ${w2}`);
      }
    }
  }
  return phrases;
}

function detectInternalLoop(candidateReply: string): RepetitionDetectionResult | null {
  const sentences = extractSentences(candidateReply);
  for (let i = 0; i < sentences.length; i += 1) {
    for (let j = i + 1; j < sentences.length; j += 1) {
      const a = sentences[i];
      const b = sentences[j];
      if (a.tokens.length < 3 || b.tokens.length < 3) continue;
      const sim = jaccardSimilarity(a.tokens, b.tokens);
      if (a.normalized === b.normalized || sim >= 0.78) {
        return {
          isRepetitive: true,
          reason: 'internal_loop',
          matchedSnippet: b.raw,
          similarity: sim,
        };
      }
    }
  }

  // Detect repeated 4-word Latin n-grams inside the same reply (classic LLM stutter)
  const normalized = normalizeTextForRepetition(candidateReply);
  const words = normalized.split(' ').filter(Boolean);
  if (words.length >= 8 && !CJK_KANA_HANGUL_REGEX.test(normalized)) {
    const seen = new Set<string>();
    for (let i = 0; i <= words.length - 4; i += 1) {
      const gram = words.slice(i, i + 4).join(' ');
      if (seen.has(gram)) {
        return {
          isRepetitive: true,
          reason: 'internal_loop',
          matchedSnippet: gram,
          similarity: 1,
        };
      }
      seen.add(gram);
    }
  }

  return null;
}

/**
 * Returns true when the learner explicitly asked the penpal to repeat or speak slower,
 * in which case echoing an earlier reply is helpful and should NOT be blocked.
 */
export function isUserAskingToRepeat(learnerText?: string): boolean {
  if (!learnerText || !learnerText.trim()) return false;
  return REPEAT_REQUEST_PATTERNS.some((pattern) => pattern.test(learnerText));
}

function getRecentPenpalMessages(history: readonly TurnMessage[], limit: number): TurnMessage[] {
  const penpalTurns = history.filter((m) => m.role === 'penpal' && m.text.trim().length > 0);
  return penpalTurns.slice(-limit).reverse();
}

/**
 * Collects content phrases the penpal has ALREADY used across >= 2 of the last 3 penpal turns
 * (excluding anything the learner explicitly mentioned in their latest turn).
 */
export function findOverusedPenpalPhrases(
  history: readonly TurnMessage[],
  learnerText?: string,
): string[] {
  const recentPenpal = getRecentPenpalMessages(history, 3);
  if (recentPenpal.length < 2) return [];

  const learnerNormalized = learnerText ? normalizeTextForRepetition(learnerText) : '';
  const counts = new Map<string, number>();

  for (const msg of recentPenpal) {
    const phrases = extractContentPhrases(msg.text);
    for (const phrase of phrases) {
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
  }

  const overused: string[] = [];
  for (const [phrase, count] of counts.entries()) {
    if (count >= 2 && (!learnerNormalized || !learnerNormalized.includes(phrase))) {
      overused.push(phrase);
    }
  }
  return overused.slice(0, 6);
}

/**
 * Deterministic, pure-TS check for whether a candidate penpal reply is stuck in a loop:
 * 1. Internal self-loop (repeated sentence or 4-word stutter within the reply)
 * 2. Near-duplicate of one of the penpal's last 4 replies
 * 3. Repeated follow-up question already asked in the last 4 penpal turns
 * 4. Repeated substantive sentence from a recent penpal turn
 * 5. Overused content phrase used in >=2 of the last 3 penpal turns and repeated a 3rd time
 *    (when not mentioned by the learner)
 */
export function detectPenpalReplyRepetition(
  candidateReply: string,
  history: readonly TurnMessage[],
  options?: DetectRepetitionOptions,
): RepetitionDetectionResult {
  const trimmed = candidateReply.trim();
  if (!trimmed) {
    return { isRepetitive: false };
  }

  if (isUserAskingToRepeat(options?.learnerText)) {
    return { isRepetitive: false };
  }

  const internalLoop = detectInternalLoop(trimmed);
  if (internalLoop) {
    return internalLoop;
  }

  const lookback = options?.lookbackPenpalTurns ?? 4;
  const recentPenpal = getRecentPenpalMessages(history, lookback);
  if (recentPenpal.length === 0) {
    return { isRepetitive: false };
  }

  const candNormalized = normalizeTextForRepetition(trimmed);
  const candTokens = tokenizeForComparison(trimmed);
  const candSentences = extractSentences(trimmed);

  // 2. Whole-reply near-duplicate check
  for (const prev of recentPenpal) {
    const prevNormalized = normalizeTextForRepetition(prev.text);
    const prevTokens = tokenizeForComparison(prev.text);

    if (candNormalized.length >= 6 && candNormalized === prevNormalized) {
      return {
        isRepetitive: true,
        reason: 'duplicate_reply',
        matchedSnippet: prev.text.trim(),
        similarity: 1,
      };
    }

    if (candTokens.length >= 4 && prevTokens.length >= 4) {
      const sim = jaccardSimilarity(candTokens, prevTokens);
      if (sim >= 0.56) {
        return {
          isRepetitive: true,
          reason: 'duplicate_reply',
          matchedSnippet: prev.text.trim(),
          similarity: sim,
        };
      }
      const containment = containmentRatio(candTokens, prevTokens);
      if (candTokens.length >= 5 && containment >= 0.74) {
        return {
          isRepetitive: true,
          reason: 'duplicate_reply',
          matchedSnippet: prev.text.trim(),
          similarity: containment,
        };
      }
    }
  }

  // 3 & 4. Repeated follow-up question or repeated substantive sentence
  for (const prev of recentPenpal) {
    const prevSentences = extractSentences(prev.text);

    for (const cSent of candSentences) {
      if (cSent.tokens.length < 3) continue;

      for (const pSent of prevSentences) {
        if (pSent.tokens.length < 3) continue;
        const sim = jaccardSimilarity(cSent.tokens, pSent.tokens);

        if (cSent.isQuestion && pSent.isQuestion) {
          if (cSent.normalized === pSent.normalized || sim >= 0.6) {
            return {
              isRepetitive: true,
              reason: 'repeated_question',
              matchedSnippet: cSent.raw,
              similarity: sim,
            };
          }
        }

        if (cSent.isSubstantive && pSent.isSubstantive) {
          if (cSent.normalized === pSent.normalized || sim >= 0.75) {
            return {
              isRepetitive: true,
              reason: 'repeated_sentence',
              matchedSnippet: cSent.raw,
              similarity: sim,
            };
          }
        }
      }
    }
  }

  // 5. Overused topic/prop phrase repeated for a 3rd+ time (unless learner brought it up)
  const overusedPhrases = findOverusedPenpalPhrases(history, options?.learnerText);
  if (overusedPhrases.length > 0) {
    const candPhrases = extractContentPhrases(trimmed);
    for (const phrase of overusedPhrases) {
      if (candPhrases.has(phrase)) {
        return {
          isRepetitive: true,
          reason: 'overused_phrase',
          matchedSnippet: phrase,
          similarity: 1,
        };
      }
    }
  }

  return { isRepetitive: false };
}

/**
 * Builds a concise, low-token preventive reminder appended to per-turn prompts so Gemini
 * sees its recent questions/overused phrases up front and avoids repeating them on the first pass.
 */
export function buildAntiRepetitionPromptNote(
  history: readonly TurnMessage[],
  learnerText?: string,
): string {
  const recentPenpal = getRecentPenpalMessages(history, 3);
  if (recentPenpal.length === 0) return '';

  const recentQuestions: string[] = [];
  const seenQuestions = new Set<string>();
  for (const msg of recentPenpal) {
    for (const sent of extractSentences(msg.text)) {
      if (sent.isQuestion && sent.tokens.length >= 3 && !seenQuestions.has(sent.normalized)) {
        seenQuestions.add(sent.normalized);
        recentQuestions.push(`"${sent.raw}"`);
        if (recentQuestions.length >= 2) break;
      }
    }
    if (recentQuestions.length >= 2) break;
  }

  const overusedPhrases = findOverusedPenpalPhrases(history, learnerText);
  const parts: string[] = [];
  if (recentQuestions.length > 0) {
    parts.push(`already asked (${recentQuestions.join(', ')})`);
  }
  if (overusedPhrases.length > 0) {
    parts.push(
      `already repeated phrases (${overusedPhrases.slice(0, 4).map((p) => `"${p}"`).join(', ')})`,
    );
  }

  if (parts.length === 0) {
    return 'FRESHNESS RULE: Use a fresh reaction and a new follow-up question — do NOT repeat sentences or questions from your previous replies above.';
  }

  return `FRESHNESS RULE: Do NOT repeat what you ${parts.join(' or ')}. React freshly to the learner's newest message with different wording and a brand-new angle.`;
}
