const MIN_PLAYBACK_RATE = 0.65;
const MAX_PLAYBACK_RATE = 1.15;

/** Default stall watchdog if audio playback never starts after calling `play()`. */
export const PLAYBACK_START_STALL_MS = 5_000;
/** Hard lower/upper bounds for WAV/file playback watchdogs. */
export const MIN_AUDIO_WATCHDOG_MS = 10_000;
export const MAX_AUDIO_WATCHDOG_MS = 45_000;
/** Hard lower/upper bounds for `expo-speech` device voice watchdogs. */
export const MIN_EXPO_SPEECH_WATCHDOG_MS = 8_000;
export const MAX_EXPO_SPEECH_WATCHDOG_MS = 35_000;
/** Gemini TTS WAV output is 24kHz 16-bit mono PCM (48,000 bytes/second + 44-byte header). */
export const WAV_HEADER_BYTES = 44;
export const PCM24K_MONO16_BYTES_PER_SEC = 48_000;

export const SPEECH_TIMEOUT_FALLBACK_NOTICE =
  'Voice took too long — switched to device voice.';
export const SPEECH_TIMEOUT_STOPPED_NOTICE =
  'Voice timed out — tap Listen to try again.';

const CJK_SYLLABLE_CHAR_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g;

export function clampPlaybackRate(rate?: number): number {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) {
    return 1.0;
  }
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rate));
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function estimateSpokenTextMs(text: string, rate: number): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const cjkMatches = cleaned.match(CJK_SYLLABLE_CHAR_REGEX);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonWhitespaceCount = cleaned.replace(/\s+/g, '').length;
  const otherCount = Math.max(0, nonWhitespaceCount - cjkCount);
  const rawMs = cjkCount * 280 + otherCount * 85;
  return rawMs / rate;
}

/**
 * Pure helper estimating safe playback watchdogs (`startStallMs` and `maxDurationMs` clamped
 * to `10_000..45_000ms`) from either spoken text or WAV byte length plus playback rate.
 */
export function estimateAudioWatchdogMs(
  textOrBytes: string | number,
  rate?: number,
): { startStallMs: number; maxDurationMs: number } {
  const clampedRate = clampPlaybackRate(rate ?? 1.0);
  let adjustedMs = 0;

  if (typeof textOrBytes === 'number') {
    if (Number.isFinite(textOrBytes) && textOrBytes > WAV_HEADER_BYTES) {
      const payloadBytes = textOrBytes - WAV_HEADER_BYTES;
      const durationMs = (payloadBytes / PCM24K_MONO16_BYTES_PER_SEC) * 1000;
      adjustedMs = durationMs / clampedRate;
    }
  } else if (typeof textOrBytes === 'string') {
    adjustedMs = estimateSpokenTextMs(textOrBytes, clampedRate);
  }

  const budgetedMs = Math.round(adjustedMs * 1.45 + 6_500);
  return {
    startStallMs: PLAYBACK_START_STALL_MS,
    maxDurationMs: clampNumber(budgetedMs, MIN_AUDIO_WATCHDOG_MS, MAX_AUDIO_WATCHDOG_MS),
  };
}

/**
 * Pure helper estimating a hard upper bound (`8_000..35_000ms`) for `expo-speech` so silent
 * `onDone` drops on Android or Web can never wedge the Listen button.
 */
export function estimateExpoSpeechWatchdogMs(text: string, rate?: number): number {
  const clampedRate = clampPlaybackRate(rate ?? 1.0);
  const adjustedMs = estimateSpokenTextMs(text, clampedRate);
  const budgetedMs = Math.round(adjustedMs * 1.45 + 6_000);
  return clampNumber(budgetedMs, MIN_EXPO_SPEECH_WATCHDOG_MS, MAX_EXPO_SPEECH_WATCHDOG_MS);
}

export function refineWatchdogMsFromDurationSec(durationSec: number, rate: number): number {
  const durationMs = (durationSec * 1000) / clampPlaybackRate(rate);
  return clampNumber(
    Math.round(durationMs * 1.35 + 5_000),
    MIN_AUDIO_WATCHDOG_MS,
    MAX_AUDIO_WATCHDOG_MS,
  );
}
