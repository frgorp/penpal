import assert from 'node:assert/strict';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import {
  createSampleConversations,
  DEFAULT_SETTINGS,
  PENPALS,
} from '../src/constants/penpals.ts';
import {
  ACCENT_DRILL_CARDS,
  buildClarificationHints,
  CURATED_ECHO_ITEMS,
  EVERYDAY_MOMENTS,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
  OFFLINE_REPLY_SPARKS,
  VOCAB_FLASHCARDS,
} from '../src/constants/practiceData.ts';
import { UI_TRANSLATIONS, type UiLocale } from '../src/i18n/translations.ts';
import { EN_VAL_PACK } from '../src/languages/packs/en-VAL.ts';
import {
  ALL_LANGUAGES,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getUserAccentGuide,
  getVisibleLanguages,
  isSupportedLanguageCode,
  LANGUAGE_PACKS,
  supportsRubyReadings,
} from '../src/languages/registry.ts';
import {
  buildCameraTranslationPrompt,
  GEMINI_CAMERA_TRANSLATION_SCHEMA,
} from '../src/services/cameraTranslation.ts';
import { DIALECT_VOICE_SPECS, getDialectVoiceSpec } from '../src/services/geminiVoices.ts';
import {
  buildPenpalSystemInstruction,
  isIntraLingualCoaching,
  normalizeSegments,
} from '../src/services/penpalPrompt.ts';
import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  estimateLevelOffline,
} from '../src/services/practicePrompt.ts';
import { getStarterPenpalFacts } from '../src/utils/penpalMemory.ts';
import { isGeminiVoiceMatchingGender } from '../src/utils/voiceSelection.ts';

test('en-VAL (Valley Girl · Becky) pack is cleanly wired across registry, voices, i18n, memory, and practice', () => {
  assert.equal(isSupportedLanguageCode('en-VAL'), true);
  assert.equal(LANGUAGE_PACKS['en-VAL'], EN_VAL_PACK);
  assert.equal(getLanguagePack('en-VAL'), EN_VAL_PACK);
  assert.ok(CORE_LANGUAGES.includes('en-VAL'), 'en-VAL should be visible by default in CORE_LANGUAGES');
  assert.ok(ALL_LANGUAGES.includes('en-VAL'));
  assert.ok(getVisibleLanguages(false).includes('en-VAL'));
  assert.equal(DEFAULT_SETTINGS.levels['en-VAL'], 'seedling');
  assert.equal(supportsRubyReadings('en-VAL'), false);

  const becky = PENPALS['en-VAL'];
  assert.equal(becky.id, 'becky');
  assert.equal(becky.name, 'Becky');
  assert.equal(becky.gender, 'female');
  assert.equal(becky.city, 'Sherman Oaks, CA');
  assert.equal(becky.geminiVoiceName, 'Zephyr');
  assert.equal(isGeminiVoiceMatchingGender(becky.geminiVoiceName, becky.gender), true);
  assert.equal(getPenpalAccent('en-VAL', false), '#C23B75');
  assert.equal(getPenpalAccent('en-VAL', true), '#F48FB8');

  // Unique Gemini 3.8 voice spec with Prompted Voice Design
  const voiceSpec = getDialectVoiceSpec('en-VAL');
  assert.equal(voiceSpec.gender, 'female');
  assert.equal(voiceSpec.languageCode, 'en-US');
  assert.equal(voiceSpec.regionalVoiceId, 'Zephyr');
  assert.ok(voiceSpec.voiceDesignPrompt && voiceSpec.voiceDesignPrompt.length > 40);
  const allVoiceIds = Object.values(DIALECT_VOICE_SPECS).map((s) => s.regionalVoiceId);
  assert.equal(
    new Set(allVoiceIds).size,
    allVoiceIds.length,
    'Every dialect pack must keep a globally unique regionalVoiceId',
  );

  // Sample data, practice studios, camera signs, and memories
  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.language === 'en-VAL');
  assert.ok(conv && conv.messages.length === 3);
  assert.ok(sample.phrases.find((p) => p.language === 'en-VAL'));

  assert.equal(EVERYDAY_MOMENTS['en-VAL'].length, 4);
  assert.equal(CURATED_ECHO_ITEMS['en-VAL'].length, 5);
  assert.equal(OFFLINE_REPLY_SPARKS['en-VAL'].length, 4);
  assert.equal(CAMERA_SAMPLE_SIGNS['en-VAL'].length, 2);
  assert.equal(LEVEL_CHECK_PROMPTS['en-VAL'].length, 5);
  assert.equal(ACCENT_DRILL_CARDS['en-VAL'].length, 6);
  assert.ok(VOCAB_FLASHCARDS['en-VAL'].length >= 7);

  // Selective phonetic readings survive normalizeSegments()
  const greetingNormalized = normalizeSegments(
    becky.greeting.segments,
    becky.greeting.text,
    'en-VAL',
  );
  assert.ok(
    greetingNormalized.some((seg) => Boolean(seg.reading)),
    'en-VAL greeting must preserve selective California phonetic readings',
  );

  // Intra-lingual coaching & prompts
  assert.equal(isIntraLingualCoaching('en-VAL', 'en'), true);
  assert.equal(buildClarificationHints('en-VAL').length, 3);
  const sysPrompt = buildPenpalSystemInstruction('en-VAL', 'growing');
  assert.match(sysPrompt, /Becky/);
  assert.match(sysPrompt, /Sherman Oaks/);
  assert.ok(getUserAccentGuide(EN_VAL_PACK).length > 40);
  assert.match(
    buildEchoCoachPrompt('en-VAL', CURATED_ECHO_ITEMS['en-VAL'][0].text, 'Oh my gosh', 'echo'),
    /Becky|Valley/,
  );
  assert.match(buildCameraTranslationPrompt('en-VAL', 'capture', 'en'), /en-VAL/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-VAL'));
  assert.match(buildLevelCheckPrompt('en-VAL', LEVEL_CHECK_PROMPTS['en-VAL'], 'en'), /Becky/);
  assert.ok(
    estimateLevelOffline('en-VAL', [
      {
        promptId: LEVEL_CHECK_PROMPTS['en-VAL'][0].id,
        tier: 'first_words',
        promptText: LEVEL_CHECK_PROMPTS['en-VAL'][0].promptText,
        userText: 'Hiii! Totally great vibe today!',
      },
    ]).recommendedLevel,
  );
  assert.ok(getOfflineEchoDemoCoach(CURATED_ECHO_ITEMS['en-VAL'][0]).warmFeedback.length > 0);
  assert.equal(getStarterPenpalFacts('en-VAL').length, 2);

  // Localized language name in all 9 UI locales
  for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
    assert.ok(
      UI_TRANSLATIONS[locale].languageNames['en-VAL']?.trim().length > 0,
      `Missing en-VAL languageName in ${locale}`,
    );
  }
});
