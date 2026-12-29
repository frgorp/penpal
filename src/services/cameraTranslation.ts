import { normalizeSegments } from '@/services/penpalPrompt';
import type {
  CameraDetectedBlock,
  CameraDetectedWord,
  CameraTranslationResult,
  LanguageCode,
  NormalizedBox,
} from '@/types/penpal';
import { clampNormalizedBox } from '@/utils/cameraGeometry';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;
const SUPPORTED_LANGUAGES = new Set<string>(['ja', 'fr', 'zh-TW', 'zh-HEN', 'zh-LM']);

const NORMALIZED_BOX_SCHEMA = {
  type: 'OBJECT',
  properties: {
    ymin: { type: 'NUMBER' },
    xmin: { type: 'NUMBER' },
    ymax: { type: 'NUMBER' },
    xmax: { type: 'NUMBER' },
  },
  required: ['ymin', 'xmin', 'ymax', 'xmax'],
};

const TEXT_SEGMENT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    text: { type: 'STRING' },
    reading: { type: 'STRING', nullable: true },
  },
  required: ['text'],
};

const CAMERA_WORD_SCHEMA = {
  type: 'OBJECT',
  properties: {
    text: { type: 'STRING' },
    reading: { type: 'STRING', nullable: true },
    meaning: { type: 'STRING' },
    note: { type: 'STRING', nullable: true },
    box: {
      ...NORMALIZED_BOX_SCHEMA,
      nullable: true,
    },
  },
  required: ['text', 'meaning'],
};

export const GEMINI_CAMERA_TRANSLATION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    detectedLanguage: {
      type: 'STRING',
      enum: ['ja', 'fr', 'zh-TW', 'zh-HEN', 'zh-LM', 'other'],
    },
    sceneSummary: { type: 'STRING' },
    fullTranslation: { type: 'STRING' },
    blocks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          originalText: { type: 'STRING' },
          segments: {
            type: 'ARRAY',
            items: TEXT_SEGMENT_SCHEMA,
          },
          translation: { type: 'STRING' },
          box: NORMALIZED_BOX_SCHEMA,
          words: {
            type: 'ARRAY',
            items: CAMERA_WORD_SCHEMA,
          },
        },
        required: ['originalText', 'segments', 'translation', 'box', 'words'],
      },
    },
    words: {
      type: 'ARRAY',
      items: CAMERA_WORD_SCHEMA,
    },
  },
  required: ['detectedLanguage', 'sceneSummary', 'fullTranslation', 'blocks'],
};

export function buildCameraTranslationPrompt(
  preferredLanguage: LanguageCode,
  mode: 'live' | 'capture',
): string {
  const languageGuidanceByCode: Record<LanguageCode, string> = {
    ja: `Preferred language: Japanese (日本語, code "ja").
- Preserve Japanese text naturally (kanji, hiragana, katakana).
- For EVERY segment in "segments" containing kanji and EVERY Japanese word in "words" containing kanji, include hiragana Furigana in "reading" (e.g. "本日" -> "ほんじつ", "抹茶" -> "まっちゃ").
- Omit "reading" for pure hiragana, katakana, English words, numbers, or punctuation.`,
    fr: `Preferred language: French (Français, code "fr").
- Preserve French accents and natural spelling (é, è, ê, ç, œ, etc.).
- Split French "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for French.`,
    'zh-TW': `Preferred language: Traditional Chinese (繁體中文, code "zh-TW") as used in Taiwan.
- STRICTLY use Traditional Chinese characters (繁體中文) everywhere — NEVER output Simplified Chinese characters.
- Split "segments" into natural word chunks (e.g. "古早味", "紅茶", "珍珠奶茶").
- For EVERY segment or word containing Chinese characters, include tone-marked Hanyu Pinyin in "reading" (e.g. "zhēnzhū nǎichá", "bàntáng wéibīng").
- Omit "reading" for English words, numbers, or punctuation.`,
    'zh-HEN': `Preferred language: Henan Dialect (河南话 / 中原官话, code "zh-HEN").
- Preserve authentic, warm Henan dialect expressions (such as 中, 俺, 弄啥嘞, 得劲, 胡辣汤, 管饱, 咋样) in everyday Simplified Chinese characters.
- Split "segments" into natural word/phrase chunks so each piece can be tapped to hear.
- For EVERY segment or word containing Chinese characters, include clear tone-marked Pinyin in "reading" (e.g. "húlàtāng", "déjìn", "zhōng").
- Omit "reading" for English words, numbers, or punctuation.
- When a sign uses regional Henan expressions or local food names, share a warm everyday cultural note explaining the local flavor.`,
    'zh-LM': `Preferred language: Street Chinese (流氓中文 / cheeky colloquial Mandarin, code "zh-LM").
- Preserve cheeky urban street-slang expressions, night-stall BBQ menus, and playful posters (such as 撸串, 老铁, 哥们儿, 整两串, 别怂, 摆烂, 靠谱, 吃瓜, 别装蒜) in everyday Simplified Chinese characters.
- Split "segments" into natural word/phrase chunks so each piece can be tapped to hear.
- For EVERY segment or word containing Chinese characters, include clear tone-marked Pinyin in "reading" (including erhua 儿化音 like "gēmenr", "zhěngdiǎnr", "lūchuàn").
- Omit "reading" for English words, numbers, or punctuation.
- Share a funny, culturally authentic street-slang "note" explaining the vibe and everyday usage (always playful and safe, zero slurs).`,
  };

  const modeGuidance =
    mode === 'capture'
      ? `Mode: CAPTURE (frozen photo deep exploration).
- Read ALL clearly visible text blocks in the photo (signs, menus, book pages, labels, boards, handwritten notes).
- Inside each block's "words" array, extract granular word-by-word entries so the learner can tap ANY specific word on the frozen photo to hear it pronounced, inspect its meaning, and save it to their phrasebook.
- Give each word a tight, accurate normalized bounding box ("box") matching where that word appears inside the image, plus a warm, friendly everyday "note" when helpful.`
      : `Mode: LIVE (quick viewfinder scan).
- Prioritize speed and clarity for a live camera overlay.
- Detect the clearest, most prominent text blocks with clean bounding boxes and natural English translations.
- Inside each block's "words" array, include only the top 1 to 3 most useful or interesting words so the overlay stays light and fast.`;

  return `You are Penpal's warm, curious Camera Lens helper. You help learners pick up languages organically in the real world — like walking around town with a friendly local penpal pointing at signs, menus, book pages, and shop labels.

${languageGuidanceByCode[preferredLanguage]}

${modeGuidance}

Bounding box rules:
- Use normalized 0..1000 image coordinates where 0 is the top/left edge and 1000 is the bottom/right edge.
- Every box must be an object {"ymin": number, "xmin": number, "ymax": number, "xmax": number} with ymin < ymax and xmin < xmax.
- Place each block's "box" tightly around that line or group of text, and place each word's "box" tightly around that specific word.

Tone & Penpal philosophy:
- Keep "sceneSummary" short and cozy (e.g. "Kyoto café chalkboard menu" or "Taipei night market drink stall").
- Keep translations natural and conversational — how a real friend would explain the sign, not stiff machine translation.
- Keep "note" warm, playful, and cultural (e.g. "Locals say 半糖微冰 for half sugar, light ice!").
- NEVER use textbook grammar jargon (no "particle", "conjugation", "grammar error", "nominalizer", etc.).
- Put extracted words inside each block's "words" array (you may leave top-level "words" empty to avoid repetition).
- Set "detectedLanguage" to "ja", "fr", "zh-TW", "zh-HEN", "zh-LM", or "other".
- If there is NO readable text in the image (or it is too blurry/dark to read), return "blocks": [], "words": [], "fullTranslation": "", and a warm friendly "sceneSummary" like "No clear text spotted yet — try moving a little closer."

Return ONLY valid JSON matching the requested schema.`;
}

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

function parseFiniteCoord(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function parseNormalizedBox(raw: unknown): NormalizedBox | undefined {
  if (Array.isArray(raw) && raw.length >= 4) {
    const ymin = parseFiniteCoord(raw[0]);
    const xmin = parseFiniteCoord(raw[1]);
    const ymax = parseFiniteCoord(raw[2]);
    const xmax = parseFiniteCoord(raw[3]);
    if (
      ymin !== undefined &&
      xmin !== undefined &&
      ymax !== undefined &&
      xmax !== undefined
    ) {
      return clampNormalizedBox({ ymin, xmin, ymax, xmax });
    }
    return undefined;
  }

  if (raw && typeof raw === 'object') {
    const candidate = raw as Record<string, unknown>;
    const ymin = parseFiniteCoord(candidate.ymin);
    const xmin = parseFiniteCoord(candidate.xmin);
    const ymax = parseFiniteCoord(candidate.ymax);
    const xmax = parseFiniteCoord(candidate.xmax);
    if (
      ymin !== undefined ||
      xmin !== undefined ||
      ymax !== undefined ||
      xmax !== undefined
    ) {
      return clampNormalizedBox({ ymin, xmin, ymax, xmax });
    }
  }

  return undefined;
}

function unionBoxes(boxes: NormalizedBox[]): NormalizedBox | undefined {
  if (boxes.length === 0) {
    return undefined;
  }
  let ymin = 1000;
  let xmin = 1000;
  let ymax = 0;
  let xmax = 0;
  for (const box of boxes) {
    if (box.ymin < ymin) ymin = box.ymin;
    if (box.xmin < xmin) xmin = box.xmin;
    if (box.ymax > ymax) ymax = box.ymax;
    if (box.xmax > xmax) xmax = box.xmax;
  }
  return clampNormalizedBox({ ymin, xmin, ymax, xmax });
}

function sanitizeWordReading(
  rawReading: unknown,
  text: string,
  language: LanguageCode,
): string | undefined {
  if (typeof rawReading !== 'string') {
    return undefined;
  }
  const reading = rawReading.trim();
  if (!reading || reading === text) {
    return undefined;
  }
  const supportsReading =
    language === 'ja' || language === 'zh-TW' || language === 'zh-HEN' || language === 'zh-LM';
  if (!supportsReading || !CJK_IDEOGRAPH_REGEX.test(text)) {
    return undefined;
  }
  return reading;
}

function parseWordItem(
  raw: unknown,
  fallbackId: string,
  language: LanguageCode,
): CameraDetectedWord | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const item = raw as Record<string, unknown>;
  const text = typeof item.text === 'string' ? item.text.trim() : '';
  if (!text) {
    return null;
  }

  const meaning = typeof item.meaning === 'string' ? item.meaning.trim() : '';
  const reading = sanitizeWordReading(item.reading, text, language);
  const note =
    typeof item.note === 'string' && item.note.trim().length > 0 ? item.note.trim() : undefined;
  const box = parseNormalizedBox(item.box ?? item.box_2d);
  const id =
    typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : fallbackId;

  return {
    id,
    text,
    ...(reading ? { reading } : {}),
    meaning,
    ...(note ? { note } : {}),
    ...(box ? { box } : {}),
  };
}

function deduplicateWords(words: CameraDetectedWord[]): CameraDetectedWord[] {
  const byKey = new Map<string, CameraDetectedWord>();

  for (const word of words) {
    const key = word.text.trim().toLowerCase();
    if (!key) continue;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, word);
      continue;
    }

    byKey.set(key, {
      ...existing,
      reading: existing.reading ?? word.reading,
      meaning: existing.meaning || word.meaning,
      note: existing.note ?? word.note,
      box: existing.box ?? word.box,
    });
  }

  return Array.from(byKey.values());
}

function resolveDetectedLanguage(
  rawLanguage: unknown,
  fallbackLanguage: LanguageCode,
): LanguageCode | 'other' {
  if (typeof rawLanguage === 'string') {
    const trimmed = rawLanguage.trim();
    if (trimmed === 'other') {
      return 'other';
    }
    if (SUPPORTED_LANGUAGES.has(trimmed)) {
      return trimmed as LanguageCode;
    }
  }
  return fallbackLanguage;
}

export function parseCameraTranslationResponse(
  rawText: string,
  fallbackLanguage: LanguageCode,
): CameraTranslationResult {
  const jsonText = stripJsonFences(rawText);
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;

  const detectedLanguage = resolveDetectedLanguage(parsed.detectedLanguage, fallbackLanguage);
  const segmentLanguage: LanguageCode =
    detectedLanguage === 'other' ? fallbackLanguage : detectedLanguage;

  const rawBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
  const blocks: CameraDetectedBlock[] = [];
  const collectedWords: CameraDetectedWord[] = [];

  for (let blockIdx = 0; blockIdx < rawBlocks.length; blockIdx += 1) {
    const rawBlock = rawBlocks[blockIdx];
    if (!rawBlock || typeof rawBlock !== 'object') {
      continue;
    }
    const candidate = rawBlock as Record<string, unknown>;
    const originalText =
      typeof candidate.originalText === 'string' ? candidate.originalText.trim() : '';
    if (!originalText) {
      continue;
    }

    const rawBlockWords = Array.isArray(candidate.words) ? candidate.words : [];
    const blockWords: CameraDetectedWord[] = [];
    for (let wordIdx = 0; wordIdx < rawBlockWords.length; wordIdx += 1) {
      const parsedWord = parseWordItem(
        rawBlockWords[wordIdx],
        `cam_word_${blockIdx}_${wordIdx}`,
        segmentLanguage,
      );
      if (parsedWord) {
        blockWords.push(parsedWord);
        collectedWords.push(parsedWord);
      }
    }

    const wordBoxes = blockWords
      .map((w) => w.box)
      .filter((box): box is NormalizedBox => box !== undefined);
    const box =
      parseNormalizedBox(candidate.box ?? candidate.box_2d) ??
      unionBoxes(wordBoxes) ??
      clampNormalizedBox({});

    const translation =
      typeof candidate.translation === 'string' ? candidate.translation.trim() : '';
    const id =
      typeof candidate.id === 'string' && candidate.id.trim().length > 0
        ? candidate.id.trim()
        : `cam_block_${blockIdx}`;

    blocks.push({
      id,
      originalText,
      segments: normalizeSegments(candidate.segments, originalText, segmentLanguage),
      translation,
      box,
      words: blockWords,
    });
  }

  const rawTopWords = Array.isArray(parsed.words) ? parsed.words : [];
  for (let idx = 0; idx < rawTopWords.length; idx += 1) {
    const parsedWord = parseWordItem(rawTopWords[idx], `cam_word_top_${idx}`, segmentLanguage);
    if (parsedWord) {
      collectedWords.push(parsedWord);
    }
  }

  const words = deduplicateWords(collectedWords);

  const rawSceneSummary =
    typeof parsed.sceneSummary === 'string' ? parsed.sceneSummary.trim() : '';
  const sceneSummary =
    rawSceneSummary ||
    (blocks.length === 0
      ? 'No readable text spotted yet — try moving a little closer to a sign or menu.'
      : 'Spotted text in your view');

  const rawFullTranslation =
    typeof parsed.fullTranslation === 'string' ? parsed.fullTranslation.trim() : '';
  const fullTranslation =
    rawFullTranslation ||
    blocks
      .map((block) => block.translation)
      .filter((line) => line.length > 0)
      .join('\n');

  return {
    detectedLanguage,
    sceneSummary,
    fullTranslation,
    blocks,
    words,
  };
}

interface GeminiErrorBody {
  error?: {
    message?: string;
    status?: string;
    code?: number;
  };
}

interface GeminiGenerateContentResponse {
  candidates?: {
    content?: {
      parts?: {
        text?: string;
      }[];
    };
  }[];
  error?: GeminiErrorBody['error'];
}

function buildApiErrorMessage(status: number, body: GeminiErrorBody | null): string {
  const apiMessage = body?.error?.message;
  if (status === 400 && apiMessage?.toLowerCase().includes('api key')) {
    return 'Your Gemini API key looks invalid. Double-check it in Settings.';
  }
  if (status === 401 || status === 403) {
    return 'Gemini rejected the API key. Check your key permissions in Google AI Studio.';
  }
  if (status === 429) {
    return 'Gemini rate limit reached. Wait a few seconds and try scanning again.';
  }
  return apiMessage
    ? `Gemini error (${status}): ${apiMessage}`
    : `Gemini request failed with status ${status}.`;
}

function stripBase64DataUrlPrefix(base64: string): string {
  const trimmed = base64.trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

export interface TranslateCameraImageParams {
  apiKey: string;
  model: string;
  imageBase64: string;
  mimeType: string;
  preferredLanguage: LanguageCode;
  mode: 'live' | 'capture';
  signal?: AbortSignal;
}

export async function translateCameraImageWithGemini(
  params: TranslateCameraImageParams,
): Promise<CameraTranslationResult> {
  const trimmedKey = params.apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Add your Gemini API key in Settings to use Camera Lens.');
  }

  const cleanBase64 = stripBase64DataUrlPrefix(params.imageBase64);
  if (!cleanBase64) {
    throw new Error('No camera image data was provided to translate.');
  }

  const systemInstruction = buildCameraTranslationPrompt(params.preferredLanguage, params.mode);
  const userInstruction =
    params.mode === 'capture'
      ? 'Examine this captured photo carefully. Detect all visible text blocks and break them into granular tappable words with tight 0..1000 bounding boxes, readings, natural translations, and friendly cultural notes.'
      : 'Quickly scan this live camera frame. Detect the main visible text blocks with clean 0..1000 bounding boxes, natural translations, and top key words.';

  const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(params.model.trim())}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: params.signal,
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: userInstruction },
            {
              inlineData: {
                mimeType: params.mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: params.mode === 'live' ? 0.2 : 0.3,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_CAMERA_TRANSLATION_SCHEMA,
      },
    }),
  });

  const data = (await response.json().catch(() => null)) as GeminiGenerateContentResponse | null;
  if (!response.ok || !data) {
    throw new Error(buildApiErrorMessage(response.status, data));
  }

  const textPart = data.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;

  if (!textPart) {
    throw new Error('Gemini did not return a translation for this camera frame.');
  }

  return parseCameraTranslationResponse(textPart, params.preferredLanguage);
}
