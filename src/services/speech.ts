import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { DEFAULT_TTS_MODEL } from '@/constants/penpals';
import { getCachedTtsAudioUri, saveCachedTtsAudio } from '@/services/audioFiles';
import { synthesizePenpalSpeech } from '@/services/gemini';
import { isGemini38TtsModel, simpleStringHash } from '@/services/geminiVoices';
import type { LanguageCode } from '@/types/penpal';

export interface SpeechEngineConfig {
  apiKey: string;
  ttsModel: string;
  useGeminiVoice?: boolean;
}

export type SpeechStatusPhase = 'idle' | 'designing_voice' | 'generating' | 'playing' | 'error';

export interface SpeechStatus {
  phase: SpeechStatusPhase;
  language?: LanguageCode;
  source?: 'gemini' | 'cache';
  errorMessage?: string;
}

type SpeechStatusListener = (status: SpeechStatus) => void;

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

export function reportSpeechError(language: LanguageCode | undefined, message: string): void {
  clearErrorTimer();
  emitSpeechStatus({
    phase: 'error',
    language,
    source: 'gemini',
    errorMessage: message,
  });
  errorClearTimer = setTimeout(() => {
    errorClearTimer = null;
    if (currentSpeechStatus.phase === 'error') {
      emitSpeechStatus({ phase: 'idle' });
    }
  }, 4500);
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
 * Syncs Gemini TTS credentials and model from PenpalContext so every Listen / word-tap button
 * across Talk, Practice, Moments, and Journal speaks exclusively with Gemini dialect voices.
 */
export function configureSpeechEngine(config: Partial<SpeechEngineConfig>): void {
  speechEngineConfig = {
    ...speechEngineConfig,
    ...config,
    useGeminiVoice: true,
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
    source?: 'gemini' | 'cache';
  },
): Promise<void> {
  await stopAllAudioPlayback();
  const mySeq = playbackSeq;
  const rate = options?.rate ?? 1.0;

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
    await audio.play();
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

  if (rate !== 1.0) {
    try {
      player.setPlaybackRate(rate);
    } catch {
      // Some platforms reject rate changes before load; ignore gracefully.
    }
  }

  player.addListener('playbackStatusUpdate', (status) => {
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
 * Speaks target-language text exclusively via Gemini TTS (regional & designed dialect voices)
 * with local WAV disk caching so repeated taps replay instantaneously.
 * Never falls back to robotic device TTS (`expo-speech`); surfaces a clear status notice
 * if no Gemini API key is configured or if Gemini is temporarily unreachable.
 */
export async function speakWithGeminiVoice(
  text: string,
  language: LanguageCode,
  options?: { rate?: number; onFinish?: () => void },
): Promise<void> {
  const cleaned = text.trim();
  if (!cleaned) {
    options?.onFinish?.();
    return;
  }

  await stopAllAudioPlayback();
  const mySeq = playbackSeq;

  const apiKey = speechEngineConfig.apiKey.trim();
  if (!apiKey) {
    reportSpeechError(language, 'Add your Gemini API key in Settings to hear voices.');
    options?.onFinish?.();
    return;
  }

  const rate = options?.rate ?? 0.94;
  const isSlow = rate <= 0.8;
  const ttsModel = speechEngineConfig.ttsModel.trim() || DEFAULT_TTS_MODEL;
  const modelFamily = isGemini38TtsModel(ttsModel) ? 'g38' : ttsModel;
  const cacheKey = simpleStringHash(
    `v5:${language}:${modelFamily}:${isSlow ? 'slow' : 'norm'}:${cleaned}`,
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

    await playAudioUri(cachedUri, {
      rate: 1.0,
      language,
      source: fromCache ? 'cache' : 'gemini',
      onFinish: options?.onFinish,
    });
  } catch (err) {
    if (mySeq !== playbackSeq) {
      options?.onFinish?.();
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
 * Legacy export alias kept for existing callers — now 100% Gemini-only (never uses device TTS).
 */
export const speakWithDeviceVoice = speakWithGeminiVoice;
