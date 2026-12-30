import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { inferAudioMimeTypeFromUri, uint8ArrayToBase64 } from '@/utils/audioWav';

export interface EncodedAudioPayload {
  base64: string;
  mimeType: string;
}

/**
 * Minimum base64 payload size (~768 bytes) expected for a real voice clip.
 * An instant press/release can leave a 0-byte or bare container header (~200–600 bytes)
 * with no audio frames, which causes Gemini to return empty or truncated JSON.
 */
export const MIN_SPEECH_AUDIO_BASE64_CHARS = 1024;

function getPenpalAudioDirectory(): Directory {
  const dir = new Directory(Paths.document, 'penpal-audio');
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

/**
 * Reads a recorded audio URI into base64 + MIME type for Gemini multimodal upload.
 * Works on iOS/Android via expo-file-system File and on Web via fetch + ArrayBuffer.
 */
export async function readAudioUriAsBase64(uri: string): Promise<EncodedAudioPayload> {
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    const blob = await response.blob();
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const mimeType =
      blob.type && blob.type.startsWith('audio/')
        ? blob.type.split(';')[0]
        : inferAudioMimeTypeFromUri(uri);
    return {
      base64: uint8ArrayToBase64(bytes),
      mimeType,
    };
  }

  const file = new File(uri);
  const base64 = await file.base64();
  return {
    base64,
    mimeType: inferAudioMimeTypeFromUri(uri),
  };
}

/**
 * Persists a user's voice recording so it remains playable later from the Journal.
 * On Web, converts modest recordings to inline `data:` URIs for active in-memory session playback
 * (`storage.ts` strips inline `data:` URIs before writing to Web localStorage to avoid the ~5MB cap).
 */
export async function persistUserRecording(tempUri: string, id: string): Promise<string> {
  if (Platform.OS === 'web') {
    if (tempUri.trim().toLowerCase().startsWith('data:')) {
      return tempUri;
    }
    // Convert temporary blob URL into a data URL if modest in size so it survives live session state.
    try {
      const { base64, mimeType } = await readAudioUriAsBase64(tempUri);
      if (base64.length < 1_500_000) {
        return `data:${mimeType};base64,${base64}`;
      }
    } catch {
      // Fall back to original URI if conversion fails.
    }
    return tempUri;
  }

  try {
    const audioDir = getPenpalAudioDirectory();
    const extMatch = tempUri.match(/\.[a-z0-9]+$/i);
    const ext = extMatch ? extMatch[0] : '.m4a';
    const source = new File(tempUri);
    const target = new File(audioDir, `user_${id}${ext}`);
    await source.copy(target);
    return target.uri;
  } catch {
    return tempUri;
  }
}

/**
 * Writes generated Gemini WAV bytes to local storage (native) or a data URL (web).
 */
export async function persistWavAudio(wavBytes: Uint8Array, id: string): Promise<string> {
  if (Platform.OS === 'web') {
    const base64 = uint8ArrayToBase64(wavBytes);
    return `data:audio/wav;base64,${base64}`;
  }

  const audioDir = getPenpalAudioDirectory();
  const file = new File(audioDir, `penpal_${id}.wav`);
  await file.write(wavBytes);
  return file.uri;
}

const webTtsMemoryCache = new Map<string, string>();
const MAX_WEB_TTS_CACHE_ITEMS = 60;

function getTtsCacheDirectory(): Directory {
  const dir = new Directory(Paths.cache, 'penpal-tts-cache');
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

/**
 * Checks if a synthesized Gemini TTS clip already exists in local cache.
 */
export function getCachedTtsAudioUri(cacheKey: string): string | null {
  if (Platform.OS === 'web') {
    const hit = webTtsMemoryCache.get(cacheKey);
    if (hit !== undefined) {
      // Refresh insertion order for LRU eviction.
      webTtsMemoryCache.delete(cacheKey);
      webTtsMemoryCache.set(cacheKey, hit);
      return hit;
    }
    return null;
  }

  try {
    const dir = getTtsCacheDirectory();
    const file = new File(dir, `tts_${cacheKey}.wav`);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/**
 * Saves synthesized Gemini TTS WAV bytes into cache so repeat taps replay instantly.
 */
export async function saveCachedTtsAudio(
  wavBytes: Uint8Array,
  cacheKey: string,
): Promise<string> {
  if (Platform.OS === 'web') {
    const dataUri = `data:audio/wav;base64,${uint8ArrayToBase64(wavBytes)}`;
    if (webTtsMemoryCache.size >= MAX_WEB_TTS_CACHE_ITEMS) {
      const oldestKey = webTtsMemoryCache.keys().next().value;
      if (oldestKey) webTtsMemoryCache.delete(oldestKey);
    }
    webTtsMemoryCache.set(cacheKey, dataUri);
    return dataUri;
  }

  const dir = getTtsCacheDirectory();
  const file = new File(dir, `tts_${cacheKey}.wav`);
  await file.write(wavBytes);
  return file.uri;
}
