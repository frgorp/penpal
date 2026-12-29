import assert from 'node:assert/strict';
import test from 'node:test';

import { createSampleConversations, DEFAULT_SETTINGS, PENPALS } from '../src/constants/penpals.ts';
import {
  buildClarificationHints,
  buildPracticeDeck,
  CONJUGATION_CARDS,
  CURATED_ECHO_ITEMS,
  EVERYDAY_MOMENTS,
  extractClarificationWords,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
  OFFLINE_REPLY_SPARKS,
  VOCAB_FLASHCARDS,
} from '../src/constants/practiceData.ts';
import { LANGUAGE_PACKS } from '../src/languages/registry.ts';
import {
  assessLevelCheckWithGemini,
  evaluateSpokenPracticeWithGemini,
  generateReplySparksWithGemini,
} from '../src/services/geminiPractice.ts';
import {
  buildPenpalSystemInstruction,
  GEMINI_TURN_RESPONSE_SCHEMA,
  parseGeminiTurnResponse,
} from '../src/services/penpalPrompt.ts';
import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  buildReplySparksPrompt,
  estimateLevelOffline,
  extractLetterTakeaways,
  GEMINI_ECHO_COACH_SCHEMA,
  GEMINI_LEVEL_CHECK_SCHEMA,
  GEMINI_REPLY_SPARKS_SCHEMA,
  parseEchoCoachResponse,
  parseLevelCheckResponse,
  parseReplySparksResponse,
} from '../src/services/practicePrompt.ts';
import type { LanguageCode, SavedPhrase, TextSegment, TurnMessage } from '../src/types/penpal.ts';
import { applyRemoteSettings, pickSyncableSettings } from '../src/utils/syncMerge.ts';

const LANGUAGES: LanguageCode[] = ['ja', 'fr', 'zh-TW', 'zh-HEN', 'yue', 'zh-LM'];
const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
const HIRAGANA_ONLY_REGEX = /^[\u3040-\u309fー]+$/;
const PINYIN_TONE_MARK_REGEX = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i;
const JYUTPING_SYLLABLE_REGEX = /^[a-z]+[1-6]$/i;
const SIMPLIFIED_ONLY_CHARS_REGEX =
  /[这么样买点还没关系过时馆热闹队饼内带园浆红谢温两风顺请问几边刚气凉乌龙远欢种帮发松听开马对们着闻来说个试吗里块钱觉现东厅乐错轻钟头车给饮粤广话讲冻柠烧虾饺肠鸡鱼卖单铁扫酿宝环维轮离选拣学写读词]/;

function assertSegmentsValid(
  text: string,
  segments: TextSegment[],
  language: LanguageCode,
  label: string,
) {
  assert.ok(segments.length > 0, `${label}: segments must not be empty`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: segments must reconstruct exact text`,
  );

  if (language === 'ja') {
    for (const seg of segments) {
      if (CJK_IDEOGRAPH_REGEX.test(seg.text)) {
        assert.ok(
          seg.reading && HIRAGANA_ONLY_REGEX.test(seg.reading),
          `${label}: Japanese kanji segment "${seg.text}" must have hiragana Furigana reading, got "${seg.reading}"`,
        );
      } else {
        assert.equal(
          seg.reading,
          undefined,
          `${label}: non-kanji Japanese segment "${seg.text}" should omit reading`,
        );
      }
    }
  } else if (language === 'fr') {
    for (const seg of segments) {
      assert.equal(
        seg.reading,
        undefined,
        `${label}: French segment "${seg.text}" should not include reading`,
      );
    }
    if (text.includes(' ')) {
      assert.ok(segments.length >= 3, `${label}: French text should be word-segmented`);
    }
  } else if (language === 'yue') {
    let hasJyutping = false;
    for (const seg of segments) {
      if (CJK_IDEOGRAPH_REGEX.test(seg.text)) {
        const syllables = (seg.reading ?? '').trim().split(/\s+/).filter(Boolean);
        assert.ok(
          syllables.length > 0 && syllables.every((s) => JYUTPING_SYLLABLE_REGEX.test(s)),
          `${label}: Cantonese segment "${seg.text}" must have tone-numbered Jyutping (1-6), got "${seg.reading}"`,
        );
        hasJyutping = true;
      } else {
        assert.equal(
          seg.reading,
          undefined,
          `${label}: non-CJK Cantonese segment "${seg.text}" should omit reading`,
        );
      }
    }
    assert.ok(hasJyutping, `${label}: Cantonese phrase must include tone-numbered Jyutping`);
  } else {
    let hasToneMarkedPinyin = false;
    for (const seg of segments) {
      if (CJK_IDEOGRAPH_REGEX.test(seg.text)) {
        assert.ok(
          typeof seg.reading === 'string' && seg.reading.trim().length > 0,
          `${label}: Chinese segment "${seg.text}" must have Pinyin reading`,
        );
        if (PINYIN_TONE_MARK_REGEX.test(seg.reading)) {
          hasToneMarkedPinyin = true;
        }
      } else {
        assert.equal(
          seg.reading,
          undefined,
          `${label}: non-CJK segment "${seg.text}" should omit reading`,
        );
      }
    }
    assert.ok(hasToneMarkedPinyin, `${label}: Chinese phrase must include tone-marked Pinyin`);
  }

  if (language === 'zh-TW' || language === 'yue') {
    assert.equal(
      SIMPLIFIED_ONLY_CHARS_REGEX.test(text),
      false,
      `${label}: ${language} text must strictly use Traditional Chinese, found Simplified character in "${text}"`,
    );
    assert.equal(
      text.includes('老板'),
      false,
      `${label}: ${language} should use 老闆 instead of Simplified 老板`,
    );
  }
}

test('buildPenpalSystemInstruction stays identical without scenarioContext and weaves scene naturally when provided', () => {
  for (const lang of LANGUAGES) {
    const baseline = buildPenpalSystemInstruction(lang, 'seedling');
    const withEmpty = buildPenpalSystemInstruction(lang, 'seedling', '   ');
    assert.equal(withEmpty, baseline);
    assert.doesNotMatch(baseline, /Everyday moment scene/);

    const scene = 'You are ordering warm drinks together inside a rainy Kyoto café.';
    const withScene = buildPenpalSystemInstruction(lang, 'growing', scene);
    assert.match(withScene, /Everyday moment scene/);
    assert.ok(withScene.includes(scene));
    assert.match(withScene, /Gentle organic recast/);
    assert.match(withScene, /mixedLanguageBridges/);
    assert.match(withScene, /NEVER like a textbook or grammar quiz/);
  }
});

test('EVERYDAY_MOMENTS provides 4 cozy scenarios per language with valid readings and cultural invariants', () => {
  const seenIds = new Set<string>();

  for (const lang of LANGUAGES) {
    const moments = EVERYDAY_MOMENTS[lang];
    assert.equal(moments.length, 4, `${lang} must have exactly 4 everyday moments`);

    for (const moment of moments) {
      assert.equal(seenIds.has(moment.id), false, `duplicate moment id ${moment.id}`);
      seenIds.add(moment.id);

      assert.equal(moment.language, lang);
      assert.ok(moment.title.trim().length > 0);
      assert.ok(moment.location.trim().length > 0);
      assert.ok(moment.settingSummary.trim().length > 0);
      assert.ok(moment.scenarioPrompt.trim().length > 20);
      assert.equal(moment.openingMessage.role, 'penpal');
      assert.ok(moment.openingMessage.meaning && moment.openingMessage.meaning.trim().length > 0);

      assertSegmentsValid(
        moment.openingMessage.text,
        moment.openingMessage.segments,
        lang,
        `${moment.id}.openingMessage`,
      );

      for (const kp of moment.openingMessage.keyPhrases ?? []) {
        assert.ok(kp.meaning.trim().length > 0);
        assertSegmentsValid(kp.text, kp.segments, lang, `${moment.id}.keyPhrase(${kp.text})`);
      }

      assert.ok(moment.pocketPhrases.length >= 3, `${moment.id} should include pocket phrases`);
      for (const pocket of moment.pocketPhrases) {
        assert.ok(pocket.meaning.trim().length > 0);
        assertSegmentsValid(
          pocket.text,
          pocket.segments,
          lang,
          `${moment.id}.pocketPhrase(${pocket.text})`,
        );
      }
    }
  }

  // Authentic Henan dialect markers across zh-HEN moments
  const allHenanMomentText = EVERYDAY_MOMENTS['zh-HEN']
    .flatMap((m) => [m.openingMessage.text, ...m.pocketPhrases.map((p) => p.text)])
    .join(' ');
  for (const marker of ['得劲', '中', '俺', '弄啥嘞', '可美', '咋卖嘞', '胡辣汤']) {
    assert.ok(
      allHenanMomentText.includes(marker),
      `zh-HEN everyday moments should include authentic Henan expression "${marker}"`,
    );
  }

  // Authentic Hong Kong Cantonese markers across yue moments
  const allYueMomentText = EVERYDAY_MOMENTS.yue
    .flatMap((m) => [m.title, m.openingMessage.text, ...m.pocketPhrases.map((p) => p.text)])
    .join(' ');
  for (const marker of [
    '飲茶',
    '茶餐廳',
    '凍檸茶',
    '菠蘿油',
    '走甜',
    '唔該',
    '好正',
    '港鐵',
    '掃街',
    '蝦餃',
    '燒賣',
    '咖喱魚蛋',
    '雞蛋仔',
  ]) {
    assert.ok(
      allYueMomentText.includes(marker),
      `yue everyday moments should include authentic Cantonese expression "${marker}"`,
    );
  }

  // Authentic Street Chinese (流氓中文) markers across zh-LM moments
  const allLmMomentText = EVERYDAY_MOMENTS['zh-LM']
    .flatMap((m) => [m.openingMessage.text, ...m.pocketPhrases.map((p) => p.text)])
    .join(' ');
  for (const marker of [
    '老铁',
    '哥们儿',
    '撸串',
    '别怂',
    '靠谱',
    '扯淡',
    '别装蒜',
    '得瑟',
    '有两下子',
    '啥玩意儿',
    '摆烂',
    '少来这套',
    '咱俩谁跟谁',
  ]) {
    assert.ok(
      allLmMomentText.includes(marker),
      `zh-LM everyday moments should include authentic street expression "${marker}"`,
    );
  }
});

test('CURATED_ECHO_ITEMS and OFFLINE_REPLY_SPARKS cover all 6 languages with accurate readings', () => {
  const seenEchoIds = new Set<string>();

  for (const lang of LANGUAGES) {
    const items = CURATED_ECHO_ITEMS[lang];
    assert.equal(items.length, 5, `${lang} must have exactly 5 curated echo items`);
    for (const item of items) {
      assert.equal(seenEchoIds.has(item.id), false);
      seenEchoIds.add(item.id);
      assert.equal(item.language, lang);
      assert.equal(item.source, 'curated');
      assert.ok(item.meaning.trim().length > 0);
      assert.ok(item.contextHint.trim().length > 0);
      assertSegmentsValid(item.text, item.segments, lang, `${item.id}`);
    }

    const sparks = OFFLINE_REPLY_SPARKS[lang];
    assert.equal(sparks.length, 4, `${lang} must have 4 offline reply sparks`);
    for (const spark of sparks) {
      assert.ok(spark.meaning.trim().length > 0);
      assert.ok(spark.vibe && spark.vibe.trim().length > 0);
      assertSegmentsValid(spark.text, spark.segments, lang, `spark.${lang}.${spark.text}`);
    }
  }

  const allHenanExtraText = [
    ...CURATED_ECHO_ITEMS['zh-HEN'].map((i) => i.text),
    ...OFFLINE_REPLY_SPARKS['zh-HEN'].map((s) => s.text),
  ].join(' ');
  for (const marker of ['弄啥嘞', '得劲', '中', '俺', '咋样', '啥']) {
    assert.ok(
      allHenanExtraText.includes(marker),
      `zh-HEN curated items & sparks should include "${marker}"`,
    );
  }

  const allYueExtraText = [
    ...CURATED_ECHO_ITEMS.yue.map((i) => i.text),
    ...OFFLINE_REPLY_SPARKS.yue.map((s) => s.text),
  ].join(' ');
  for (const marker of ['食咗飯未', '唔該', '凍檸茶', '菠蘿油', '好正', '多謝', '犀利', '飲茶', '乜嘢']) {
    assert.ok(
      allYueExtraText.includes(marker),
      `yue curated items & sparks should include "${marker}"`,
    );
  }

  const allLmExtraText = [
    ...CURATED_ECHO_ITEMS['zh-LM'].map((i) => i.text),
    ...OFFLINE_REPLY_SPARKS['zh-LM'].map((s) => s.text),
  ].join(' ');
  for (const marker of ['哥们儿', '老铁', '靠谱', '牛批', '摆烂', '吃瓜', '别怂', '少来这套']) {
    assert.ok(
      allLmExtraText.includes(marker),
      `zh-LM curated items & sparks should include "${marker}"`,
    );
  }
});

test('buildPracticeDeck prioritizes new -> warming_up -> mixed natural/curated without duplicates', () => {
  // Empty phrasebook falls back cleanly to curated items
  const emptyDeck = buildPracticeDeck('fr', []);
  assert.equal(emptyDeck.length, CURATED_ECHO_ITEMS.fr.length);
  assert.ok(emptyDeck.every((item) => item.source === 'curated'));

  const saved: SavedPhrase[] = [
    {
      id: 'p_other_lang',
      language: 'fr',
      text: 'la chance !',
      segments: [{ text: 'la' }, { text: ' ' }, { text: 'chance' }, { text: ' !' }],
      meaning: 'lucky you!',
      source: 'penpal',
      createdAt: '2026-12-29T00:05:00Z',
      familiarity: 'new',
    },
    {
      id: 'p_nat_1',
      language: 'ja',
      text: 'また明日ね',
      segments: [{ text: 'また' }, { text: '明日', reading: 'あした' }, { text: 'ね' }],
      meaning: 'See you tomorrow',
      source: 'penpal',
      createdAt: '2026-12-28T00:01:00Z',
      familiarity: 'natural',
      lastPracticedAt: '2026-12-29T00:01:00Z',
    },
    {
      id: 'p_warm_recent',
      language: 'ja',
      text: 'ちょっと待って',
      segments: [{ text: 'ちょっと' }, { text: '待', reading: 'ま' }, { text: 'って' }],
      meaning: 'Wait a little',
      source: 'recast',
      createdAt: '2026-12-28T00:02:00Z',
      familiarity: 'warming_up',
      lastPracticedAt: '2026-12-29T00:10:00Z',
    },
    {
      id: 'p_warm_older',
      language: 'ja',
      text: 'すごく気持ちいい',
      segments: [{ text: 'すごく' }, { text: '気持', reading: 'きも' }, { text: 'ちいい' }],
      meaning: 'Feels really great',
      source: 'spoken',
      createdAt: '2026-12-28T00:03:00Z',
      familiarity: 'warming_up',
      lastPracticedAt: '2026-12-28T10:00:00Z',
    },
    {
      id: 'p_new_dup_curated',
      language: 'ja',
      text: ' 今日はいい天気だね！ ',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: 'いい' },
        { text: '天気', reading: 'てんき' },
        { text: 'だね！' },
      ],
      meaning: "It's such nice weather today!",
      source: 'penpal',
      createdAt: '2026-12-29T00:09:00Z',
      familiarity: 'new',
    },
    {
      id: 'p_unset_fam',
      language: 'ja',
      text: 'コーヒー飲みたいな',
      segments: [{ text: 'コーヒー' }, { text: '飲', reading: 'の' }, { text: 'みたいな' }],
      meaning: 'I feel like drinking coffee',
      source: 'recast',
      createdAt: '2026-12-29T00:04:00Z',
    },
  ];

  const snapshot = JSON.stringify(saved);
  const deck = buildPracticeDeck('ja', saved);

  // Input array must not be mutated
  assert.equal(JSON.stringify(saved), snapshot);

  // Only Japanese items included
  assert.ok(deck.every((item) => item.language === 'ja'));

  // Priority: new (newest first) -> warming_up (least recently practiced first) -> interleaved natural & curated
  assert.equal(deck[0].phraseId, 'p_new_dup_curated');
  assert.equal(deck[0].source, 'phrasebook');
  assert.equal(deck[1].phraseId, 'p_unset_fam');
  assert.equal(deck[2].phraseId, 'p_warm_older');
  assert.equal(deck[3].phraseId, 'p_warm_recent');
  assert.equal(deck[4].phraseId, 'p_nat_1');
  assert.equal(deck[5].source, 'curated');

  // Curated duplicate of '今日はいい天気だね！' must be deduplicated
  const weatherMatches = deck.filter((item) => item.text === '今日はいい天気だね！');
  assert.equal(weatherMatches.length, 1);
  assert.equal(weatherMatches[0].source, 'phrasebook');

  // Total items: 5 unique ja saved phrases + 4 remaining non-duplicate curated items = 9
  assert.equal(deck.length, 9);
});

test('buildEchoCoachPrompt and parseEchoCoachResponse handle echo/recall, fenced JSON, segment normalization, and fallbacks', () => {
  const echoPrompt = buildEchoCoachPrompt(
    'zh-TW',
    '不好意思，請問這個怎麼點？',
    'Excuse me, how do you order this?',
    'echo',
  );
  assert.match(echoPrompt, /An-An/);
  assert.match(echoPrompt, /繁體中文/);
  assert.match(echoPrompt, /Echo & Shadow/);
  assert.match(echoPrompt, /NEVER include numeric scores/);

  const recallPrompt = buildEchoCoachPrompt(
    'zh-HEN',
    '这碗汤喝着真得劲！',
    'This bowl of soup really hits the spot!',
    'recall',
  );
  assert.match(recallPrompt, /Xiao Lei/);
  assert.match(recallPrompt, /Gentle Recall/);
  assert.match(recallPrompt, /河南话/);

  const yueEchoPrompt = buildEchoCoachPrompt(
    'yue',
    '唔該，要一杯凍檸茶少甜！',
    'Excuse me, one iced lemon tea, less sweet please!',
    'echo',
  );
  assert.match(yueEchoPrompt, /Wing/);
  assert.match(yueEchoPrompt, /粵語/);
  assert.match(yueEchoPrompt, /Jyutping/i);
  assert.match(yueEchoPrompt, /unreleased final stops/i);

  const lmEchoPrompt = buildEchoCoachPrompt(
    'zh-LM',
    '哥们儿，今儿咱去整点儿烧烤呗？',
    'Yo buddy, wanna go grab some BBQ skewers tonight?',
    'echo',
  );
  assert.match(lmEchoPrompt, /Fei/);
  assert.match(lmEchoPrompt, /流氓中文/);
  assert.match(lmEchoPrompt, /儿化音/);

  assert.deepEqual(GEMINI_ECHO_COACH_SCHEMA.required, [
    'heardText',
    'heardSegments',
    'warmFeedback',
  ]);

  const fenced = `\`\`\`json
  {
    "heardText": "今日はいい weather だね",
    "heardSegments": [
      { "text": "今日", "reading": "きょう" },
      { "text": "は", "reading": "は" },
      { "text": "いい", "reading": "いい" },
      { "text": " weather ", "reading": "weather" },
      { "text": "だね" }
    ],
    "warmFeedback": "Your rhythm sounded super relaxed and friendly!",
    "rhythmTip": "Let てんき glide lightly right after いい.",
    "naturalVariant": {
      "text": "今日はいい天気だね！",
      "segments": [
        { "text": "今日", "reading": "きょう" },
        { "text": "は", "reading": "は" },
        { "text": "いい" },
        { "text": "天気", "reading": "てんき" },
        { "text": "だね！" }
      ],
      "meaning": "It's such nice weather today!",
      "note": "天気 (てんき) slips right in for weather."
    }
  }
  \`\`\``;

  const parsed = parseEchoCoachResponse(fenced, 'ja');
  assert.equal(parsed.heardText, '今日はいい weather だね');
  assert.deepEqual(parsed.heardSegments, [
    { text: '今日', reading: 'きょう' },
    { text: 'は' },
    { text: 'いい' },
    { text: ' weather ' },
    { text: 'だね' },
  ]);
  assert.equal(parsed.warmFeedback, 'Your rhythm sounded super relaxed and friendly!');
  assert.equal(parsed.rhythmTip, 'Let てんき glide lightly right after いい.');
  assert.equal(parsed.naturalVariant?.text, '今日はいい天気だね！');
  assert.equal(parsed.naturalVariant?.segments[1].reading, undefined);
  assert.equal(parsed.naturalVariant?.segments[3].reading, 'てんき');

  // Redundant naturalVariant matching heardText is omitted
  const redundant = parseEchoCoachResponse(
    JSON.stringify({
      heardText: 'Ça a l’air vraiment délicieux !',
      heardSegments: [],
      warmFeedback: 'That rolled right off the tongue!',
      naturalVariant: {
        text: 'Ça a l’air vraiment délicieux !',
        segments: [{ text: 'Ça' }],
        meaning: 'That looks really delicious!',
      },
    }),
    'fr',
  );
  assert.equal(redundant.naturalVariant, undefined);
  assert.ok(redundant.heardSegments.some((s) => s.text === 'délicieux !'));

  // Graceful fallback on malformed non-JSON text
  const fallback = parseEchoCoachResponse('Warm try, sounded super natural!', 'fr');
  assert.equal(fallback.heardText, '...');
  assert.equal(fallback.warmFeedback, 'Warm try, sounded super natural!');

  // Graceful fallback on broken JSON
  const broken = parseEchoCoachResponse('{not valid json', 'ja');
  assert.equal(broken.heardText, '...');
  assert.ok(broken.warmFeedback.length > 0);
});

test('buildReplySparksPrompt and parseReplySparksResponse normalize segments and handle fallbacks', () => {
  const history: TurnMessage[] = [
    {
      id: 'm1',
      role: 'penpal',
      createdAt: '2026-12-29T00:00:00Z',
      text: '外は雨だね。温かい飲み物にする？',
      segments: [{ text: '外', reading: 'そと' }, { text: 'は雨だね。' }],
    },
  ];

  const prompt = buildReplySparksPrompt('ja', 'seedling', history, 'Rainy day café in Kyoto');
  assert.match(prompt, /Haru/);
  assert.match(prompt, /Rainy day café in Kyoto/);
  assert.match(prompt, /Penpal: 外は雨だね/);
  assert.deepEqual(GEMINI_REPLY_SPARKS_SCHEMA.required, ['sparks']);

  const fenced = `Here you go:
  \`\`\`json
  {
    "sparks": [
      {
        "text": "温かい抹茶ラテにしたいな！",
        "segments": [
          { "text": "温", "reading": "あたた" },
          { "text": "かい", "reading": "かい" },
          { "text": "抹茶", "reading": "まっちゃ" },
          { "text": "ラテにしたいな！" }
        ],
        "meaning": "I'd love a warm matcha latte!",
        "vibe": "Cozy pick"
      },
      {
        "text": "温かい抹茶ラテにしたいな！",
        "segments": [],
        "meaning": "Duplicate should be skipped"
      },
      {
        "text": "ハルはどれがおすすめ？",
        "segments": [],
        "meaning": "Which one do you recommend, Haru?",
        "vibe": "Ask back"
      }
    ]
  }
  \`\`\``;

  const sparks = parseReplySparksResponse(fenced, 'ja');
  assert.equal(sparks.length, 2);
  assert.equal(sparks[0].segments[0].reading, 'あたた');
  assert.equal(sparks[0].segments[1].reading, undefined);
  assert.equal(sparks[0].vibe, 'Cozy pick');
  assert.equal(sparks[1].text, 'ハルはどれがおすすめ？');
  assert.ok(sparks[1].segments.length > 0);

  // Bare array support + French word segmentation
  const bareArray = parseReplySparksResponse(
    JSON.stringify([
      {
        text: 'Je veux bien un croissant !',
        segments: [],
        meaning: "I'd love a croissant!",
        vibe: 'Warm',
      },
    ]),
    'fr',
  );
  assert.equal(bareArray.length, 1);
  assert.ok(bareArray[0].segments.some((s) => s.text === 'croissant !'));

  // Malformed JSON gracefully returns []
  assert.deepEqual(parseReplySparksResponse('not json at all', 'zh-TW'), []);
});

test('extractLetterTakeaways aggregates unique bridges, recasts, and key phrases', () => {
  assert.deepEqual(extractLetterTakeaways([]), {
    bridges: [],
    recasts: [],
    keyPhrases: [],
    totalCount: 0,
  });

  const messages: TurnMessage[] = [
    {
      id: 'm1',
      role: 'user',
      createdAt: '2026-12-29T00:01:00Z',
      text: '今天去 night market 買 bubble tea',
      segments: [{ text: '今天去 night market 買 bubble tea' }],
      mixedLanguageBridges: [
        { english: 'night market', target: '夜市' },
        {
          english: 'bubble tea',
          target: '珍珠奶茶',
          segments: [{ text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' }],
        },
      ],
      recast: {
        text: '我今天去夜市買了珍珠奶茶！',
        segments: [{ text: '我今天去夜市買了珍珠奶茶！' }],
        meaning: 'I went to the night market and bought bubble tea today!',
      },
    },
    {
      id: 'm2',
      role: 'penpal',
      createdAt: '2026-12-29T00:02:00Z',
      text: '哇，好羨慕喔！',
      segments: [{ text: '哇，好羨慕喔！' }],
      keyPhrases: [
        {
          text: '好羨慕喔',
          segments: [{ text: '好羨慕', reading: 'hǎo xiànmù' }, { text: '喔', reading: 'ō' }],
          meaning: "I'm so jealous!",
        },
      ],
    },
    {
      id: 'm3',
      role: 'user',
      createdAt: '2026-12-29T00:03:00Z',
      text: '再說一次 night market',
      segments: [{ text: '再說一次 night market' }],
      mixedLanguageBridges: [
        // Duplicate bridge, but richer with segments — should upgrade without duplicating
        {
          english: 'Night Market',
          target: '夜市',
          segments: [{ text: '夜市', reading: 'yèshì' }],
        },
      ],
      recast: {
        // Duplicate recast
        text: '我今天去夜市買了珍珠奶茶！',
        segments: [{ text: '我今天去夜市買了珍珠奶茶！' }],
        meaning: 'Duplicate recast',
      },
      keyPhrases: [
        {
          text: '好羨慕喔',
          segments: [{ text: '好羨慕', reading: 'hǎo xiànmù' }, { text: '喔', reading: 'ō' }],
          meaning: 'Duplicate key phrase',
        },
        {
          text: '半糖微冰',
          segments: [{ text: '半糖微冰', reading: 'bàntáng wéibīng' }],
          meaning: 'half sugar, light ice',
        },
      ],
    },
  ];

  const takeaways = extractLetterTakeaways(messages);
  assert.equal(takeaways.bridges.length, 2);
  assert.equal(takeaways.bridges[0].target, '夜市');
  assert.deepEqual(takeaways.bridges[0].segments, [{ text: '夜市', reading: 'yèshì' }]);
  assert.equal(takeaways.recasts.length, 1);
  assert.equal(takeaways.keyPhrases.length, 2);
  assert.equal(takeaways.totalCount, 5);
});

test('geminiPractice helpers validate API key and parse mocked Gemini responses cleanly', async () => {
  await assert.rejects(
    () =>
      evaluateSpokenPracticeWithGemini({
        apiKey: '   ',
        model: 'gemini-2.5-flash',
        language: 'ja',
        targetText: '今日はいい天気だね！',
        targetMeaning: "It's such nice weather today!",
        mode: 'echo',
        audioBase64: 'AAAA',
        audioMimeType: 'audio/mp4',
      }),
    /Add your Gemini API key in Settings/,
  );

  await assert.rejects(
    () =>
      generateReplySparksWithGemini({
        apiKey: '',
        model: 'gemini-2.5-flash',
        language: 'fr',
        level: 'seedling',
        history: [],
      }),
    /Add your Gemini API key in Settings/,
  );

  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      heardText: '中啊！真得劲！',
                      heardSegments: [
                        { text: '中啊', reading: 'zhōng a' },
                        { text: '！' },
                        { text: '真得劲', reading: 'zhēn déjìn' },
                        { text: '！' },
                      ],
                      warmFeedback: 'That sounded super warm and natural!',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch;

    const coach = await evaluateSpokenPracticeWithGemini({
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      language: 'zh-HEN',
      targetText: '中啊！真得劲！',
      targetMeaning: 'Awesome! Really hits the spot!',
      mode: 'echo',
      audioBase64: 'AAAA',
      audioMimeType: 'audio/webm',
    });
    assert.equal(coach.heardText, '中啊！真得劲！');
    assert.equal(coach.heardSegments[0].reading, 'zhōng a');
    assert.match(coach.warmFeedback, /warm and natural/);

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      sparks: [
                        {
                          text: '好啊，我們先買珍珠奶茶！',
                          segments: [
                            { text: '好啊', reading: 'hǎo a' },
                            { text: '，' },
                            { text: '我們', reading: 'wǒmen' },
                            { text: '先買', reading: 'xiān mǎi' },
                            { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
                            { text: '！' },
                          ],
                          meaning: "Sure, let's get bubble tea first!",
                          vibe: 'Enthusiastic',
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
      )) as typeof fetch;

    const sparks = await generateReplySparksWithGemini({
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      language: 'zh-TW',
      level: 'seedling',
      history: [],
      scenarioContext: 'Raohe Night Market in Taipei',
    });
    assert.equal(sparks.length, 1);
    assert.equal(sparks[0].text, '好啊，我們先買珍珠奶茶！');
    assert.equal(sparks[0].segments[4].reading, 'zhēnzhū nǎichá');

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        generateReplySparksWithGemini({
          apiKey: 'test-key',
          model: 'gemini-2.5-flash',
          language: 'fr',
          level: 'growing',
          history: [],
        }),
      /rate limit reached/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('parseGeminiTurnResponse parses valid pronunciationCue and omits null or incomplete cues', () => {
  assert.equal(GEMINI_TURN_RESPONSE_SCHEMA.properties.pronunciationCue.nullable, true);

  for (const lang of LANGUAGES) {
    const prompt = buildPenpalSystemInstruction(lang, 'seedling');
    assert.match(prompt, /pronunciationCue/);
    assert.match(prompt, /NEVER fabricate/i);
    assert.match(prompt, /voice recording/i);
  }

  const withCue = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Salut Camille !',
      heardSegments: [{ text: 'Salut' }, { text: ' ' }, { text: 'Camille' }, { text: ' !' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Coucou ! Tu vas bien ?',
      penpalReplySegments: [{ text: 'Coucou' }, { text: ' !' }],
      penpalReplyMeaning: 'Hey there! Are you doing well?',
      keyPhrases: [],
      pronunciationCue: {
        targetWord: '  Salut  ',
        soundLabel: " French 'u' ",
        whatWasHeard: ' Warm greeting! The "u" leaned slightly toward "oo". ',
        mouthFeelCue: ' Keep your tongue forward like "ee" while rounding your lips tightly. ',
      },
    }),
    'fr',
  );

  assert.deepEqual(withCue.pronunciationCue, {
    targetWord: 'Salut',
    soundLabel: "French 'u'",
    whatWasHeard: 'Warm greeting! The "u" leaned slightly toward "oo".',
    mouthFeelCue: 'Keep your tongue forward like "ee" while rounding your lips tightly.',
  });

  // Incomplete cue (missing mouthFeelCue) must be omitted cleanly
  const incompleteCue = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'おはよう！',
      heardSegments: [{ text: 'おはよう！' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'おはよう！よく眠れた？',
      penpalReplySegments: [{ text: 'おはよう！' }],
      penpalReplyMeaning: 'Morning! Did you sleep well?',
      keyPhrases: [],
      pronunciationCue: {
        targetWord: 'おはよう',
        soundLabel: 'Long vowel',
        whatWasHeard: 'Nice and clear.',
        mouthFeelCue: '   ',
      },
    }),
    'ja',
  );
  assert.equal(incompleteCue.pronunciationCue, undefined);

  // Null cue (e.g. text turn or already natural speech) must be omitted cleanly
  const nullCue = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '中！',
      heardSegments: [{ text: '中', reading: 'zhōng' }, { text: '！' }],
      mixedLanguageBridges: [],
      penpalReplyText: '真中！',
      penpalReplySegments: [{ text: '真中', reading: 'zhēn zhōng' }, { text: '！' }],
      penpalReplyMeaning: 'Awesome!',
      keyPhrases: [],
      pronunciationCue: null,
    }),
    'zh-HEN',
  );
  assert.equal(nullCue.pronunciationCue, undefined);
});

test('buildEchoCoachPrompt and parseEchoCoachResponse handle soundSpotlights cleanly with zero fabrication', () => {
  assert.ok('soundSpotlights' in GEMINI_ECHO_COACH_SCHEMA.properties);

  for (const lang of LANGUAGES) {
    const prompt = buildEchoCoachPrompt(lang, 'test phrase', 'test meaning', 'echo');
    assert.match(prompt, /soundSpotlights/);
    assert.match(prompt, /NEVER fabricate/i);
    assert.match(prompt, /empty array \[\]/i);
  }

  // Up to 2 deduplicated valid spotlights parsed; incomplete & 3rd entries dropped
  const withSpotlights = parseEchoCoachResponse(
    JSON.stringify({
      heardText: 'これ、すごくおいしいよ！',
      heardSegments: [{ text: 'これ、' }, { text: 'すごく' }, { text: 'おいしいよ！' }],
      warmFeedback: 'Warm and bright!',
      soundSpotlights: [
        {
          targetWord: ' これ ',
          soundLabel: ' Japanese tap r ',
          whatWasHeard: ' Tongue pulled slightly back on r. ',
          mouthFeelCue: ' Give one feather-light tip tap behind your top teeth. ',
        },
        {
          targetWord: 'これ',
          soundLabel: 'japanese tap r',
          whatWasHeard: 'Duplicate should be ignored.',
          mouthFeelCue: 'Duplicate cue.',
        },
        {
          targetWord: 'incomplete',
          soundLabel: 'missing fields',
          whatWasHeard: '',
          mouthFeelCue: 'nope',
        },
        {
          targetWord: 'すごく',
          soundLabel: 'Soft unrounded u',
          whatWasHeard: 'Lips rounded a touch tightly on u.',
          mouthFeelCue: 'Relax your lips nearly flat while saying the u vowels.',
        },
        {
          targetWord: 'おいしい',
          soundLabel: 'Third cue capped',
          whatWasHeard: 'Should be capped at 2.',
          mouthFeelCue: 'Should not appear.',
        },
      ],
    }),
    'ja',
  );

  assert.equal(withSpotlights.soundSpotlights?.length, 2);
  assert.deepEqual(withSpotlights.soundSpotlights?.[0], {
    targetWord: 'これ',
    soundLabel: 'Japanese tap r',
    whatWasHeard: 'Tongue pulled slightly back on r.',
    mouthFeelCue: 'Give one feather-light tip tap behind your top teeth.',
  });
  assert.equal(withSpotlights.soundSpotlights?.[1].targetWord, 'すごく');

  // Empty array stays empty when articulation already sounded great
  const cleanSpeech = parseEchoCoachResponse(
    JSON.stringify({
      heardText: 'Bonjour !',
      heardSegments: [{ text: 'Bonjour' }, { text: ' !' }],
      warmFeedback: 'Super clear and natural!',
      soundSpotlights: [],
    }),
    'fr',
  );
  assert.deepEqual(cleanSpeech.soundSpotlights, []);

  // Fallback on broken JSON still includes empty soundSpotlights array
  const broken = parseEchoCoachResponse('{broken', 'zh-TW');
  assert.deepEqual(broken.soundSpotlights, []);
});

test('getOfflineEchoDemoCoach provides warm language-tailored mouth-feel previews across all 6 languages', () => {
  for (const lang of LANGUAGES) {
    // Curated item preview
    const curatedPreview = getOfflineEchoDemoCoach(CURATED_ECHO_ITEMS[lang][0]);
    assert.equal(curatedPreview.heardText, CURATED_ECHO_ITEMS[lang][0].text);
    assert.ok(curatedPreview.warmFeedback.length > 0);
    assert.ok(curatedPreview.soundSpotlights && curatedPreview.soundSpotlights.length === 1);
    const spotlight = curatedPreview.soundSpotlights[0];
    assert.ok(spotlight.targetWord.length > 0);
    assert.ok(spotlight.soundLabel.length > 0);
    assert.ok(spotlight.whatWasHeard.length > 0);
    assert.ok(spotlight.mouthFeelCue.length > 0);

    if (lang === 'zh-TW' || lang === 'yue') {
      const combined = `${curatedPreview.warmFeedback} ${curatedPreview.rhythmTip ?? ''} ${spotlight.targetWord} ${spotlight.whatWasHeard} ${spotlight.mouthFeelCue}`;
      assert.equal(
        SIMPLIFIED_ONLY_CHARS_REGEX.test(combined),
        false,
        `${lang} offline demo coach must strictly use Traditional Chinese: ${combined}`,
      );
    }

    // Custom phrasebook item fallback preview
    const customPreview = getOfflineEchoDemoCoach({
      id: `phrase_custom_${lang}`,
      language: lang,
      text: CURATED_ECHO_ITEMS[lang][4].text,
      segments: CURATED_ECHO_ITEMS[lang][4].segments,
      meaning: CURATED_ECHO_ITEMS[lang][4].meaning,
      contextHint: 'From your phrasebook',
      source: 'phrasebook',
      phraseId: `custom_${lang}`,
    });
    assert.equal(customPreview.heardText, CURATED_ECHO_ITEMS[lang][4].text);
    assert.equal(customPreview.soundSpotlights?.length, 1);
  }
});

test('showPronunciationTips defaults to true, syncs via syncMerge, and sample conversations include offline cues', () => {
  assert.equal(DEFAULT_SETTINGS.showPronunciationTips, true);

  const syncable = pickSyncableSettings({
    ...DEFAULT_SETTINGS,
    geminiApiKey: 'private-key',
    showPronunciationTips: false,
  });
  assert.equal(syncable.showPronunciationTips, false);
  assert.equal('geminiApiKey' in syncable, false);

  const mergedOff = applyRemoteSettings(
    { ...DEFAULT_SETTINGS, geminiApiKey: 'local-key', showPronunciationTips: true },
    { showPronunciationTips: false },
  );
  assert.equal(mergedOff.showPronunciationTips, false);
  assert.equal(mergedOff.geminiApiKey, 'local-key');

  const mergedPreserved = applyRemoteSettings(
    { ...DEFAULT_SETTINGS, showPronunciationTips: false },
    { showFurigana: false },
  );
  assert.equal(mergedPreserved.showPronunciationTips, false);

  const { conversations } = createSampleConversations();
  const sampleCues = conversations.flatMap((c) =>
    c.messages.filter((m) => m.role === 'user' && m.pronunciationCue).map((m) => ({
      language: c.language,
      cue: m.pronunciationCue!,
    })),
  );
  assert.ok(sampleCues.length >= 2, 'Sample conversations should include at least 2 offline pronunciationCues');

  for (const { language, cue } of sampleCues) {
    assert.ok(cue.targetWord.trim().length > 0);
    assert.ok(cue.soundLabel.trim().length > 0);
    assert.ok(cue.whatWasHeard.trim().length > 0);
    assert.ok(cue.mouthFeelCue.trim().length > 0);
    if (language === 'zh-TW' || language === 'yue') {
      const text = `${cue.targetWord} ${cue.whatWasHeard} ${cue.mouthFeelCue}`;
      assert.equal(SIMPLIFIED_ONLY_CHARS_REGEX.test(text), false);
    }
  }
});

test('extractClarificationWords extracts up to 5 clean, deduplicated words prioritizing keyPhrases with readings', () => {
  assert.deepEqual(extractClarificationWords(undefined), []);

  for (const lang of LANGUAGES) {
    const greetingMessage: TurnMessage = {
      ...PENPALS[lang].greeting,
      id: `test_greet_${lang}`,
      createdAt: '2026-12-29T00:00:00Z',
    };
    const words = extractClarificationWords(greetingMessage);
    assert.ok(words.length >= 2 && words.length <= 5, `${lang}: expected 2-5 clarification words`);

    const seen = new Set<string>();
    for (const w of words) {
      assert.ok(w.text.trim().length > 0);
      assert.doesNotMatch(w.text, /^[.,!?;:()「」『』、。！？…—–-]+$/);
      const key = w.text.trim().toLowerCase();
      assert.equal(seen.has(key), false, `${lang}: duplicate clarification word "${w.text}"`);
      seen.add(key);
    }
  }

  // Japanese greeting prioritizes keyPhrase first and preserves kanji readings
  const jaMessage: TurnMessage = {
    ...PENPALS.ja.greeting,
    id: 'ja_m',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const jaWords = extractClarificationWords(jaMessage);
  assert.equal(jaWords[0].text, 'どんな一日だった');
  assert.equal(jaWords[0].reading, 'どんないちにちだった');
  assert.equal(jaWords[1].text, '大丈夫だよ');
  assert.equal(jaWords[1].reading, 'だいじょうぶだよ');

  // zh-TW preserves tone-marked Pinyin and strictly Traditional Chinese
  const zhTwMessage: TurnMessage = {
    ...PENPALS['zh-TW'].greeting,
    id: 'zhtw_m',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const zhTwWords = extractClarificationWords(zhTwMessage);
  assert.equal(zhTwWords[0].text, '你今天過得怎麼樣');
  assert.ok(zhTwWords[0].reading && PINYIN_TONE_MARK_REGEX.test(zhTwWords[0].reading));
  assert.equal(SIMPLIFIED_ONLY_CHARS_REGEX.test(zhTwWords.map((w) => w.text).join('')), false);

  // zh-HEN preserves authentic Henan expressions & Pinyin
  const zhHenMessage: TurnMessage = {
    ...PENPALS['zh-HEN'].greeting,
    id: 'zhhen_m',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const zhHenWords = extractClarificationWords(zhHenMessage);
  assert.equal(zhHenWords[0].text, '弄啥嘞');
  assert.equal(zhHenWords[0].reading, 'nèng shá lei');

  // yue preserves authentic Cantonese expressions & Jyutping
  const yueMessage: TurnMessage = {
    ...PENPALS.yue.greeting,
    id: 'yue_m',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const yueWords = extractClarificationWords(yueMessage);
  assert.equal(yueWords[0].text, '食咗飯未呀');
  assert.equal(yueWords[0].reading, 'sik6 zo2 faan6 mei6 aa3');
  assert.equal(SIMPLIFIED_ONLY_CHARS_REGEX.test(yueWords.map((w) => w.text).join('')), false);

  // zh-LM preserves authentic street expressions & Pinyin
  const zhLmMessage: TurnMessage = {
    ...PENPALS['zh-LM'].greeting,
    id: 'zhlm_m',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const zhLmWords = extractClarificationWords(zhLmMessage);
  assert.equal(zhLmWords[0].text, '咱俩谁跟谁啊');
  assert.equal(zhLmWords[0].reading, 'zánliǎ shuí gēn shuí a');
});

test('buildClarificationHints builds 3 target-language clarification prompts with dynamic slotting across all 6 languages', () => {
  // Fallback words when there is no prior penpal message
  const expectedFallbacks: Record<LanguageCode, string> = {
    ja: '「それ」ってどういう意味？',
    fr: 'Ça veut dire quoi, « ce mot » ?',
    'zh-TW': '「這個詞」是什麼意思？',
    'zh-HEN': '「这个词」是啥意思嘞？',
    yue: '「呢個詞」即係點解呀？',
    'zh-LM': '「这词儿」啥玩意儿意思？',
  };

  for (const lang of LANGUAGES) {
    const fallbackHints = buildClarificationHints(lang);
    assert.equal(fallbackHints.length, 3);
    assert.deepEqual(
      fallbackHints.map((h) => h.kind),
      ['meaning', 'repeat', 'slower'],
    );
    assert.equal(fallbackHints[0].text, expectedFallbacks[lang]);
    for (const hint of fallbackHints) {
      assert.ok(hint.id.length > 0);
      assert.ok(hint.label.length > 0);
      assert.ok(hint.meaning.length > 0);
      assertSegmentsValid(hint.text, hint.segments, lang, `fallback.${hint.id}`);
    }
  }

  // Dynamic word slotting with explicit TextSegment (preserving Furigana/Pinyin)
  const jaCustom = buildClarificationHints('ja', undefined, { text: '散歩', reading: 'さんぽ' });
  assert.equal(jaCustom[0].text, '「散歩」ってどういう意味？');
  assert.equal(jaCustom[0].meaning, 'What does “散歩” mean?');
  assert.equal(jaCustom[1].text, 'もう一回言ってもらえる？');
  assert.equal(jaCustom[2].text, 'もう少しゆっくり話してくれる？');
  for (const hint of jaCustom) {
    assertSegmentsValid(hint.text, hint.segments, 'ja', `jaCustom.${hint.id}`);
  }

  const frCustom = buildClarificationHints('fr', undefined, 'boulangerie');
  assert.equal(frCustom[0].text, 'Ça veut dire quoi, « boulangerie » ?');
  assert.equal(frCustom[1].text, 'Tu peux répéter, s’il te plaît ?');
  assert.equal(frCustom[2].text, 'Tu peux parler un peu plus lentement ?');
  for (const hint of frCustom) {
    assertSegmentsValid(hint.text, hint.segments, 'fr', `frCustom.${hint.id}`);
  }

  // Dynamic word slotting from a message via plain string automatically preserves reading
  const zhTwMsg: TurnMessage = {
    ...PENPALS['zh-TW'].greeting,
    id: 'zhtw_slot',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const zhTwSlotted = buildClarificationHints('zh-TW', zhTwMsg, '卡住');
  assert.equal(zhTwSlotted[0].text, '「卡住」是什麼意思？');
  assert.equal(zhTwSlotted[1].text, '可以再說一次嗎？');
  assert.equal(zhTwSlotted[2].text, '可以說慢一點嗎？');
  for (const hint of zhTwSlotted) {
    assertSegmentsValid(hint.text, hint.segments, 'zh-TW', `zhTwSlotted.${hint.id}`);
  }

  // Authentic Henan dialect hints & default extraction from greeting
  const zhHenMsg: TurnMessage = {
    ...PENPALS['zh-HEN'].greeting,
    id: 'zhhen_slot',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const zhHenDefault = buildClarificationHints('zh-HEN', zhHenMsg);
  assert.equal(zhHenDefault[0].text, '「弄啥嘞」是啥意思嘞？');
  assert.equal(zhHenDefault[1].text, '能再说一遍不？');
  assert.equal(zhHenDefault[2].text, '慢点儿说中不中？');
  for (const hint of zhHenDefault) {
    assertSegmentsValid(hint.text, hint.segments, 'zh-HEN', `zhHenDefault.${hint.id}`);
  }

  // Authentic Hong Kong Cantonese hints & default extraction from greeting
  const yueMsg: TurnMessage = {
    ...PENPALS.yue.greeting,
    id: 'yue_slot',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const yueDefault = buildClarificationHints('yue', yueMsg);
  assert.equal(yueDefault[0].text, '「食咗飯未呀」即係點解呀？');
  assert.equal(yueDefault[1].text, '可唔可以講多次呀？');
  assert.equal(yueDefault[2].text, '可唔可以講慢少少呀？');
  for (const hint of yueDefault) {
    assertSegmentsValid(hint.text, hint.segments, 'yue', `yueDefault.${hint.id}`);
  }

  // Authentic Street Chinese (流氓中文) hints & default extraction from greeting
  const zhLmMsg: TurnMessage = {
    ...PENPALS['zh-LM'].greeting,
    id: 'zhlm_slot',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const zhLmDefault = buildClarificationHints('zh-LM', zhLmMsg);
  assert.equal(zhLmDefault[0].text, '「咱俩谁跟谁啊」啥玩意儿意思？');
  assert.equal(zhLmDefault[1].text, '再整一遍呗？');
  assert.equal(zhLmDefault[2].text, '慢点儿唠行不？');
  for (const hint of zhLmDefault) {
    assertSegmentsValid(hint.text, hint.segments, 'zh-LM', `zhLmDefault.${hint.id}`);
  }
});

test('buildPenpalSystemInstruction guides penpals to affirm and explain simply when asked for clarification', () => {
  for (const lang of LANGUAGES) {
    const prompt = buildPenpalSystemInstruction(lang, 'seedling');
    assert.match(prompt, /asks for clarification/i);
    assert.match(prompt, /warmly affirm/i);
    assert.match(prompt, /concrete everyday example/i);
    assert.match(prompt, /penpalReplyMeaning/);
  }
});

test('LANGUAGE_PACKS flashcards (>= 6 per pack) and French conjugationCards (>= 6) are valid and authentic', () => {
  const seenCardIds = new Set<string>();

  for (const lang of LANGUAGES) {
    const cards = LANGUAGE_PACKS[lang].flashcards;
    assert.ok(cards.length >= 6, `${lang}: expected at least 6 flashcards, got ${cards.length}`);
    assert.deepEqual(VOCAB_FLASHCARDS[lang], cards);

    for (const card of cards) {
      assert.equal(seenCardIds.has(card.id), false, `duplicate flashcard id ${card.id}`);
      seenCardIds.add(card.id);
      assert.equal(card.language, lang);
      assert.ok(card.meaning.trim().length > 0);
      assert.ok(card.exampleMeaning.trim().length > 0);
      assertSegmentsValid(card.frontText, card.frontSegments, lang, `${card.id}.front`);
      assertSegmentsValid(card.exampleText, card.exampleSegments, lang, `${card.id}.example`);
    }

    if (lang === 'fr') {
      assert.ok(
        (LANGUAGE_PACKS[lang].conjugationCards?.length ?? 0) >= 16,
        'Expected at least 16 French conjugationCards',
      );
    } else if (lang === 'ja') {
      assert.ok(
        (LANGUAGE_PACKS[lang].conjugationCards?.length ?? 0) >= 12,
        'Expected at least 12 Japanese conjugationCards',
      );
    } else {
      assert.equal(LANGUAGE_PACKS[lang].conjugationCards, undefined);
    }
  }

  assert.equal(LANGUAGE_PACKS.yue.flashcards.length, 7, 'Expected 7 Cantonese flashcards');
  const yueCardText = LANGUAGE_PACKS.yue.flashcards
    .flatMap((c) => [c.frontText, c.exampleText])
    .join(' ');
  for (const marker of ['唔該', '多謝', '飲茶', '好正', '走甜', '食咗飯未', '掃街', '犀利', '佢', '冇']) {
    assert.ok(
      yueCardText.includes(marker),
      `Expected Cantonese flashcards to include "${marker}"`,
    );
  }

  const frConjugations = LANGUAGE_PACKS.fr.conjugationCards;
  assert.ok(frConjugations && frConjugations.length >= 6, 'Expected at least 6 French conjugationCards');
  assert.deepEqual(CONJUGATION_CARDS.fr, frConjugations);

  const verbNames = frConjugations.map((c) => c.infinitive.toLowerCase()).join(' ');
  for (const verb of ['être', 'avoir', 'aller', 'faire', 'pouvoir', 'prendre']) {
    assert.ok(verbNames.includes(verb), `Expected French conjugation card for "${verb}"`);
  }

  for (const card of frConjugations) {
    assert.equal(card.language, 'fr');
    assert.ok(card.promptSentence.includes('___'), `${card.id} promptSentence must include ___`);
    assert.ok(
      card.fullSentence.toLowerCase().includes(card.answerForm.toLowerCase()),
      `${card.id} fullSentence must include answerForm`,
    );
    assertSegmentsValid(card.fullSentence, card.fullSegments, 'fr', `${card.id}.full`);
    assert.ok(card.miniPattern.length >= 3, `${card.id} should include 3+ spoken pattern forms`);
  }
});

test('1-minute organic voice level check-in prompts, prompt builder, parser, offline estimator, and Gemini helper work cleanly', async () => {
  assert.deepEqual(GEMINI_LEVEL_CHECK_SCHEMA.required, [
    'recommendedLevel',
    'summary',
    'strengths',
  ]);

  const seenPromptIds = new Set<string>();
  for (const lang of LANGUAGES) {
    const prompts = LANGUAGE_PACKS[lang].levelCheckPrompts;
    assert.deepEqual(LEVEL_CHECK_PROMPTS[lang], prompts);
    assert.deepEqual(
      prompts.map((p) => p.tier),
      ['first_words', 'seedling', 'growing', 'conversational', 'local'],
      `${lang} must have 5 escalating level check-in prompts`,
    );
    for (const p of prompts) {
      assert.equal(seenPromptIds.has(p.id), false);
      seenPromptIds.add(p.id);
      assert.ok(p.meaning.trim().length > 0);
      assert.ok(p.cue.trim().length > 0);
      assertSegmentsValid(p.promptText, p.segments, lang, `${p.id}`);
    }

    const promptStr = buildLevelCheckPrompt(lang, prompts, 'zh-TW');
    assert.match(promptStr, /Traditional Chinese \(繁體中文\)/);
    assert.match(promptStr, /NEVER a graded placement test/i);
  }

  // nativeLanguage propagation in Echo Coach and Reply Sparks
  const echoForJaUser = buildEchoCoachPrompt('fr', 'Bonjour !', 'Hello!', 'echo', 'ja');
  assert.match(echoForJaUser, /Japanese \(日本語\)/);
  const sparksForEsUser = buildReplySparksPrompt('ja', 'growing', [], undefined, 'es');
  assert.match(sparksForEsUser, /Spanish \(Español\)/);

  // parseLevelCheckResponse handles fenced JSON + graceful fallback
  const parsedGrowing = parseLevelCheckResponse(`\`\`\`json
  {
    "recommendedLevel": "growing",
    "summary": "Warm, easygoing cadence!",
    "strengths": ["Clear greeting", "Clear greeting", "Relaxed everyday vocabulary"],
    "nextFocus": "Try linking two short thoughts together."
  }
  \`\`\``);
  assert.equal(parsedGrowing.recommendedLevel, 'growing');
  assert.equal(parsedGrowing.strengths.length, 2);
  assert.equal(parsedGrowing.nextFocus, 'Try linking two short thoughts together.');

  const parsedFallback = parseLevelCheckResponse('{not json');
  assert.equal(parsedFallback.recommendedLevel, 'seedling');
  assert.ok(parsedFallback.strengths.length >= 1);

  // Offline estimator covers all 5 levels cleanly (first_words -> seedling -> growing -> conversational -> local)
  const firstWordsEst = estimateLevelOffline('ja', [
    { promptId: 'level_ja_1', tier: 'seedling', promptText: 'p1', durationMs: 0 },
  ]);
  assert.equal(firstWordsEst.recommendedLevel, 'first_words');

  const seedlingEst = estimateLevelOffline('ja', [
    { promptId: 'level_ja_1', tier: 'seedling', promptText: 'p1', durationMs: 1800 },
  ]);
  assert.equal(seedlingEst.recommendedLevel, 'seedling');

  const growingEst = estimateLevelOffline('fr', [
    {
      promptId: 'level_fr_1',
      tier: 'seedling',
      promptText: 'p1',
      spokenText: 'Salut Camille, je préfère le café !',
      durationMs: 3200,
    },
    {
      promptId: 'level_fr_2',
      tier: 'growing',
      promptText: 'p2',
      spokenText: 'Le week-end dernier je suis allé au parc.',
      durationMs: 4200,
    },
  ]);
  assert.equal(growingEst.recommendedLevel, 'growing');

  const convEst = estimateLevelOffline('zh-TW', [
    {
      promptId: 'level_zh_tw_1',
      tier: 'seedling',
      promptText: 'p1',
      spokenText: '嗨安安我今天很好我平常最喜歡喝烏龍茶',
      durationMs: 4000,
    },
    {
      promptId: 'level_zh_tw_2',
      tier: 'growing',
      promptText: 'p2',
      spokenText: '上個週末我去逛夜市買了胡椒餅跟珍珠奶茶',
      durationMs: 5500,
    },
    {
      promptId: 'level_zh_tw_3',
      tier: 'conversational',
      promptText: 'p3',
      spokenText: '如果有一天完全不用忙，我早上會去吃起司蛋餅，下午去貓空喝茶看風景，晚上再去夜市逛逛！',
      durationMs: 8500,
    },
  ]);
  assert.equal(convEst.recommendedLevel, 'conversational');
  assert.ok(convEst.strengths.length >= 2);

  const localEst = estimateLevelOffline('en-US', [
    {
      promptId: 'level_en_us_1',
      tier: 'seedling',
      promptText: 'p1',
      spokenText:
        'Hey Maya! Honestly I am doing pretty great today, grabbed an iced cold brew on my way over and the weather is finally crisp.',
      durationMs: 7000,
    },
    {
      promptId: 'level_en_us_2',
      tier: 'growing',
      promptText: 'p2',
      spokenText:
        'Last weekend I ended up wandering around Prospect Park with a couple of friends, grabbed bagels at that corner spot, and hung out till sunset.',
      durationMs: 9000,
    },
    {
      promptId: 'level_en_us_3',
      tier: 'conversational',
      promptText: 'p3',
      spokenText:
        'If I had a whole unplanned day off, I would probably sleep in, hit up a quiet diner for pancakes, wander through a used bookstore for a couple hours, and finish with late-night noodles.',
      durationMs: 12000,
    },
  ]);
  // Without a local-tier probe answered cleanly, offline estimation caps at 'conversational'
  assert.equal(localEst.recommendedLevel, 'conversational');

  // With a local-tier probe answered cleanly, offline estimation awards 'local'
  const trueLocalEst = estimateLevelOffline('en-US', [
    {
      promptId: 'level_en_us_2',
      tier: 'growing',
      promptText: 'p2',
      spokenText:
        'Last weekend I ended up wandering around Prospect Park with a couple of friends and grabbed bagels.',
      durationMs: 7500,
    },
    {
      promptId: 'level_en_us_local',
      tier: 'local',
      promptText: 'p_local',
      spokenText:
        'Honestly if I had the whole day free I would swing by my neighborhood diner, grab a cold brew, and catch up with everybody on the block.',
      durationMs: 11000,
    },
  ]);
  assert.equal(trueLocalEst.recommendedLevel, 'local');

  // Verify buildPenpalSystemInstruction enforces distinct structural ceilings across all 5 levels
  const pFirst = buildPenpalSystemInstruction('ja', 'first_words');
  const pSeedling = buildPenpalSystemInstruction('ja', 'seedling');
  const pGrowing = buildPenpalSystemInstruction('ja', 'growing');
  const pConv = buildPenpalSystemInstruction('ja', 'conversational');
  const pLocal = buildPenpalSystemInstruction('ja', 'local');
  assert.match(pFirst, /LEVEL 1\/5/i);
  assert.match(pFirst, /ZERO subordinate clauses/i);
  assert.match(pSeedling, /LEVEL 2\/5/i);
  assert.match(pGrowing, /LEVEL 3\/5/i);
  assert.match(pConv, /LEVEL 4\/5/i);
  assert.match(pLocal, /LEVEL 5\/5/i);
  assert.match(pLocal, /zero training wheels/i);
  assert.notEqual(pFirst, pSeedling);
  assert.notEqual(pSeedling, pGrowing);
  assert.notEqual(pGrowing, pConv);
  assert.notEqual(pConv, pLocal);

  // assessLevelCheckWithGemini validates key & sends multimodal parts
  await assert.rejects(
    () =>
      assessLevelCheckWithGemini({
        apiKey: '',
        model: 'gemini-2.5-flash',
        language: 'ja',
        prompts: LEVEL_CHECK_PROMPTS.ja,
        samples: [],
      }),
    /Gemini API key/i,
  );

  const originalFetch = globalThis.fetch;
  let capturedParts: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      contents: { parts: Record<string, unknown>[] }[];
    };
    capturedParts = body.contents[0].parts;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    recommendedLevel: 'conversational',
                    summary: 'Super lively and natural!',
                    strengths: ['Expressive flow', 'Rich everyday phrasing'],
                    nextFocus: 'Play with local Kyoto expressions!',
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
    const assessed = await assessLevelCheckWithGemini({
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      language: 'ja',
      prompts: LEVEL_CHECK_PROMPTS.ja,
      samples: [
        {
          promptId: 'level_ja_1',
          tier: 'seedling',
          promptText: LEVEL_CHECK_PROMPTS.ja[0].promptText,
          audioBase64: 'ZmFrZWF1ZGlv',
          audioMimeType: 'audio/mp4',
        },
        {
          promptId: 'level_ja_2',
          tier: 'growing',
          promptText: LEVEL_CHECK_PROMPTS.ja[1].promptText,
          spokenText: '週末はカフェに行ったよ',
        },
      ],
      nativeLanguage: 'en',
    });

    assert.equal(assessed.recommendedLevel, 'conversational');
    assert.ok(capturedParts.some((p) => 'inlineData' in p));
    assert.ok(capturedParts.some((p) => typeof p.text === 'string' && p.text.includes('週末はカフェに行ったよ')));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
