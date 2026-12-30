import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { DEFAULT_TTS_MODEL, PENPALS } from '@/constants/penpals';
import { getCachedTtsAudioUri, saveCachedTtsAudio } from '@/services/audioFiles';
import {
  isAbortError,
  isGeminiTimeoutError,
  synthesizePenpalSpeech,
} from '@/services/gemini';
import { simpleStringHash } from '@/services/geminiVoices';
import type { LanguageCode } from '@/types/penpal';
import {
  clampPlaybackRate,
  estimateAudioWatchdogMs,
  estimateExpoSpeechWatchdogMs,
  MAX_AUDIO_WATCHDOG_MS,
  MAX_EXPO_SPEECH_WATCHDOG_MS,
  MIN_AUDIO_WATCHDOG_MS,
  MIN_EXPO_SPEECH_WATCHDOG_MS,
  PLAYBACK_START_STALL_MS,
  refineWatchdogMsFromDurationSec,
  SPEECH_TIMEOUT_FALLBACK_NOTICE,
  SPEECH_TIMEOUT_STOPPED_NOTICE,
} from '@/utils/speechWatchdog';
import { type DeviceVoiceCandidate, pickBestDeviceVoice } from '@/utils/voiceSelection';

export {
  clampPlaybackRate,
  estimateAudioWatchdogMs,
  estimateExpoSpeechWatchdogMs,
  MAX_AUDIO_WATCHDOG_MS,
  MAX_EXPO_SPEECH_WATCHDOG_MS,
  MIN_AUDIO_WATCHDOG_MS,
  MIN_EXPO_SPEECH_WATCHDOG_MS,
  PLAYBACK_START_STALL_MS,
  SPEECH_TIMEOUT_FALLBACK_NOTICE,
  SPEECH_TIMEOUT_STOPPED_NOTICE,
};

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

export interface PlayAudioUriOptions {
  rate?: number;
  onFinish?: () => void;
  language?: LanguageCode;
  source?: 'gemini' | 'cache' | 'device';
  /** Optional text hint used to size the max-duration watchdog cleanly. */
  estimatedText?: string;
  /** Optional WAV byte length used to size the max-duration watchdog cleanly. */
  byteLength?: number;
  /** Optional explicit watchdog overrides (useful for tests or specialized clips). */
  watchdog?: {
    startStallMs?: number;
    maxDurationMs?: number;
  };
}

export type SpeechStatusPhase = 'idle' | 'designing_voice' | 'generating' | 'playing' | 'error';

export interface SpeechStatus {
  phase: SpeechStatusPhase;
  language?: LanguageCode;
  source?: 'gemini' | 'cache' | 'device';
  errorMessage?: string;
}

type SpeechStatusListener = (status: SpeechStatus) => void;

const SLOW_RATE_THRESHOLD = 0.85;
/** Fallback max duration for recorded clips whose length is unknown before metadata loads. */
const DEFAULT_UNKNOWN_CLIP_WATCHDOG_MS = 35_000;

let speechEngineConfig: SpeechEngineConfig = {
  apiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  ttsModel: DEFAULT_TTS_MODEL,
  useGeminiVoice: true,
};

let currentSpeechStatus: SpeechStatus = { phase: 'idle' };
const speechStatusListeners = new Set<SpeechStatusListener>();

let activePlayer: AudioPlayer | null = null;
let activeWebAudio: HTMLAudioElement | null = null;
let activeSpeechController: AbortController | null = null;
let activeCleanup: (() => void) | null = null;
let errorClearTimer: ReturnType<typeof setTimeout> | null = null;
let speechGeneration = 0;

let cachedDeviceVoices: DeviceVoiceCandidate[] | null = null;
let inflightDeviceVoicesPromise: Promise<DeviceVoiceCandidate[]> | null = null;

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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

/**
 * Synchronously increments `speechGeneration`, aborts any in-flight Gemini TTS request, runs any
 * registered playback cleanup/watchdog teardown (resolving prior callers' `onFinish` cleanly),
 * and stops active audio players.
 */
function preemptActivePlayback(): number {
  speechGeneration += 1;
  const nextGen = speechGeneration;

  if (activeSpeechController) {
    const controller = activeSpeechController;
    activeSpeechController = null;
    try {
      controller.abort();
    } catch {
      // Ignore abort errors on older runtimes.
    }
  }

  if (activeCleanup) {
    const cleanup = activeCleanup;
    activeCleanup = null;
    try {
      cleanup();
    } catch {
      // Ignore cleanup errors.
    }
  }

  if (activeWebAudio) {
    try {
      activeWebAudio.onended = null;
      activeWebAudio.onerror = null;
      activeWebAudio.onplaying = null;
      activeWebAudio.ontimeupdate = null;
      activeWebAudio.onloadedmetadata = null;
      activeWebAudio.ondurationchange = null;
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

  emitSpeechStatus({ phase: 'idle' });
  return nextGen;
}

async function stopExpoSpeechSafely(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      Promise.resolve(Speech.stop()).catch(() => {}),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, 300);
      }),
    ]);
  } catch {
    // Ignore device speech stop errors on platforms without SpeechSynthesis.
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

export async function stopAllAudioPlayback(): Promise<void> {
  preemptActivePlayback();
  await stopExpoSpeechSafely();
}

async function speakWithExpoSpeech(
  text: string,
  language: LanguageCode,
  rate: number,
  myGen: number,
  options?: {
    onFinish?: () => void;
    preserveNoticeStatus?: boolean;
  },
): Promise<void> {
  const profile = PENPALS[language];
  const clampedRate = clampPlaybackRate(rate);
  const voices = await getCachedDeviceVoices();
  if (myGen !== speechGeneration) {
    options?.onFinish?.();
    return;
  }

  const picked = pickBestDeviceVoice(voices, profile.speechLocale, profile.gender);

  if (Platform.OS !== 'web') {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    if (myGen !== speechGeneration) {
      options?.onFinish?.();
      return;
    }
  }

  if (!options?.preserveNoticeStatus) {
    emitSpeechStatus({ phase: 'playing', language, source: 'device' });
  }

  const maxDurationMs = estimateExpoSpeechWatchdogMs(text, clampedRate);

  await new Promise<void>((resolve) => {
    let settled = false;
    let watchdogTimer: ReturnType<typeof setTimeout> | null = null;

    const clearWatchdog = () => {
      if (watchdogTimer !== null) {
        clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }
    };

    const finish = (shouldStopSpeech = false) => {
      if (settled) return;
      settled = true;
      try {
        clearWatchdog();
        if (activeCleanup === cancelPlayback) {
          activeCleanup = null;
        }
        if (shouldStopSpeech) {
          void Speech.stop().catch(() => {});
        }
        if (myGen === speechGeneration && !options?.preserveNoticeStatus) {
          emitSpeechStatus({ phase: 'idle' });
        }
        options?.onFinish?.();
      } finally {
        resolve();
      }
    };

    const cancelPlayback = () => finish(true);
    activeCleanup = cancelPlayback;

    watchdogTimer = setTimeout(() => {
      finish(true);
    }, maxDurationMs);

    try {
      Speech.speak(text, {
        language: profile.speechLocale,
        ...(picked.voiceIdentifier ? { voice: picked.voiceIdentifier } : {}),
        pitch: picked.fallbackPitch,
        rate: clampedRate,
        onDone: () => finish(false),
        onStopped: () => finish(false),
        onError: () => finish(false),
      });
    } catch {
      finish(false);
    }
  });
}

function resolveWatchdogBudget(options?: PlayAudioUriOptions): {
  startStallMs: number;
  maxDurationMs: number;
  hasExplicitMax: boolean;
} {
  const rate = clampPlaybackRate(options?.rate ?? 1.0);
  const estimated =
    typeof options?.byteLength === 'number' && options.byteLength > 0
      ? estimateAudioWatchdogMs(options.byteLength, rate)
      : typeof options?.estimatedText === 'string' && options.estimatedText.trim().length > 0
        ? estimateAudioWatchdogMs(options.estimatedText, rate)
        : {
            startStallMs: PLAYBACK_START_STALL_MS,
            maxDurationMs: clampNumber(
              Math.round(DEFAULT_UNKNOWN_CLIP_WATCHDOG_MS / rate),
              MIN_AUDIO_WATCHDOG_MS,
              MAX_AUDIO_WATCHDOG_MS,
            ),
          };

  const startStallMs =
    typeof options?.watchdog?.startStallMs === 'number' &&
    Number.isFinite(options.watchdog.startStallMs) &&
    options.watchdog.startStallMs > 0
      ? options.watchdog.startStallMs
      : estimated.startStallMs;

  const hasExplicitMax =
    typeof options?.watchdog?.maxDurationMs === 'number' &&
    Number.isFinite(options.watchdog.maxDurationMs) &&
    options.watchdog.maxDurationMs > 0;

  const maxDurationMs = hasExplicitMax
    ? options!.watchdog!.maxDurationMs!
    : estimated.maxDurationMs;

  return { startStallMs, maxDurationMs, hasExplicitMax };
}

async function playAudioUriInternal(
  uri: string,
  myGen: number,
  options?: PlayAudioUriOptions,
): Promise<void> {
  if (myGen !== speechGeneration) {
    options?.onFinish?.();
    return;
  }

  const rate = clampPlaybackRate(options?.rate ?? 1.0);
  const { startStallMs, maxDurationMs, hasExplicitMax } = resolveWatchdogBudget(options);

  if (options?.language) {
    emitSpeechStatus({
      phase: 'playing',
      language: options.language,
      source: options.source ?? 'gemini',
    });
  }

  if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
    await new Promise<void>((resolve, reject) => {
      const audio = new Audio(uri);
      audio.playbackRate = rate;
      if ('preservesPitch' in audio) {
        (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
      }
      activeWebAudio = audio;

      let settled = false;
      let playbackStarted = false;
      let refinedDuration = false;
      const startedAt = Date.now();
      let startStallTimer: ReturnType<typeof setTimeout> | null = null;
      let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;

      const clearTimers = () => {
        if (startStallTimer !== null) {
          clearTimeout(startStallTimer);
          startStallTimer = null;
        }
        if (maxDurationTimer !== null) {
          clearTimeout(maxDurationTimer);
          maxDurationTimer = null;
        }
      };

      const releaseWebAudio = () => {
        try {
          audio.onended = null;
          audio.onerror = null;
          audio.onplaying = null;
          audio.ontimeupdate = null;
          audio.onloadedmetadata = null;
          audio.ondurationchange = null;
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore web audio teardown errors.
        }
        if (activeWebAudio === audio) {
          activeWebAudio = null;
        }
      };

      const finish = () => {
        if (settled) return;
        settled = true;
        try {
          clearTimers();
          if (activeCleanup === cancelPlayback) {
            activeCleanup = null;
          }
          releaseWebAudio();
          if (myGen === speechGeneration) {
            emitSpeechStatus({ phase: 'idle' });
          }
          options?.onFinish?.();
        } finally {
          resolve();
        }
      };

      const failStart = (err: unknown) => {
        if (settled) return;
        settled = true;
        try {
          clearTimers();
          if (activeCleanup === cancelPlayback) {
            activeCleanup = null;
          }
          releaseWebAudio();
          if (myGen === speechGeneration) {
            emitSpeechStatus({ phase: 'idle' });
          }
        } finally {
          reject(err);
        }
      };

      const cancelPlayback = () => finish();
      activeCleanup = cancelPlayback;

      const markStarted = () => {
        if (playbackStarted || settled) return;
        playbackStarted = true;
        if (startStallTimer !== null) {
          clearTimeout(startStallTimer);
          startStallTimer = null;
        }
      };

      const maybeRefineDuration = () => {
        if (
          settled ||
          refinedDuration ||
          hasExplicitMax ||
          !Number.isFinite(audio.duration) ||
          audio.duration <= 0
        ) {
          return;
        }
        refinedDuration = true;
        const refinedTotal = refineWatchdogMsFromDurationSec(audio.duration, rate);
        const remaining = Math.max(1_000, refinedTotal - (Date.now() - startedAt));
        if (maxDurationTimer !== null) {
          clearTimeout(maxDurationTimer);
        }
        maxDurationTimer = setTimeout(finish, remaining);
      };

      audio.onplaying = markStarted;
      audio.ontimeupdate = () => {
        if (audio.currentTime > 0) {
          markStarted();
        }
      };
      audio.onloadedmetadata = maybeRefineDuration;
      audio.ondurationchange = maybeRefineDuration;
      audio.onended = finish;
      audio.onerror = finish;

      startStallTimer = setTimeout(finish, startStallMs);
      maxDurationTimer = setTimeout(finish, maxDurationMs);

      try {
        const playResult = audio.play();
        if (playResult && typeof playResult.then === 'function') {
          playResult.catch((err) => {
            if (settled) return;
            if (myGen !== speechGeneration) {
              finish();
              return;
            }
            failStart(err);
          });
        }
      } catch (err) {
        if (myGen !== speechGeneration) {
          finish();
          return;
        }
        failStart(err);
      }
    });
    return;
  }

  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
  });

  if (myGen !== speechGeneration) {
    options?.onFinish?.();
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const player = createAudioPlayer(uri);
    activePlayer = player;

    let settled = false;
    let playbackStarted = false;
    let refinedDuration = false;
    const startedAt = Date.now();
    let startStallTimer: ReturnType<typeof setTimeout> | null = null;
    let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;
    let subscription: { remove?: () => void } | null = null;

    const clearTimers = () => {
      if (startStallTimer !== null) {
        clearTimeout(startStallTimer);
        startStallTimer = null;
      }
      if (maxDurationTimer !== null) {
        clearTimeout(maxDurationTimer);
        maxDurationTimer = null;
      }
    };

    const releasePlayer = () => {
      try {
        subscription?.remove?.();
      } catch {
        // Ignore listener removal errors.
      }
      subscription = null;
      if (activePlayer === player) {
        activePlayer = null;
      }
      try {
        player.pause();
        player.remove();
      } catch {
        // Ignore cleanup errors.
      }
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      try {
        clearTimers();
        if (activeCleanup === cancelPlayback) {
          activeCleanup = null;
        }
        releasePlayer();
        if (myGen === speechGeneration) {
          emitSpeechStatus({ phase: 'idle' });
        }
        options?.onFinish?.();
      } finally {
        resolve();
      }
    };

    const failStart = (err: unknown) => {
      if (settled) return;
      settled = true;
      try {
        clearTimers();
        if (activeCleanup === cancelPlayback) {
          activeCleanup = null;
        }
        releasePlayer();
        if (myGen === speechGeneration) {
          emitSpeechStatus({ phase: 'idle' });
        }
      } finally {
        reject(err);
      }
    };

    const cancelPlayback = () => finish();
    activeCleanup = cancelPlayback;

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

    subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (settled) return;
      if (!appliedRate && status.isLoaded) {
        applyPlaybackRate();
      }
      if (!playbackStarted && (status.playing || status.currentTime > 0)) {
        playbackStarted = true;
        if (startStallTimer !== null) {
          clearTimeout(startStallTimer);
          startStallTimer = null;
        }
      }
      if (
        !refinedDuration &&
        !hasExplicitMax &&
        Number.isFinite(status.duration) &&
        status.duration > 0
      ) {
        refinedDuration = true;
        const refinedTotal = refineWatchdogMsFromDurationSec(status.duration, rate);
        const remaining = Math.max(1_000, refinedTotal - (Date.now() - startedAt));
        if (maxDurationTimer !== null) {
          clearTimeout(maxDurationTimer);
        }
        maxDurationTimer = setTimeout(finish, remaining);
      }
      if (status.didJustFinish) {
        finish();
      }
    });

    startStallTimer = setTimeout(finish, startStallMs);
    maxDurationTimer = setTimeout(finish, maxDurationMs);

    try {
      player.play();
    } catch (err) {
      if (myGen !== speechGeneration) {
        finish();
        return;
      }
      failStart(err);
    }
  });
}

/**
 * Plays a persisted audio file URI (either the user's voice recording or Gemini TTS WAV)
 * with preemptive cancellation, start-stall detection, and hard max-duration watchdogs.
 */
export async function playAudioUri(
  uri: string,
  options?: PlayAudioUriOptions,
): Promise<void> {
  const myGen = preemptActivePlayback();
  await stopExpoSpeechSafely();
  if (myGen !== speechGeneration) {
    options?.onFinish?.();
    return;
  }
  return playAudioUriInternal(uri, myGen, options);
}

/**
 * Speaks target-language text via Gemini TTS (regional & designed dialect voices) with local
 * model-tier-aware WAV caching, preemptive AbortController cancellation, hard synthesis &
 * playback watchdogs, and graceful fallback to locale/gender-matched `expo-speech` device
 * voices when offline, in quota-saver mode, or when Gemini TTS times out or is unavailable.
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

  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    options?.onFinish?.();
  };

  const myGen = preemptActivePlayback();
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  activeSpeechController = controller;

  const cancelPending = () => {
    if (activeSpeechController === controller) {
      activeSpeechController = null;
    }
    try {
      controller?.abort();
    } catch {
      // Ignore abort errors.
    }
    finishOnce();
  };
  activeCleanup = cancelPending;

  try {
    await stopExpoSpeechSafely();
    if (myGen !== speechGeneration || controller?.signal.aborted) {
      return;
    }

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
      await speakWithExpoSpeech(cleaned, language, rate, myGen, {
        onFinish: finishOnce,
      });
      return;
    }

    if (!apiKey) {
      reportSpeechError(language, 'Add your Gemini API key in Settings to hear voices.');
      return;
    }

    const ttsModel = speechEngineConfig.ttsModel.trim() || DEFAULT_TTS_MODEL;
    const normalizedModelTier = ttsModel.toLowerCase();
    const cacheKey = simpleStringHash(
      `v8:${language}:${normalizedModelTier}:${isSlow ? 'slow' : 'norm'}:${cleaned}`,
    );

    let cachedUri = getCachedTtsAudioUri(cacheKey);
    const fromCache = Boolean(cachedUri);
    let wavByteLength: number | undefined;

    if (!cachedUri) {
      emitSpeechStatus({ phase: 'generating', language, source: 'gemini' });
      const wavBytes = await synthesizePenpalSpeech({
        apiKey,
        ttsModel,
        language,
        text: cleaned,
        slow: isSlow,
        signal: controller?.signal,
        onStageChange: (stage) => {
          if (myGen === speechGeneration && !controller?.signal.aborted) {
            emitSpeechStatus({ phase: stage, language, source: 'gemini' });
          }
        },
      });
      if (myGen !== speechGeneration || controller?.signal.aborted) {
        return;
      }
      wavByteLength = wavBytes.byteLength;
      cachedUri = await saveCachedTtsAudio(wavBytes, cacheKey);
    }

    if (myGen !== speechGeneration || controller?.signal.aborted) {
      return;
    }

    await playAudioUriInternal(cachedUri, myGen, {
      rate,
      language,
      source: fromCache ? 'cache' : 'gemini',
      estimatedText: cleaned,
      byteLength: wavByteLength,
      onFinish: finishOnce,
    });
  } catch (err) {
    if (myGen !== speechGeneration || controller?.signal.aborted || isAbortError(err)) {
      return;
    }

    const rate = clampPlaybackRate(options?.rate ?? 0.94);
    const allowDeviceFallback = options?.allowDeviceFallback !== false;
    const timedOut = isGeminiTimeoutError(err);

    if (allowDeviceFallback) {
      const notice = timedOut
        ? SPEECH_TIMEOUT_FALLBACK_NOTICE
        : err instanceof Error && err.message.toLowerCase().includes('api key')
          ? 'Gemini API key issue — playing with device voice.'
          : 'Gemini voice is temporarily busy — playing with device voice.';
      reportSpeechError(language, notice, 'device', 3500);
      await speakWithExpoSpeech(cleaned, language, rate, myGen, {
        onFinish: finishOnce,
        preserveNoticeStatus: true,
      });
      return;
    }

    const message = timedOut
      ? SPEECH_TIMEOUT_STOPPED_NOTICE
      : err instanceof Error && err.message.trim()
        ? err.message
        : 'Could not generate Gemini voice right now. Tap Listen to try again.';
    reportSpeechError(language, message);
  } finally {
    if (activeSpeechController === controller) {
      activeSpeechController = null;
    }
    if (activeCleanup === cancelPending) {
      activeCleanup = null;
    }
    if (
      myGen === speechGeneration &&
      currentSpeechStatus.phase !== 'idle' &&
      currentSpeechStatus.phase !== 'error'
    ) {
      emitSpeechStatus({ phase: 'idle' });
    }
    finishOnce();
  }
}

/**
 * Legacy export alias kept for existing callers — uses Gemini TTS with graceful `expo-speech`
 * fallback when offline, in quota-saver mode, or when Gemini TTS is temporarily unreachable.
 */
export const speakWithDeviceVoice = speakWithGeminiVoice;
