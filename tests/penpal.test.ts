import assert from 'node:assert/strict';
import test from 'node:test';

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

test('buildPenpalSystemInstruction configures personas for Japanese, French, Traditional Chinese, and Henan dialect', () => {
  const jaPrompt = buildPenpalSystemInstruction('ja', 'seedling');
  const frPrompt = buildPenpalSystemInstruction('fr', 'conversational');
  const zhPrompt = buildPenpalSystemInstruction('zh-TW', 'growing');
  const henPrompt = buildPenpalSystemInstruction('zh-HEN', 'seedling');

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
});

test('normalizeSegments keeps Pinyin on Traditional Chinese and Henan dialect characters', () => {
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
});
