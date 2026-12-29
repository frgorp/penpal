import assert from 'node:assert/strict';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import { ALL_LANGUAGES } from '../src/languages/registry.ts';
import {
  buildCameraTranslationPrompt,
  GEMINI_CAMERA_TRANSLATION_SCHEMA,
  parseCameraTranslationResponse,
  translateCameraImageWithGemini,
} from '../src/services/cameraTranslation.ts';
import type { CameraDetectedWord, LanguageCode } from '../src/types/penpal.ts';
import {
  clampNormalizedBox,
  findHitWordAtPoint,
  projectNormalizedBoxToFrame,
} from '../src/utils/cameraGeometry.ts';

// ---------------------------------------------------------------------------
// cameraGeometry.ts tests
// ---------------------------------------------------------------------------

test('clampNormalizedBox clamps bounds to [0, 1000], fixes inverted coords, and ensures positive span', () => {
  assert.deepEqual(
    clampNormalizedBox({ ymin: 120, xmin: 240, ymax: 480, xmax: 760 }),
    { ymin: 120, xmin: 240, ymax: 480, xmax: 760 },
  );

  // Out-of-bounds clamping
  assert.deepEqual(
    clampNormalizedBox({ ymin: -50, xmin: -10, ymax: 1400, xmax: 1025 }),
    { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 },
  );

  // Inverted min/max
  assert.deepEqual(
    clampNormalizedBox({ ymin: 700, xmin: 800, ymax: 200, xmax: 300 }),
    { ymin: 200, xmin: 300, ymax: 700, xmax: 800 },
  );

  // Zero-area boxes guarantee ymax > ymin and xmax > xmin
  const midCollapsed = clampNormalizedBox({ ymin: 500, xmin: 500, ymax: 500, xmax: 500 });
  assert.ok(midCollapsed.ymax > midCollapsed.ymin);
  assert.ok(midCollapsed.xmax > midCollapsed.xmin);
  assert.ok(midCollapsed.ymin >= 0 && midCollapsed.ymax <= 1000);

  const edgeCollapsed = clampNormalizedBox({ ymin: 1000, xmin: 1000, ymax: 1000, xmax: 1000 });
  assert.equal(edgeCollapsed.ymin, 999);
  assert.equal(edgeCollapsed.ymax, 1000);
  assert.equal(edgeCollapsed.xmin, 999);
  assert.equal(edgeCollapsed.xmax, 1000);

  // Partial / non-finite fallback
  assert.deepEqual(
    clampNormalizedBox({ ymin: Number.NaN, xmin: undefined }),
    { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 },
  );
});

test('projectNormalizedBoxToFrame maps boxes accurately for direct, contain, and cover modes', () => {
  // Direct projection (no image dimensions)
  const direct = projectNormalizedBoxToFrame(
    { ymin: 250, xmin: 100, ymax: 750, xmax: 600 },
    400,
    200,
  );
  assert.deepEqual(direct, { left: 40, top: 50, width: 200, height: 100 });

  // Contain letterboxing: 1000x500 landscape image inside 400x400 square frame
  // Rendered image is 400x200 centered vertically (top offset = 100)
  const containLetterbox = projectNormalizedBoxToFrame(
    { ymin: 500, xmin: 250, ymax: 1000, xmax: 750 },
    400,
    400,
    1000,
    500,
    'contain',
  );
  assert.deepEqual(containLetterbox, { left: 100, top: 200, width: 200, height: 100 });

  // Contain pillarboxing: 500x1000 portrait image inside 400x400 square frame
  // Rendered image is 200x400 centered horizontally (left offset = 100)
  const containPillarbox = projectNormalizedBoxToFrame(
    { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 },
    400,
    400,
    500,
    1000,
    'contain',
  );
  assert.deepEqual(containPillarbox, { left: 100, top: 0, width: 200, height: 400 });

  // Cover horizontal cropping: 1000x500 landscape image inside 400x400 square frame
  // Rendered image is 800x400 with offsetX = -200; center [250..750] maps to [0..400]
  const coverCropped = projectNormalizedBoxToFrame(
    { ymin: 0, xmin: 250, ymax: 1000, xmax: 750 },
    400,
    400,
    1000,
    500,
    'cover',
  );
  assert.deepEqual(coverCropped, { left: 0, top: 0, width: 400, height: 400 });

  // Zero frame safety
  assert.deepEqual(
    projectNormalizedBoxToFrame({ ymin: 100, xmin: 100, ymax: 200, xmax: 200 }, 0, 400),
    { left: 0, top: 0, width: 0, height: 0 },
  );
});

test('findHitWordAtPoint handles exact hits, tap padding, smallest overlapping box, and misses', () => {
  const words: CameraDetectedWord[] = [
    {
      id: 'phrase_box',
      text: '抹茶ラテ',
      meaning: 'matcha latte',
      // In 400x400 frame -> left: 40, top: 40, width: 320, height: 80 (40..360, 40..120)
      box: { ymin: 100, xmin: 100, ymax: 300, xmax: 900 },
    },
    {
      id: 'matcha_box',
      text: '抹茶',
      reading: 'まっちゃ',
      meaning: 'matcha',
      // In 400x400 frame -> left: 40, top: 40, width: 120, height: 80 (40..160, 40..120)
      box: { ymin: 100, xmin: 100, ymax: 300, xmax: 400 },
    },
    {
      id: 'isolated_small',
      text: '店内',
      reading: 'てんない',
      meaning: 'dine-in',
      // In 400x400 frame -> left: 100, top: 280, width: 80, height: 40 (100..180, 280..320)
      box: { ymin: 700, xmin: 250, ymax: 800, xmax: 450 },
    },
    {
      id: 'no_box_word',
      text: 'ラテ',
      meaning: 'latte',
    },
  ];

  // Overlapping exact hit -> prefers smallest containing box ('matcha_box' over 'phrase_box')
  const overlapHit = findHitWordAtPoint(100, 80, words, 400, 400);
  assert.equal(overlapHit?.id, 'matcha_box');

  // Exact hit inside larger box outside inner box -> returns 'phrase_box'
  const outerHit = findHitWordAtPoint(250, 80, words, 400, 400);
  assert.equal(outerHit?.id, 'phrase_box');

  // Gentle padded hit (6px outside isolated_small right edge 180, within default 10px padding)
  const paddedHit = findHitWordAtPoint(186, 300, words, 400, 400);
  assert.equal(paddedHit?.id, 'isolated_small');

  // Miss (15px outside right edge 180, beyond 10px default padding)
  const miss = findHitWordAtPoint(195, 300, words, 400, 400);
  assert.equal(miss, null);

  // Respects contain letterboxing offset (1000x500 image in 400x400 frame -> top offset 100, height 200)
  // isolated_small ymin=700..800 -> top = 100 + 140 = 240 .. 260
  const containHit = findHitWordAtPoint(140, 250, words, 400, 400, 1000, 500, 'contain');
  assert.equal(containHit?.id, 'isolated_small');
  const containMissAtOldY = findHitWordAtPoint(140, 300, words, 400, 400, 1000, 500, 'contain');
  assert.equal(containMissAtOldY, null);
});

// ---------------------------------------------------------------------------
// cameraTranslation.ts tests
// ---------------------------------------------------------------------------

test('buildCameraTranslationPrompt covers all 6 languages and both live & capture modes', () => {
  const jaCapture = buildCameraTranslationPrompt('ja', 'capture');
  const frLive = buildCameraTranslationPrompt('fr', 'live');
  const zhTwCapture = buildCameraTranslationPrompt('zh-TW', 'capture');
  const zhHenLive = buildCameraTranslationPrompt('zh-HEN', 'live');
  const yueCapture = buildCameraTranslationPrompt('yue', 'capture');
  const zhLmCapture = buildCameraTranslationPrompt('zh-LM', 'capture');

  assert.match(jaCapture, /Furigana|hiragana/i);
  assert.match(jaCapture, /CAPTURE/i);
  assert.match(jaCapture, /word-by-word/i);
  assert.match(jaCapture, /0\.\.1000/);

  assert.match(frLive, /French/);
  assert.match(frLive, /LIVE/i);
  assert.match(frLive, /speed|fast|quick/i);

  assert.match(zhTwCapture, /繁體中文/);
  assert.match(zhTwCapture, /NEVER.*Simplified/i);
  assert.match(zhTwCapture, /Pinyin/i);

  assert.match(zhHenLive, /河南话/);
  assert.match(zhHenLive, /得劲|胡辣汤/);
  assert.match(zhHenLive, /Pinyin/i);

  assert.match(yueCapture, /粵語/);
  assert.match(yueCapture, /NEVER.*Simplified/i);
  assert.match(yueCapture, /Jyutping/i);
  assert.match(yueCapture, /凍檸茶|菠蘿油/);

  assert.match(zhLmCapture, /流氓中文/);
  assert.match(zhLmCapture, /撸串|靠谱/);
  assert.match(zhLmCapture, /Pinyin/i);

  // Confirm Penpal's anti-textbook principle is reinforced
  assert.match(jaCapture, /NEVER use textbook grammar jargon/i);

  // Confirm nativeLanguage propagates into Camera Lens prompt
  const jaForTwUser = buildCameraTranslationPrompt('ja', 'capture', 'zh-TW');
  assert.match(jaForTwUser, /Traditional Chinese \(繁體中文\)/);
  const frForKoUser = buildCameraTranslationPrompt('fr', 'live', 'ko');
  assert.match(frForKoUser, /Korean \(한국어\)/);

  // Confirm schema detectedLanguage enum dynamically tracks registry ALL_LANGUAGES
  assert.deepEqual(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum, [
    ...ALL_LANGUAGES,
    'other',
  ]);
});

test('GEMINI_CAMERA_TRANSLATION_SCHEMA defines expected structure', () => {
  assert.equal(GEMINI_CAMERA_TRANSLATION_SCHEMA.type, 'OBJECT');
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('yue'));
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('zh-LM'));
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.sceneSummary);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.fullTranslation);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.blocks);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.words);

  const blockProps = GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.blocks.items.properties;
  assert.deepEqual(blockProps.box.required, ['ymin', 'xmin', 'ymax', 'xmax']);
  assert.ok(blockProps.words.items.properties.reading);
  assert.ok(blockProps.words.items.properties.note);
});

test('parseCameraTranslationResponse handles fenced JSON, object & array boxes, normalization, and deduplication', () => {
  const raw = `\`\`\`json
  {
    "detectedLanguage": "ja",
    "sceneSummary": "Kyoto café sign",
    "fullTranslation": "Today's coffee and matcha latte",
    "blocks": [
      {
        "originalText": "本日のコーヒー",
        "segments": [
          { "text": "本日", "reading": "ほんじつ" },
          { "text": "の", "reading": "の" },
          { "text": "コーヒー", "reading": "こーひー" }
        ],
        "translation": "Today's coffee",
        "box": { "ymin": -20, "xmin": 100, "ymax": 280, "xmax": 1050 },
        "words": [
          {
            "text": "本日",
            "reading": "ほんじつ",
            "meaning": "today",
            "note": "Polite café wording",
            "box": [120, 110, 260, 360]
          },
          {
            "text": "コーヒー",
            "reading": "こーひー",
            "meaning": "coffee",
            "box": { "ymin": 120, "xmin": 420, "ymax": 260, "xmax": 880 }
          }
        ]
      },
      {
        "originalText": "抹茶コーヒー",
        "segments": [
          { "text": "抹茶", "reading": "まっちゃ" },
          { "text": "コーヒー" }
        ],
        "translation": "Matcha coffee",
        "box": [340, 100, 480, 900],
        "words": [
          {
            "text": "抹茶",
            "reading": "まっちゃ",
            "meaning": "matcha green tea",
            "box": [350, 120, 470, 440]
          },
          {
            "text": "コーヒー",
            "meaning": "coffee",
            "note": "Repeated in second block"
          }
        ]
      }
    ],
    "words": [
      {
        "text": "本日",
        "reading": "ほんじつ",
        "meaning": "today"
      }
    ]
  }
  \`\`\``;

  const parsed = parseCameraTranslationResponse(raw, 'ja');

  assert.equal(parsed.detectedLanguage, 'ja');
  assert.equal(parsed.sceneSummary, 'Kyoto café sign');
  assert.equal(parsed.blocks.length, 2);

  // Clamped object box on block 0
  assert.deepEqual(parsed.blocks[0].box, { ymin: 0, xmin: 100, ymax: 280, xmax: 1000 });
  // Array box on block 1
  assert.deepEqual(parsed.blocks[1].box, { ymin: 340, xmin: 100, ymax: 480, xmax: 900 });
  // Array box on word 0
  assert.deepEqual(parsed.blocks[0].words[0].box, { ymin: 120, xmin: 110, ymax: 260, xmax: 360 });

  // normalizeSegments keeps Furigana only on kanji
  assert.deepEqual(parsed.blocks[0].segments, [
    { text: '本日', reading: 'ほんじつ' },
    { text: 'の' },
    { text: 'コーヒー' },
  ]);

  // Word reading stripped on pure katakana, kept on kanji
  assert.equal(parsed.blocks[0].words[0].reading, 'ほんじつ');
  assert.equal(parsed.blocks[0].words[1].reading, undefined);

  // Flat deduplicated words across blocks + top-level words (本日, コーヒー, 抹茶 = 3 unique)
  assert.equal(parsed.words.length, 3);
  assert.deepEqual(
    parsed.words.map((w) => w.text),
    ['本日', 'コーヒー', '抹茶'],
  );
  // Deduplication merges missing note from later duplicate while keeping original box
  const coffee = parsed.words.find((w) => w.text === 'コーヒー');
  assert.equal(coffee?.note, 'Repeated in second block');
  assert.deepEqual(coffee?.box, { ymin: 120, xmin: 420, ymax: 260, xmax: 880 });
});

test('parseCameraTranslationResponse handles Pinyin filtering and empty no-text scenes gracefully', () => {
  const twRaw = JSON.stringify({
    detectedLanguage: 'zh-TW',
    sceneSummary: 'Drink menu',
    fullTranslation: '',
    blocks: [
      {
        originalText: '珍珠奶茶!',
        segments: [
          { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
          { text: '!', reading: '!' },
        ],
        translation: 'Bubble milk tea!',
        box: { ymin: 100, xmin: 100, ymax: 300, xmax: 800 },
        words: [
          { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá', meaning: 'bubble milk tea' },
        ],
      },
    ],
  });

  const twParsed = parseCameraTranslationResponse(twRaw, 'zh-TW');
  assert.deepEqual(twParsed.blocks[0].segments, [
    { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
    { text: '!' },
  ]);
  // Full translation falls back to joining block translations when empty
  assert.equal(twParsed.fullTranslation, 'Bubble milk tea!');

  // Cantonese (yue) preserves tone-numbered Jyutping & strips punctuation readings
  const yueRaw = JSON.stringify({
    detectedLanguage: 'yue',
    sceneSummary: 'Hong Kong cha chaan teng sign',
    fullTranslation: 'Iced lemon tea, no sugar!',
    blocks: [
      {
        originalText: '凍檸茶走甜！',
        segments: [
          { text: '凍檸茶', reading: 'dung3 ling4 caa4' },
          { text: '走甜', reading: 'zau2 tim4' },
          { text: '！', reading: '!' },
        ],
        translation: 'Iced lemon tea, no sugar!',
        box: { ymin: 100, xmin: 100, ymax: 300, xmax: 800 },
        words: [{ text: '凍檸茶', reading: 'dung3 ling4 caa4', meaning: 'iced lemon tea' }],
      },
    ],
  });
  const yueParsed = parseCameraTranslationResponse(yueRaw, 'yue');
  assert.equal(yueParsed.detectedLanguage, 'yue');
  assert.deepEqual(yueParsed.blocks[0].segments, [
    { text: '凍檸茶', reading: 'dung3 ling4 caa4' },
    { text: '走甜', reading: 'zau2 tim4' },
    { text: '！' },
  ]);
  assert.equal(yueParsed.words[0].reading, 'dung3 ling4 caa4');

  // Street Chinese (zh-LM) preserves tone-marked Pinyin & strips punctuation readings
  const lmRaw = JSON.stringify({
    detectedLanguage: 'zh-LM',
    sceneSummary: 'Back-alley BBQ sign',
    fullTranslation: 'Grab skewers first!',
    blocks: [
      {
        originalText: '先撸串！',
        segments: [
          { text: '先撸串', reading: 'xiān lūchuàn' },
          { text: '！', reading: '!' },
        ],
        translation: 'Grab skewers first!',
        box: { ymin: 100, xmin: 100, ymax: 300, xmax: 800 },
        words: [{ text: '撸串', reading: 'lūchuàn', meaning: 'eat BBQ skewers' }],
      },
    ],
  });
  const lmParsed = parseCameraTranslationResponse(lmRaw, 'zh-LM');
  assert.equal(lmParsed.detectedLanguage, 'zh-LM');
  assert.deepEqual(lmParsed.blocks[0].segments, [
    { text: '先撸串', reading: 'xiān lūchuàn' },
    { text: '！' },
  ]);
  assert.equal(lmParsed.words[0].reading, 'lūchuàn');

  // Empty / no readable text scene
  const emptyRaw = JSON.stringify({
    detectedLanguage: 'other',
    sceneSummary: '',
    fullTranslation: '',
    blocks: [],
    words: [],
  });
  const emptyParsed = parseCameraTranslationResponse(emptyRaw, 'fr');
  assert.equal(emptyParsed.detectedLanguage, 'other');
  assert.deepEqual(emptyParsed.blocks, []);
  assert.deepEqual(emptyParsed.words, []);
  assert.equal(emptyParsed.fullTranslation, '');
  assert.ok(emptyParsed.sceneSummary.length > 0);
});

test('translateCameraImageWithGemini calls Gemini Vision endpoint and parses response', async () => {
  await assert.rejects(
    () =>
      translateCameraImageWithGemini({
        apiKey: '   ',
        model: 'gemini-2.5-flash',
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        preferredLanguage: 'fr',
        mode: 'capture',
      }),
    /API key/i,
  );

  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> | null = null;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    detectedLanguage: 'fr',
                    sceneSummary: 'Lyon street bakery sign',
                    fullTranslation: 'Artisan bakery',
                    blocks: [
                      {
                        originalText: 'Boulangerie Artisanale',
                        segments: [{ text: 'Boulangerie' }, { text: ' ' }, { text: 'Artisanale' }],
                        translation: 'Artisan bakery',
                        box: { ymin: 150, xmin: 100, ymax: 350, xmax: 900 },
                        words: [
                          {
                            text: 'Boulangerie',
                            meaning: 'bakery',
                            box: { ymin: 160, xmin: 110, ymax: 340, xmax: 520 },
                          },
                        ],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    const result = await translateCameraImageWithGemini({
      apiKey: 'test-key-123',
      model: 'gemini-2.5-flash',
      imageBase64: 'data:image/jpeg;base64,ZmFrZWltYWdl',
      mimeType: 'image/jpeg',
      preferredLanguage: 'fr',
      mode: 'capture',
    });

    assert.match(capturedUrl, /models\/gemini-2\.5-flash:generateContent\?key=test-key-123$/);
    assert.ok(capturedBody);
    const contents = capturedBody.contents as {
      parts: { inlineData?: { data: string; mimeType: string } }[];
    }[];
    // Strips data URI prefix cleanly before sending inlineData
    assert.equal(contents[0].parts[1].inlineData?.data, 'ZmFrZWltYWdl');
    assert.equal(result.detectedLanguage, 'fr');
    assert.equal(result.blocks.length, 1);
    assert.equal(result.words[0].text, 'Boulangerie');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ---------------------------------------------------------------------------
// cameraSamples.ts tests
// ---------------------------------------------------------------------------

test('CAMERA_SAMPLE_SIGNS covers all 6 languages with valid boxes, readings, and language invariants', () => {
  const languages: LanguageCode[] = ['ja', 'fr', 'zh-TW', 'zh-HEN', 'yue', 'zh-LM'];
  const cjkRegex = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
  const commonSimplifiedOnlyChars = /[点买汤馆红现饼浆热请结帐鲜萝内东车门饭面粤广话厅冻柠烧虾饺肠鸡鱼卖单铁]/;
  const toneMarkedPinyinRegex = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i;
  const jyutpingSyllableRegex = /^[a-z]+[1-6]$/i;

  for (const lang of languages) {
    const signs = CAMERA_SAMPLE_SIGNS[lang];
    assert.ok(Array.isArray(signs) && signs.length >= 2, `Expected at least 2 sample signs for ${lang}`);

    for (const sign of signs) {
      assert.equal(sign.language, lang);
      assert.equal(sign.result.detectedLanguage, lang);
      assert.ok(sign.id.length > 0);
      assert.ok(sign.title.length > 0);
      assert.ok(sign.subtitle.length > 0);
      assert.ok(sign.aspectRatio > 0);
      assert.ok(sign.palette.background.startsWith('#'));
      assert.ok(sign.palette.ink.startsWith('#'));
      assert.ok(sign.palette.accent.startsWith('#'));
      assert.ok(sign.result.blocks.length >= 3, `${sign.id} should have rich text blocks`);
      assert.ok(sign.result.words.length >= 4, `${sign.id} should have tappable words`);

      for (const block of sign.result.blocks) {
        assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
        assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
        assert.equal(block.segments.map((s) => s.text).join(''), block.originalText);

        for (const word of block.words) {
          assert.ok(word.box, `Sample word "${word.text}" in ${sign.id} should have a box`);
          assert.ok(word.box.ymin >= block.box.ymin && word.box.ymax <= block.box.ymax);
          assert.ok(word.box.xmin >= block.box.xmin && word.box.xmax <= block.box.xmax);
          assert.ok(word.box.ymax > word.box.ymin && word.box.xmax > word.box.xmin);

          // Center of every sample word box must hit that exact word in a 390x520 frame
          const centerX = ((word.box.xmin + word.box.xmax) / 2 / 1000) * 390;
          const centerY = ((word.box.ymin + word.box.ymax) / 2 / 1000) * 520;
          const hit = findHitWordAtPoint(centerX, centerY, sign.result.words, 390, 520);
          assert.equal(
            hit?.id,
            word.id,
            `Expected tapping center of "${word.text}" (${word.id}) to hit itself in ${sign.id}`,
          );

          if (lang === 'fr') {
            assert.equal(word.reading, undefined, `French word "${word.text}" must omit reading`);
          }
          if (lang === 'ja' && cjkRegex.test(word.text)) {
            assert.ok(word.reading, `Japanese kanji word "${word.text}" must include Furigana`);
          }
          if (lang === 'zh-TW' || lang === 'zh-HEN' || lang === 'zh-LM') {
            assert.ok(
              word.reading && toneMarkedPinyinRegex.test(word.reading),
              `${lang} word "${word.text}" must include tone-marked Pinyin`,
            );
          }
          if (lang === 'yue' && cjkRegex.test(word.text)) {
            const syllables = (word.reading ?? '').trim().split(/\s+/).filter(Boolean);
            assert.ok(
              syllables.length > 0 && syllables.every((s) => jyutpingSyllableRegex.test(s)),
              `yue word "${word.text}" must include tone-numbered Jyutping (1-6), got "${word.reading}"`,
            );
          }
        }

        if (lang === 'zh-TW' || lang === 'yue') {
          assert.equal(
            commonSimplifiedOnlyChars.test(block.originalText),
            false,
            `${lang} block "${block.originalText}" must strictly use Traditional Chinese`,
          );
        }
      }
    }
  }

  // Verify signature authentic expressions exist in zh-TW, zh-HEN, yue, and zh-LM samples
  const twAllText = CAMERA_SAMPLE_SIGNS['zh-TW']
    .flatMap((s) => s.result.blocks.map((b) => b.originalText))
    .join(' ');
  assert.match(twAllText, /古早味紅茶/);
  assert.match(twAllText, /珍珠奶茶/);
  assert.match(twAllText, /半糖微冰/);
  assert.match(twAllText, /現做胡椒餅/);

  const henAllText = CAMERA_SAMPLE_SIGNS['zh-HEN']
    .flatMap((s) => s.result.blocks.map((b) => b.originalText))
    .join(' ');
  assert.match(henAllText, /胡辣汤/);
  assert.match(henAllText, /得劲/);
  assert.match(henAllText, /中/);

  const yueAllText = CAMERA_SAMPLE_SIGNS.yue
    .flatMap((s) => [s.title, s.headerTag, ...s.result.blocks.map((b) => b.originalText)])
    .join(' ');
  assert.match(yueAllText, /茶餐廳餐牌/);
  assert.match(yueAllText, /凍檸茶/);
  assert.match(yueAllText, /菠蘿油/);
  assert.match(yueAllText, /走甜/);
  assert.match(yueAllText, /每日新鮮點心/);
  assert.match(yueAllText, /蝦餃/);
  assert.match(yueAllText, /燒賣/);
  assert.match(yueAllText, /即叫即整/);
  assert.match(yueAllText, /飲茶/);

  const lmAllText = CAMERA_SAMPLE_SIGNS['zh-LM']
    .flatMap((s) => s.result.blocks.map((b) => b.originalText))
    .join(' ');
  assert.match(lmAllText, /深夜烧烤摊/);
  assert.match(lmAllText, /撸串/);
  assert.match(lmAllText, /别怂/);
  assert.match(lmAllText, /摆烂/);
  assert.match(lmAllText, /靠谱/);
  assert.match(lmAllText, /真牛批/);
});
