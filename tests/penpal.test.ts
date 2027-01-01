import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALL_LANGUAGE_PACKS,
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  buildDefaultLevels,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getRubyLabel,
  getVisibleLanguages,
  LANGUAGE_PACKS,
  supportsRubyReadings,
} from '../src/languages/registry.ts';
import {
  getNativeLanguageOption,
  getNativeLanguagePromptName,
  NATIVE_LANGUAGES,
} from '../src/languages/nativeLanguages.ts';
import {
  createSampleConversations,
  DEFAULT_SETTINGS,
  PENPALS,
} from '../src/constants/penpals.ts';
import {
  buildPenpalSystemInstruction,
  buildTerseReplyMomentumNote,
  fallbackSegmentText,
  GEMINI_TURN_RESPONSE_SCHEMA,
  GeminiMalformedResponseError,
  isTerseLearnerReply,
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
  inferLivePenpalExpression,
  resolveAvatarEntry,
} from '../src/utils/avatarExpression.ts';
import {
  GEMINI_FEMALE_VOICES,
  GEMINI_MALE_VOICES,
  getVoiceCharacterCue,
  isGeminiVoiceMatchingGender,
  pickBestDeviceVoice,
} from '../src/utils/voiceSelection.ts';
import {
  ACTIVE_DEFAULT_CHAT_MODEL,
  ACTIVE_DEFAULT_TTS_MODEL,
  ACTIVE_FAILOVER_TTS_MODEL,
  applyRemoteSettings,
  buildDialectProgressSummary,
  getGeminiTtsFailoverModels,
  groupConversationsByDialect,
  groupPhrasesByDialect,
  mergeCardFamiliarity,
  mergeConversations,
  mergeDialectProgress,
  mergePhrases,
  migrateChatModel,
  migrateTtsModel,
  pickSyncableSettings,
  sanitizeConversationForCloud,
  stampUpdatedSettings,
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

test('fallbackSegmentText splits French into individually tappable words with trailing punctuation attached', () => {
  const segments = fallbackSegmentText("Salut ! C'est bon.", 'fr');
  assert.equal(segments.map((s) => s.text).join(''), "Salut ! C'est bon.");
  assert.ok(segments.some((s) => s.text === 'Salut !'));
  assert.ok(segments.some((s) => s.text === "C'est"));
  assert.ok(segments.some((s) => s.text === 'bon.'));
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

test('buildPenpalSystemInstruction configures personas for Japanese, French, Traditional Chinese, Henan dialect, Cantonese, and Street Chinese', () => {
  const jaPrompt = buildPenpalSystemInstruction('ja', 'seedling');
  const frPrompt = buildPenpalSystemInstruction('fr', 'conversational');
  const zhPrompt = buildPenpalSystemInstruction('zh-TW', 'growing');
  const henPrompt = buildPenpalSystemInstruction('zh-HEN', 'seedling');
  const yuePrompt = buildPenpalSystemInstruction('yue', 'growing');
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
  assert.match(yuePrompt, /Wing/);
  assert.match(yuePrompt, /阿Wing/);
  assert.match(yuePrompt, /粵語/);
  assert.match(yuePrompt, /Jyutping/i);
  assert.match(yuePrompt, /食咗飯未/);
  assert.match(yuePrompt, /唔該/);
  assert.match(lmPrompt, /Fei/);
  assert.match(lmPrompt, /飞哥/);
  assert.match(lmPrompt, /流氓中文/);
  assert.match(lmPrompt, /哥们儿/);
  assert.match(lmPrompt, /Pinyin/i);
});

test('normalizeSegments keeps Pinyin/Jyutping on Traditional Chinese, Henan dialect, Cantonese, and Street Chinese characters', () => {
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

  const yueSegments = normalizeSegments(
    [
      { text: '阿', reading: 'aa3' },
      { text: 'Wing', reading: 'Wing' },
      { text: '！', reading: '!' },
      { text: '凍檸茶', reading: 'dung3 ling4 caa4' },
      { text: '同', reading: 'tung4' },
      { text: '𠮶間', reading: 'go2 gaan1' },
      { text: '菠蘿油', reading: 'bo1 lo4 jau4' },
    ],
    '阿Wing！凍檸茶同𠮶間菠蘿油',
    'yue',
  );

  assert.deepEqual(yueSegments, [
    { text: '阿', reading: 'aa3' },
    { text: 'Wing' },
    { text: '！' },
    { text: '凍檸茶', reading: 'dung3 ling4 caa4' },
    { text: '同', reading: 'tung4' },
    { text: '𠮶間', reading: 'go2 gaan1' },
    { text: '菠蘿油', reading: 'bo1 lo4 jau4' },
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

test('bonus language visibility helpers, ruby support, Wing (yue) and Fei (zh-LM) profiles & samples work cleanly', () => {
  for (const coreCode of ['ja', 'fr', 'zh-TW', 'zh-HEN', 'yue', 'ko'] as const) {
    assert.ok(CORE_LANGUAGES.includes(coreCode), `CORE_LANGUAGES must include ${coreCode}`);
  }
  assert.equal(CORE_LANGUAGES.includes('zh-LM'), false);
  assert.equal(CORE_LANGUAGES.includes('zh-DJ'), false);
  assert.equal(CORE_LANGUAGES.includes('en-STR'), false);
  assert.equal(CORE_LANGUAGES.includes('en-MOB'), false);
  assert.deepEqual(BONUS_LANGUAGES, ['zh-LM', 'zh-DJ', 'en-STR', 'en-MOB']);
  assert.deepEqual(ALL_LANGUAGES, [...CORE_LANGUAGES, ...BONUS_LANGUAGES]);
  assert.deepEqual(getVisibleLanguages(false), CORE_LANGUAGES);
  assert.deepEqual(getVisibleLanguages(true), ALL_LANGUAGES);

  assert.equal(supportsRubyReadings('ja'), true);
  assert.equal(supportsRubyReadings('fr'), false);
  assert.equal(supportsRubyReadings('zh-TW'), true);
  assert.equal(supportsRubyReadings('zh-HEN'), true);
  assert.equal(supportsRubyReadings('yue'), true);
  assert.equal(supportsRubyReadings('ko'), false);
  assert.equal(supportsRubyReadings('zh-LM'), true);

  assert.equal(DEFAULT_SETTINGS.unlockBonusLanguages, false);
  assert.equal(DEFAULT_SETTINGS.levels.yue, 'seedling');
  assert.equal(DEFAULT_SETTINGS.levels.ko, 'seedling');
  assert.equal(DEFAULT_SETTINGS.levels['zh-LM'], 'seedling');

  const wing = PENPALS.yue;
  assert.equal(wing.id, 'wing');
  assert.equal(wing.name, 'Wing');
  assert.equal(wing.nativeName, '阿Wing');
  assert.equal(wing.languageLabel, 'Cantonese');
  assert.equal(wing.nativeLanguageLabel, '粵語');
  assert.equal(wing.city, 'Hong Kong');
  assert.equal(wing.speechLocale, 'zh-HK');
  assert.equal(wing.gender, 'male');
  assert.equal(wing.geminiVoiceName, 'Schedar');
  assert.equal(wing.accent, '#B4435C');
  assert.equal(wing.accentDark, '#E6829A');
  assert.equal(wing.accentSoft, '#FBEBEF');
  assert.equal(wing.accentSoftDark, '#361B23');
  assert.equal(wing.monogram, '詠');
  assert.equal(wing.greeting.segments.map((s) => s.text).join(''), wing.greeting.text);
  assert.match(getLanguagePack('yue').ttsDialectCue, /Hong Kong Cantonese/);
  assert.match(getLanguagePack('yue').ttsDialectCue, /粵語/);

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
  const yueSample = sample.conversations.find((c) => c.id === 'sample_yue_cha_chaan_teng');
  assert.ok(yueSample, 'Expected sample_yue_cha_chaan_teng in createSampleConversations()');
  assert.equal(yueSample.language, 'yue');
  assert.equal(yueSample.penpalId, 'wing');
  assert.equal(yueSample.messages.length, 3);
  assert.ok(yueSample.messages[1].mixedLanguageBridges?.some((b) => b.target === '凍檸茶'));
  assert.ok(yueSample.messages[1].mixedLanguageBridges?.some((b) => b.target === '菠蘿油'));
  assert.ok(yueSample.messages[1].recast?.text.includes('好正'));
  assert.ok(yueSample.messages[1].pronunciationCue?.targetWord.includes('食'));
  assert.ok(yueSample.messages[1].fluency?.tier === 3);
  const yueNotes = yueSample.messages[2].expressionNotes?.map((n) => n.expression).join(' ') ?? '';
  assert.match(yueNotes, /唔該/);
  assert.match(yueNotes, /多謝/);
  assert.match(yueNotes, /飲茶/);
  assert.match(yueNotes, /好正/);
  assert.ok(sample.phrases.some((p) => p.language === 'yue'));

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

test('pickSyncableSettings excludes geminiApiKey, syncs unlockBonusLanguages/nativeLanguage/enabledLanguages/echoBeforeReply, and applyRemoteSettings preserves local key', () => {
  assert.equal(DEFAULT_SETTINGS.echoBeforeReply, false);

  const local = {
    geminiApiKey: 'secret-local-key',
    chatModel: 'gemini-2.5-flash',
    ttsModel: 'gemini-2.5-flash-preview-tts',
    useGeminiVoice: true,
    autoPlayReply: true,
    showFurigana: true,
    showMeaningByDefault: false,
    showPronunciationTips: true,
    echoBeforeReply: false,
    cameraLiveScanEnabled: true,
    unlockBonusLanguages: false,
    nativeLanguage: 'en' as const,
    enabledLanguages: [...CORE_LANGUAGES],
    levelCheckedAt: {
      fr: '2026-12-29T05:00:00Z',
    },
    levels: buildDefaultLevels(),
    activeLanguage: 'ja' as const,
  };

  const syncable = pickSyncableSettings(local);
  assert.equal('geminiApiKey' in syncable, false);
  assert.equal(syncable.unlockBonusLanguages, false);
  assert.equal(syncable.echoBeforeReply, false);
  assert.equal(syncable.showPronunciationTips, true);
  assert.equal(syncable.cameraLiveScanEnabled, true);
  assert.equal(syncable.nativeLanguage, 'en');
  assert.deepEqual(syncable.enabledLanguages, CORE_LANGUAGES);
  assert.equal(syncable.levelCheckedAt?.fr, '2026-12-29T05:00:00Z');

  const merged = applyRemoteSettings(local, {
    activeLanguage: 'zh-LM',
    showFurigana: false,
    showPronunciationTips: false,
    echoBeforeReply: true,
    cameraLiveScanEnabled: false,
    unlockBonusLanguages: true,
    nativeLanguage: 'zh-TW',
    enabledLanguages: ['ja', 'zh-TW', 'zh-LM', 'ja'],
    levelCheckedAt: {
      ja: '2026-12-29T01:00:00Z',
      fr: '2026-12-29T02:00:00Z', // older than local fr -> must not regress!
    },
    levels: {
      ...buildDefaultLevels(),
      ja: 'growing',
      fr: 'seedling',
      'zh-TW': 'conversational',
      'zh-HEN': 'growing',
      yue: 'growing',
      'zh-LM': 'conversational',
    },
  });

  assert.equal(merged.geminiApiKey, 'secret-local-key');
  assert.equal(merged.activeLanguage, 'zh-LM');
  assert.equal(merged.showFurigana, false);
  assert.equal(merged.showPronunciationTips, false);
  assert.equal(merged.echoBeforeReply, true);
  assert.equal(merged.cameraLiveScanEnabled, false);
  assert.equal(merged.unlockBonusLanguages, true);
  assert.equal(merged.nativeLanguage, 'zh-TW');
  assert.deepEqual(merged.enabledLanguages, ['ja', 'zh-TW', 'zh-LM']);
  assert.equal(merged.levelCheckedAt?.ja, '2026-12-29T01:00:00Z');
  assert.equal(merged.levelCheckedAt?.fr, '2026-12-29T05:00:00Z');
  assert.equal(merged.levels.ja, 'growing');
  assert.equal(merged.levels['zh-TW'], 'conversational');
  assert.equal(merged.levels['zh-LM'], 'conversational');

  // Preserves local unlockBonusLanguages, nativeLanguage, enabledLanguages, and echoBeforeReply when remote payload omits them
  const preservedUnlock = applyRemoteSettings(merged, { showFurigana: true });
  assert.equal(preservedUnlock.unlockBonusLanguages, true);
  assert.equal(preservedUnlock.echoBeforeReply, true);
  assert.equal(preservedUnlock.nativeLanguage, 'zh-TW');
  assert.deepEqual(preservedUnlock.enabledLanguages, ['ja', 'zh-TW', 'zh-LM']);
  // Retired Gemini 2.5 models are automatically upgraded to active defaults during sync
  assert.equal(preservedUnlock.chatModel, ACTIVE_DEFAULT_CHAT_MODEL);
  assert.equal(preservedUnlock.ttsModel, ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(applyRemoteSettings(merged, { useGeminiVoice: false }).useGeminiVoice, true);
});

test('migrateChatModel, migrateTtsModel, and getGeminiTtsFailoverModels keep TTS 100% Gemini-powered', () => {
  assert.equal(migrateChatModel('gemini-2.5-flash'), 'gemini-3.5-flash-lite');
  assert.equal(migrateChatModel('gemini-2.5-flash-lite'), 'gemini-3.5-flash-lite');
  assert.equal(migrateChatModel(''), 'gemini-3.5-flash-lite');
  assert.equal(migrateChatModel('gemini-3.8-flash'), 'gemini-3.8-flash');

  assert.equal(migrateTtsModel('gemini-2.5-flash-preview-tts'), ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(migrateTtsModel('gemini-3.1-flash-tts-preview'), ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(migrateTtsModel('gemini-3.8-flash-tts'), 'gemini-3.8-flash-tts');
  assert.equal(migrateTtsModel(''), ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(migrateTtsModel('gemini-3.8-flash-lite-tts'), 'gemini-3.8-flash-lite-tts');

  assert.deepEqual(getGeminiTtsFailoverModels('gemini-3.8-flash-lite-tts'), [
    ACTIVE_DEFAULT_TTS_MODEL,
    ACTIVE_FAILOVER_TTS_MODEL,
  ]);
  assert.deepEqual(getGeminiTtsFailoverModels('gemini-3.8-flash-tts'), [
    ACTIVE_FAILOVER_TTS_MODEL,
    ACTIVE_DEFAULT_TTS_MODEL,
  ]);
  assert.deepEqual(getGeminiTtsFailoverModels('gemini-3.9-flash-tts'), [
    'gemini-3.9-flash-tts',
    ACTIVE_FAILOVER_TTS_MODEL,
    ACTIVE_DEFAULT_TTS_MODEL,
  ]);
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

test('LANGUAGE_PACKS registry invariants, dark-mode accents, enabledLanguages filtering, and NATIVE_LANGUAGES', () => {
  assert.equal(ALL_LANGUAGE_PACKS.length, Object.keys(LANGUAGE_PACKS).length);
  assert.ok(ALL_LANGUAGE_PACKS.length >= 7);
  assert.deepEqual(Object.keys(LANGUAGE_PACKS), ALL_LANGUAGES);
  const defaultLevels = buildDefaultLevels();
  assert.deepEqual(Object.keys(defaultLevels), ALL_LANGUAGES);
  for (const lang of ALL_LANGUAGES) {
    assert.equal(defaultLevels[lang], 'seedling');
  }

  // getVisibleLanguages filters cleanly with optional enabledLanguages
  assert.deepEqual(getVisibleLanguages(false, ['ja', 'zh-TW', 'yue', 'ko']), ['ja', 'zh-TW', 'yue', 'ko']);
  assert.deepEqual(getVisibleLanguages(false, ['ja', 'zh-LM']), ['ja']);
  assert.deepEqual(getVisibleLanguages(true, ['ja', 'zh-LM']), ['ja', 'zh-LM']);
  assert.deepEqual(getVisibleLanguages(false, []), CORE_LANGUAGES);

  // Ruby labels & dark-mode accents
  assert.equal(getRubyLabel('ja'), 'Furigana');
  assert.equal(getRubyLabel('fr'), undefined);
  assert.equal(getRubyLabel('zh-TW'), 'Pinyin');
  assert.equal(getRubyLabel('zh-HEN'), 'Pinyin');
  assert.equal(getRubyLabel('yue'), '粵拼');
  assert.equal(getRubyLabel('ko'), undefined);
  assert.equal(getRubyLabel('zh-LM'), 'Pinyin');

  assert.equal(getPenpalAccent('yue', false), '#B4435C');
  assert.equal(getPenpalAccent('yue', true), '#E6829A');
  assert.equal(getPenpalAccent('ko', false), '#3B7A8C');
  assert.equal(getPenpalAccent('ko', true), '#6EC1D6');
  assert.equal(getPenpalAccent('zh-LM', false), '#4E4A6E');
  assert.equal(getPenpalAccent('zh-LM', true), '#A69EE0');

  for (const pack of ALL_LANGUAGE_PACKS) {
    assert.equal(getLanguagePack(pack.code), pack);
    assert.ok(pack.family.length > 0);
    assert.ok(pack.familyLabel.length > 0);
    assert.ok(pack.constructFeatures.length >= 2);
    assert.ok(pack.profile.accent.startsWith('#'));
    assert.ok(pack.profile.accentDark.startsWith('#'));
    assert.notEqual(
      pack.profile.accentDark.toLowerCase(),
      pack.profile.accent.toLowerCase(),
      `${pack.code} must provide a distinct high-contrast dark-mode accent`,
    );
    assert.ok(pack.ttsDialectCue.trim().length > 0);
    assert.ok(pack.personaPrompt.trim().length > 0);
    assert.ok(pack.fluencyVibeGuidance.trim().length > 0);
    assert.ok(pack.expressionNoteGuidance.trim().length > 0);
    assert.ok(pack.cameraPromptNote.trim().length > 0);

    // Every sample conversation includes realistic fluency & expressionNotes
    const sampleConv = pack.sampleConversation({
      t1: '2026-12-29T00:00:00Z',
      t2: '2026-12-29T00:01:00Z',
      t3: '2026-12-29T00:02:00Z',
    });
    const userTurn = sampleConv.messages.find((m) => m.role === 'user');
    const replyTurn = sampleConv.messages[sampleConv.messages.length - 1];
    assert.ok(userTurn?.fluency, `${pack.code} sample user turn should include fluency`);
    assert.ok(userTurn.fluency.tier >= 1 && userTurn.fluency.tier <= 4);
    assert.ok(userTurn.fluency.vibeLabel.trim().length > 0);
    assert.ok(
      replyTurn?.expressionNotes && replyTurn.expressionNotes.length >= 1,
      `${pack.code} sample penpal reply should include expressionNotes`,
    );
  }

  // Native language options
  assert.deepEqual(
    NATIVE_LANGUAGES.map((o) => o.code),
    ['en', 'zh-TW', 'zh-CN', 'ja', 'fr', 'ko', 'es', 'de', 'yue'],
  );
  assert.equal(getNativeLanguagePromptName('en'), 'English');
  assert.match(getNativeLanguagePromptName('zh-TW'), /繁體中文/);
  assert.match(getNativeLanguagePromptName('yue'), /廣東話/);
  assert.equal(getNativeLanguageOption('ja').nativeLabel, '日本語');
  assert.equal(DEFAULT_SETTINGS.nativeLanguage, 'en');
  assert.deepEqual(DEFAULT_SETTINGS.enabledLanguages, CORE_LANGUAGES);
});

test('parseGeminiTurnResponse parses fluency assessment and expressionNotes and honors nativeLanguage in prompt', () => {
  assert.ok('fluency' in GEMINI_TURN_RESPONSE_SCHEMA.properties);
  assert.ok('expressionNotes' in GEMINI_TURN_RESPONSE_SCHEMA.properties);

  const zhTwPrompt = buildPenpalSystemInstruction('ja', 'growing', undefined, 'zh-TW');
  assert.match(zhTwPrompt, /Traditional Chinese \(繁體中文\)/);
  assert.match(zhTwPrompt, /fluency/);
  assert.match(zhTwPrompt, /expressionNotes/);

  const raw = JSON.stringify({
    heardText: '我昨晚和朋友去吃烧烤了',
    heardSegments: [{ text: '我昨晚', reading: 'wǒ zuówǎn' }, { text: '和朋友去吃烧烤了', reading: 'hé péngyou qù chī shāokǎo le' }],
    mixedLanguageBridges: [],
    penpalReplyText: '哟老铁，有两下子！下次喊我一起撸串！',
    penpalReplySegments: [
      { text: '哟', reading: 'yō' },
      { text: '老铁', reading: 'lǎotiě' },
      { text: '，' },
      { text: '有两下子', reading: 'yǒu liǎng xiàzi' },
      { text: '！' },
    ],
    penpalReplyMeaning: 'Yo iron bro, you got skills! Hit me up for skewers next time!',
    keyPhrases: [],
    fluency: {
      tier: 2,
      vibeLabel: 'A bit textbook — try street flavor!',
      upgradeSuggestion: {
        text: '昨晚跟哥们儿去撸串了！',
        segments: [
          { text: '昨晚', reading: 'zuówǎn' },
          { text: '跟', reading: 'gēn' },
          { text: '哥们儿', reading: 'gēmenr' },
          { text: '去', reading: 'qù' },
          { text: '撸串', reading: 'lūchuàn' },
          { text: '了', reading: 'le' },
          { text: '！', reading: '!' },
        ],
        meaning: 'Hit up skewers with the buddies last night!',
        note: '撸串 sounds way more street than 吃烧烤.',
      },
    },
    expressionNotes: [
      {
        expression: '有两下子',
        segments: [{ text: '有两下子', reading: 'yǒu liǎng xiàzi' }],
        kind: 'idiom',
        literalMeaning: 'have two moves',
        explanation: 'Playful praise meaning someone has got real skills.',
        everydayEquivalent: '真厉害',
      },
      {
        expression: '有两下子',
        segments: [],
        kind: 'slang',
        explanation: 'Duplicate should be ignored.',
      },
      {
        expression: '撸串',
        segments: [{ text: '撸串', reading: 'lūchuàn' }],
        kind: 'slang',
        explanation: 'Feasting on sizzling street BBQ skewers.',
      },
    ],
  });

  const parsed = parseGeminiTurnResponse(raw, 'zh-LM');
  assert.equal(parsed.fluency?.tier, 2);
  assert.equal(parsed.fluency?.vibeLabel, 'A bit textbook — try street flavor!');
  assert.equal(parsed.fluency?.upgradeSuggestion?.text, '昨晚跟哥们儿去撸串了！');
  // Punctuation reading stripped cleanly
  assert.equal(parsed.fluency?.upgradeSuggestion?.segments.at(-1)?.reading, undefined);
  assert.equal(parsed.expressionNotes?.length, 2);
  assert.equal(parsed.expressionNotes?.[0].kind, 'idiom');
  assert.equal(parsed.expressionNotes?.[0].literalMeaning, 'have two moves');
  assert.equal(parsed.expressionNotes?.[1].kind, 'slang');

  // Out-of-range fluency tier and empty expressionNotes are omitted cleanly
  const invalidParsed = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Bonjour',
      heardSegments: [{ text: 'Bonjour' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Salut !',
      penpalReplySegments: [{ text: 'Salut' }, { text: ' !' }],
      penpalReplyMeaning: 'Hey!',
      keyPhrases: [],
      fluency: { tier: 9, vibeLabel: 'Invalid tier' },
      expressionNotes: [],
    }),
    'fr',
  );
  assert.equal(invalidParsed.fluency, undefined);
  assert.equal(invalidParsed.expressionNotes, undefined);
});

test('mergeCardFamiliarity ranks natural > warming_up > new and never regresses mastery', () => {
  assert.deepEqual(mergeCardFamiliarity(undefined, undefined), {});
  assert.deepEqual(mergeCardFamiliarity({ c1: 'warming_up' }, undefined), { c1: 'warming_up' });
  assert.deepEqual(mergeCardFamiliarity(undefined, { c2: 'natural' }), { c2: 'natural' });

  const merged = mergeCardFamiliarity(
    {
      c1: 'natural',
      c2: 'new',
      c3: 'warming_up',
      localOnly: 'new',
    },
    {
      c1: 'warming_up', // lower than local -> must stay natural
      c2: 'warming_up', // higher than local -> upgrades to warming_up
      c3: 'natural', // higher than local -> upgrades to natural
      remoteOnly: 'warming_up',
    },
  );

  assert.deepEqual(merged, {
    c1: 'natural',
    c2: 'warming_up',
    c3: 'natural',
    localOnly: 'new',
    remoteOnly: 'warming_up',
  });
});

test('buildDialectProgressSummary isolates a single dialect, excludes empty starters, and tracks counts and timestamps', () => {
  const starterJa = {
    id: 'starter_ja',
    language: 'ja' as const,
    penpalId: 'haru' as const,
    title: 'New chat with Haru',
    createdAt: '2026-12-29T00:00:00Z',
    updatedAt: '2026-12-29T09:00:00Z',
    messages: [
      {
        id: 'w1',
        role: 'penpal' as const,
        createdAt: '2026-12-29T00:00:00Z',
        text: 'やあ！',
        segments: [{ text: 'やあ！' }],
      },
    ],
  };

  const realJa = {
    id: 'chat_ja',
    language: 'ja' as const,
    penpalId: 'haru' as const,
    title: 'Morning stroll',
    createdAt: '2026-12-29T01:00:00Z',
    updatedAt: '2026-12-29T03:00:00Z',
    messages: [
      {
        id: 'm1',
        role: 'penpal' as const,
        createdAt: '2026-12-29T01:00:00Z',
        text: 'やあ！',
        segments: [{ text: 'やあ！' }],
      },
      {
        id: 'm2',
        role: 'user' as const,
        createdAt: '2026-12-29T02:00:00Z',
        text: '散歩したよ',
        segments: [{ text: '散歩', reading: 'さんぽ' }, { text: 'したよ' }],
      },
    ],
  };

  const realFr = {
    id: 'chat_fr',
    language: 'fr' as const,
    penpalId: 'camille' as const,
    title: 'Café chat',
    createdAt: '2026-12-29T04:00:00Z',
    updatedAt: '2026-12-29T08:00:00Z',
    messages: [
      {
        id: 'fm1',
        role: 'user' as const,
        createdAt: '2026-12-29T08:00:00Z',
        text: 'Salut !',
        segments: [{ text: 'Salut' }],
      },
    ],
  };

  const phrases = [
    {
      id: 'p_ja_1',
      language: 'ja' as const,
      text: '散歩する',
      segments: [{ text: '散歩', reading: 'さんぽ' }, { text: 'する' }],
      meaning: 'to take a walk',
      source: 'penpal' as const,
      createdAt: '2026-12-29T02:30:00Z',
      familiarity: 'natural' as const,
      lastPracticedAt: '2026-12-29T04:15:00Z',
    },
    {
      id: 'p_ja_2',
      language: 'ja' as const,
      text: 'いいね！',
      segments: [{ text: 'いいね！' }],
      meaning: 'nice!',
      source: 'recast' as const,
      createdAt: '2026-12-29T02:45:00Z',
      familiarity: 'warming_up' as const,
    },
    {
      id: 'p_fr_1',
      language: 'fr' as const,
      text: 'C’est génial',
      segments: [{ text: 'C’est' }, { text: ' ' }, { text: 'génial' }],
      meaning: 'That’s awesome',
      source: 'penpal' as const,
      createdAt: '2026-12-29T08:05:00Z',
      familiarity: 'natural' as const,
    },
  ];

  const jaSummary = buildDialectProgressSummary('ja', {
    level: 'growing',
    levelCheckedAt: '2026-12-29T01:30:00Z',
    conversations: [starterJa, realJa, realFr],
    phrases,
    cardFamiliarity: { 'ja-card-1': 'natural', 'ja-card-2': 'warming_up' },
    existingUpdatedAt: '2026-12-29T02:00:00Z',
  });

  assert.equal(jaSummary.language, 'ja');
  assert.equal(jaSummary.level, 'growing');
  assert.equal(jaSummary.levelCheckedAt, '2026-12-29T01:30:00Z');
  assert.equal(jaSummary.conversationCount, 1); // empty starter excluded, fr excluded
  assert.equal(jaSummary.phraseCount, 2);
  assert.equal(jaSummary.naturalPhraseCount, 1);
  assert.equal(jaSummary.lastPracticedAt, '2026-12-29T04:15:00Z'); // phrase lastPracticedAt > realJa.updatedAt
  assert.equal(jaSummary.updatedAt, '2026-12-29T04:15:00Z');
  assert.deepEqual(jaSummary.cardFamiliarity, {
    'ja-card-1': 'natural',
    'ja-card-2': 'warming_up',
  });

  // Untouched dialect has 0 conversations/phrases and omits empty cardFamiliarity
  const untouched = buildDialectProgressSummary('zh-HEN', {
    level: 'seedling',
    conversations: [starterJa, realJa, realFr],
    phrases,
    existingUpdatedAt: '2026-12-29T00:00:00Z',
  });
  assert.equal(untouched.conversationCount, 0);
  assert.equal(untouched.phraseCount, 0);
  assert.equal(untouched.naturalPhraseCount, 0);
  assert.equal(untouched.lastPracticedAt, undefined);
  assert.equal('cardFamiliarity' in untouched, false);
  assert.equal(untouched.updatedAt, '2026-12-29T00:00:00Z');
});

test('mergeDialectProgress picks newest updatedAt level, latest timestamps, max counts, and non-regressing cards', () => {
  assert.equal(mergeDialectProgress(undefined, undefined), undefined);

  const localOnly = mergeDialectProgress(
    {
      language: 'zh-TW',
      level: 'growing',
      conversationCount: 2,
      phraseCount: 3,
      naturalPhraseCount: 1,
      cardFamiliarity: { 'tw-1': 'warming_up' },
      updatedAt: '2026-12-29T01:00:00Z',
    },
    undefined,
  );
  assert.equal(localOnly?.level, 'growing');
  assert.deepEqual(localOnly?.cardFamiliarity, { 'tw-1': 'warming_up' });

  const merged = mergeDialectProgress(
    {
      language: 'zh-TW',
      level: 'seedling',
      levelCheckedAt: '2026-12-29T01:00:00Z',
      lastPracticedAt: '2026-12-29T05:00:00Z',
      conversationCount: 4,
      phraseCount: 6,
      naturalPhraseCount: 2,
      cardFamiliarity: { 'tw-1': 'natural', 'tw-2': 'new' },
      updatedAt: '2026-12-29T02:00:00Z',
    },
    {
      language: 'zh-TW',
      level: 'conversational',
      levelCheckedAt: '2026-12-29T03:30:00Z',
      lastPracticedAt: '2026-12-29T04:00:00Z',
      conversationCount: 2,
      phraseCount: 9,
      naturalPhraseCount: 5,
      cardFamiliarity: { 'tw-1': 'warming_up', 'tw-2': 'warming_up', 'tw-3': 'natural' },
      updatedAt: '2026-12-29T03:30:00Z',
    },
  );

  assert.ok(merged);
  assert.equal(merged.language, 'zh-TW');
  assert.equal(merged.level, 'conversational'); // remote updatedAt is newer
  assert.equal(merged.levelCheckedAt, '2026-12-29T03:30:00Z'); // latest
  assert.equal(merged.lastPracticedAt, '2026-12-29T05:00:00Z'); // latest (local)
  assert.equal(merged.conversationCount, 4); // max
  assert.equal(merged.phraseCount, 9); // max
  assert.equal(merged.naturalPhraseCount, 5); // max
  assert.equal(merged.updatedAt, '2026-12-29T03:30:00Z');
  assert.deepEqual(merged.cardFamiliarity, {
    'tw-1': 'natural',
    'tw-2': 'warming_up',
    'tw-3': 'natural',
  });
});

test('groupConversationsByDialect and groupPhrasesByDialect partition items cleanly by language', () => {
  const sample = createSampleConversations();
  const convByDialect = groupConversationsByDialect(sample.conversations);
  const phraseByDialect = groupPhrasesByDialect(sample.phrases);

  for (const lang of ALL_LANGUAGES) {
    assert.equal(convByDialect[lang]?.length, 1, `Expected 1 sample conversation for ${lang}`);
    assert.equal(convByDialect[lang]?.[0].language, lang);
    assert.equal(phraseByDialect[lang]?.length, 1, `Expected 1 sample phrase for ${lang}`);
    assert.equal(phraseByDialect[lang]?.[0].language, lang);
  }

  const subset = groupConversationsByDialect(sample.conversations.filter((c) => c.language === 'ja'));
  assert.deepEqual(Object.keys(subset), ['ja']);
});

test('Cantonese (yue) pack enforces strictly Traditional Chinese and 1-to-1 Jyutping syllable counts across all content', () => {
  const yue = getLanguagePack('yue');
  assert.equal(yue.code, 'yue');
  assert.equal(yue.family, 'chinese');
  assert.equal(yue.familyLabel, 'Chinese');
  assert.equal(yue.category, 'dialect');
  assert.equal(yue.rubySystem, 'jyutping');
  assert.equal(yue.rubyLabel, '粵拼');
  assert.deepEqual(yue.constructFeatures, ['dialect', 'concept', 'idiom']);

  const simplifiedChars =
    /[这么样买点还没关系过时馆热闹队饼内带园浆红谢温两风顺请问几边刚气凉乌龙远欢种帮发松听开马对们着闻来说个试吗里块钱觉现东厅乐错轻钟头车给饮粤广话讲冻柠烧虾饺肠鸡鱼卖单铁扫酿宝环维轮离选拣学写读词]/;
  const cjkGlobal = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/gu;
  const jyutpingSyllable = /^[a-z]+[1-6]$/i;

  const checkTraditional = (label: string, text: string) => {
    assert.equal(
      simplifiedChars.test(text),
      false,
      `yue ${label} must strictly use Traditional Chinese, found Simplified char in "${text}"`,
    );
  };

  const checkSegments = (
    label: string,
    text: string,
    segments: { text: string; reading?: string }[],
  ) => {
    checkTraditional(label, text);
    assert.equal(segments.map((s) => s.text).join(''), text, `${label} segment concat mismatch`);
    for (const seg of segments) {
      const cjkCount = seg.text.match(cjkGlobal)?.length ?? 0;
      if (cjkCount > 0) {
        const syllables = (seg.reading ?? '').trim().split(/\s+/).filter(Boolean);
        assert.equal(
          syllables.length,
          cjkCount,
          `${label}: segment "${seg.text}" (${cjkCount} CJK chars) must have ${cjkCount} Jyutping syllables, got "${seg.reading}"`,
        );
        for (const syl of syllables) {
          assert.match(
            syl,
            jyutpingSyllable,
            `${label}: invalid Jyutping syllable "${syl}" on "${seg.text}"`,
          );
        }
      } else {
        assert.equal(
          seg.reading,
          undefined,
          `${label}: non-CJK segment "${seg.text}" must omit reading`,
        );
      }
    }
  };

  // Profile, prompts & guidance
  for (const [k, v] of Object.entries({
    nativeName: yue.profile.nativeName,
    nativeLanguageLabel: yue.profile.nativeLanguageLabel,
    monogram: yue.profile.monogram,
    bio: yue.profile.bio,
    starterPromptHint: yue.profile.starterPromptHint,
    ttsDialectCue: yue.ttsDialectCue,
    personaPrompt: yue.personaPrompt,
    shortPersonaPrompt: yue.shortPersonaPrompt,
    segmentationRules: yue.segmentationRules,
    mouthFeelGuidance: yue.mouthFeelGuidance,
    fluencyVibeGuidance: yue.fluencyVibeGuidance,
    expressionNoteGuidance: yue.expressionNoteGuidance,
    cameraPromptNote: yue.cameraPromptNote,
  })) {
    checkTraditional(k, v);
  }

  checkSegments('greeting', yue.profile.greeting.text, yue.profile.greeting.segments);
  for (const kp of yue.profile.greeting.keyPhrases ?? []) {
    checkSegments(`greeting.kp(${kp.text})`, kp.text, kp.segments);
  }

  // Sample conversation & phrase
  const conv = yue.sampleConversation({
    t1: '2026-12-29T00:00:00Z',
    t2: '2026-12-29T00:01:00Z',
    t3: '2026-12-29T00:02:00Z',
  });
  for (const msg of conv.messages) {
    checkSegments(`sample.${msg.id}`, msg.text, msg.segments);
    if (msg.recast) {
      checkSegments(`sample.${msg.id}.recast`, msg.recast.text, msg.recast.segments);
      if (msg.recast.note) checkTraditional(`sample.${msg.id}.recast.note`, msg.recast.note);
    }
    for (const bridge of msg.mixedLanguageBridges ?? []) {
      if (bridge.segments) {
        checkSegments(`sample.${msg.id}.bridge(${bridge.target})`, bridge.target, bridge.segments);
      }
    }
    if (msg.fluency?.upgradeSuggestion) {
      checkSegments(
        `sample.${msg.id}.upgrade`,
        msg.fluency.upgradeSuggestion.text,
        msg.fluency.upgradeSuggestion.segments,
      );
    }
    for (const kp of msg.keyPhrases ?? []) {
      checkSegments(`sample.${msg.id}.kp(${kp.text})`, kp.text, kp.segments);
    }
    for (const note of msg.expressionNotes ?? []) {
      checkSegments(`sample.${msg.id}.note(${note.expression})`, note.expression, note.segments);
      checkTraditional(`sample.${msg.id}.note.explanation`, note.explanation);
    }
  }

  const phrase = yue.samplePhrase('2026-12-29T00:01:00Z', conv.id);
  checkSegments('samplePhrase', phrase.text, phrase.segments);

  // Moments, Echo items, Reply sparks, Camera signs, Level check prompts, Flashcards
  for (const moment of yue.everydayMoments) {
    checkTraditional(`moment.${moment.id}.title`, moment.title);
    checkSegments(`moment.${moment.id}.opening`, moment.openingMessage.text, moment.openingMessage.segments);
    for (const p of moment.pocketPhrases) {
      checkSegments(`moment.${moment.id}.pocket(${p.text})`, p.text, p.segments);
    }
  }
  for (const item of yue.curatedEchoItems) {
    checkSegments(`echo.${item.id}`, item.text, item.segments);
  }
  for (const spark of yue.offlineReplySparks) {
    checkSegments(`spark.${spark.text}`, spark.text, spark.segments);
  }
  for (const sign of yue.cameraSampleSigns) {
    checkTraditional(`sign.${sign.id}.title`, sign.title);
    checkTraditional(`sign.${sign.id}.headerTag`, sign.headerTag);
    for (const block of sign.result.blocks) {
      checkSegments(`sign.${sign.id}.${block.id}`, block.originalText, block.segments);
      for (const word of block.words) {
        checkSegments(`sign.${sign.id}.${word.id}`, word.text, [
          { text: word.text, ...(word.reading ? { reading: word.reading } : {}) },
        ]);
      }
    }
  }
  for (const prompt of yue.levelCheckPrompts) {
    checkSegments(`level.${prompt.id}`, prompt.promptText, prompt.segments);
  }
  for (const card of yue.flashcards) {
    checkSegments(`card.${card.id}.front`, card.frontText, card.frontSegments);
    checkSegments(`card.${card.id}.example`, card.exampleText, card.exampleSegments);
  }
});

test('resolveAvatarEntry gracefully falls back to default when expressions are partial or omitted', () => {
  const fullEntry = {
    default: 'haru_default',
    expressions: {
      listening: 'haru_listening',
      talking: 'haru_talking',
      confused: 'haru_confused',
      surprised: 'haru_surprised',
    },
  };
  assert.equal(resolveAvatarEntry(fullEntry, undefined), 'haru_default');
  assert.equal(resolveAvatarEntry(fullEntry, 'happy'), 'haru_default');
  assert.equal(resolveAvatarEntry(fullEntry, 'listening'), 'haru_listening');
  assert.equal(resolveAvatarEntry(fullEntry, 'talking'), 'haru_talking');
  assert.equal(resolveAvatarEntry(fullEntry, 'confused'), 'haru_confused');
  assert.equal(resolveAvatarEntry(fullEntry, 'surprised'), 'haru_surprised');

  // Partial character missing `surprised` seamlessly falls back to default
  const partialEntry = {
    default: 'custom_default',
    expressions: {
      talking: 'custom_talking',
    },
  };
  assert.equal(resolveAvatarEntry(partialEntry, 'talking'), 'custom_talking');
  assert.equal(resolveAvatarEntry(partialEntry, 'surprised'), 'custom_default');
  assert.equal(resolveAvatarEntry(partialEntry, 'confused'), 'custom_default');

  // Character with no expressions map at all always returns default
  const defaultOnlyEntry = { default: 'minimal_default' };
  assert.equal(resolveAvatarEntry(defaultOnlyEntry, 'listening'), 'minimal_default');
  assert.equal(resolveAvatarEntry(defaultOnlyEntry, 'surprised'), 'minimal_default');

  // Missing avatar entry returns undefined (allowing monogram fallback)
  assert.equal(resolveAvatarEntry(undefined, 'happy'), undefined);
  assert.equal(resolveAvatarEntry(undefined, 'talking'), undefined);
});

test('inferLivePenpalExpression follows deterministic priority and parseGeminiTurnResponse parses penpalMood cleanly', () => {
  // Deterministic priority: listening > talking > confused > surprised > messageMood > happy
  assert.equal(
    inferLivePenpalExpression({
      isRecording: true,
      isPlayingAudio: true,
      hintsOpen: true,
      spottedWord: true,
      messageMood: 'surprised',
    }),
    'listening',
  );
  assert.equal(
    inferLivePenpalExpression({
      isProcessing: true,
      isPlayingAudio: true,
    }),
    'listening',
  );
  assert.equal(
    inferLivePenpalExpression({
      isPlayingAudio: true,
      hintsOpen: true,
      spottedWord: true,
    }),
    'talking',
  );
  assert.equal(
    inferLivePenpalExpression({
      hintsOpen: true,
      spottedWord: true,
      messageMood: 'surprised',
    }),
    'confused',
  );
  assert.equal(
    inferLivePenpalExpression({
      hasSkippedPrompt: true,
      spottedWord: true,
    }),
    'confused',
  );
  assert.equal(
    inferLivePenpalExpression({
      spottedWord: true,
      messageMood: 'happy',
    }),
    'surprised',
  );
  assert.equal(inferLivePenpalExpression({ messageMood: 'surprised' }), 'surprised');
  assert.equal(inferLivePenpalExpression({}), 'happy');

  // Schema & system instruction include penpalMood
  assert.ok('penpalMood' in GEMINI_TURN_RESPONSE_SCHEMA.properties);
  assert.match(buildPenpalSystemInstruction('ja', 'seedling'), /penpalMood/);

  // Valid penpalMood parsed cleanly
  const withMood = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Bonjour',
      heardSegments: [{ text: 'Bonjour' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Oh génial !',
      penpalReplySegments: [{ text: 'Oh' }, { text: ' ' }, { text: 'génial' }, { text: ' !' }],
      penpalReplyMeaning: 'Oh awesome!',
      keyPhrases: [],
      penpalMood: 'SURPRISED',
    }),
    'fr',
  );
  assert.equal(withMood.penpalMood, 'surprised');

  // Invalid / null penpalMood omitted cleanly
  const invalidMood = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Bonjour',
      heardSegments: [{ text: 'Bonjour' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Salut !',
      penpalReplySegments: [{ text: 'Salut' }, { text: ' !' }],
      penpalReplyMeaning: 'Hey!',
      keyPhrases: [],
      penpalMood: 'angry',
    }),
    'fr',
  );
  assert.equal(invalidMood.penpalMood, undefined);

  // Sample conversations include surprised moods on excited replies
  const { conversations } = createSampleConversations();
  for (const id of [
    'sample_zh_tw_night_market',
    'sample_zh_lm_skewer_night',
    'sample_en_caj_boudin_porch',
    'sample_yue_cha_chaan_teng',
  ]) {
    const conv = conversations.find((c) => c.id === id);
    assert.ok(conv, `Expected ${id}`);
    assert.equal(conv.messages.at(-1)?.mood, 'surprised', `Expected surprised mood on ${id}`);
  }
});

test('every LanguagePack uses a gender-matched Gemini TTS voice and pickBestDeviceVoice picks gender-matched device voices', () => {
  assert.ok(GEMINI_FEMALE_VOICES.includes('Aoede'));
  assert.ok(GEMINI_MALE_VOICES.includes('Puck'));
  assert.ok(GEMINI_MALE_VOICES.includes('Schedar'));

  // Enforce permanently that NO pack ever drifts into a voice-gender mismatch
  for (const pack of ALL_LANGUAGE_PACKS) {
    assert.ok(
      pack.profile.gender === 'female' ||
        pack.profile.gender === 'male' ||
        pack.profile.gender === 'neutral',
      `${pack.code} must declare a valid gender`,
    );
    assert.equal(
      isGeminiVoiceMatchingGender(pack.profile.geminiVoiceName, pack.profile.gender),
      true,
      `${pack.code} (${pack.profile.name}, gender=${pack.profile.gender}) has mismatched Gemini voice "${pack.profile.geminiVoiceName}"`,
    );
  }

  // Verify fixed Haru & Wing voices specifically
  assert.equal(PENPALS.ja.gender, 'male');
  assert.equal(PENPALS.ja.geminiVoiceName, 'Puck');
  assert.equal(PENPALS.yue.gender, 'male');
  assert.equal(PENPALS.yue.geminiVoiceName, 'Schedar');
  assert.equal(getVoiceCharacterCue('female'), 'a warm, friendly young woman');
  assert.equal(getVoiceCharacterCue('male'), 'a warm, friendly young man');

  // Device voice picker: Camille (French female) picks Amélie over Thomas
  const frVoices = [
    { identifier: 'com.apple.voice.compact.fr-FR.Thomas', name: 'Thomas', language: 'fr-FR' },
    { identifier: 'com.apple.voice.enhanced.fr-FR.Amelie', name: 'Amélie', language: 'fr-FR' },
  ];
  assert.deepEqual(pickBestDeviceVoice(frVoices, 'fr-FR', 'female'), {
    voiceIdentifier: 'com.apple.voice.enhanced.fr-FR.Amelie',
    fallbackPitch: 1.0,
  });
  assert.deepEqual(pickBestDeviceVoice(frVoices, 'fr-FR', 'male'), {
    voiceIdentifier: 'com.apple.voice.compact.fr-FR.Thomas',
    fallbackPitch: 1.0,
  });

  // Japanese male Haru picks Otoya over Kyoko
  const jaVoices = [
    { identifier: 'com.apple.voice.compact.ja-JP.Kyoko', name: 'Kyoko', language: 'ja-JP' },
    { identifier: 'com.apple.voice.enhanced.ja-JP.Otoya', name: 'Otoya', language: 'ja-JP' },
  ];
  assert.deepEqual(pickBestDeviceVoice(jaVoices, 'ja-JP', 'male'), {
    voiceIdentifier: 'com.apple.voice.enhanced.ja-JP.Otoya',
    fallbackPitch: 1.0,
  });

  // Hong Kong Cantonese: Sin-Ji is female, so male Wing falls back gently instead of picking female Sin-Ji
  const hkVoices = [
    { identifier: 'com.apple.voice.compact.zh-HK.Sinji', name: 'Sin-Ji', language: 'zh-HK' },
  ];
  assert.deepEqual(pickBestDeviceVoice(hkVoices, 'zh-HK', 'female'), {
    voiceIdentifier: 'com.apple.voice.compact.zh-HK.Sinji',
    fallbackPitch: 1.0,
  });
  assert.deepEqual(pickBestDeviceVoice(hkVoices, 'zh-HK', 'male'), {
    fallbackPitch: 0.92,
  });

  // Empty / unsupported voice list returns gentle fallbackPitch
  assert.deepEqual(pickBestDeviceVoice([], 'en-US', 'female'), { fallbackPitch: 1.06 });
  assert.deepEqual(pickBestDeviceVoice([], 'en-GB', 'male'), { fallbackPitch: 0.92 });
  assert.deepEqual(pickBestDeviceVoice([], 'en-US', 'neutral'), { fallbackPitch: 1.0 });
});

test('buildPenpalSystemInstruction enforces verbatim transcription and parseGeminiTurnResponse parses grammarTip cleanly', () => {
  const prompt = buildPenpalSystemInstruction('fr', 'growing');
  assert.match(prompt, /VERBATIM/i);
  assert.match(prompt, /autocorrect/i);
  assert.match(prompt, /grammarTip/);

  const parsed = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Je suis allé à le parc.',
      heardSegments: [{ text: 'Je suis allé à le parc.' }],
      recast: {
        text: 'Je suis allé au parc.',
        segments: [{ text: 'Je suis allé au parc.' }],
        meaning: 'I went to the park.',
      },
      grammarTip: {
        spokenSnippet: 'à le parc',
        naturalSnippet: 'au parc',
        tip: 'In French, à + le blends into au.',
      },
      mixedLanguageBridges: [],
      penpalReplyText: 'Super ! Il faisait beau au parc ?',
      penpalReplySegments: [{ text: 'Super ! Il faisait beau au parc ?' }],
      penpalReplyMeaning: 'Awesome! Was the weather nice at the park?',
      keyPhrases: [],
    }),
    'fr',
  );
  assert.equal(parsed.heardText, 'Je suis allé à le parc.');
  assert.deepEqual(parsed.grammarTip, {
    spokenSnippet: 'à le parc',
    naturalSnippet: 'au parc',
    tip: 'In French, à + le blends into au.',
  });

  // Identical snippet pairs are stripped while keeping the tip; empty/null grammarTip is omitted
  const samePair = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '昨日食べます',
      heardSegments: [{ text: '昨日食べます' }],
      grammarTip: {
        spokenSnippet: '食べます',
        naturalSnippet: '食べます',
        tip: 'Use past tense with 昨日.',
      },
      mixedLanguageBridges: [],
      penpalReplyText: '何を食べたの？',
      penpalReplySegments: [{ text: '何を食べたの？' }],
      penpalReplyMeaning: 'What did you eat?',
      keyPhrases: [],
    }),
    'ja',
  );
  assert.deepEqual(samePair.grammarTip, { tip: 'Use past tense with 昨日.' });

  const noTip = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Bonjour !',
      heardSegments: [{ text: 'Bonjour !' }],
      grammarTip: null,
      mixedLanguageBridges: [],
      penpalReplyText: 'Salut !',
      penpalReplySegments: [{ text: 'Salut !' }],
      penpalReplyMeaning: 'Hi!',
      keyPhrases: [],
    }),
    'fr',
  );
  assert.equal(noTip.grammarTip, undefined);
});

test('per-setting UTC timestamps resolve settings sync conflicts cleanly without clobbering unrelated fields', () => {
  const base = {
    ...DEFAULT_SETTINGS,
    geminiApiKey: 'local-only-key',
    nativeLanguage: 'en' as const,
    echoBeforeReply: false,
    autoPlayReply: true,
  };

  const nowMs = Date.parse('2026-12-29T09:15:00.000Z');
  // Device B changed echoBeforeReply later (09:05Z) and autoPlayReply earlier (08:50Z)
  const localAfter1 = stampUpdatedSettings(
    base,
    { ...base, autoPlayReply: false },
    ['autoPlayReply'],
    '2026-12-29T08:50:00.000Z',
    nowMs,
  );
  const local = stampUpdatedSettings(
    localAfter1,
    { ...localAfter1, echoBeforeReply: true },
    ['echoBeforeReply'],
    '2026-12-29T09:05:00.000Z',
    nowMs,
  );

  // Remote (Device A) changed nativeLanguage at 09:00Z, echoBeforeReply earlier at 09:00Z, autoPlayReply later at 09:10Z
  const remote = {
    nativeLanguage: 'zh-TW' as const,
    echoBeforeReply: false,
    autoPlayReply: true,
    settingUpdatedAt: {
      nativeLanguage: '2026-12-29T09:00:00.000Z',
      echoBeforeReply: '2026-12-29T09:00:00.000Z',
      autoPlayReply: '2026-12-29T09:10:00.000Z',
    },
    updatedAt: '2026-12-29T09:10:00.000Z',
  };

  const merged = applyRemoteSettings(local, remote, nowMs);
  assert.equal(merged.nativeLanguage, 'zh-TW', 'Remote nativeLanguage (09:00Z) wins over unset local');
  assert.equal(merged.echoBeforeReply, true, 'Local echoBeforeReply (09:05Z) wins over older remote (09:00Z)');
  assert.equal(merged.autoPlayReply, true, 'Remote autoPlayReply (09:10Z) wins over older local (08:50Z)');
  assert.equal(merged.settingUpdatedAt?.echoBeforeReply, '2026-12-29T09:05:00.000Z');
  assert.equal(merged.settingUpdatedAt?.nativeLanguage, '2026-12-29T09:00:00.000Z');
  assert.equal(merged.settingUpdatedAt?.autoPlayReply, '2026-12-29T09:10:00.000Z');
  assert.equal(merged.settingsUpdatedAt, '2026-12-29T09:10:00.000Z');
  assert.equal(merged.geminiApiKey, 'local-only-key');

  const cloudPayload = pickSyncableSettings(merged, nowMs);
  assert.equal(cloudPayload.settingUpdatedAt?.echoBeforeReply, '2026-12-29T09:05:00.000Z');
  assert.equal(cloudPayload.updatedAt, '2026-12-29T09:10:00.000Z');

  // Future timestamps within +5 min drift tolerance (09:19Z vs 09:15Z now) ARE accepted,
  // while future timestamps beyond +5 min (09:21Z or year 2035) are rejected and stripped!
  const withFutureDrift = applyRemoteSettings(
    local,
    {
      echoBeforeReply: false,
      autoPlayReply: true,
      settingUpdatedAt: {
        echoBeforeReply: '2026-12-29T09:21:00.000Z', // +6m future -> REJECTED!
        autoPlayReply: '2026-12-29T09:19:00.000Z', // +4m drift -> ACCEPTED!
      },
      updatedAt: '2035-01-01T00:00:00.000Z', // way in the future -> REJECTED!
    },
    nowMs,
  );
  assert.equal(
    withFutureDrift.echoBeforeReply,
    true,
    'Future remote timestamp (+6m) must NOT overwrite valid local setting',
  );
  assert.equal(
    withFutureDrift.settingUpdatedAt?.echoBeforeReply,
    '2026-12-29T09:05:00.000Z',
    'Rejected future timestamp must not be persisted',
  );
  assert.equal(
    withFutureDrift.autoPlayReply,
    true,
    'Timestamp within +5m clock drift tolerance (+4m) is accepted',
  );
  assert.equal(withFutureDrift.settingUpdatedAt?.autoPlayReply, '2026-12-29T09:19:00.000Z');
  assert.equal(
    withFutureDrift.settingsUpdatedAt,
    '2026-12-29T09:19:00.000Z',
    'Year-2035 updatedAt must be rejected',
  );
});

test('penpal prompts prioritize learner topics over persona food/prop clichés across all 17 packs', async () => {
  for (const lang of ALL_LANGUAGES) {
    const prompt = buildPenpalSystemInstruction(lang, 'growing', undefined, 'en', {
      penpalFacts: ['Always keeps a spare umbrella by the door.'],
    });
    assert.match(
      prompt,
      /CONVERSATION PRIORITY: FOLLOW THE LEARNER'S TOPIC FIRST/,
      `${lang}: system prompt must place learner topic first`,
    );
    assert.match(
      prompt,
      /Persona = HOW you talk.*NOT WHAT you talk about/i,
      `${lang}: system prompt must separate voice from topic`,
    );
    assert.match(
      prompt,
      /ANTI-LOOP RULE/i,
      `${lang}: system prompt must include anti-loop guardrail`,
    );
    assert.match(
      prompt,
      /passive consistency guardrail ONLY/i,
      `${lang}: penpalFacts must be framed as passive consistency guardrails`,
    );
  }

  // Wyatt (en-TX) must not list "sweet tea" as a Lone Star expression to weave into speech
  const wyattPrompt = LANGUAGE_PACKS['en-TX'].personaPrompt;
  assert.doesNotMatch(
    wyattPrompt,
    /weaving genuine Lone Star expressions[^.]*sweet tea/i,
    'Wyatt personaPrompt should not instruct weaving "sweet tea" as a speech expression',
  );
  assert.match(
    wyattPrompt,
    /NEVER force or steer unrelated chats back to sweet tea/i,
    'Wyatt personaPrompt must explicitly prevent steering chats back to sweet tea',
  );
});

test('parseGeminiTurnResponse throws friendly GeminiMalformedResponseError on truncated JSON (never raw SyntaxError)', () => {
  for (const broken of ['', '   ', '{"heardText": "hi', 'not json at all', '[]']) {
    assert.throws(
      () => parseGeminiTurnResponse(broken, 'en-TX'),
      (err: unknown) => {
        assert.ok(err instanceof GeminiMalformedResponseError);
        assert.doesNotMatch(err.message, /JSON|Unexpected end/i);
        return true;
      },
    );
  }
});

test('all 21 penpal prompts carry momentum for shy/terse learners and detect terse replies accurately', () => {
  // System instruction covers all 21 packs without needing per-persona edits
  for (const lang of ALL_LANGUAGES) {
    const prompt = buildPenpalSystemInstruction(lang, 'seedling');
    assert.match(
      prompt,
      /Carry the momentum for shy or terse learners/i,
      `${lang} must include shy/terse learner momentum coaching`,
    );
    assert.match(
      prompt,
      /either\/or \(A or B\)/i,
      `${lang} should suggest easy A-or-B follow-ups for terse replies`,
    );
  }

  // Terse reply detector across scripts
  for (const terse of ['Yes', 'Not really', "I don't know", 'Oui, ça va', 'はい', 'うん、好き', '不知道', '네 좋아요']) {
    assert.equal(isTerseLearnerReply(terse), true, `"${terse}" should be flagged as terse`);
  }
  for (const engaged of [
    'I went hiking near the lake with some friends today',
    '昨日は友達と京都のカフェでコーヒーを飲みました',
    '我今天去了夜市买了珍珠奶茶',
    'Really?',
    '何それ？',
    '',
  ]) {
    assert.equal(isTerseLearnerReply(engaged), false, `"${engaged}" should NOT be flagged as terse`);
  }

  const makeUserTurn = (text: string) => ({
    id: `u_${text}`,
    role: 'user' as const,
    createdAt: '2026-12-31T00:00:00Z',
    text,
    segments: [{ text }],
  });

  // Single terse reply -> low-pressure momentum nudge
  const singleNote = buildTerseReplyMomentumNote([], 'Not really');
  assert.ok(singleNote && singleNote.includes('TERSE REPLY'));
  assert.ok(singleNote.includes('A-or-B'));

  // Two consecutive terse replies -> escalates to gently introducing a fresh related angle
  const multiNote = buildTerseReplyMomentumNote([makeUserTurn('はい')], 'うん');
  assert.ok(multiNote && multiNote.includes('SHY/TERSE LEARNER'));
  assert.ok(multiNote.includes('fresh related angle'));

  // Full reply -> no terse nudge needed
  assert.equal(
    buildTerseReplyMomentumNote(
      [makeUserTurn('はい')],
      'Actually I tried a new ramen place downtown last night!',
    ),
    null,
  );
  assert.equal(buildTerseReplyMomentumNote([]), null);
});
