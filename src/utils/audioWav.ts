const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const BASE64_LOOKUP = (() => {
  const table = new Int16Array(256).fill(-1);
  for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
    table[BASE64_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

/**
 * Pure TypeScript base64 decoder that works identically in React Native (Hermes),
 * Web browsers, and Node.js without relying on Node Buffer.
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const cleaned = base64.replace(/[\r\n\s]/g, '');
  if (cleaned.length === 0) {
    return new Uint8Array(0);
  }

  let padding = 0;
  if (cleaned.endsWith('==')) {
    padding = 2;
  } else if (cleaned.endsWith('=')) {
    padding = 1;
  }

  const outputLength = Math.floor((cleaned.length * 3) / 4) - padding;
  const output = new Uint8Array(outputLength);
  let outIndex = 0;

  for (let i = 0; i < cleaned.length; i += 4) {
    const c1 = BASE64_LOOKUP[cleaned.charCodeAt(i)] ?? 0;
    const c2 = BASE64_LOOKUP[cleaned.charCodeAt(i + 1)] ?? 0;
    const c3 = cleaned[i + 2] === '=' ? 0 : (BASE64_LOOKUP[cleaned.charCodeAt(i + 2)] ?? 0);
    const c4 = cleaned[i + 3] === '=' ? 0 : (BASE64_LOOKUP[cleaned.charCodeAt(i + 3)] ?? 0);

    const triple = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;

    if (outIndex < outputLength) {
      output[outIndex++] = (triple >> 16) & 0xff;
    }
    if (outIndex < outputLength) {
      output[outIndex++] = (triple >> 8) & 0xff;
    }
    if (outIndex < outputLength) {
      output[outIndex++] = triple & 0xff;
    }
  }

  return output;
}

/**
 * Pure TypeScript base64 encoder compatible with Hermes, Web, and Node.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) {
    return '';
  }

  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const hasB2 = i + 1 < bytes.length;
    const hasB3 = i + 2 < bytes.length;
    const b2 = hasB2 ? bytes[i + 1] : 0;
    const b3 = hasB3 ? bytes[i + 2] : 0;

    const triple = (b1 << 16) | (b2 << 8) | b3;

    chunks.push(
      BASE64_ALPHABET[(triple >> 18) & 0x3f] +
        BASE64_ALPHABET[(triple >> 12) & 0x3f] +
        (hasB2 ? BASE64_ALPHABET[(triple >> 6) & 0x3f] : '=') +
        (hasB3 ? BASE64_ALPHABET[triple & 0x3f] : '='),
    );
  }

  return chunks.join('');
}

/**
 * Extracts sample rate from Gemini TTS MIME strings such as "audio/L16;codec=pcm;rate=24000"
 * or "audio/pcm;rate=24000". Defaults to 24000 Hz.
 */
export function parseSampleRateFromMimeType(mimeType?: string): number {
  if (!mimeType) {
    return 24000;
  }
  const match = mimeType.match(/rate=(\d+)/i);
  if (!match) {
    return 24000;
  }
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000 ? parsed : 24000;
}

/**
 * Wraps raw signed 16-bit little-endian PCM bytes returned by Gemini TTS
 * in a standard 44-byte RIFF/WAVE header so Expo Audio and HTMLAudio can play it directly.
 */
export function pcm16ToWavBytes(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16,
): Uint8Array {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const headerSize = 44;

  const wav = new Uint8Array(headerSize + dataSize);
  const view = new DataView(wav.buffer);

  // "RIFF"
  wav[0] = 0x52;
  wav[1] = 0x49;
  wav[2] = 0x46;
  wav[3] = 0x46;
  view.setUint32(4, 36 + dataSize, true);

  // "WAVE"
  wav[8] = 0x57;
  wav[9] = 0x41;
  wav[10] = 0x56;
  wav[11] = 0x45;

  // "fmt "
  wav[12] = 0x66;
  wav[13] = 0x6d;
  wav[14] = 0x74;
  wav[15] = 0x20;
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // PCM audio format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // "data"
  wav[36] = 0x64;
  wav[37] = 0x61;
  wav[38] = 0x74;
  wav[39] = 0x61;
  view.setUint32(40, dataSize, true);

  wav.set(pcmBytes, headerSize);
  return wav;
}

export function inferAudioMimeTypeFromUri(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.m4a') || lower.endsWith('.mp4')) return 'audio/mp4';
  if (lower.endsWith('.webm')) return 'audio/webm';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.mp3')) return 'audio/mp3';
  if (lower.endsWith('.caf')) return 'audio/x-caf';
  if (lower.endsWith('.3gp')) return 'audio/3gpp';
  return 'audio/mp4';
}
