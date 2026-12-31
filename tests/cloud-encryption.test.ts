import assert from 'node:assert/strict';
import test from 'node:test';

import type { DialectProgress, PenpalConversation, SavedPhrase } from '../src/types/penpal.ts';
import { uint8ArrayToBase64 as bytesToBase64 } from '../src/utils/audioWav.ts';
import {
  CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH,
  CLOUD_ENCRYPTION_VERIFIER_SENTINEL,
  CloudEncryptionError,
  createCloudEncryptionEnvelope,
  decryptConversationDoc,
  decryptDialectProgressDoc,
  decryptPhraseDoc,
  deriveKeyFromPassphrase,
  encryptConversationDoc,
  encryptDialectProgressDoc,
  encryptPhraseDoc,
  isEncryptedCloudPayload,
  isValidCloudEncryptionEnvelope,
  pbkdf2HmacSha256Pure,
  unlockCloudEncryptionEnvelope,
  utf8ToBytes,
  verifyCloudEncryptionKey,
} from '../src/utils/cloudEncryption.ts';

test('pbkdf2HmacSha256Pure matches native WebCrypto PBKDF2-HMAC-SHA256 bit-for-bit', async () => {
  const cases = [
    { password: 'password', salt: 'salt', iterations: 1 },
    { password: 'password', salt: 'salt', iterations: 2 },
    { password: 'password', salt: 'salt', iterations: 4096 },
    {
      password: 'my-secret-日本語-passphrase-✨',
      salt: '0123456789abcdef',
      iterations: 1500,
    },
    {
      password: 'a'.repeat(80), // > 64-byte SHA-256 block size exercises key hashing path
      salt: 'long-salt-value-spanning-multiple-words-for-hmac-test',
      iterations: 500,
    },
  ];

  for (const tc of cases) {
    const saltBytes = utf8ToBytes(tc.salt);
    const nativeDerived = await deriveKeyFromPassphrase(tc.password, saltBytes, tc.iterations);
    const pureDerived = pbkdf2HmacSha256Pure(
      utf8ToBytes(tc.password),
      saltBytes,
      tc.iterations,
      32,
    );
    assert.equal(
      bytesToBase64(pureDerived),
      bytesToBase64(nativeDerived),
      `Pure-TS PBKDF2 mismatch for password="${tc.password}" iterations=${tc.iterations}`,
    );
  }
});

test('createCloudEncryptionEnvelope + unlockCloudEncryptionEnvelope enforce known-sentinel verification and reject wrong passphrases', async () => {
  const uid = 'uid-test-user-123';

  await assert.rejects(
    () => createCloudEncryptionEnvelope(uid, 'short', { iterations: 2_000 }),
    (err: unknown) =>
      err instanceof CloudEncryptionError &&
      err.code === 'invalid_passphrase' &&
      CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH === 6,
  );

  const created = await createCloudEncryptionEnvelope(uid, 'my-cozy-passphrase', {
    iterations: 2_000,
  });
  assert.equal(isValidCloudEncryptionEnvelope(created.envelope), true);
  assert.equal(
    JSON.stringify(created.envelope).includes(CLOUD_ENCRYPTION_VERIFIER_SENTINEL),
    false,
    'Verifier sentinel must never be stored in plaintext',
  );
  assert.equal(
    JSON.stringify(created.envelope).includes('my-cozy-passphrase'),
    false,
    'Passphrase must never be stored in envelope',
  );

  // Correct passphrase recovers exact same DEK
  const unlocked = await unlockCloudEncryptionEnvelope(
    uid,
    'my-cozy-passphrase',
    created.envelope,
  );
  assert.equal(unlocked, created.keyBase64);
  assert.equal(await verifyCloudEncryptionKey(uid, unlocked, created.envelope), true);

  // Wrong passphrase fails cleanly with wrong_passphrase (never gibberish)
  await assert.rejects(
    () => unlockCloudEncryptionEnvelope(uid, 'wrong-passphrase', created.envelope),
    (err: unknown) => err instanceof CloudEncryptionError && err.code === 'wrong_passphrase',
  );

  // Wrong UID fails AAD verification
  await assert.rejects(
    () => unlockCloudEncryptionEnvelope('other-uid', 'my-cozy-passphrase', created.envelope),
    (err: unknown) => err instanceof CloudEncryptionError && err.code === 'wrong_passphrase',
  );

  // Tampered verifier fails cleanly even with the right passphrase
  const tamperedEnvelope = {
    ...created.envelope,
    verifier: created.envelope.wrappedKey,
  };
  await assert.rejects(
    () => unlockCloudEncryptionEnvelope(uid, 'my-cozy-passphrase', tamperedEnvelope),
    (err: unknown) => err instanceof CloudEncryptionError && err.code === 'wrong_passphrase',
  );
  assert.equal(await verifyCloudEncryptionKey(uid, unlocked, tamperedEnvelope), false);

  // Mismatched cached DEK fails verifyCloudEncryptionKey
  const other = await createCloudEncryptionEnvelope(uid, 'another-passphrase', {
    iterations: 2_000,
  });
  assert.equal(await verifyCloudEncryptionKey(uid, other.keyBase64, created.envelope), false);
});

test('conversations, phrases, and dialect progress encrypt cleanly with AES-256-GCM, strip plaintext, and support legacy migration', async () => {
  const uid = 'uid-e2ee-roundtrip';
  const { keyBase64 } = await createCloudEncryptionEnvelope(uid, 'super-secret-sync-key', {
    iterations: 2_000,
  });
  const { keyBase64: wrongKey } = await createCloudEncryptionEnvelope(uid, 'different-key-123', {
    iterations: 2_000,
  });

  const conversation: PenpalConversation = {
    id: 'conv_secret_1',
    language: 'ja-OSA',
    penpalId: 'daiki',
    title: 'Private takoyaki chat in Tenma',
    createdAt: '2026-12-30T10:00:00.000Z',
    updatedAt: '2026-12-30T10:05:00.000Z',
    messages: [
      {
        id: 'm1',
        role: 'user',
        text: 'Super private personal diary detail 98765',
        segments: [{ text: 'Super private personal diary detail 98765' }],
        audioUri: 'file:///local/only.m4a',
        createdAt: '2026-12-30T10:01:00.000Z',
      },
      {
        id: 'm2',
        role: 'penpal',
        text: 'ほんまに？めっちゃええやん！',
        segments: [{ text: 'ほんまに？めっちゃええやん！' }],
        meaning: 'Really? That is awesome!',
        createdAt: '2026-12-30T10:05:00.000Z',
      },
    ],
  };

  const encConv1 = await encryptConversationDoc(uid, conversation, keyBase64);
  const encConv2 = await encryptConversationDoc(uid, conversation, keyBase64);

  assert.equal(isEncryptedCloudPayload(encConv1), true);
  assert.notEqual(encConv1.ciphertext, encConv2.ciphertext, 'Each write must use a fresh random IV');
  const serializedConv = JSON.stringify(encConv1);
  assert.equal(serializedConv.includes('98765'), false, 'Plaintext message must not leak');
  assert.equal(serializedConv.includes('takoyaki'), false, 'Plaintext title must not leak');
  assert.equal(serializedConv.includes('ほんまに'), false, 'Plaintext penpal reply must not leak');
  assert.deepEqual(Object.keys(encConv1).sort(), [
    'ciphertext',
    'encVersion',
    'id',
    'language',
    'updatedAt',
  ]);

  const decConv = await decryptConversationDoc(
    uid,
    encConv1 as unknown as Record<string, unknown>,
    keyBase64,
  );
  assert.equal(decConv.title, conversation.title);
  assert.equal(decConv.messages.length, 2);
  assert.equal(decConv.messages[0].text, 'Super private personal diary detail 98765');
  assert.equal(decConv.messages[0].audioUri, undefined, 'Local file:// audioUri must stay stripped');
  assert.equal(decConv.messages[1].text, 'ほんまに？めっちゃええやん！');

  // Wrong key or tampered AAD/id fails decryption cleanly
  await assert.rejects(
    () =>
      decryptConversationDoc(uid, encConv1 as unknown as Record<string, unknown>, wrongKey),
    (err: unknown) => err instanceof CloudEncryptionError && err.code === 'decrypt_failed',
  );
  await assert.rejects(
    () =>
      decryptConversationDoc(
        uid,
        { ...encConv1, id: 'conv_swapped_id' } as unknown as Record<string, unknown>,
        keyBase64,
      ),
    (err: unknown) => err instanceof CloudEncryptionError && err.code === 'decrypt_failed',
  );

  // Legacy plaintext conversation passes through transparently for seamless upgrade
  const legacyDec = await decryptConversationDoc(
    uid,
    conversation as unknown as Record<string, unknown>,
    keyBase64,
  );
  assert.equal(legacyDec.title, conversation.title);

  // SavedPhrase encryption roundtrip
  const phrase: SavedPhrase = {
    id: 'phrase_1',
    language: 'en-VAL',
    text: 'I’m literally obsessed!',
    segments: [{ text: 'I’m literally obsessed!' }],
    meaning: 'I really love that!',
    note: 'Personal favorite expression',
    source: 'penpal',
    familiarity: 'warming_up',
    createdAt: '2026-12-30T10:00:00.000Z',
  };
  const encPhrase = await encryptPhraseDoc(uid, phrase, keyBase64);
  assert.equal(isEncryptedCloudPayload(encPhrase), true);
  assert.equal(JSON.stringify(encPhrase).includes('obsessed'), false);
  const decPhrase = await decryptPhraseDoc(
    uid,
    encPhrase as unknown as Record<string, unknown>,
    keyBase64,
  );
  assert.equal(decPhrase.text, phrase.text);
  assert.equal(decPhrase.note, phrase.note);

  // DialectProgress encryption roundtrip (protects penpalFacts & learner memories)
  const progress: DialectProgress = {
    language: 'ja-OSA',
    level: 'growing',
    conversationCount: 2,
    phraseCount: 3,
    naturalPhraseCount: 1,
    weakSoundHints: ['Kansai pitch accent'],
    recentBridgedWords: ['takoyaki'],
    penpalFacts: [
      {
        id: 'fact_1',
        text: 'Secret personal hobby learned in chat',
        learnedAt: '2026-12-30T10:00:00.000Z',
        lastMentionedAt: '2026-12-30T10:00:00.000Z',
        mentions: 1,
      },
    ],
    updatedAt: '2026-12-30T10:05:00.000Z',
  };
  const encProgress = await encryptDialectProgressDoc(uid, progress, keyBase64);
  assert.equal(isEncryptedCloudPayload(encProgress), true);
  assert.equal(JSON.stringify(encProgress).includes('Secret personal hobby'), false);
  const decProgress = await decryptDialectProgressDoc(
    uid,
    'ja-OSA',
    encProgress as unknown as Record<string, unknown>,
    keyBase64,
  );
  assert.equal(decProgress.penpalFacts?.[0]?.text, 'Secret personal hobby learned in chat');
  assert.equal(decProgress.level, 'growing');
});
