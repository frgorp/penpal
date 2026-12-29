import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  CORE_LANGUAGES,
  createSampleConversations,
  DEFAULT_SETTINGS,
  getVisibleLanguages,
  PENPALS,
  supportsRubyReadings,
} from '../src/constants/penpals.ts';
import {
  buildPenpalSystemInstruction,
  fallbackSegmentText,
  normalizeSegments,
  parseGeminiTurnResponse,
} from '../src/services/penpalPrompt.ts';
import {
  base64ToUint8Array,
  inferAudioMimeTypeFromUri,
  parseSampleRateFromMimeType,
  pcm16ToWavBytes,
  uint8ArrayToBase64,
} from '../src/utils/audioWav.ts';
import {
  applyRemoteSettings,
  mergeConversations,
  mergePhrases,
  pickSyncableSettings,
  sanitizeConversationForCloud,
  stripUndefinedDeep,
} from '../src/utils/syncMerge.ts';

test('base64 encode/decode round-trips arbitrary byte lengths', () => {
  for (const length of [0, 1, 2, 3, 4, 15, 64, 257]) {
    const original = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) {
      original[i] = (i * 37 + 13) & 0xff;
    }
    const encoded = uint8ArrayToBase64(original);
    const decoded = base64ToUint8Array(encoded);
    assert.deepEqual(decoded, original);
  }
});

test('pcm16ToWavBytes creates a valid RIFF/WAVE header around PCM data', () => {
  const pcm = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]);
  const wav = pcm16ToWavBytes(pcm, 24000, 1, 16);

  assert.equal(wav.byteLength, 44 + pcm.byteLength);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  assert.equal(String.fromCharCode(wav[12], wav[13], wav[14], wav[15]), 'fmt ');
  assert.equal(String.fromCharCode(wav[36], wav[37], wav[38], wav[39]), 'data');

  const view = new DataView(wav.buffer);
  assert.equal(view.getUint32(4, true), 36 + pcm.byteLength);
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 1); // mono
  assert.equal(view.getUint32(24, true), 24000); // sample rate
  assert.equal(view.getUint32(40, true), pcm.byteLength);
  assert.deepEqual(wav.slice(44), pcm);
});

test('parseSampleRateFromMimeType and inferAudioMimeTypeFromUri handle common formats', () => {
  assert.equal(parseSampleRateFromMimeType('audio/pcm;rate=24000'), 24000);
  assert.equal(parseSampleRateFromMimeType('audio/L16;codec=pcm;rate=16000'), 16000);
  assert.equal(parseSampleRateFromMimeType(undefined), 24000);

  assert.equal(inferAudioMimeTypeFromUri('file:///cache/recording.m4a'), 'audio/mp4');
  assert.equal(inferAudioMimeTypeFromUri('blob:http://localhost/rec.webm'), 'audio/webm');
  assert.equal(inferAudioMimeTypeFromUri('file:///tmp/out.wav'), 'audio/wav');
});

test('normalizeSegments keeps Furigana only on Japanese kanji segments', () => {
  const segments = normalizeSegments(
    [
      { text: '今日', reading: 'きょう' },
      { text: 'は', reading: 'は' },
      { text: '散歩', reading: 'さんぽ' },
      { text: 'したよ', reading: 'したよ' },
    ],
    '今日は散歩したよ',
    'ja',
  );

  assert.deepEqual(segments, [
    { text: '今日', reading: 'きょう' },
    { text: 'は' },
    { text: '散歩', reading: 'さんぽ' },
    { text: 'したよ' },
  ]);
});

test('fallbackSegmentText splits French into individually tappable words', () => {
  const segments = fallbackSegmentText("Salut ! C'est bon.", 'fr');
  assert.equal(segments.map((s) => s.text).join(''), "Salut ! C'est bon.");
  assert.ok(segments.some((s) => s.text === 'Salut'));
  assert.ok(segments.some((s) => s.text === "C'est"));
  assert.ok(segments.some((s) => s.text === 'bon'));
});

test('parseGeminiTurnResponse parses fenced JSON with recast and mixed-language bridges', () => {
  const raw = `\`\`\`json
  {
    "heardText": "きょうは coffee を飲んだよ",
    "heardSegments": [
      { "text": "きょうは" },
      { "text": " coffee " },
      { "text": "を" },
      { "text": "飲", "reading": "の" },
      { "text": "んだよ" }
    ],
    "heardMeaning": "Today I drank coffee.",
    "recast": {
      "text": "今日はコーヒーを飲んだよ",
      "segments": [
        { "text": "今日", "reading": "きょう" },
        { "text": "は" },
        { "text": "コーヒー" },
        { "text": "を" },
        { "text": "飲", "reading": "の" },
        { "text": "んだよ" }
      ],
      "meaning": "I drank coffee today.",
      "note": "コーヒー sounds super natural!"
    },
    "mixedLanguageBridges": [
      { "english": "coffee", "target": "コーヒー" }
    ],
    "penpalReplyText": "いいね！どんなコーヒーが好き？",
    "penpalReplySegments": [
      { "text": "いいね！" },
      { "text": "どんな" },
      { "text": "コーヒー" },
      { "text": "が" },
      { "text": "好", "reading": "す" },
      { "text": "き？" }
    ],
    "penpalReplyMeaning": "Nice! What kind of coffee do you like?",
    "keyPhrases": [
      { "text": "どんなコーヒーが好き？", "meaning": "What kind of coffee do you like?" }
    ],
    "letterTitle": "Morning coffee chat"
  }
  \`\`\``;

  const parsed = parseGeminiTurnResponse(raw, 'ja');
  assert.equal(parsed.heardText, 'きょうは coffee を飲んだよ');
  assert.equal(parsed.recast?.text, '今日はコーヒーを飲んだよ');
  assert.equal(parsed.mixedLanguageBridges.length, 1);
  assert.equal(parsed.mixedLanguageBridges[0].target, 'コーヒー');
  assert.equal(parsed.penpalReplySegments[4].reading, 'す');
  assert.equal(parsed.letterTitle, 'Morning coffee chat');
});

test('parseGeminiTurnResponse omits redundant recast when identical to heardText', () => {
  const raw = JSON.stringify({
    heardText: 'Bonjour Camille !',
    heardSegments: [{ text: 'Bonjour' }, { text: ' ' }, { text: 'Camille' }, { text: ' !' }],
    recast: {
      text: 'Bonjour Camille !',
      segments: [{ text: 'Bonjour' }],
      meaning: 'Hello Camille!',
    },
    mixedLanguageBridges: [],
    penpalReplyText: 'Salut ! Comment vas-tu ?',
    penpalReplySegments: [],
    penpalReplyMeaning: 'Hey! How are you?',
    keyPhrases: [],
  });

  const parsed = parseGeminiTurnResponse(raw, 'fr');
  assert.equal(parsed.recast, undefined);
  assert.ok(parsed.penpalReplySegments.length >= 3);
});

test('buildPenpalSystemInstruction configures personas for Japanese, French, Traditional Chinese, Henan dialect, and Street Chinese', () => {
  const jaPrompt = buildPenpalSystemInstruction('ja', 'seedling');
  const frPrompt = buildPenpalSystemInstruction('fr', 'conversational');
  const zhPrompt = buildPenpalSystemInstruction('zh-TW', 'growing');
  const henPrompt = buildPenpalSystemInstruction('zh-HEN', 'seedling');
  const lmPrompt = buildPenpalSystemInstruction('zh-LM', 'growing');

  assert.match(jaPrompt, /Haru/);
  assert.match(jaPrompt, /hiragana/i);
  assert.match(frPrompt, /Camille/);
  assert.match(frPrompt, /French/);
  assert.match(zhPrompt, /An-An/);
  assert.match(zhPrompt, /繁體中文/);
  assert.match(zhPrompt, /Pinyin/i);
  assert.match(henPrompt, /Xiao Lei/);
  assert.match(henPrompt, /河南话/);
  assert.match(henPrompt, /弄啥嘞/);
  assert.match(lmPrompt, /Fei/);
  assert.match(lmPrompt, /飞哥/);
  assert.match(lmPrompt, /流氓中文/);
  assert.match(lmPrompt, /哥们儿/);
  assert.match(lmPrompt, /Pinyin/i);
});

test('normalizeSegments keeps Pinyin on Traditional Chinese, Henan dialect, and Street Chinese characters', () => {
  const twSegments = normalizeSegments(
    [
      { text: '夜市', reading: 'yèshì' },
      { text: '！', reading: '!' },
      { text: ' bubble tea ', reading: 'bubble tea' },
      { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
    ],
    '夜市！ bubble tea 珍珠奶茶',
    'zh-TW',
  );

  assert.deepEqual(twSegments, [
    { text: '夜市', reading: 'yèshì' },
    { text: '！' },
    { text: ' bubble tea ' },
    { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
  ]);

  const henSegments = normalizeSegments(
    [
      { text: '胡辣汤', reading: 'húlàtāng' },
      { text: '，', reading: ',' },
      { text: '真得劲', reading: 'zhēn déjìn' },
    ],
    '胡辣汤，真得劲',
    'zh-HEN',
  );

  assert.deepEqual(henSegments, [
    { text: '胡辣汤', reading: 'húlàtāng' },
    { text: '，' },
    { text: '真得劲', reading: 'zhēn déjìn' },
  ]);

  const lmSegments = normalizeSegments(
    [
      { text: '哥们儿', reading: 'gēmenr' },
      { text: ' BBQ ', reading: 'BBQ' },
      { text: '撸串', reading: 'lūchuàn' },
      { text: '！', reading: '!' },
    ],
    '哥们儿 BBQ 撸串！',
    'zh-LM',
  );

  assert.deepEqual(lmSegments, [
    { text: '哥们儿', reading: 'gēmenr' },
    { text: ' BBQ ' },
    { text: '撸串', reading: 'lūchuàn' },
    { text: '！' },
  ]);
});

test('bonus language visibility helpers, ruby support, and Fei (zh-LM) profile & sample work cleanly', () => {
  assert.deepEqual(CORE_LANGUAGES, ['ja', 'fr', 'zh-TW', 'zh-HEN']);
  assert.deepEqual(BONUS_LANGUAGES, ['zh-LM']);
  assert.deepEqual(ALL_LANGUAGES, ['ja', 'fr', 'zh-TW', 'zh-HEN', 'zh-LM']);
  assert.deepEqual(getVisibleLanguages(false), ['ja', 'fr', 'zh-TW', 'zh-HEN']);
  assert.deepEqual(getVisibleLanguages(true), ['ja', 'fr', 'zh-TW', 'zh-HEN', 'zh-LM']);

  assert.equal(supportsRubyReadings('ja'), true);
  assert.equal(supportsRubyReadings('fr'), false);
  assert.equal(supportsRubyReadings('zh-TW'), true);
  assert.equal(supportsRubyReadings('zh-HEN'), true);
  assert.equal(supportsRubyReadings('zh-LM'), true);

  assert.equal(DEFAULT_SETTINGS.unlockBonusLanguages, false);
  assert.equal(DEFAULT_SETTINGS.levels['zh-LM'], 'seedling');

  const fei = PENPALS['zh-LM'];
  assert.equal(fei.id, 'fei');
  assert.equal(fei.name, 'Fei');
  assert.equal(fei.nativeName, '飞哥');
  assert.equal(fei.languageLabel, 'Street Chinese');
  assert.equal(fei.nativeLanguageLabel, '流氓中文');
  assert.equal(fei.city, 'Back-Alley BBQ');
  assert.equal(fei.speechLocale, 'zh-CN');
  assert.equal(fei.geminiVoiceName, 'Fenrir');
  assert.equal(fei.accent, '#4E4A6E');
  assert.equal(fei.monogram, '飞');
  assert.equal(fei.greeting.segments.map((s) => s.text).join(''), fei.greeting.text);

  const sample = createSampleConversations();
  const lmSample = sample.conversations.find((c) => c.id === 'sample_zh_lm_skewer_night');
  assert.ok(lmSample, 'Expected sample_zh_lm_skewer_night in createSampleConversations()');
  assert.equal(lmSample.language, 'zh-LM');
  assert.equal(lmSample.penpalId, 'fei');
  assert.equal(lmSample.messages.length, 3);
  assert.ok(lmSample.messages[1].mixedLanguageBridges?.length);
  assert.ok(lmSample.messages[1].recast?.text.includes('撸串'));
  assert.ok(lmSample.messages[1].pronunciationCue?.targetWord.includes('哥们儿'));
  assert.ok(sample.phrases.some((p) => p.language === 'zh-LM'));
});

test('pickSyncableSettings excludes geminiApiKey, syncs unlockBonusLanguages, and applyRemoteSettings preserves local key', () => {
  const local = {
    geminiApiKey: 'secret-local-key',
    chatModel: 'gemini-2.5-flash',
    ttsModel: 'gemini-2.5-flash-preview-tts',
    useGeminiVoice: true,
    autoPlayReply: true,
    showFurigana: true,
    showMeaningByDefault: false,
    showPronunciationTips: true,
    cameraLiveScanEnabled: true,
    unlockBonusLanguages: false,
    levels: {
      ja: 'seedling' as const,
      fr: 'seedling' as const,
      'zh-TW': 'seedling' as const,
      'zh-HEN': 'seedling' as const,
      'zh-LM': 'seedling' as const,
    },
    activeLanguage: 'ja' as const,
  };

  const syncable = pickSyncableSettings(local);
  assert.equal('geminiApiKey' in syncable, false);
  assert.equal(syncable.unlockBonusLanguages, false);

  const merged = applyRemoteSettings(local, {
    activeLanguage: 'zh-LM',
    showFurigana: false,
    unlockBonusLanguages: true,
    levels: {
      ja: 'growing',
      fr: 'seedling',
      'zh-TW': 'conversational',
      'zh-HEN': 'growing',
      'zh-LM': 'conversational',
    },
  });

  assert.equal(merged.geminiApiKey, 'secret-local-key');
  assert.equal(merged.activeLanguage, 'zh-LM');
  assert.equal(merged.showFurigana, false);
  assert.equal(merged.unlockBonusLanguages, true);
  assert.equal(merged.levels.ja, 'growing');
  assert.equal(merged.levels['zh-TW'], 'conversational');
  assert.equal(merged.levels['zh-LM'], 'conversational');

  // Preserves local unlockBonusLanguages when remote payload omits it
  const preservedUnlock = applyRemoteSettings(merged, { showFurigana: true });
  assert.equal(preservedUnlock.unlockBonusLanguages, true);
});

test('sanitizeConversationForCloud strips local file/blob audio URIs and undefined fields', () => {
  const conv = {
    id: 'conv_1',
    language: 'ja' as const,
    penpalId: 'haru' as const,
    title: 'Coffee chat',
    createdAt: '2026-12-29T00:00:00Z',
    updatedAt: '2026-12-29T00:05:00Z',
    messages: [
      {
        id: 'm1',
        role: 'user' as const,
        createdAt: '2026-12-29T00:01:00Z',
        text: 'おはよう',
        segments: [{ text: 'おはよう', reading: undefined }],
        audioUri: 'file:///var/mobile/penpal/user_1.m4a',
        meaning: undefined,
      },
    ],
  };

  const sanitized = sanitizeConversationForCloud(conv);
  assert.equal('audioUri' in sanitized.messages[0], false);
  assert.equal('meaning' in sanitized.messages[0], false);
  assert.equal('reading' in sanitized.messages[0].segments[0], false);
  assert.deepEqual(stripUndefinedDeep({ a: 1, b: undefined, c: [{ d: undefined, e: 2 }] }), {
    a: 1,
    c: [{ e: 2 }],
  });
});

test('mergeConversations preserves local audioUri, keeps richer history, and deduplicates empty starters', () => {
  const local = [
    {
      id: 'starter_local_ja',
      language: 'ja' as const,
      penpalId: 'haru' as const,
      title: 'New chat with Haru',
      createdAt: '2026-12-29T00:00:00Z',
      updatedAt: '2026-12-29T00:00:00Z',
      messages: [
        {
          id: 'welcome_1',
          role: 'penpal' as const,
          createdAt: '2026-12-29T00:00:00Z',
          text: 'やあ！',
          segments: [{ text: 'やあ！' }],
        },
      ],
    },
    {
      id: 'chat_ja_1',
      language: 'ja' as const,
      penpalId: 'haru' as const,
      title: 'Coffee chat',
      createdAt: '2026-12-29T00:01:00Z',
      updatedAt: '2026-12-29T00:02:00Z',
      messages: [
        {
          id: 'm1',
          role: 'user' as const,
          createdAt: '2026-12-29T00:01:30Z',
          text: 'おはよう',
          segments: [{ text: 'おはよう' }],
          audioUri: 'file:///local/m1.m4a',
        },
      ],
    },
  ];

  const remote = [
    {
      id: 'chat_ja_1',
      language: 'ja' as const,
      penpalId: 'haru' as const,
      title: 'Coffee chat',
      createdAt: '2026-12-29T00:01:00Z',
      updatedAt: '2026-12-29T00:04:00Z',
      messages: [
        {
          id: 'm1',
          role: 'user' as const,
          createdAt: '2026-12-29T00:01:30Z',
          text: 'おはよう',
          segments: [{ text: 'おはよう' }],
        },
        {
          id: 'm2',
          role: 'penpal' as const,
          createdAt: '2026-12-29T00:04:00Z',
          text: 'おはよう！元気？',
          segments: [{ text: 'おはよう！元気？' }],
        },
      ],
    },
  ];

  const merged = mergeConversations(local, remote);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'chat_ja_1');
  assert.equal(merged[0].messages.length, 2);
  assert.equal(merged[0].messages[0].audioUri, 'file:///local/m1.m4a');
});

test('mergePhrases deduplicates by language and text while keeping latest timestamp', () => {
  const merged = mergePhrases(
    [
      {
        id: 'p1',
        language: 'zh-HEN',
        text: '真得劲！',
        segments: [{ text: '真得劲', reading: 'zhēn déjìn' }],
        meaning: 'Hits the spot',
        source: 'recast',
        createdAt: '2026-12-29T00:01:00Z',
      },
    ],
    [
      {
        id: 'p1_remote',
        language: 'zh-HEN',
        text: '真得劲！',
        segments: [{ text: '真得劲', reading: 'zhēn déjìn' }],
        meaning: 'Really hits the spot!',
        source: 'recast',
        createdAt: '2026-12-29T00:05:00Z',
      },
      {
        id: 'p2_remote',
        language: 'fr',
        text: 'la chance !',
        segments: [{ text: 'la' }, { text: ' ' }, { text: 'chance' }, { text: ' !' }],
        meaning: 'lucky you!',
        source: 'penpal',
        createdAt: '2026-12-29T00:03:00Z',
      },
    ],
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].meaning, 'Really hits the spot!');
  assert.equal(merged[1].language, 'fr');
});
