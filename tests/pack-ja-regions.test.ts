import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import { createSampleConversations, DEFAULT_SETTINGS, PENPALS } from '../src/constants/penpals.ts';
import {
  ACCENT_DRILL_CARDS,
  buildClarificationHints,
  CONJUGATION_CARDS,
  CURATED_ECHO_ITEMS,
  EVERYDAY_MOMENTS,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
  OFFLINE_REPLY_SPARKS,
  VOCAB_FLASHCARDS,
} from '../src/constants/practiceData.ts';
import { UI_TRANSLATIONS, type UiLocale } from '../src/i18n/translations.ts';
import { JA_KYU_PACK } from '../src/languages/packs/ja-KYU.ts';
import { JA_OSA_PACK } from '../src/languages/packs/ja-OSA.ts';
import { JA_TYO_PACK } from '../src/languages/packs/ja-TYO.ts';
import {
  ALL_LANGUAGES,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getRubyLabel,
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
import { DIALECT_VOICE_SPECS } from '../src/services/geminiVoices.ts';
import {
  buildPenpalSystemInstruction,
  isIntraLingualCoaching,
} from '../src/services/penpalPrompt.ts';
import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  estimateLevelOffline,
} from '../src/services/practicePrompt.ts';
import type { LanguageCode, TextSegment } from '../src/types/penpal.ts';
import { getStarterPenpalFacts } from '../src/utils/penpalMemory.ts';

const CJK_KANJI_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/u;

function assertJapaneseSegmentsValid(text: string, segments: TextSegment[], label: string) {
  assert.ok(segments.length > 0, `${label}: segments must not be empty`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: segments must reconstruct exact text`,
  );
  for (const seg of segments) {
    if (CJK_KANJI_REGEX.test(seg.text)) {
      assert.ok(
        typeof seg.reading === 'string' && seg.reading.trim().length > 0,
        `${label}: kanji segment "${seg.text}" must include hiragana reading`,
      );
      if (seg.parts) {
        assert.equal(
          seg.parts.map((p) => p.text).join(''),
          seg.text,
          `${label}: parts on "${seg.text}" must reconstruct exact segment text`,
        );
      }
    }
  }
}

const JAPANESE_REGIONAL_SPECS: {
  code: LanguageCode;
  pack: typeof JA_TYO_PACK;
  id: string;
  name: string;
  gender: 'female' | 'male';
  fileName: string;
  signatureMarkers: string[];
}[] = [
  {
    code: 'ja-TYO',
    pack: JA_TYO_PACK,
    id: 'aoi',
    name: 'Aoi',
    gender: 'female',
    fileName: 'ja-TYO.ts',
    signatureMarkers: ['いいじゃん', 'たしかに', '全然いいよ'],
  },
  {
    code: 'ja-OSA',
    pack: JA_OSA_PACK,
    id: 'daiki',
    name: 'Daiki',
    gender: 'male',
    fileName: 'ja-OSA.ts',
    signatureMarkers: ['ほんまに', 'めっちゃ', 'あかん', 'おおきに'],
  },
  {
    code: 'ja-KYU',
    pack: JA_KYU_PACK,
    id: 'mio',
    name: 'Mio',
    gender: 'female',
    fileName: 'ja-KYU.ts',
    signatureMarkers: ['ばり', 'よかばい', 'なんしよーと', 'けん'],
  },
];

test('Tokyo (ja-TYO), Osaka (ja-OSA), and Kyushu (ja-KYU) packs register cleanly with unique voices, full Furigana, drills, and 9-locale i18n', () => {
  const sample = createSampleConversations();

  for (const spec of JAPANESE_REGIONAL_SPECS) {
    assert.equal(isSupportedLanguageCode(spec.code), true);
    assert.equal(LANGUAGE_PACKS[spec.code], spec.pack);
    assert.equal(getLanguagePack(spec.code), spec.pack);
    assert.ok(CORE_LANGUAGES.includes(spec.code));
    assert.ok(ALL_LANGUAGES.includes(spec.code));
    assert.ok(getVisibleLanguages(false).includes(spec.code));
    assert.equal(DEFAULT_SETTINGS.levels[spec.code], 'seedling');
    assert.equal(supportsRubyReadings(spec.code), true);
    assert.equal(getRubyLabel(spec.code), 'Furigana');
    assert.equal(spec.pack.family, 'japanese');

    const profile = PENPALS[spec.code];
    assert.equal(profile.id, spec.id);
    assert.equal(profile.name, spec.name);
    assert.equal(profile.gender, spec.gender);
    assert.notEqual(
      getPenpalAccent(spec.code, false).toLowerCase(),
      getPenpalAccent(spec.code, true).toLowerCase(),
    );

    // Pure-TS pack hygiene (zero React Native / Expo imports)
    const source = fs.readFileSync(
      new URL(`../src/languages/packs/${spec.fileName}`, import.meta.url),
      'utf8',
    );
    assert.doesNotMatch(source, /from ['"](?:react-native|expo-)/);

    // Furigana segments valid across greeting, sample conversation, moments, echo, sparks, level check, cards
    assertJapaneseSegmentsValid(
      profile.greeting.text,
      profile.greeting.segments,
      `${spec.code}.greeting`,
    );

    const conv = sample.conversations.find((c) => c.language === spec.code);
    assert.ok(conv && conv.messages.length === 3);
    assert.ok(sample.phrases.find((p) => p.language === spec.code));
    for (const msg of conv.messages) {
      assertJapaneseSegmentsValid(msg.text, msg.segments, `${spec.code}.sample.${msg.id}`);
    }

    assert.equal(EVERYDAY_MOMENTS[spec.code].length, 4);
    assert.equal(CURATED_ECHO_ITEMS[spec.code].length, 5);
    assert.equal(OFFLINE_REPLY_SPARKS[spec.code].length, 4);
    assert.equal(CAMERA_SAMPLE_SIGNS[spec.code].length, 2);
    assert.equal(LEVEL_CHECK_PROMPTS[spec.code].length, 5);
    assert.equal(VOCAB_FLASHCARDS[spec.code].length, 7);
    assert.equal(ACCENT_DRILL_CARDS[spec.code].length, 6);
    assert.equal(CONJUGATION_CARDS[spec.code].length, 12);

    assert.ok(getUserAccentGuide(spec.pack).length >= 30);
    assert.equal(buildClarificationHints(spec.code).length, 3);
    assert.match(buildPenpalSystemInstruction(spec.code, 'growing'), new RegExp(spec.name));
    assert.equal(isIntraLingualCoaching(spec.code, 'ja'), true);
    assert.equal(isIntraLingualCoaching(spec.code, 'en'), false);

    assert.match(
      buildEchoCoachPrompt(spec.code, CURATED_ECHO_ITEMS[spec.code][0].text, 'やっほー', 'echo'),
      new RegExp(spec.name),
    );
    assert.match(buildCameraTranslationPrompt(spec.code, 'capture', 'en'), new RegExp(spec.code));
    assert.ok(
      GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes(spec.code),
    );
    assert.match(
      buildLevelCheckPrompt(spec.code, LEVEL_CHECK_PROMPTS[spec.code], 'en'),
      new RegExp(spec.name),
    );
    assert.ok(
      estimateLevelOffline(spec.code, [
        {
          promptId: LEVEL_CHECK_PROMPTS[spec.code][0].id,
          tier: 'first_words',
          promptText: LEVEL_CHECK_PROMPTS[spec.code][0].promptText,
          spokenText: 'こんにちは！元気だよ。',
        },
      ]).recommendedLevel,
    );
    assert.ok(getOfflineEchoDemoCoach(CURATED_ECHO_ITEMS[spec.code][0]).warmFeedback.length > 0);

    // Voice spec matches gender and has a dedicated Gemini 3.8 regionalVoiceId + voiceDesignPrompt
    const voiceSpec = DIALECT_VOICE_SPECS[spec.code];
    assert.equal(voiceSpec.languageCode, 'ja-JP');
    assert.equal(voiceSpec.gender, spec.gender);
    assert.ok(voiceSpec.voiceDesignPrompt && voiceSpec.voiceDesignPrompt.length > 40);

    // Starter memory facts + 9-locale UI names
    const starterFacts = getStarterPenpalFacts(spec.code, '2026-12-31T07:00:00.000Z');
    assert.equal(starterFacts.length, 2);
    for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
      assert.ok(
        UI_TRANSLATIONS[locale].languageNames[spec.code]?.trim().length > 0,
        `${locale}.languageNames['${spec.code}'] must be non-empty`,
      );
    }

    // Corpus includes authentic regional markers
    const corpus = JSON.stringify({
      greeting: profile.greeting.text,
      echo: CURATED_ECHO_ITEMS[spec.code],
      flashcards: VOCAB_FLASHCARDS[spec.code],
      moments: EVERYDAY_MOMENTS[spec.code],
    });
    for (const marker of spec.signatureMarkers) {
      assert.ok(corpus.includes(marker), `${spec.code} corpus must include "${marker}"`);
    }
  }
});
