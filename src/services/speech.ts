import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { PENPALS } from '@/constants/penpals';
import type { LanguageCode } from '@/types/penpal';
import {
  pickBestDeviceVoice,
  type DeviceVoiceCandidate,
} from '@/utils/voiceSelection';

let activePlayer: AudioPlayer | null = null;
let activeWebAudio: HTMLAudioElement | null = null;
let cachedDeviceVoices: DeviceVoiceCandidate[] | null = null;

async function loadAvailableDeviceVoices(): Promise<DeviceVoiceCandidate[]> {
  if (cachedDeviceVoices && cachedDeviceVoices.length > 0) {
    return cachedDeviceVoices;
  }
  try {
    const rawVoices = await Speech.getAvailableVoicesAsync();
    if (Array.isArray(rawVoices) && rawVoices.length > 0) {
      cachedDeviceVoices = rawVoices.map((v) => ({
        identifier: v.identifier,
        name: v.name,
        language: v.language,
      }));
      return cachedDeviceVoices;
    }
  } catch {
    // Ignore when voice listing is unsupported on the current runtime.
  }
  return [];
}

export async function stopAllAudioPlayback(): Promise<void> {
  try {
    await Speech.stop();
  } catch {
    // Ignore speech stop errors on platforms where speech is idle.
  }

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
  options?: { rate?: number; onFinish?: () => void },
): Promise<void> {
  await stopAllAudioPlayback();
  const rate = options?.rate ?? 1.0;

  if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
    const audio = new Audio(uri);
    audio.playbackRate = rate;
    activeWebAudio = audio;
    audio.onended = () => {
      if (activeWebAudio === audio) {
        activeWebAudio = null;
      }
      options?.onFinish?.();
    };
    audio.onerror = () => {
      if (activeWebAudio === audio) {
        activeWebAudio = null;
      }
      options?.onFinish?.();
    };
    await audio.play();
    return;
  }

  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
  });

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
      options?.onFinish?.();
    }
  });

  player.play();
}

/**
 * Instant tap-to-hear pronunciation for words, phrases, recasts, or fallback penpal speech.
 */
export async function speakWithDeviceVoice(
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

  if (Platform.OS !== 'web') {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
  }

  const penpal = PENPALS[language];
  const locale = penpal.speechLocale;
  const availableVoices = await loadAvailableDeviceVoices();
  const picked = pickBestDeviceVoice(availableVoices, locale, penpal.gender);

  Speech.speak(cleaned, {
    language: locale,
    ...(picked.voiceIdentifier ? { voice: picked.voiceIdentifier } : {}),
    pitch: picked.fallbackPitch,
    rate: options?.rate ?? 0.94,
    onDone: options?.onFinish,
    onStopped: options?.onFinish,
    onError: options?.onFinish,
  });
}
