import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { DEFAULT_TTS_MODEL, PENPALS } from '@/constants/penpals';
import { getCachedTtsAudioUri, saveCachedTtsAudio } from '@/services/audioFiles';
import { synthesizePenpalSpeech } from '@/services/gemini';
import { simpleStringHash } from '@/services/geminiVoices';
import type { LanguageCode } from '@/types/penpal';
import { type DeviceVoiceCandidate, pickBestDeviceVoice } from '@/utils/voiceSelection';

export interface SpeechEngineConfig {
  apiKey: string;
  ttsModel: string;
  useGeminiVoice?: boolean;
}

export interface SpeechOptions {
  rate?: number;
  onFinish?: () => void;
  /** Prefer instant on-device `expo-speech` voice (e.g. quota-saver quick word taps). */
  preferDeviceVoice?: boolean;
  /** Fall back gracefully to `expo-speech` when Gemini TTS fails or offline. Defaults to true. */
  allowDeviceFallback?: boolean;
}

export type SpeechStatusPhase = 'idle' | 'designing_voice' | 'generating' | 'playing' | 'error';

export interface SpeechStatus {
  phase: SpeechStatusPhase;
  language?: LanguageCode;
  source?: 'gemini' | 'cache' | 'device';
  errorMessage?: string;
}

type SpeechStatusListener = (status: SpeechStatus) => void;

const MIN_PLAYBACK_RATE = 0.65;
const MAX_PLAYBACK_RATE = 1.15;
const SLOW_RATE_THRESHOLD = 0.85;

let speechEngineConfig: SpeechEngineConfig = {
  apiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  ttsModel: DEFAULT_TTS_MODEL,
  useGeminiVoice: true,
};

let currentSpeechStatus: SpeechStatus = { phase: 'idle' };
const speechStatusListeners = new Set<SpeechStatusListener>();

let activePlayer: AudioPlayer | null = null;
let activeWebAudio: HTMLAudioElement | null = null;
let errorClearTimer: ReturnType<typeof setTimeout> | null = null;
let playbackSeq = 0;

let cachedDeviceVoices: DeviceVoiceCandidate[] | null = null;
let inflightDeviceVoicesPromise: Promise<DeviceVoiceCandidate[]> | null = null;

export function clampPlaybackRate(rate?: number): number {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) {
    return 1.0;
  }
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rate));
}

function clearErrorTimer(): void {
  if (errorClearTimer) {
    clearTimeout(errorClearTimer);
    errorClearTimer = null;
  }
}

function emitSpeechStatus(next: SpeechStatus): void {
  if (next.phase !== 'error') {
    clearErrorTimer();
  }
  currentSpeechStatus = next;
  for (const listener of speechStatusListeners) {
    listener(next);
  }
}

export function reportSpeechError(
  language: LanguageCode | undefined,
  message: string,
  source: SpeechStatus['source'] = 'gemini',
  durationMs = 4500,
): void {
  clearErrorTimer();
  emitSpeechStatus({
    phase: 'error',
    language,
    source,
    errorMessage: message,
  });
  errorClearTimer = setTimeout(() => {
    errorClearTimer = null;
    if (currentSpeechStatus.phase === 'error') {
      emitSpeechStatus({ phase: 'idle' });
    }
  }, durationMs);
}

export function getSpeechStatus(): SpeechStatus {
  return currentSpeechStatus;
}

export function subscribeSpeechStatus(listener: SpeechStatusListener): () => void {
  speechStatusListeners.add(listener);
  return () => {
    speechStatusListeners.delete(listener);
  };
}

export function useSpeechStatus(): SpeechStatus {
  const [status, setStatus] = useState<SpeechStatus>(currentSpeechStatus);
  useEffect(() => {
    setStatus(currentSpeechStatus);
    return subscribeSpeechStatus(setStatus);
  }, []);
  return status;
}

/**
 * Lazily caches available system voices from `expo-speech` for gender- and locale-matched
 * offline preview, quota-saver word taps, and graceful Gemini TTS fallback.
 */
async function getCachedDeviceVoices(): Promise<DeviceVoiceCandidate[]> {
  if (cachedDeviceVoices && cachedDeviceVoices.length > 0) {
    return cachedDeviceVoices;
  }
  if (!inflightDeviceVoicesPromise) {
    inflightDeviceVoicesPromise = Speech.getAvailableVoicesAsync()
      .then((voices) => {
        const candidates: DeviceVoiceCandidate[] = Array.isArray(voices)
          ? voices
              .filter((v): v is Speech.Voice => Boolean(v && typeof v.identifier === 'string'))
              .map((v) => ({
                identifier: v.identifier,
                name: v.name,
                language: v.language,
              }))
          : [];
        if (candidates.length > 0) {
          cachedDeviceVoices = candidates;
        }
        return candidates;
      })
      .catch(() => [])
      .finally(() => {
        inflightDeviceVoicesPromise = null;
      });
  }
  return inflightDeviceVoicesPromise;
}

/**
 * Syncs Gemini TTS credentials and model from PenpalContext across Talk, Practice, Lens,
 * and Journal playback surfaces.
 */
export function configureSpeechEngine(config: Partial<SpeechEngineConfig>): void {
  speechEngineConfig = {
    ...speechEngineConfig,
    ...config,
    useGeminiVoice: config.useGeminiVoice ?? speechEngineConfig.useGeminiVoice ?? true,
  };
}

export async function stopAllAudioPlayback(): Promise<void> {
  playbackSeq += 1;
  emitSpeechStatus({ phase: 'idle' });

  if (activeWebAudio) {
    try {
      activeWebAudio.pause();
      activeWebAudio.currentTime = 0;
    } catch {
      // Ignore web audio cleanup errors.
    }
    activeWebAudio = null;
  }

  if (activePlayer) {
    try {
      activePlayer.pause();
      activePlayer.remove();
    } catch {
      // Ignore already released player.
    }
    activePlayer = null;
  }

  try {
    await Speech.stop();
  } catch {
    // Ignore device speech stop errors on platforms without SpeechSynthesis.
  }
}

async function speakViaExpoSpeech(
  text: string,
  language: LanguageCode,
  rate: number,
  mySeq: number,
  options?: {
    onFinish?: () => void;
    preserveNoticeStatus?: boolean;
  },
): Promise<void> {
  const profile = PENPALS[language];
  const clampedRate = clampPlaybackRate(rate);
  const voices = await getCachedDeviceVoices();
  if (mySeq !== playbackSeq) {
    options?.onFinish?.();
    return;
  }

  const picked = pickBestDeviceVoice(voices, profile.speechLocale, profile.gender);

  if (Platform.OS !== 'web') {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    if (mySeq !== playbackSeq) {
      options?.onFinish?.();
      return;
    }
  }

  if (!options?.preserveNoticeStatus) {
    emitSpeechStatus({ phase: 'playing', language, source: 'device' });
  }

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    if (mySeq === playbackSeq && !options?.preserveNoticeStatus) {
      emitSpeechStatus({ phase: 'idle' });
    }
    options?.onFinish?.();
  };

  try {
    Speech.speak(text, {
      language: profile.speechLocale,
      ...(picked.voiceIdentifier ? { voice: picked.voiceIdentifier } : {}),
      pitch: picked.fallbackPitch,
      rate: clampedRate,
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  } catch {
    finish();
  }
}

async function playAudioUriInternal(
  uri: string,
  mySeq: number,
  options?: {
    rate?: number;
    onFinish?: () => void;
    language?: LanguageCode;
    source?: 'gemini' | 'cache' | 'device';
  },
): Promise<void> {
  const rate = clampPlaybackRate(options?.rate ?? 1.0);

  const handleDone = () => {
    if (mySeq === playbackSeq) {
      emitSpeechStatus({ phase: 'idle' });
    }
    options?.onFinish?.();
  };

  if (options?.language) {
    emitSpeechStatus({
      phase: 'playing',
      language: options.language,
      source: options.source ?? 'gemini',
    });
  }

  if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
    const audio = new Audio(uri);
    audio.playbackRate = rate;
    if ('preservesPitch' in audio) {
      (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    }
    activeWebAudio = audio;
    audio.onended = () => {
      if (activeWebAudio === audio) {
        activeWebAudio = null;
      }
      handleDone();
    };
    audio.onerror = () => {
      if (activeWebAudio === audio) {
        activeWebAudio = null;
      }
      handleDone();
    };
    try {
      await audio.play();
    } catch (err) {
      if (activeWebAudio === audio) {
        activeWebAudio = null;
      }
      throw err;
    }
    return;
  }

  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
  });

  if (mySeq !== playbackSeq) {
    options?.onFinish?.();
    return;
  }

  const player = createAudioPlayer(uri);
  activePlayer = player;

  let appliedRate = rate === 1.0;
  const applyPlaybackRate = () => {
    if (appliedRate) return;
    try {
      player.shouldCorrectPitch = true;
      player.setPlaybackRate(rate);
      appliedRate = true;
    } catch {
      // Some platforms reject rate changes before load; retried once loaded below.
    }
  };

  applyPlaybackRate();

  player.addListener('playbackStatusUpdate', (status) => {
    if (!appliedRate && status.isLoaded) {
      applyPlaybackRate();
    }
    if (status.didJustFinish) {
      if (activePlayer === player) {
        activePlayer = null;
      }
      try {
        player.remove();
      } catch {
        // Ignore cleanup errors.
      }
      handleDone();
    }
  });

  player.play();
}

/**
 * Plays a persisted audio file URI (either the user's voice recording or Gemini TTS WAV).
 */
export async function playAudioUri(
  uri: string,
  options?: {
    rate?: number;
    onFinish?: () => void;
    language?: LanguageCode;
    source?: 'gemini' | 'cache' | 'device';
  },
): Promise<void> {
  await stopAllAudioPlayback();
  const mySeq = playbackSeq;
  return playAudioUriInternal(uri, mySeq, options);
}

/**
 * Speaks target-language text via Gemini TTS (regional & designed dialect voices) with local
 * model-tier-aware WAV caching, and falls back smoothly to locale/gender-matched `expo-speech`
 * device voices for offline previews (no API key), quota-saver quick word taps
 * (`preferDeviceVoice: true`), or transient Gemini TTS failures (`allowDeviceFallback !== false`).
 */
export async function speakWithGeminiVoice(
  text: string,
  language: LanguageCode,
  options?: SpeechOptions,
): Promise<void> {
  const cleaned = text.trim();
  if (!cleaned) {
    options?.onFinish?.();
    return;
  }

  await stopAllAudioPlayback();
  const mySeq = playbackSeq;

  const rate = clampPlaybackRate(options?.rate ?? 0.94);
  const isSlow = rate <= SLOW_RATE_THRESHOLD;
  const apiKey = speechEngineConfig.apiKey.trim();
  const allowDeviceFallback = options?.allowDeviceFallback !== false;

  // Offline preview (no API key), explicit quota-saver quick word tap, or Gemini voice disabled:
  // speak cleanly via locale/gender-matched device voice with zero error banner.
  if (
    options?.preferDeviceVoice === true ||
    speechEngineConfig.useGeminiVoice === false ||
    (!apiKey && allowDeviceFallback)
  ) {
    await speakViaExpoSpeech(cleaned, language, rate, mySeq, {
      onFinish: options?.onFinish,
    });
    return;
  }

  if (!apiKey) {
    reportSpeechError(language, 'Add your Gemini API key in Settings to hear voices.');
    options?.onFinish?.();
    return;
  }

  const ttsModel = speechEngineConfig.ttsModel.trim() || DEFAULT_TTS_MODEL;
  const normalizedModelTier = ttsModel.toLowerCase();
  const cacheKey = simpleStringHash(
    `v7:${language}:${normalizedModelTier}:${isSlow ? 'slow' : 'norm'}:${cleaned}`,
  );

  try {
    let cachedUri = getCachedTtsAudioUri(cacheKey);
    const fromCache = Boolean(cachedUri);

    if (!cachedUri) {
      emitSpeechStatus({ phase: 'generating', language, source: 'gemini' });
      const wavBytes = await synthesizePenpalSpeech({
        apiKey,
        ttsModel,
        language,
        text: cleaned,
        slow: isSlow,
        onStageChange: (stage) => {
          if (mySeq === playbackSeq) {
            emitSpeechStatus({ phase: stage, language, source: 'gemini' });
          }
        },
      });
      if (mySeq !== playbackSeq) {
        options?.onFinish?.();
        return;
      }
      cachedUri = await saveCachedTtsAudio(wavBytes, cacheKey);
    }

    if (mySeq !== playbackSeq) {
      options?.onFinish?.();
      return;
    }

    await playAudioUriInternal(cachedUri, mySeq, {
      rate,
      language,
      source: fromCache ? 'cache' : 'gemini',
      onFinish: options?.onFinish,
    });
  } catch (err) {
    if (mySeq !== playbackSeq) {
      options?.onFinish?.();
      return;
    }

    if (allowDeviceFallback) {
      const notice =
        err instanceof Error && err.message.toLowerCase().includes('api key')
          ? 'Gemini API key issue — playing with device voice.'
          : 'Gemini voice is temporarily busy — playing with device voice.';
      reportSpeechError(language, notice, 'device', 3500);
      await speakViaExpoSpeech(cleaned, language, rate, mySeq, {
        onFinish: options?.onFinish,
        preserveNoticeStatus: true,
      });
      return;
    }

    const message =
      err instanceof Error && err.message.trim()
        ? err.message
        : 'Could not generate Gemini voice right now. Tap Listen to try again.';
    reportSpeechError(language, message);
    options?.onFinish?.();
  }
}

/**
 * Legacy export alias kept for existing callers — uses Gemini TTS with graceful `expo-speech`
 * fallback when offline, in quota-saver mode, or when Gemini TTS is temporarily unreachable.
 */
export const speakWithDeviceVoice = speakWithGeminiVoice;
