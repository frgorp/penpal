import assert from 'node:assert/strict';
import test from 'node:test';

import { UI_TRANSLATIONS } from '../src/i18n/translations.ts';
import {
  clearStickyTtsModel,
  isAbortError,
  isGeminiTimeoutError,
  synthesizePenpalSpeech,
  TTS_ATTEMPT_TIMEOUT_MS,
  TTS_TOTAL_DEADLINE_MS,
} from '../src/services/gemini.ts';
import {
  clearCachedDesignedVoice,
  clearVoiceDesignCooldown,
  getDialectVoiceSpec,
  isVoiceDesignInCooldown,
  resolveGeminiVoiceForLanguage,
  VOICE_DESIGN_PREWARM_TIMEOUT_MS,
  VOICE_DESIGN_TIMEOUT_MS,
} from '../src/services/geminiVoices.ts';
import {
  clampPlaybackRate,
  estimateAudioWatchdogMs,
  estimateExpoSpeechWatchdogMs,
  MAX_AUDIO_WATCHDOG_MS,
  MAX_EXPO_SPEECH_WATCHDOG_MS,
  MIN_AUDIO_WATCHDOG_MS,
  MIN_EXPO_SPEECH_WATCHDOG_MS,
  PCM24K_MONO16_BYTES_PER_SEC,
  PLAYBACK_START_STALL_MS,
  refineWatchdogMsFromDurationSec,
  SPEECH_TIMEOUT_FALLBACK_NOTICE,
  SPEECH_TIMEOUT_STOPPED_NOTICE,
  WAV_HEADER_BYTES,
} from '../src/utils/speechWatchdog.ts';

function createHangingFetch(options?: { honorAbortSignal?: boolean }) {
  const honorAbortSignal = options?.honorAbortSignal ?? true;
  let calls = 0;
  let abortedSignals = 0;

  const mockFetch: typeof fetch = (_input, init) => {
    calls += 1;
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => {
      if (signal) {
        const onAbort = () => {
          abortedSignals += 1;
          if (honorAbortSignal) {
            const err = new Error('The operation was aborted.');
            err.name = 'AbortError';
            reject(err);
          }
        };
        if (signal.aborted) {
          onAbort();
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  };

  return {
    mockFetch,
    getCalls: () => calls,
    getAbortedSignals: () => abortedSignals,
  };
}

test('Milestone A Listen timeout & deadline constants match design budgets', () => {
  assert.equal(VOICE_DESIGN_TIMEOUT_MS, 15_000);
  assert.equal(VOICE_DESIGN_PREWARM_TIMEOUT_MS, 25_000);
  assert.equal(TTS_ATTEMPT_TIMEOUT_MS, 12_000);
  assert.equal(TTS_TOTAL_DEADLINE_MS, 18_000);
  assert.equal(PLAYBACK_START_STALL_MS, 5_000);
  assert.equal(MIN_AUDIO_WATCHDOG_MS, 10_000);
  assert.equal(MAX_AUDIO_WATCHDOG_MS, 45_000);
  assert.equal(MIN_EXPO_SPEECH_WATCHDOG_MS, 8_000);
  assert.equal(MAX_EXPO_SPEECH_WATCHDOG_MS, 35_000);

  // Timeout notice constants match English i18n catalog verbatim
  assert.equal(SPEECH_TIMEOUT_FALLBACK_NOTICE, UI_TRANSLATIONS.en.speechBanner.timedOutFallback);
  assert.equal(SPEECH_TIMEOUT_STOPPED_NOTICE, UI_TRANSLATIONS.en.speechBanner.timedOutStopped);
});

test('resolveGeminiVoiceForLanguage falls back to regionalVoiceId on timeout and records negative-cache cooldown', async () => {
  const originalFetch = globalThis.fetch;
  const apiKey = 'test-key-voice-timeout';
  const language = 'zh-HEN' as const;
  const spec = getDialectVoiceSpec(language);
  assert.ok(spec.voiceDesignPrompt, 'zh-HEN should use Prompted Voice Design');

  clearVoiceDesignCooldown(language);
  await clearCachedDesignedVoice(language);

  const hanging = createHangingFetch({ honorAbortSignal: true });
  globalThis.fetch = hanging.mockFetch;

  try {
    const startedAt = Date.now();
    const resolved = await resolveGeminiVoiceForLanguage(
      {
        apiKey,
        ttsModel: 'gemini-3.8-flash-lite-tts',
        language,
        fallbackVoiceName: 'Puck',
      },
      { timeoutMs: 30 },
    );
    const elapsedMs = Date.now() - startedAt;

    assert.equal(resolved.isDesignedVoice, false);
    assert.equal(resolved.isGemini38, true);
    assert.equal(resolved.voiceName, spec.regionalVoiceId);
    assert.equal(resolved.regionalVoiceId, spec.regionalVoiceId);
    assert.ok(elapsedMs < 500, `Expected prompt timeout fallback (<500ms), took ${elapsedMs}ms`);
    assert.equal(hanging.getCalls(), 1);
    assert.equal(hanging.getAbortedSignals(), 1);
    assert.equal(
      isVoiceDesignInCooldown(language, apiKey),
      true,
      'Voice Design timeout must record 5-minute negative-cache cooldown',
    );

    // Repeat call during cooldown should skip network fetch completely
    const second = await resolveGeminiVoiceForLanguage(
      {
        apiKey,
        ttsModel: 'gemini-3.8-flash-lite-tts',
        language,
        fallbackVoiceName: 'Puck',
      },
      { timeoutMs: 30 },
    );
    assert.equal(second.voiceName, spec.regionalVoiceId);
    assert.equal(hanging.getCalls(), 1, 'Cooldown should avoid redundant Voice Design fetches');
  } finally {
    globalThis.fetch = originalFetch;
    clearVoiceDesignCooldown(language);
  }
});

test('resolveGeminiVoiceForLanguage bails promptly on caller AbortController without caching failure', async () => {
  const originalFetch = globalThis.fetch;
  const apiKey = 'test-key-voice-abort';
  const language = 'en-CAJ' as const;
  const spec = getDialectVoiceSpec(language);
  assert.ok(spec.voiceDesignPrompt, 'en-CAJ should use Prompted Voice Design');

  clearVoiceDesignCooldown(language);
  await clearCachedDesignedVoice(language);

  // Even if fetch ignores AbortSignal, raceWithSignal must still bail promptly.
  const hanging = createHangingFetch({ honorAbortSignal: false });
  globalThis.fetch = hanging.mockFetch;

  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), 25);

  try {
    const startedAt = Date.now();
    const resolved = await resolveGeminiVoiceForLanguage(
      {
        apiKey,
        ttsModel: 'gemini-3.8-flash-lite-tts',
        language,
        fallbackVoiceName: 'Puck',
      },
      { signal: controller.signal, timeoutMs: 5_000 },
    );
    const elapsedMs = Date.now() - startedAt;

    assert.equal(resolved.isDesignedVoice, false);
    assert.equal(resolved.voiceName, spec.regionalVoiceId);
    assert.ok(elapsedMs < 500, `Expected prompt caller abort (<500ms), took ${elapsedMs}ms`);
    assert.equal(hanging.getAbortedSignals(), 1, 'Underlying fetch signal must be aborted');
    assert.equal(
      isVoiceDesignInCooldown(language, apiKey),
      false,
      'Caller abort must NOT record a negative-cache failure cooldown',
    );
  } finally {
    clearTimeout(abortTimer);
    globalThis.fetch = originalFetch;
    clearVoiceDesignCooldown(language);
  }
});

test('synthesizePenpalSpeech rejects promptly on fetch timeout instead of hanging', async () => {
  const originalFetch = globalThis.fetch;
  clearStickyTtsModel('ja');

  const hanging = createHangingFetch({ honorAbortSignal: true });
  globalThis.fetch = hanging.mockFetch;

  try {
    const startedAt = Date.now();
    await assert.rejects(
      () =>
        synthesizePenpalSpeech({
          apiKey: 'test-key-tts-timeout',
          ttsModel: 'gemini-3.8-flash-lite-tts',
          language: 'ja',
          text: 'こんにちは',
          timeoutMs: 30,
        }),
      (err: unknown) => {
        assert.equal(
          isGeminiTimeoutError(err),
          true,
          `Expected timeout error, got: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`,
        );
        return true;
      },
    );
    const elapsedMs = Date.now() - startedAt;
    assert.ok(elapsedMs < 500, `Expected TTS timeout rejection (<500ms), took ${elapsedMs}ms`);
    assert.ok(hanging.getCalls() >= 1);
    assert.ok(hanging.getAbortedSignals() >= 1);
  } finally {
    globalThis.fetch = originalFetch;
    clearStickyTtsModel('ja');
  }
});

test('synthesizePenpalSpeech rejects promptly on caller AbortSignal (in-flight and pre-aborted)', async () => {
  const originalFetch = globalThis.fetch;
  clearStickyTtsModel('ja');

  const hanging = createHangingFetch({ honorAbortSignal: false });
  globalThis.fetch = hanging.mockFetch;

  try {
    // 1. Pre-aborted signal must reject immediately with zero fetch calls
    const preAborted = new AbortController();
    preAborted.abort();
    await assert.rejects(
      () =>
        synthesizePenpalSpeech({
          apiKey: 'test-key-tts-abort',
          ttsModel: 'gemini-3.8-flash-lite-tts',
          language: 'ja',
          text: 'おつかれさま',
          signal: preAborted.signal,
          timeoutMs: 5_000,
        }),
      (err: unknown) => isAbortError(err),
    );
    assert.equal(hanging.getCalls(), 0, 'Pre-aborted signal must not start fetch');

    // 2. Mid-flight caller abort must bail promptly even if fetch ignores signal
    const midFlight = new AbortController();
    const timer = setTimeout(() => midFlight.abort(), 25);
    const startedAt = Date.now();
    try {
      await assert.rejects(
        () =>
          synthesizePenpalSpeech({
            apiKey: 'test-key-tts-abort',
            ttsModel: 'gemini-3.8-flash-lite-tts',
            language: 'ja',
            text: '今日はいい天気ですね',
            signal: midFlight.signal,
            timeoutMs: 5_000,
          }),
        (err: unknown) => isAbortError(err),
      );
    } finally {
      clearTimeout(timer);
    }
    const elapsedMs = Date.now() - startedAt;
    assert.ok(elapsedMs < 500, `Expected prompt caller abort (<500ms), took ${elapsedMs}ms`);
    assert.equal(hanging.getCalls(), 1);
    assert.equal(hanging.getAbortedSignals(), 1);
  } finally {
    globalThis.fetch = originalFetch;
    clearStickyTtsModel('ja');
  }
});

test('Pure playback watchdog helpers clamp rates, WAV bytes, text length, and duration refinements accurately', () => {
  // Playback rate clamping
  assert.equal(clampPlaybackRate(undefined), 1.0);
  assert.equal(clampPlaybackRate(Number.NaN), 1.0);
  assert.equal(clampPlaybackRate(0.2), 0.65);
  assert.equal(clampPlaybackRate(0.75), 0.75);
  assert.equal(clampPlaybackRate(2.0), 1.15);

  // Short text clamps to minimum audio/expo-speech bounds
  const shortAudio = estimateAudioWatchdogMs('はい', 1.0);
  assert.equal(shortAudio.startStallMs, PLAYBACK_START_STALL_MS);
  assert.equal(shortAudio.maxDurationMs, MIN_AUDIO_WATCHDOG_MS);
  assert.equal(estimateExpoSpeechWatchdogMs('はい', 1.0), MIN_EXPO_SPEECH_WATCHDOG_MS);

  // WAV byte length scales proportionally with audio duration and slower rate
  const tenSecWavBytes = WAV_HEADER_BYTES + PCM24K_MONO16_BYTES_PER_SEC * 10;
  const wavNormal = estimateAudioWatchdogMs(tenSecWavBytes, 1.0);
  const wavSlow = estimateAudioWatchdogMs(tenSecWavBytes, 0.75);
  assert.equal(wavNormal.startStallMs, 5_000);
  assert.equal(wavNormal.maxDurationMs, 21_000); // round(10_000 * 1.45 + 6_500)
  assert.ok(
    wavSlow.maxDurationMs > wavNormal.maxDurationMs,
    `Slow 0.75x watchdog (${wavSlow.maxDurationMs}) should exceed 1.0x (${wavNormal.maxDurationMs})`,
  );

  // Very long WAV or text clamps to MAX_AUDIO_WATCHDOG_MS / MAX_EXPO_SPEECH_WATCHDOG_MS
  const hugeWav = WAV_HEADER_BYTES + PCM24K_MONO16_BYTES_PER_SEC * 120;
  assert.equal(estimateAudioWatchdogMs(hugeWav, 0.75).maxDurationMs, MAX_AUDIO_WATCHDOG_MS);
  assert.equal(
    estimateAudioWatchdogMs('あ'.repeat(300), 0.75).maxDurationMs,
    MAX_AUDIO_WATCHDOG_MS,
  );
  assert.equal(
    estimateExpoSpeechWatchdogMs('あ'.repeat(300), 0.75),
    MAX_EXPO_SPEECH_WATCHDOG_MS,
  );

  // Duration refinement clamps cleanly within [10_000, 45_000]
  assert.equal(refineWatchdogMsFromDurationSec(1, 1.0), MIN_AUDIO_WATCHDOG_MS);
  assert.equal(refineWatchdogMsFromDurationSec(10, 1.0), 18_500);
  assert.ok(
    refineWatchdogMsFromDurationSec(10, 0.75) > refineWatchdogMsFromDurationSec(10, 1.0),
  );
  assert.equal(refineWatchdogMsFromDurationSec(120, 0.75), MAX_AUDIO_WATCHDOG_MS);
});
