import type {
  DialectProgress,
  LanguageCode,
  PenpalConversation,
  SavedPhrase,
} from '@/types/penpal';
import {
  base64ToUint8Array as base64ToBytes,
  uint8ArrayToBase64 as bytesToBase64,
} from '@/utils/audioWav';
import {
  sanitizeConversationForCloud,
  sanitizePhraseForCloud,
  stripUndefinedDeep,
} from '@/utils/syncMerge';

export const CLOUD_ENCRYPTION_VERSION = 1 as const;
export const CLOUD_ENCRYPTION_KDF = 'PBKDF2-HMAC-SHA256' as const;
/**
 * 25,000 PBKDF2-HMAC-SHA256 iterations balances strong brute-force resistance with snappy
 * ~150-300ms unlock latency even when running the pure-TS fallback on Hermes (Android/iOS).
 */
export const CLOUD_ENCRYPTION_DEFAULT_ITERATIONS = 25_000;
export const CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH = 6;
/** Known sentinel encrypted under the master DEK to guarantee zero-gibberish passphrase checks. */
export const CLOUD_ENCRYPTION_VERIFIER_SENTINEL = 'penpal-e2ee-v1-ok';

const AES_KEY_BYTE_LENGTH = 32; // 256-bit
const SALT_BYTE_LENGTH = 16; // 128-bit
const IV_BYTE_LENGTH = 12; // 96-bit GCM nonce
const TAG_BYTE_LENGTH = 16; // 128-bit GCM auth tag

export type CloudEncryptionErrorCode =
  | 'invalid_passphrase'
  | 'wrong_passphrase'
  | 'invalid_envelope'
  | 'decrypt_failed'
  | 'crypto_unavailable';

export class CloudEncryptionError extends Error {
  readonly code: CloudEncryptionErrorCode;

  constructor(code: CloudEncryptionErrorCode, message: string) {
    super(message);
    this.name = 'CloudEncryptionError';
    this.code = code;
  }
}

/**
 * Stored at `users/{uid}/meta/encryption` in Firestore.
 * Holds ONLY the PBKDF2 salt, the passphrase-wrapped random 256-bit master DEK,
 * and an AES-256-GCM encrypted known sentinel string so wrong passphrases fail cleanly
 * instead of ever decrypting to gibberish.
 */
export interface CloudEncryptionEnvelope {
  version: 1;
  kdf: 'PBKDF2-HMAC-SHA256';
  iterations: number;
  salt: string;
  wrappedKey: string;
  verifier: string;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedCloudPayload {
  encVersion: 1;
  /** Combined AES-256-GCM bytes (`iv[12] || ciphertext || tag[16]`), base64-encoded. */
  ciphertext: string;
}

export interface EncryptedConversationDoc extends EncryptedCloudPayload {
  id: string;
  language: LanguageCode;
  updatedAt: string;
}

export interface EncryptedPhraseDoc extends EncryptedCloudPayload {
  id: string;
  language: LanguageCode;
  updatedAt: string;
}

export interface EncryptedDialectProgressDoc extends EncryptedCloudPayload {
  language: LanguageCode;
  updatedAt: string;
}

export interface CreatedEncryptionEnvelope {
  envelope: CloudEncryptionEnvelope;
  keyBase64: string;
}

// ============================================================================
// Pure-TS UTF-8 helpers (identical across Hermes, Web, and Node without Buffer)
// ============================================================================

export function utf8ToBytes(text: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(out);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const cp =
        (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) -
        0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

// ============================================================================
// Pure-TS FIPS 180-4 SHA-256, RFC 2104 HMAC-SHA256 & RFC 2898 PBKDF2-HMAC-SHA256
// Used automatically on Hermes (iOS/Android) where `crypto.subtle` is absent;
// bit-for-bit identical to WebCrypto `crypto.subtle.deriveBits('PBKDF2')`.
// ============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

function sha256Compress(state: Uint32Array, block: Uint8Array, offset: number, w: Uint32Array): void {
  for (let i = 0; i < 16; i += 1) {
    const j = offset + i * 4;
    w[i] = ((block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3]) >>> 0;
  }
  for (let i = 16; i < 64; i += 1) {
    const s0 =
      (((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3)) >>>
      0;
    const s1 =
      (((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10)) >>>
      0;
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }

  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 64; i += 1) {
    const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
    const ch = ((e & f) ^ (~e & g)) >>> 0;
    const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
    const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
    const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
    const temp2 = (S0 + maj) >>> 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }

  state[0] = (state[0] + a) >>> 0;
  state[1] = (state[1] + b) >>> 0;
  state[2] = (state[2] + c) >>> 0;
  state[3] = (state[3] + d) >>> 0;
  state[4] = (state[4] + e) >>> 0;
  state[5] = (state[5] + f) >>> 0;
  state[6] = (state[6] + g) >>> 0;
  state[7] = (state[7] + h) >>> 0;
}

export function sha256Pure(data: Uint8Array): Uint8Array {
  const state = new Uint32Array(SHA256_INIT);
  const w = new Uint32Array(64);
  const len = data.length;
  const fullLen = len - (len % 64);

  for (let offset = 0; offset < fullLen; offset += 64) {
    sha256Compress(state, data, offset, w);
  }

  const rem = len - fullLen;
  const padLen = rem < 56 ? 64 : 128;
  const pad = new Uint8Array(padLen);
  pad.set(data.subarray(fullLen), 0);
  pad[rem] = 0x80;

  const bitLenHi = Math.floor(len / 0x20000000);
  const bitLenLo = (len << 3) >>> 0;
  pad[padLen - 8] = (bitLenHi >>> 24) & 0xff;
  pad[padLen - 7] = (bitLenHi >>> 16) & 0xff;
  pad[padLen - 6] = (bitLenHi >>> 8) & 0xff;
  pad[padLen - 5] = bitLenHi & 0xff;
  pad[padLen - 4] = (bitLenLo >>> 24) & 0xff;
  pad[padLen - 3] = (bitLenLo >>> 16) & 0xff;
  pad[padLen - 2] = (bitLenLo >>> 8) & 0xff;
  pad[padLen - 1] = bitLenLo & 0xff;

  for (let offset = 0; offset < padLen; offset += 64) {
    sha256Compress(state, pad, offset, w);
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i += 1) {
    out[i * 4] = (state[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    out[i * 4 + 3] = state[i] & 0xff;
  }
  return out;
}

/**
 * Optimized pure-TS PBKDF2-HMAC-SHA256 (RFC 2898) that precomputes the inner/outer SHA-256
 * key states once, making 25,000 iterations fast even in Hermes JS while matching WebCrypto
 * `crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', ... })` bit-for-bit.
 */
export function pbkdf2HmacSha256Pure(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  keyLenBytes: number = AES_KEY_BYTE_LENGTH,
): Uint8Array {
  const keyBlock = new Uint8Array(64);
  if (password.length > 64) {
    keyBlock.set(sha256Pure(password), 0);
  } else {
    keyBlock.set(password, 0);
  }

  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i += 1) {
    ipad[i] = keyBlock[i] ^ 0x36;
    opad[i] = keyBlock[i] ^ 0x5c;
  }

  const w = new Uint32Array(64);
  const innerInit = new Uint32Array(SHA256_INIT);
  sha256Compress(innerInit, ipad, 0, w);
  const outerInit = new Uint32Array(SHA256_INIT);
  sha256Compress(outerInit, opad, 0, w);

  const state = new Uint32Array(8);
  const innerBlock = new Uint8Array(64);
  // Pre-filled trailing padding for 64 + 32 = 96 bytes (768 bits = 0x300)
  const outerBlock = new Uint8Array(64);
  outerBlock[32] = 0x80;
  outerBlock[62] = 0x03;
  outerBlock[63] = 0x00;

  const hmac32 = (msg32: Uint8Array, dst: Uint8Array) => {
    state.set(innerInit);
    innerBlock.fill(0);
    innerBlock.set(msg32, 0);
    innerBlock[32] = 0x80;
    innerBlock[62] = 0x03;
    innerBlock[63] = 0x00;
    sha256Compress(state, innerBlock, 0, w);

    for (let i = 0; i < 8; i += 1) {
      outerBlock[i * 4] = (state[i] >>> 24) & 0xff;
      outerBlock[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      outerBlock[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      outerBlock[i * 4 + 3] = state[i] & 0xff;
    }

    state.set(outerInit);
    sha256Compress(state, outerBlock, 0, w);
    for (let i = 0; i < 8; i += 1) {
      dst[i * 4] = (state[i] >>> 24) & 0xff;
      dst[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      dst[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      dst[i * 4 + 3] = state[i] & 0xff;
    }
  };

  const hmacArbitrary = (msg: Uint8Array, dst: Uint8Array) => {
    state.set(innerInit);
    const totalInnerLen = 64 + msg.length;
    const fullLen = msg.length - (msg.length % 64);
    for (let offset = 0; offset < fullLen; offset += 64) {
      sha256Compress(state, msg, offset, w);
    }
    const rem = msg.length - fullLen;
    const padLen = rem < 56 ? 64 : 128;
    const pad = new Uint8Array(padLen);
    pad.set(msg.subarray(fullLen), 0);
    pad[rem] = 0x80;
    const bitLenHi = Math.floor(totalInnerLen / 0x20000000);
    const bitLenLo = (totalInnerLen << 3) >>> 0;
    pad[padLen - 8] = (bitLenHi >>> 24) & 0xff;
    pad[padLen - 7] = (bitLenHi >>> 16) & 0xff;
    pad[padLen - 6] = (bitLenHi >>> 8) & 0xff;
    pad[padLen - 5] = bitLenHi & 0xff;
    pad[padLen - 4] = (bitLenLo >>> 24) & 0xff;
    pad[padLen - 3] = (bitLenLo >>> 16) & 0xff;
    pad[padLen - 2] = (bitLenLo >>> 8) & 0xff;
    pad[padLen - 1] = bitLenLo & 0xff;
    for (let offset = 0; offset < padLen; offset += 64) {
      sha256Compress(state, pad, offset, w);
    }

    for (let i = 0; i < 8; i += 1) {
      outerBlock[i * 4] = (state[i] >>> 24) & 0xff;
      outerBlock[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      outerBlock[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      outerBlock[i * 4 + 3] = state[i] & 0xff;
    }

    state.set(outerInit);
    sha256Compress(state, outerBlock, 0, w);
    for (let i = 0; i < 8; i += 1) {
      dst[i * 4] = (state[i] >>> 24) & 0xff;
      dst[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      dst[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      dst[i * 4 + 3] = state[i] & 0xff;
    }
  };

  const blockCount = Math.ceil(keyLenBytes / 32);
  const derived = new Uint8Array(blockCount * 32);
  const saltPlusIndex = new Uint8Array(salt.length + 4);
  saltPlusIndex.set(salt, 0);
  const u = new Uint8Array(32);
  const t = new Uint8Array(32);

  for (let blockIndex = 1; blockIndex <= blockCount; blockIndex += 1) {
    saltPlusIndex[salt.length] = (blockIndex >>> 24) & 0xff;
    saltPlusIndex[salt.length + 1] = (blockIndex >>> 16) & 0xff;
    saltPlusIndex[salt.length + 2] = (blockIndex >>> 8) & 0xff;
    saltPlusIndex[salt.length + 3] = blockIndex & 0xff;

    hmacArbitrary(saltPlusIndex, u);
    t.set(u);
    for (let iter = 1; iter < iterations; iter += 1) {
      hmac32(u, u);
      for (let j = 0; j < 32; j += 1) {
        t[j] ^= u[j];
      }
    }
    derived.set(t, (blockIndex - 1) * 32);
  }

  return derived.subarray(0, keyLenBytes);
}

// ============================================================================
// Cross-platform Crypto Backend (WebCrypto on Web/Node + expo-crypto on Native)
// ============================================================================

type ExpoCryptoModule = typeof import('expo-crypto');

let expoCryptoPromise: Promise<ExpoCryptoModule | null> | null = null;

async function getExpoCrypto(): Promise<ExpoCryptoModule | null> {
  if (!expoCryptoPromise) {
    expoCryptoPromise = import('expo-crypto').catch(() => null);
  }
  return expoCryptoPromise;
}

function getSubtleCrypto(): SubtleCrypto | null {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  return null;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function generateRandomBytes(length: number): Promise<Uint8Array> {
  if (typeof globalThis !== 'undefined' && typeof globalThis.crypto?.getRandomValues === 'function') {
    const out = new Uint8Array(length);
    globalThis.crypto.getRandomValues(out);
    return out;
  }
  const expoCrypto = await getExpoCrypto();
  if (expoCrypto?.getRandomBytesAsync) {
    return expoCrypto.getRandomBytesAsync(length);
  }
  throw new CloudEncryptionError(
    'crypto_unavailable',
    'Secure random number generator is unavailable on this device.',
  );
}

export async function deriveKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations: number = CLOUD_ENCRYPTION_DEFAULT_ITERATIONS,
): Promise<Uint8Array> {
  const passwordBytes = utf8ToBytes(passphrase);
  const subtle = getSubtleCrypto();
  if (subtle) {
    const baseKey = await subtle.importKey(
      'raw',
      toArrayBuffer(passwordBytes),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: toArrayBuffer(salt),
        iterations,
      },
      baseKey,
      AES_KEY_BYTE_LENGTH * 8,
    );
    return new Uint8Array(bits);
  }

  return pbkdf2HmacSha256Pure(passwordBytes, salt, iterations, AES_KEY_BYTE_LENGTH);
}

/**
 * Encrypts `plaintext` with AES-256-GCM (random 12-byte IV + 16-byte auth tag + optional AAD)
 * returning standard combined base64 (`iv[12] || ciphertext || tag[16]`).
 */
export async function aesGcmEncryptToBase64(
  plaintext: Uint8Array,
  keyBytes: Uint8Array,
  aadText?: string,
): Promise<string> {
  if (keyBytes.byteLength !== AES_KEY_BYTE_LENGTH) {
    throw new CloudEncryptionError('decrypt_failed', 'Invalid AES-256 key length.');
  }

  const aadBytes = aadText ? utf8ToBytes(aadText) : undefined;
  const subtle = getSubtleCrypto();
  if (subtle) {
    const iv = await generateRandomBytes(IV_BYTE_LENGTH);
    const cryptoKey = await subtle.importKey(
      'raw',
      toArrayBuffer(keyBytes),
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );
    const encryptedBuf = await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        tagLength: TAG_BYTE_LENGTH * 8,
        ...(aadBytes ? { additionalData: toArrayBuffer(aadBytes) } : {}),
      },
      cryptoKey,
      toArrayBuffer(plaintext),
    );
    const cipherWithTag = new Uint8Array(encryptedBuf);
    const combined = new Uint8Array(IV_BYTE_LENGTH + cipherWithTag.byteLength);
    combined.set(iv, 0);
    combined.set(cipherWithTag, IV_BYTE_LENGTH);
    return bytesToBase64(combined);
  }

  const expoCrypto = await getExpoCrypto();
  if (expoCrypto?.AESEncryptionKey && expoCrypto?.aesEncryptAsync) {
    const key = await expoCrypto.AESEncryptionKey.import(keyBytes);
    const sealed = await expoCrypto.aesEncryptAsync(plaintext, key, {
      nonce: { length: IV_BYTE_LENGTH },
      tagLength: TAG_BYTE_LENGTH,
      ...(aadBytes ? { additionalData: aadBytes } : {}),
    });
    const combined = await sealed.combined('base64');
    return typeof combined === 'string' ? combined : bytesToBase64(combined);
  }

  throw new CloudEncryptionError(
    'crypto_unavailable',
    'AES-256-GCM encryption is unavailable on this platform.',
  );
}

/**
 * Decrypts combined base64 (`iv[12] || ciphertext || tag[16]`) with AES-256-GCM and AAD.
 * Throws `CloudEncryptionError('decrypt_failed')` on wrong key, wrong AAD, or tampered bytes.
 */
export async function aesGcmDecryptFromBase64(
  combinedBase64: string,
  keyBytes: Uint8Array,
  aadText?: string,
): Promise<Uint8Array> {
  if (keyBytes.byteLength !== AES_KEY_BYTE_LENGTH) {
    throw new CloudEncryptionError('decrypt_failed', 'Invalid AES-256 key length.');
  }
  const combined = base64ToBytes(combinedBase64);
  if (combined.byteLength < IV_BYTE_LENGTH + TAG_BYTE_LENGTH) {
    throw new CloudEncryptionError('decrypt_failed', 'Encrypted payload is truncated.');
  }

  const aadBytes = aadText ? utf8ToBytes(aadText) : undefined;
  const subtle = getSubtleCrypto();
  if (subtle) {
    const iv = combined.subarray(0, IV_BYTE_LENGTH);
    const cipherWithTag = combined.subarray(IV_BYTE_LENGTH);
    try {
      const cryptoKey = await subtle.importKey(
        'raw',
        toArrayBuffer(keyBytes),
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt'],
      );
      const plainBuf = await subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: toArrayBuffer(iv),
          tagLength: TAG_BYTE_LENGTH * 8,
          ...(aadBytes ? { additionalData: toArrayBuffer(aadBytes) } : {}),
        },
        cryptoKey,
        toArrayBuffer(cipherWithTag),
      );
      return new Uint8Array(plainBuf);
    } catch {
      throw new CloudEncryptionError('decrypt_failed', 'Could not decrypt encrypted cloud data.');
    }
  }

  const expoCrypto = await getExpoCrypto();
  if (expoCrypto?.AESEncryptionKey && expoCrypto?.AESSealedData && expoCrypto?.aesDecryptAsync) {
    try {
      const key = await expoCrypto.AESEncryptionKey.import(keyBytes);
      const sealed = expoCrypto.AESSealedData.fromCombined(combined, {
        ivLength: IV_BYTE_LENGTH,
        tagLength: TAG_BYTE_LENGTH,
      });
      return await expoCrypto.aesDecryptAsync(sealed, key, {
        output: 'bytes',
        ...(aadBytes ? { additionalData: aadBytes } : {}),
      });
    } catch {
      throw new CloudEncryptionError('decrypt_failed', 'Could not decrypt encrypted cloud data.');
    }
  }

  throw new CloudEncryptionError(
    'crypto_unavailable',
    'AES-256-GCM decryption is unavailable on this platform.',
  );
}

// ============================================================================
// Envelope Creation, Passphrase Unlock & Known-Sentinel Verification
// ============================================================================

export function isValidCloudEncryptionEnvelope(raw: unknown): raw is CloudEncryptionEnvelope {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.version === CLOUD_ENCRYPTION_VERSION &&
    obj.kdf === CLOUD_ENCRYPTION_KDF &&
    typeof obj.iterations === 'number' &&
    Number.isFinite(obj.iterations) &&
    obj.iterations >= 1_000 &&
    typeof obj.salt === 'string' &&
    obj.salt.length > 0 &&
    typeof obj.wrappedKey === 'string' &&
    obj.wrappedKey.length > 0 &&
    typeof obj.verifier === 'string' &&
    obj.verifier.length > 0
  );
}

export function isEncryptedCloudPayload(raw: unknown): raw is EncryptedCloudPayload {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.encVersion === CLOUD_ENCRYPTION_VERSION &&
    typeof obj.ciphertext === 'string' &&
    obj.ciphertext.length > 0
  );
}

function wrapAad(uid: string): string {
  return `penpal:wrap:v1:${uid}`;
}

function verifyAad(uid: string): string {
  return `penpal:verify:v1:${uid}`;
}

function conversationAad(uid: string, language: LanguageCode, id: string): string {
  return `penpal:conv:v1:${uid}:${language}:${id}`;
}

function phraseAad(uid: string, language: LanguageCode, id: string): string {
  return `penpal:phrase:v1:${uid}:${language}:${id}`;
}

function dialectAad(uid: string, language: LanguageCode): string {
  return `penpal:dialect:v1:${uid}:${language}`;
}

export async function createCloudEncryptionEnvelope(
  uid: string,
  passphrase: string,
  options?: { iterations?: number; nowIso?: string },
): Promise<CreatedEncryptionEnvelope> {
  if (typeof passphrase !== 'string' || passphrase.length < CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH) {
    throw new CloudEncryptionError(
      'invalid_passphrase',
      `Sync passphrase must be at least ${CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH} characters.`,
    );
  }

  const iterations = options?.iterations ?? CLOUD_ENCRYPTION_DEFAULT_ITERATIONS;
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const salt = await generateRandomBytes(SALT_BYTE_LENGTH);
  const dek = await generateRandomBytes(AES_KEY_BYTE_LENGTH);
  const kek = await deriveKeyFromPassphrase(passphrase, salt, iterations);

  const wrappedKey = await aesGcmEncryptToBase64(dek, kek, wrapAad(uid));
  const verifier = await aesGcmEncryptToBase64(
    utf8ToBytes(CLOUD_ENCRYPTION_VERIFIER_SENTINEL),
    dek,
    verifyAad(uid),
  );

  return {
    envelope: {
      version: CLOUD_ENCRYPTION_VERSION,
      kdf: CLOUD_ENCRYPTION_KDF,
      iterations,
      salt: bytesToBase64(salt),
      wrappedKey,
      verifier,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    keyBase64: bytesToBase64(dek),
  };
}

/**
 * Unwraps the user's master DEK using `passphrase` AND verifies the decrypted known sentinel
 * string (`penpal-e2ee-v1-ok`). Throws `CloudEncryptionError('wrong_passphrase')` immediately
 * if the passphrase is wrong — never returning gibberish.
 */
export async function unlockCloudEncryptionEnvelope(
  uid: string,
  passphrase: string,
  envelope: CloudEncryptionEnvelope,
): Promise<string> {
  if (!isValidCloudEncryptionEnvelope(envelope)) {
    throw new CloudEncryptionError('invalid_envelope', 'Cloud encryption metadata is invalid.');
  }
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new CloudEncryptionError('wrong_passphrase', 'Incorrect sync passphrase.');
  }

  const salt = base64ToBytes(envelope.salt);
  const kek = await deriveKeyFromPassphrase(passphrase, salt, envelope.iterations);

  let dek: Uint8Array;
  try {
    dek = await aesGcmDecryptFromBase64(envelope.wrappedKey, kek, wrapAad(uid));
  } catch {
    throw new CloudEncryptionError('wrong_passphrase', 'Incorrect sync passphrase.');
  }

  if (dek.byteLength !== AES_KEY_BYTE_LENGTH) {
    throw new CloudEncryptionError('wrong_passphrase', 'Incorrect sync passphrase.');
  }

  const verified = await verifyCloudEncryptionKeyBytes(uid, dek, envelope);
  if (!verified) {
    throw new CloudEncryptionError('wrong_passphrase', 'Incorrect sync passphrase.');
  }

  return bytesToBase64(dek);
}

async function verifyCloudEncryptionKeyBytes(
  uid: string,
  dek: Uint8Array,
  envelope: CloudEncryptionEnvelope,
): Promise<boolean> {
  if (dek.byteLength !== AES_KEY_BYTE_LENGTH) return false;
  try {
    const sentinelBytes = await aesGcmDecryptFromBase64(envelope.verifier, dek, verifyAad(uid));
    return bytesToUtf8(sentinelBytes) === CLOUD_ENCRYPTION_VERIFIER_SENTINEL;
  } catch {
    return false;
  }
}

/**
 * Verifies a locally cached master DEK against the remote Firestore envelope's encrypted
 * known sentinel before syncing. Returns `false` if the key was rotated/reset on another device.
 */
export async function verifyCloudEncryptionKey(
  uid: string,
  keyBase64: string,
  envelope: CloudEncryptionEnvelope,
): Promise<boolean> {
  if (!keyBase64 || !isValidCloudEncryptionEnvelope(envelope)) return false;
  try {
    const dek = base64ToBytes(keyBase64);
    return await verifyCloudEncryptionKeyBytes(uid, dek, envelope);
  } catch {
    return false;
  }
}

// ============================================================================
// Per-Document Encryption / Decryption (Conversations, Phrases, Dialect Progress)
// ============================================================================

async function encryptJsonPayload(
  payload: unknown,
  keyBase64: string,
  aad: string,
): Promise<string> {
  const dek = base64ToBytes(keyBase64);
  const jsonBytes = utf8ToBytes(JSON.stringify(stripUndefinedDeep(payload)));
  return aesGcmEncryptToBase64(jsonBytes, dek, aad);
}

async function decryptJsonPayload<T>(
  ciphertext: string,
  keyBase64: string,
  aad: string,
): Promise<T> {
  const dek = base64ToBytes(keyBase64);
  const plainBytes = await aesGcmDecryptFromBase64(ciphertext, dek, aad);
  try {
    return JSON.parse(bytesToUtf8(plainBytes)) as T;
  } catch {
    throw new CloudEncryptionError('decrypt_failed', 'Decrypted cloud payload is malformed.');
  }
}

export async function encryptConversationDoc(
  uid: string,
  conversation: PenpalConversation,
  keyBase64: string,
): Promise<EncryptedConversationDoc> {
  const sanitized = sanitizeConversationForCloud(conversation);
  const ciphertext = await encryptJsonPayload(
    sanitized,
    keyBase64,
    conversationAad(uid, sanitized.language, sanitized.id),
  );
  return {
    id: sanitized.id,
    language: sanitized.language,
    updatedAt: sanitized.updatedAt,
    encVersion: CLOUD_ENCRYPTION_VERSION,
    ciphertext,
  };
}

/**
 * Decrypts an encrypted Firestore conversation document, OR transparently passes through
 * a pre-E2EE legacy plaintext conversation document so existing accounts upgrade seamlessly.
 */
export async function decryptConversationDoc(
  uid: string,
  raw: Record<string, unknown>,
  keyBase64: string,
  fallbackMeta?: { id?: string; language?: LanguageCode },
): Promise<PenpalConversation> {
  if (isEncryptedCloudPayload(raw)) {
    const id = typeof raw.id === 'string' && raw.id ? raw.id : (fallbackMeta?.id ?? '');
    const language = (
      typeof raw.language === 'string' && raw.language ? raw.language : fallbackMeta?.language
    ) as LanguageCode;
    return decryptJsonPayload<PenpalConversation>(
      raw.ciphertext,
      keyBase64,
      conversationAad(uid, language, id),
    );
  }
  return raw as unknown as PenpalConversation;
}

export async function encryptPhraseDoc(
  uid: string,
  phrase: SavedPhrase,
  keyBase64: string,
): Promise<EncryptedPhraseDoc> {
  const sanitized = sanitizePhraseForCloud(phrase);
  const ciphertext = await encryptJsonPayload(
    sanitized,
    keyBase64,
    phraseAad(uid, sanitized.language, sanitized.id),
  );
  return {
    id: sanitized.id,
    language: sanitized.language,
    updatedAt: sanitized.lastPracticedAt || sanitized.createdAt,
    encVersion: CLOUD_ENCRYPTION_VERSION,
    ciphertext,
  };
}

export async function decryptPhraseDoc(
  uid: string,
  raw: Record<string, unknown>,
  keyBase64: string,
  fallbackMeta?: { id?: string; language?: LanguageCode },
): Promise<SavedPhrase> {
  if (isEncryptedCloudPayload(raw)) {
    const id = typeof raw.id === 'string' && raw.id ? raw.id : (fallbackMeta?.id ?? '');
    const language = (
      typeof raw.language === 'string' && raw.language ? raw.language : fallbackMeta?.language
    ) as LanguageCode;
    return decryptJsonPayload<SavedPhrase>(
      raw.ciphertext,
      keyBase64,
      phraseAad(uid, language, id),
    );
  }
  return raw as unknown as SavedPhrase;
}

export async function encryptDialectProgressDoc(
  uid: string,
  progress: DialectProgress,
  keyBase64: string,
): Promise<EncryptedDialectProgressDoc> {
  const sanitized = stripUndefinedDeep(progress);
  const ciphertext = await encryptJsonPayload(
    sanitized,
    keyBase64,
    dialectAad(uid, sanitized.language),
  );
  return {
    language: sanitized.language,
    updatedAt: sanitized.updatedAt,
    encVersion: CLOUD_ENCRYPTION_VERSION,
    ciphertext,
  };
}

export async function decryptDialectProgressDoc(
  uid: string,
  language: LanguageCode,
  raw: Record<string, unknown>,
  keyBase64: string,
): Promise<Partial<DialectProgress>> {
  if (isEncryptedCloudPayload(raw)) {
    return decryptJsonPayload<Partial<DialectProgress>>(
      raw.ciphertext,
      keyBase64,
      dialectAad(uid, language),
    );
  }
  return raw as Partial<DialectProgress>;
}
