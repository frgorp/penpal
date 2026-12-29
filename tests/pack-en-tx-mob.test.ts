import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import { createSampleConversations, DEFAULT_SETTINGS, PENPALS } from '../src/constants/penpals.ts';
import {
  buildClarificationHints,
  CURATED_ECHO_ITEMS,
  EVERYDAY_MOMENTS,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
  OFFLINE_REPLY_SPARKS,
  VOCAB_FLASHCARDS,
} from '../src/constants/practiceData.ts';
import { EN_MOB_PACK } from '../src/languages/packs/en-MOB.ts';
import { EN_STR_PACK } from '../src/languages/packs/en-STR.ts';
import { EN_TX_PACK } from '../src/languages/packs/en-TX.ts';
import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getVisibleLanguages,
  isSupportedLanguageCode,
  LANGUAGE_PACKS,
  supportsRubyReadings,
} from '../src/languages/registry.ts';
import {
  buildCameraTranslationPrompt,
  GEMINI_CAMERA_TRANSLATION_SCHEMA,
} from '../src/services/cameraTranslation.ts';
import {
  buildPenpalSystemInstruction,
  parseGeminiTurnResponse,
} from '../src/services/penpalPrompt.ts';
import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  estimateLevelOffline,
} from '../src/services/practicePrompt.ts';

test('EN_TX_PACK (Wyatt · Austin, TX) registers cleanly with full Texan content & pure-TS hygiene', () => {
  assert.equal(isSupportedLanguageCode('en-TX'), true);
  assert.equal(LANGUAGE_PACKS['en-TX'], EN_TX_PACK);
  assert.equal(getLanguagePack('en-TX'), EN_TX_PACK);
  assert.ok(CORE_LANGUAGES.includes('en-TX'));
  assert.ok(ALL_LANGUAGES.includes('en-TX'));
  assert.ok(getVisibleLanguages(false).includes('en-TX'));
  assert.equal(DEFAULT_SETTINGS.levels['en-TX'], 'seedling');
  assert.equal(supportsRubyReadings('en-TX'), false);

  const wyatt = PENPALS['en-TX'];
  assert.equal(wyatt.id, 'wyatt');
  assert.equal(wyatt.name, 'Wyatt');
  assert.equal(wyatt.languageLabel, 'Texan English');
  assert.equal(wyatt.city, 'Austin, TX');
  assert.equal(wyatt.gender, 'male');
  assert.equal(getPenpalAccent('en-TX', false), '#B54F2D');
  assert.equal(getPenpalAccent('en-TX', true), '#F08A64');

  const source = fs.readFileSync(new URL('../src/languages/packs/en-TX.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /from ['"](?:react-native|expo-)/);

  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.language === 'en-TX');
  assert.ok(conv && conv.messages.length === 3);
  assert.ok(sample.phrases.find((p) => p.language === 'en-TX'));

  assert.equal(EVERYDAY_MOMENTS['en-TX'].length, 4);
  assert.equal(CURATED_ECHO_ITEMS['en-TX'].length, 5);
  assert.equal(OFFLINE_REPLY_SPARKS['en-TX'].length, 4);
  assert.equal(CAMERA_SAMPLE_SIGNS['en-TX'].length, 2);
  assert.equal(LEVEL_CHECK_PROMPTS['en-TX'].length, 5);
  assert.ok(VOCAB_FLASHCARDS['en-TX'].length >= 7);

  assert.equal(buildClarificationHints('en-TX').length, 3);
  assert.match(buildPenpalSystemInstruction('en-TX', 'growing'), /Wyatt/);
  assert.match(
    buildEchoCoachPrompt('en-TX', CURATED_ECHO_ITEMS['en-TX'][0].text, 'Howdy', 'echo'),
    /Texan English/,
  );
  assert.match(buildCameraTranslationPrompt('en-TX', 'capture', 'en'), /en-TX/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-TX'));
  assert.match(buildLevelCheckPrompt('en-TX', LEVEL_CHECK_PROMPTS['en-TX'], 'en'), /Wyatt/);
  assert.ok(
    estimateLevelOffline('en-TX', [
      {
        promptId: 'level_en_tx_1',
        tier: 'seedling',
        promptText: 'Howdy!',
        spokenText: 'Howdy Wyatt, doing great!',
      },
    ]).recommendedLevel,
  );
  assert.ok(getOfflineEchoDemoCoach(CURATED_ECHO_ITEMS['en-TX'][0]).warmFeedback.length > 0);
});

test('EN_MOB_PACK (Sal · Little Italy, NY) registers cleanly as a hidden bonus pack with full Italian Mobster content & pure-TS hygiene', () => {
  assert.equal(isSupportedLanguageCode('en-MOB'), true);
  assert.equal(LANGUAGE_PACKS['en-MOB'], EN_MOB_PACK);
  assert.equal(getLanguagePack('en-MOB'), EN_MOB_PACK);
  assert.equal(CORE_LANGUAGES.includes('en-MOB'), false);
  assert.ok(BONUS_LANGUAGES.includes('en-MOB'));
  assert.ok(ALL_LANGUAGES.includes('en-MOB'));
  assert.equal(getVisibleLanguages(false).includes('en-MOB'), false);
  assert.ok(getVisibleLanguages(true).includes('en-MOB'));
  assert.equal(DEFAULT_SETTINGS.levels['en-MOB'], 'seedling');
  assert.equal(supportsRubyReadings('en-MOB'), false);

  const sal = PENPALS['en-MOB'];
  assert.equal(sal.id, 'sal');
  assert.equal(sal.name, 'Sal');
  assert.equal(sal.languageLabel, 'Italian Mobster');
  assert.equal(sal.city, 'Little Italy, NY');
  assert.equal(sal.gender, 'male');
  assert.equal(getPenpalAccent('en-MOB', false), '#5A434A');
  assert.equal(getPenpalAccent('en-MOB', true), '#D499AA');

  const source = fs.readFileSync(
    new URL('../src/languages/packs/en-MOB.ts', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(source, /from ['"](?:react-native|expo-)/);

  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.language === 'en-MOB');
  assert.ok(conv && conv.messages.length === 3);
  assert.ok(sample.phrases.find((p) => p.language === 'en-MOB'));

  assert.equal(EVERYDAY_MOMENTS['en-MOB'].length, 4);
  assert.equal(CURATED_ECHO_ITEMS['en-MOB'].length, 5);
  assert.equal(OFFLINE_REPLY_SPARKS['en-MOB'].length, 4);
  assert.equal(CAMERA_SAMPLE_SIGNS['en-MOB'].length, 2);
  assert.equal(LEVEL_CHECK_PROMPTS['en-MOB'].length, 5);
  assert.ok(VOCAB_FLASHCARDS['en-MOB'].length >= 7);

  assert.equal(buildClarificationHints('en-MOB').length, 3);
  assert.match(buildPenpalSystemInstruction('en-MOB', 'growing'), /Sal/);
  assert.match(
    buildEchoCoachPrompt('en-MOB', CURATED_ECHO_ITEMS['en-MOB'][0].text, 'Fuhgeddaboudit', 'echo'),
    /Italian Mobster/,
  );
  assert.match(buildCameraTranslationPrompt('en-MOB', 'capture', 'en'), /en-MOB/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-MOB'));
  assert.match(buildLevelCheckPrompt('en-MOB', LEVEL_CHECK_PROMPTS['en-MOB'], 'en'), /Sal/);
  assert.ok(
    estimateLevelOffline('en-MOB', [
      {
        promptId: 'level_en_mob_1',
        tier: 'seedling',
        promptText: 'Ey!',
        spokenText: 'Ey Sal, fuhgeddaboudit!',
      },
    ]).recommendedLevel,
  );
  assert.ok(
    getOfflineEchoDemoCoach(CURATED_ECHO_ITEMS['en-MOB'][0]).warmFeedback.length > 0,
  );

  const parsed = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Ey Sal, do me a solid!',
      heardSegments: [{ text: 'Ey' }, { text: ' ' }, { text: 'Sal' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Fuhgeddaboudit! Consider it done.',
      penpalReplySegments: [{ text: 'Fuhgeddaboudit!' }],
      penpalReplyMeaning: 'No problem at all! Consider it done.',
      keyPhrases: [],
    }),
    'en-MOB',
  );
  assert.equal(parsed.heardText, 'Ey Sal, do me a solid!');
});

test('EN_STR_PACK (Trey · Southside LA) registers cleanly as a hidden bonus pack with full Southside English content & pure-TS hygiene', () => {
  assert.equal(isSupportedLanguageCode('en-STR'), true);
  assert.equal(LANGUAGE_PACKS['en-STR'], EN_STR_PACK);
  assert.equal(getLanguagePack('en-STR'), EN_STR_PACK);
  assert.equal(CORE_LANGUAGES.includes('en-STR'), false);
  assert.ok(BONUS_LANGUAGES.includes('en-STR'));
  assert.ok(ALL_LANGUAGES.includes('en-STR'));
  assert.equal(getVisibleLanguages(false).includes('en-STR'), false);
  assert.ok(getVisibleLanguages(true).includes('en-STR'));
  assert.equal(DEFAULT_SETTINGS.levels['en-STR'], 'seedling');
  assert.equal(supportsRubyReadings('en-STR'), false);

  const trey = PENPALS['en-STR'];
  assert.equal(trey.id, 'trey');
  assert.equal(trey.name, 'Trey');
  assert.equal(trey.languageLabel, 'Southside English');
  assert.equal(trey.city, 'Southside LA');
  assert.equal(trey.gender, 'male');
  assert.equal(getPenpalAccent('en-STR', false), '#3F5E5A');
  assert.equal(getPenpalAccent('en-STR', true), '#7EC4BA');

  const source = fs.readFileSync(
    new URL('../src/languages/packs/en-STR.ts', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(source, /from ['"](?:react-native|expo-)/);

  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.language === 'en-STR');
  assert.ok(conv && conv.messages.length === 3);
  assert.ok(sample.phrases.find((p) => p.language === 'en-STR'));

  assert.equal(EVERYDAY_MOMENTS['en-STR'].length, 4);
  assert.equal(CURATED_ECHO_ITEMS['en-STR'].length, 5);
  assert.equal(OFFLINE_REPLY_SPARKS['en-STR'].length, 4);
  assert.equal(CAMERA_SAMPLE_SIGNS['en-STR'].length, 2);
  assert.equal(LEVEL_CHECK_PROMPTS['en-STR'].length, 5);
  assert.ok(VOCAB_FLASHCARDS['en-STR'].length >= 7);

  assert.equal(buildClarificationHints('en-STR').length, 3);
  assert.match(buildPenpalSystemInstruction('en-STR', 'growing'), /Trey/);
  assert.match(
    buildEchoCoachPrompt('en-STR', CURATED_ECHO_ITEMS['en-STR'][0].text, 'Yo what is good', 'echo'),
    /Southside English/,
  );
  assert.match(buildCameraTranslationPrompt('en-STR', 'capture', 'en'), /en-STR/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-STR'));
  assert.match(buildLevelCheckPrompt('en-STR', LEVEL_CHECK_PROMPTS['en-STR'], 'en'), /Trey/);
  assert.ok(
    estimateLevelOffline('en-STR', [
      {
        promptId: 'level_en_str_1',
        tier: 'seedling',
        promptText: 'Yo!',
        spokenText: 'Bet Trey, finna slide through!',
      },
    ]).recommendedLevel,
  );
  assert.ok(
    getOfflineEchoDemoCoach(CURATED_ECHO_ITEMS['en-STR'][0]).warmFeedback.length > 0,
  );
});
