import assert from 'node:assert/strict';
import test from 'node:test';

import {
  estimateMaxExpectedTtsSeconds,
  prepareTtsText,
  sendTextTurnToGemini,
  sendVoiceTurnToGemini,
  synthesizePenpalSpeech,
} from '../src/services/gemini.ts';
import { DIALECT_VOICE_SPECS } from '../src/services/geminiVoices.ts';
import type { TurnMessage } from '../src/types/penpal.ts';
import { uint8ArrayToBase64 } from '../src/utils/audioWav.ts';
import {
  buildAntiRepetitionPromptNote,
  detectPenpalReplyRepetition,
  findOverusedPenpalPhrases,
  isUserAskingToRepeat,
} from '../src/utils/replyRepetition.ts';

function makeTurn(role: 'user' | 'penpal', text: string, id: string): TurnMessage {
  return {
    id,
    role,
    text,
    segments: [{ text }],
    createdAt: '2026-12-30T06:00:00.000Z',
  };
}

test('detectPenpalReplyRepetition catches internal loops, duplicate replies, repeated questions, and repeated sentences', () => {
  // 1. Internal self-loop (repeated sentence & 4-word stutter)
  const internalSentence = detectPenpalReplyRepetition(
    'That sounds awesome! That sounds awesome!',
    [],
  );
  assert.equal(internalSentence.isRepetitive, true);
  assert.equal(internalSentence.reason, 'internal_loop');

  const internalStutter = detectPenpalReplyRepetition(
    'I really love that movie so much because I really love that movie right now.',
    [],
  );
  assert.equal(internalStutter.isRepetitive, true);
  assert.equal(internalStutter.reason, 'internal_loop');

  // 2. Duplicate / near-duplicate reply across Latin & CJK
  const historyEn: TurnMessage[] = [
    makeTurn(
      'penpal',
      'Howdy partner! Glad your week is going great. What are you up to this weekend?',
      'm1',
    ),
    makeTurn('user', 'I started learning guitar yesterday.', 'm2'),
  ];
  const nearDup = detectPenpalReplyRepetition(
    'Howdy partner! Glad your week is going great. What are you up to this weekend?',
    historyEn,
    { learnerText: 'I started learning guitar yesterday.' },
  );
  assert.equal(nearDup.isRepetitive, true);
  assert.equal(nearDup.reason, 'duplicate_reply');

  const historyJa: TurnMessage[] = [
    makeTurn('penpal', 'いいね！今日はどんな音楽を聴いたの？', 'j1'),
    makeTurn('user', 'ジャズを聴いたよ。', 'j2'),
  ];
  const nearDupJa = detectPenpalReplyRepetition('いいね！今日はどんな音楽を聴いたの？', historyJa, {
    learnerText: 'ジャズを聴いたよ。',
    language: 'ja',
  });
  assert.equal(nearDupJa.isRepetitive, true);
  assert.equal(nearDupJa.reason, 'duplicate_reply');

  // 3. Repeated follow-up question even with a brand-new reaction sentence
  const repeatedQ = detectPenpalReplyRepetition(
    'Oh, guitar is super fun! What are you up to this weekend?',
    historyEn,
    { learnerText: 'I started learning guitar yesterday.' },
  );
  assert.equal(repeatedQ.isRepetitive, true);
  assert.equal(repeatedQ.reason, 'repeated_question');

  // 4. Fresh reply on the learner's topic passes cleanly
  const freshReply = detectPenpalReplyRepetition(
    'Acoustic or electric? Pickin’ up your first chords always feels magic!',
    historyEn,
    { learnerText: 'I started learning guitar yesterday.' },
  );
  assert.equal(freshReply.isRepetitive, false);
});

test('detectPenpalReplyRepetition catches overused penpal props (e.g. sweet tea) unless the learner mentioned them', () => {
  const historyWithSweetTeaLoop: TurnMessage[] = [
    makeTurn(
      'penpal',
      'Howdy! I am pouring a tall glass of sweet tea on the porch. How is your day?',
      't1',
    ),
    makeTurn('user', 'I went hiking with my dog.', 't2'),
    makeTurn(
      'penpal',
      'Sounds awesome! Nothing beats cold sweet tea after a long walk. Did your dog like the trail?',
      't3',
    ),
    makeTurn('user', 'Yeah, we are watching a sci-fi movie tonight.', 't4'),
  ];

  const overused = findOverusedPenpalPhrases(
    historyWithSweetTeaLoop,
    'Yeah, we are watching a sci-fi movie tonight.',
  );
  assert.ok(overused.includes('sweet tea'), 'Expected "sweet tea" to be detected as overused');

  // 3rd unprompted mention of "sweet tea" while user talks about a sci-fi movie -> flagged!
  const thirdTimeUnprompted = detectPenpalReplyRepetition(
    'Sci-fi nights are a blast! Grab some sweet tea and popcorn — which film did you pick?',
    historyWithSweetTeaLoop,
    { learnerText: 'Yeah, we are watching a sci-fi movie tonight.' },
  );
  assert.equal(thirdTimeUnprompted.isRepetitive, true);
  assert.equal(thirdTimeUnprompted.reason, 'overused_phrase');
  assert.equal(thirdTimeUnprompted.matchedSnippet, 'sweet tea');

  // If the learner explicitly brought up sweet tea, echoing it is allowed!
  const userBroughtItUp = detectPenpalReplyRepetition(
    'Ooh, I brew my sweet tea with fresh lemon and plenty of ice — how sweet do you like yours?',
    historyWithSweetTeaLoop,
    { learnerText: 'Actually how do you make your sweet tea?' },
  );
  assert.equal(userBroughtItUp.isRepetitive, false);

  // Preventive prompt note names both the recent question and overused phrase
  const note = buildAntiRepetitionPromptNote(
    historyWithSweetTeaLoop,
    'Yeah, we are watching a sci-fi movie tonight.',
  );
  assert.match(note, /FRESHNESS RULE/);
  assert.match(note, /sweet tea/i);
  assert.match(note, /Did your dog like the trail\?/);
});

test('isUserAskingToRepeat bypasses loop detection when learner asks for a repeat or slower speech', () => {
  assert.equal(isUserAskingToRepeat('Can you say that again please?'), true);
  assert.equal(isUserAskingToRepeat('もう一回ゆっくり言ってください'), true);
  assert.equal(isUserAskingToRepeat('可以再說一次嗎？'), true);
  assert.equal(isUserAskingToRepeat('Tu peux répéter plus lentement ?'), true);
  assert.equal(isUserAskingToRepeat('Kannst du das nochmal wiederholen?'), true);
  assert.equal(isUserAskingToRepeat('다시 한 번 천천히 말해 주세요'), true);
  assert.equal(isUserAskingToRepeat('I went to the park today'), false);

  const history: TurnMessage[] = [
    makeTurn('penpal', 'Howdy! What are you up to this weekend?', 'r1'),
  ];
  const allowedRepeat = detectPenpalReplyRepetition(
    'Howdy! What are you up to this weekend?',
    history,
    { learnerText: 'Sorry, could you repeat that slower?' },
  );
  assert.equal(allowedRepeat.isRepetitive, false);
});

test('sendTextTurnToGemini & sendVoiceTurnToGemini trigger a single text-only rewrite ONLY when a reply loops', async () => {
  const originalFetch = globalThis.fetch;
  const history: TurnMessage[] = [
    makeTurn('penpal', 'Howdy partner! What are you up to this weekend?', 'h1'),
    makeTurn('user', 'I am building a treehouse with my kids.', 'h2'),
  ];

  // Case 1: Fresh reply -> exactly 1 API call (zero overhead)
  let callCount = 0;
  globalThis.fetch = (async () => {
    callCount += 1;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    heardText: 'We painted the roof blue.',
                    mixedLanguageBridges: [],
                    penpalReplyText: 'Blue roof sounds mighty sharp! Did the kids help pick the color?',
                    penpalReplyMeaning: 'A blue roof sounds awesome! Did the kids help pick the color?',
                    keyPhrases: [{ text: 'mighty sharp', meaning: 'really cool / great looking' }],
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
    const fresh = await sendTextTurnToGemini({
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      language: 'en-TX',
      level: 'growing',
      history,
      userText: 'We painted the roof blue.',
    });
    assert.equal(callCount, 1);
    assert.match(fresh.penpalReplyText, /Blue roof/);

    // Case 2: Repetitive voice-turn reply -> 1 extra text-only rewrite call (no audio re-upload),
    // preserving original heardText, grammarTip, and pronunciationCue
    const capturedBodies: Record<string, unknown>[] = [];
    globalThis.fetch = (async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      capturedBodies.push(body);

      if (capturedBodies.length === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        heardText: 'We painted the roof right blue.',
                        grammarTip: {
                          spokenSnippet: 'right blue',
                          naturalSnippet: 'bright blue',
                          tip: 'Bright blue describes vivid color.',
                        },
                        pronunciationCue: {
                          targetWord: 'right',
                          soundLabel: 'Smoothed Texas I',
                          whatWasHeard: 'Clear, with a slight ee glide.',
                          mouthFeelCue: 'Keep your jaw relaxed on rah-t.',
                        },
                        mixedLanguageBridges: [],
                        // Repeats the exact question from history!
                        penpalReplyText: 'Howdy partner! What are you up to this weekend?',
                        penpalReplyMeaning: 'Hello friend! What are you up to this weekend?',
                        keyPhrases: [{ text: 'Howdy partner', meaning: 'Hello friend' }],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      penpalReplyText:
                        'A bright blue treehouse roof is gonna stand out from a mile away! Are y’all addin’ a rope ladder next?',
                      penpalReplyMeaning:
                        'A bright blue treehouse roof will stand out from far away! Are you adding a rope ladder next?',
                      keyPhrases: [{ text: 'from a mile away', meaning: 'from very far away' }],
                      penpalMood: 'surprised',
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

    const rewritten = await sendVoiceTurnToGemini({
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      language: 'en-TX',
      level: 'growing',
      history,
      audioBase64: 'ZmFrZWF1ZGlv',
      audioMimeType: 'audio/mp4',
    });

    assert.equal(capturedBodies.length, 2, 'Should run exactly 1 rewrite call on loop detection');
    // Verify rewrite call is text-only (no audio inlineData re-upload) and warmer temperature (0.75)
    const rewriteParts = (
      capturedBodies[1].contents as { parts: Record<string, unknown>[] }[]
    )[0].parts;
    assert.equal(
      rewriteParts.some((p) => 'inlineData' in p),
      false,
      'Rewrite pass must be text-only without re-uploading audio',
    );
    assert.equal(
      (capturedBodies[1].generationConfig as { temperature?: number }).temperature,
      0.75,
    );

    // Original learner-side evaluation is 100% preserved, while reply is replaced with the fresh one
    assert.equal(rewritten.heardText, 'We painted the roof right blue.');
    assert.equal(rewritten.grammarTip?.naturalSnippet, 'bright blue');
    assert.equal(rewritten.pronunciationCue?.targetWord, 'right');
    assert.match(rewritten.penpalReplyText, /rope ladder/);
    assert.equal(rewritten.penpalMood, 'surprised');

    // Case 3: Truncated JSON on first attempt -> automatically retries once and succeeds cleanly
    let truncatedAttempts = 0;
    globalThis.fetch = (async () => {
      truncatedAttempts += 1;
      const bodyText =
        truncatedAttempts === 1
          ? '{"heardText": "Hey Wyatt", "penpalReplyText": "Howdy'
          : JSON.stringify({
              heardText: 'Hey Wyatt',
              mixedLanguageBridges: [],
              penpalReplyText: 'Howdy! What’s new in your neck of the woods today?',
              penpalReplyMeaning: 'Hello! What is new with you today?',
              keyPhrases: [{ text: 'neck of the woods', meaning: 'your area / neighborhood' }],
            });
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: bodyText }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const recovered = await sendVoiceTurnToGemini({
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      language: 'en-TX',
      level: 'growing',
      history: [],
      audioBase64: 'ZmFrZWF1ZGlv',
      audioMimeType: 'audio/mp4',
    });
    assert.equal(truncatedAttempts, 2);
    assert.match(recovered.penpalReplyText, /neck of the woods/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('prepareTtsText, voice styles, and synthesizePenpalSpeech guard against TTS tail hallucinations', async () => {
  // 1. Dangling continuators stripped & terminal punctuation enforced
  assert.equal(prepareTtsText('Howdy partner...', 'en-TX'), 'Howdy partner.');
  assert.equal(prepareTtsText('fixin’ to —', 'en-TX'), 'fixin’ to.');
  assert.equal(prepareTtsText('Howdy!', 'en-TX'), 'Howdy!');
  assert.equal(prepareTtsText('散歩', 'ja'), '散歩。');
  assert.equal(prepareTtsText('今日は暑いね…', 'ja'), '今日は暑いね。');
  assert.equal(prepareTtsText('「ほんま？」', 'ja'), '「ほんま？」');

  // 2. No narrator/storyteller style triggers left in delivery styles
  for (const [lang, spec] of Object.entries(DIALECT_VOICE_SPECS)) {
    assert.doesNotMatch(
      spec.deliveryStyle,
      /storytell/i,
      `${lang} deliveryStyle should avoid storyteller narration bias`,
    );
    assert.doesNotMatch(
      spec.slowDeliveryStyle,
      /storytell/i,
      `${lang} slowDeliveryStyle should avoid storyteller narration bias`,
    );
  }

  // 3. Expected duration ceilings stay generous for normal speech yet catch 3s+ tail hallucinations
  assert.ok(estimateMaxExpectedTtsSeconds('Howdy!', 'en-TX', false) < 3.5);
  assert.ok(
    estimateMaxExpectedTtsSeconds('Howdy!', 'en-TX', true) >
      estimateMaxExpectedTtsSeconds('Howdy!', 'en-TX', false),
  );

  // 4. End-to-end: suspiciously long PCM triggers 1 shifted-seed retry and returns shorter clip
  const originalFetch = globalThis.fetch;
  const capturedSeeds: number[] = [];
  const capturedTexts: string[] = [];

  // 24kHz 16-bit mono PCM = 48,000 bytes/sec
  const longPcmB64 = uint8ArrayToBase64(new Uint8Array(48_000 * 5)); // 5.0s for "Howdy." -> hallucinated tail!
  const shortPcmB64 = uint8ArrayToBase64(new Uint8Array(48_000 * 1)); // 1.0s clean clip

  let ttsCalls = 0;
  globalThis.fetch = (async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      contents?: { parts?: { text?: string }[] }[];
      generationConfig?: { seed?: number };
    };
    const text = body.contents?.[0]?.parts?.[0]?.text ?? '';
    capturedTexts.push(text);
    if (typeof body.generationConfig?.seed === 'number') {
      capturedSeeds.push(body.generationConfig.seed);
    }
    ttsCalls += 1;
    const data = ttsCalls === 1 ? longPcmB64 : shortPcmB64;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data } }],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    // Use `ja` (regionalVoiceId, no /voices design call) to test pure TTS generation + retry
    const wav = await synthesizePenpalSpeech({
      apiKey: 'test-key',
      ttsModel: 'gemini-3.8-flash-lite-tts',
      language: 'ja',
      text: 'おはよう…',
    });

    assert.equal(ttsCalls, 2, 'Suspiciously long TTS clip should trigger 1 alternate-seed retry');
    assert.equal(capturedTexts[0], 'おはよう。', 'Trailing ellipsis must be replaced with clean stop');
    assert.equal(capturedSeeds.length, 2);
    assert.notEqual(capturedSeeds[0], capturedSeeds[1], 'Retry must use a shifted seed');
    // Returned WAV matches the shorter 1.0s retry clip (48,000 + 44 header bytes)
    assert.equal(wav.byteLength, 48_000 + 44);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
