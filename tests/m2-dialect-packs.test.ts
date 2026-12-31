import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ACCENT_DRILL_CARDS,
  CONJUGATION_CARDS,
  CURATED_ECHO_ITEMS,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
} from '../src/constants/practiceData.ts';
import {
  ALL_LANGUAGE_PACKS,
  ALL_LANGUAGES,
  getLanguagePack,
  getUserAccentGuide,
  LANGUAGE_PACKS,
} from '../src/languages/registry.ts';
import { normalizeSegments } from '../src/services/penpalPrompt.ts';
import type { LanguageCode, ProficiencyLevel, TextSegment } from '../src/types/penpal.ts';

const EXPECTED_FIVE_TIERS: ProficiencyLevel[] = [
  'first_words',
  'seedling',
  'growing',
  'conversational',
  'local',
];

const LLM_DIRECTIVE_LEAK_REGEX =
  /\b(always write|never use|do not|output json|return json|system prompt|schema|segment rules|emit\s+only)\b/i;

// High-confidence Simplified-only characters that must NEVER appear in Traditional packs (zh-TW, yue, zh-CL)
const SIMPLIFIED_ONLY_CHARS_REGEX =
  /[这为说来时们么个国点进过还对会里发关开见经动现后头实长体电学车书门问间谢请边点儿俩啥咱]/;

function collectAllStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectAllStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectAllStrings(v, out);
    }
  }
  return out;
}

function collectPackSegments(lang: LanguageCode): { text: string; segments: TextSegment[]; label: string }[] {
  const pack = getLanguagePack(lang);
  const items: { text: string; segments: TextSegment[]; label: string }[] = [];
  const sampleConv = pack.sampleConversation({
    t1: '2026-12-29T00:00:00Z',
    t2: '2026-12-29T00:01:00Z',
    t3: '2026-12-29T00:02:00Z',
  });

  items.push({
    text: pack.profile.greeting.text,
    segments: pack.profile.greeting.segments,
    label: `${lang}.greeting`,
  });
  for (const msg of sampleConv.messages) {
    items.push({ text: msg.text, segments: msg.segments, label: `${lang}.sample.${msg.id}` });
    if (msg.recast) {
      items.push({
        text: msg.recast.text,
        segments: msg.recast.segments,
        label: `${lang}.sample.${msg.id}.recast`,
      });
    }
  }
  for (const m of pack.everydayMoments) {
    items.push({
      text: m.openingMessage.text,
      segments: m.openingMessage.segments,
      label: `${lang}.moment.${m.id}`,
    });
    for (const p of m.pocketPhrases) {
      items.push({
        text: p.text,
        segments: p.segments,
        label: `${lang}.moment.${m.id}.pocket`,
      });
    }
  }
  for (const echo of pack.curatedEchoItems) {
    items.push({ text: echo.text, segments: echo.segments, label: `${lang}.echo.${echo.id}` });
  }
  for (const spark of pack.offlineReplySparks) {
    items.push({ text: spark.text, segments: spark.segments, label: `${lang}.spark` });
  }
  for (const prompt of pack.levelCheckPrompts) {
    items.push({
      text: prompt.promptText,
      segments: prompt.segments,
      label: `${lang}.level.${prompt.id}`,
    });
  }
  for (const card of pack.flashcards) {
    items.push({ text: card.frontText, segments: card.frontSegments, label: `${lang}.${card.id}.front` });
    items.push({
      text: card.exampleText,
      segments: card.exampleSegments,
      label: `${lang}.${card.id}.example`,
    });
  }
  for (const card of pack.accentCards ?? []) {
    items.push({
      text: card.targetPhrase,
      segments: card.segments,
      label: `${lang}.${card.id}`,
    });
  }
  for (const card of pack.conjugationCards ?? []) {
    items.push({
      text: card.fullSentence,
      segments: card.fullSegments,
      label: `${lang}.${card.id}`,
    });
  }
  return items;
}

test('M2: All 21 packs provide clean userAccentGuide, >=4 dialectStarterMarkers, >=6 accentCards, and 5-tier levelCheckPrompts', () => {
  assert.equal(ALL_LANGUAGES.length, 21, 'Expected exactly 21 registered dialect packs');
  assert.equal(ALL_LANGUAGE_PACKS.length, 21);

  const seenAccentCardIds = new Set<string>();
  const seenLevelPromptIds = new Set<string>();

  for (const lang of ALL_LANGUAGES) {
    const pack = LANGUAGE_PACKS[lang];

    // 1. Clean learner-facing userAccentGuide (zero leaked LLM instructions)
    assert.ok(
      typeof pack.userAccentGuide === 'string' && pack.userAccentGuide.trim().length >= 30,
      `${lang}: pack.userAccentGuide must be explicitly populated (>= 30 chars)`,
    );
    const guide = getUserAccentGuide(pack);
    assert.ok(guide.length >= 30, `${lang}: getUserAccentGuide() must return learner guide`);
    assert.equal(
      LLM_DIRECTIVE_LEAK_REGEX.test(guide),
      false,
      `${lang}: userAccentGuide leaked internal LLM instruction: "${guide}"`,
    );

    // 2. Dialect starter markers (>= 4)
    assert.ok(
      Array.isArray(pack.dialectStarterMarkers) && pack.dialectStarterMarkers.length >= 4,
      `${lang}: expected >= 4 dialectStarterMarkers, got ${pack.dialectStarterMarkers?.length ?? 0}`,
    );
    for (const marker of pack.dialectStarterMarkers) {
      assert.ok(marker.trim().length > 0, `${lang}: empty dialectStarterMarker`);
    }

    // 3. Accent & Flow cards (>= 6 with unique IDs, concrete mouthFeelCue, valid segments)
    const accentCards = pack.accentCards;
    assert.ok(
      Array.isArray(accentCards) && accentCards.length >= 6,
      `${lang}: expected >= 6 accentCards, got ${accentCards?.length ?? 0}`,
    );
    assert.deepEqual(ACCENT_DRILL_CARDS[lang], accentCards);

    for (const card of accentCards) {
      assert.equal(seenAccentCardIds.has(card.id), false, `duplicate accentCard id: ${card.id}`);
      seenAccentCardIds.add(card.id);
      assert.ok(card.focusLabel.trim().length > 0, `${card.id}: focusLabel required`);
      assert.ok(card.targetPhrase.trim().length > 0, `${card.id}: targetPhrase required`);
      assert.ok(card.meaning.trim().length > 0, `${card.id}: meaning required`);
      assert.ok(
        card.mouthFeelCue.trim().length >= 25,
        `${card.id}: concrete mouthFeelCue required (>= 25 chars)`,
      );
      assert.equal(
        card.segments.map((s) => s.text).join(''),
        card.targetPhrase,
        `${card.id}: accentCard segments must reconstruct targetPhrase`,
      );
    }

    // 4. 5-tier levelCheckPrompts covering first_words..local
    const prompts = pack.levelCheckPrompts;
    assert.deepEqual(LEVEL_CHECK_PROMPTS[lang], prompts);
    assert.deepEqual(
      prompts.map((p) => p.tier),
      EXPECTED_FIVE_TIERS,
      `${lang}: levelCheckPrompts must cover all 5 tiers in order`,
    );
    for (const prompt of prompts) {
      assert.equal(
        seenLevelPromptIds.has(prompt.id),
        false,
        `duplicate levelCheckPrompt id: ${prompt.id}`,
      );
      seenLevelPromptIds.add(prompt.id);
      assert.equal(
        prompt.segments.map((s) => s.text).join(''),
        prompt.promptText,
        `${prompt.id}: segments must reconstruct promptText`,
      );
      assert.ok(prompt.meaning.trim().length > 0);
      assert.ok(prompt.cue.trim().length > 0);
    }
  }
});

test('M2: Conjugation Muscle decks — fr/es/de (>=16) & ja/ko (>=12) with regional authenticity', () => {
  const expectedCounts: Partial<Record<LanguageCode, number>> = {
    fr: 16,
    es: 16,
    de: 16,
    ja: 12,
    ko: 12,
  };

  const seenConjIds = new Set<string>();
  for (const [lang, minCount] of Object.entries(expectedCounts) as [LanguageCode, number][]) {
    const cards = LANGUAGE_PACKS[lang].conjugationCards;
    assert.ok(
      Array.isArray(cards) && cards.length >= minCount,
      `${lang}: expected >= ${minCount} conjugationCards, got ${cards?.length ?? 0}`,
    );
    assert.deepEqual(CONJUGATION_CARDS[lang], cards);

    for (const card of cards) {
      assert.equal(seenConjIds.has(card.id), false, `duplicate conjugationCard id: ${card.id}`);
      seenConjIds.add(card.id);
      assert.equal(card.language, lang);
      assert.ok(card.promptSentence.includes('___'), `${card.id}: promptSentence must include ___`);
      assert.ok(
        card.fullSentence.toLowerCase().includes(card.answerForm.toLowerCase()),
        `${card.id}: fullSentence must include answerForm`,
      );
      assert.equal(
        card.fullSegments.map((s) => s.text).join(''),
        card.fullSentence,
        `${card.id}: fullSegments must reconstruct fullSentence`,
      );
      assert.ok(card.miniPattern.length >= 3, `${card.id}: miniPattern should have >= 3 forms`);
    }
  }

  // Spanish: every card's miniPattern includes Latin American `ustedes`
  for (const card of LANGUAGE_PACKS.es.conjugationCards ?? []) {
    assert.ok(
      card.miniPattern.some((form) => form.toLowerCase().includes('ustedes')),
      `${card.id}: Spanish miniPattern must include "ustedes"`,
    );
  }

  // German: `der Feierabend` flashcard + Perfekt, separable verbs, V2 word order, Akkusativ/Dativ
  const deFlashFronts = LANGUAGE_PACKS.de.flashcards.map((c) => c.frontText);
  assert.ok(
    deFlashFronts.includes('der Feierabend'),
    'German flashcards must include "der Feierabend" with article',
  );
  const deConjSummary = (LANGUAGE_PACKS.de.conjugationCards ?? [])
    .map((c) => `${c.id} ${c.tenseLabel} ${c.infinitive} ${c.pronoun} ${c.fullSentence}`)
    .join(' | ');
  assert.match(deConjSummary, /Perfekt/i, 'German conjugationCards must cover Perfekt');
  assert.match(deConjSummary, /separable/i, 'German conjugationCards must cover separable verbs');
  assert.match(deConjSummary, /\bV2\b/i, 'German conjugationCards must cover V2 word order');
  assert.match(deConjSummary, /Akkusativ/i, 'German conjugationCards must cover Akkusativ');
  assert.match(deConjSummary, /Dativ/i, 'German conjugationCards must cover Dativ');

  // French: Lyon authenticity (`bouchon`, `traboule`, `praline`) and zero textbook `Nous prenons`
  const frPack = LANGUAGE_PACKS.fr;
  const frSample = frPack.sampleConversation({
    t1: '2026-12-29T00:00:00Z',
    t2: '2026-12-29T00:01:00Z',
    t3: '2026-12-29T00:02:00Z',
  });
  const frAllText = collectAllStrings({ frPack, frSample }).join(' ');
  for (const lyonWord of ['bouchon', 'traboule', 'praline']) {
    assert.ok(
      frAllText.toLowerCase().includes(lyonWord),
      `French pack must include Lyon vocabulary "${lyonWord}"`,
    );
  }
  assert.equal(
    /nous\s+prenons/i.test(frAllText),
    false,
    'French pack should use natural spoken "On prend" instead of textbook "Nous prenons"',
  );
});

test('M2: Japanese unified parts (空いてる / 一休み / 落ち着く) and Korean quotes + spoken-form readings', () => {
  // Japanese: unified word segments with parts (no lone 空 split from いてる)
  const jaSegmentsAll = collectPackSegments('ja').flatMap((entry) => entry.segments);
  const targetsWithParts = ['空いてる', '一休み', '落ち着く'];

  for (const target of targetsWithParts) {
    const found = jaSegmentsAll.find(
      (seg) => seg.text.includes(target) && Array.isArray(seg.parts) && seg.parts.length >= 2,
    );
    assert.ok(found, `Japanese pack must render "${target}" as a unified segment with parts`);
    assert.equal(
      found.parts!.map((p) => p.text).join(''),
      found.text,
      `Japanese parts for "${found.text}" must concatenate to seg.text`,
    );
    assert.ok(
      found.reading && found.reading.trim().length > 0,
      `Japanese unified segment "${found.text}" must carry full hiragana reading`,
    );
  }

  for (const entry of collectPackSegments('ja')) {
    for (let i = 0; i < entry.segments.length - 1; i += 1) {
      const cur = entry.segments[i];
      const next = entry.segments[i + 1];
      assert.equal(
        cur.text === '空' && next.text.startsWith('いてる'),
        false,
        `${entry.label}: must not split 空いてる into lone "空" + "いてる"`,
      );
    }
  }

  // Korean: Korean quotes (zero 「」) + spoken-form [가치] and [궁물] readings
  const koPack = LANGUAGE_PACKS.ko;
  const koSample = koPack.sampleConversation({
    t1: '2026-12-29T00:00:00Z',
    t2: '2026-12-29T00:01:00Z',
    t3: '2026-12-29T00:02:00Z',
  });
  const koClarify = koPack.clarificationTemplates.buildMeaningHint(
    { text: '눈치' },
    'What does "눈치" mean?',
  );
  const koAllText = collectAllStrings({ koPack, koSample, koClarify }).join(' ');
  assert.equal(
    /[「」]/.test(koAllText),
    false,
    'Korean pack must use Korean quotes instead of Japanese corner brackets 「」',
  );
  assert.match(koClarify.text, /^'눈치'/);

  const koAllSegments = collectPackSegments('ko').flatMap((entry) => entry.segments);
  const hasGachi = koAllSegments.some(
    (s) => s.text.replace(/[?!.,;:…]+$/g, '') === '같이' && s.reading === '[가치]',
  );
  const hasGungmul = koAllSegments.some(
    (s) => s.text.replace(/[?!.,;:…]+$/g, '') === '국물' && s.reading === '[궁물]',
  );
  assert.ok(hasGachi, 'Korean pack must include spoken-form reading [가치] on 같이');
  assert.ok(hasGungmul, 'Korean pack must include spoken-form reading [궁물] on 국물');
});

test('M2: Chinese dialect phonology, script purity, and cultural accuracy across zh-HEN, zh-CL, zh-TW, yue, zh-LM', () => {
  const sampleTs = {
    t1: '2026-12-29T00:00:00Z',
    t2: '2026-12-29T00:01:00Z',
    t3: '2026-12-29T00:02:00Z',
  };

  // zh-HEN: nèng shá lei (zero nòng on 弄啥嘞), 喷空 (zero Dongbei 唠嗑), accurate Luoyang tone contours
  const henPack = LANGUAGE_PACKS['zh-HEN'];
  const henSample = henPack.sampleConversation(sampleTs);
  const henAllText = collectAllStrings({ henPack, henSample }).join(' ');
  assert.ok(henAllText.includes('nèng shá lei'), 'zh-HEN must use "nèng shá lei"');
  assert.equal(
    /nòng\s*shá/i.test(henAllText),
    false,
    'zh-HEN must have zero "nòng shá" readings on 弄啥嘞',
  );
  assert.ok(henAllText.includes('喷空'), 'zh-HEN must include authentic Henan "喷空"');
  assert.equal(
    henAllText.includes('唠嗑'),
    false,
    'zh-HEN must not include Dongbei "唠嗑"',
  );
  for (const contour of ['24', '42', '55', '312']) {
    assert.ok(
      henPack.mouthFeelGuidance.includes(contour) &&
        (henPack.userAccentGuide ?? '').includes(contour),
      `zh-HEN Luoyang tone guidance must include accurate contour [${contour}]`,
    );
  }
  for (const entry of collectPackSegments('zh-HEN')) {
    for (const seg of entry.segments) {
      if (seg.text.includes('弄啥嘞')) {
        assert.equal(
          seg.reading,
          'nèng shá lei',
          `${entry.label}: 弄啥嘞 reading must be "nèng shá lei"`,
        );
      }
    }
  }

  // zh-CL: zero 咱 / 什麼 / 烏龍茶 / oolong leaks, 100% Traditional, 13 flashcards, bú yì lè hū
  const clPack = LANGUAGE_PACKS['zh-CL'];
  const clSample = clPack.sampleConversation(sampleTs);
  const clAllText = collectAllStrings({ clPack, clSample }).join(' ');
  assert.equal(clAllText.includes('咱'), false, 'zh-CL must not leak modern "咱"');
  assert.equal(clAllText.includes('什麼'), false, 'zh-CL must not leak modern "什麼"');
  assert.equal(clAllText.includes('烏龍茶'), false, 'zh-CL must not leak anachronistic "烏龍茶"');
  assert.equal(/\boolong\b/i.test(clAllText), false, 'zh-CL must not leak anachronistic "oolong"');
  assert.equal(
    SIMPLIFIED_ONLY_CHARS_REGEX.test(clAllText),
    false,
    'zh-CL must stay 100% Traditional Chinese',
  );
  assert.equal(clPack.flashcards.length, 13, 'zh-CL must have 13 flashcards (7 idioms + 6 survival)');
  assert.ok(clAllText.includes('bú yì lè hū'), 'zh-CL must use spoken sandhi "bú yì lè hū"');

  // zh-TW: 100% Traditional + 請問 echo cue no longer says "rising-to-falling"
  const twPack = LANGUAGE_PACKS['zh-TW'];
  const twSample = twPack.sampleConversation(sampleTs);
  const twAllText = collectAllStrings({ twPack, twSample }).join(' ');
  assert.equal(
    SIMPLIFIED_ONLY_CHARS_REGEX.test(twAllText),
    false,
    'zh-TW must stay 100% Traditional Chinese',
  );
  const qingwenEcho = CURATED_ECHO_ITEMS['zh-TW'].find((i) => i.text.includes('請問'));
  assert.ok(qingwenEcho, 'Expected curated zh-TW echo item containing 請問');
  const qingwenCoach = getOfflineEchoDemoCoach(qingwenEcho);
  const qingwenCoachText = collectAllStrings(qingwenCoach).join(' ');
  assert.equal(
    /rising-to-falling/i.test(qingwenCoachText),
    false,
    'zh-TW 請問 cue must not inaccurately say "rising-to-falling"',
  );
  assert.match(qingwenCoachText, /half-?3rd|low dip/i);

  // yue: 100% Traditional + ceoi3 buk1 buk1 + 溝啲英文
  const yuePack = LANGUAGE_PACKS.yue;
  const yueSample = yuePack.sampleConversation(sampleTs);
  const yueAllText = collectAllStrings({ yuePack, yueSample }).join(' ');
  assert.equal(
    SIMPLIFIED_ONLY_CHARS_REGEX.test(yueAllText),
    false,
    'yue must stay 100% Traditional Chinese',
  );
  assert.ok(
    yueAllText.includes('ceoi3 buk1 buk1'),
    'yue must transcribe 脆卜卜 as "ceoi3 buk1 buk1"',
  );
  assert.ok(yueAllText.includes('溝啲英文'), 'yue must use authentic "溝啲英文"');
  assert.equal(yueAllText.includes('夾啲英文'), false, 'yue must not use "夾啲英文"');

  // zh-LM: zero 中不 in any learner-facing content + coaches final -n deletion on erhua
  const lmPack = LANGUAGE_PACKS['zh-LM'];
  const lmSample = lmPack.sampleConversation(sampleTs);
  const { personaPrompt: _lmPersonaPrompt, ...lmLearnerContent } = lmPack;
  const lmAllText = collectAllStrings({ lmLearnerContent, lmSample }).join(' ');
  assert.equal(
    lmAllText.includes('中不'),
    false,
    'zh-LM learner-facing content must not contain Henan "中不"',
  );
  assert.equal(lmPack.clarificationTemplates.slowerHint.text, '慢点儿唠行不？');
  assert.match(
    `${lmPack.mouthFeelGuidance} ${lmPack.userAccentGuide ?? ''}`,
    /final\s+"?-n"?|drop(?:ping|s)?\s+(?:the\s+)?final\s+"?-n"?|-n\b.*(?:drop|disappear|vanish|delet)/i,
    'zh-LM must explicitly coach final -n deletion on northern erhua (儿化音)',
  );
});

test('M2: All 7 English packs carry selective phonetic readings preserved by normalizeSegments(), en-MOB fixes, and >=4 en-US echo demos', () => {
  const englishLangs: LanguageCode[] = ['en-US', 'en-GB', 'en-CAJ', 'en-TX', 'en-VAL', 'en-STR', 'en-MOB'];

  for (const lang of englishLangs) {
    const entries = collectPackSegments(lang);
    const annotatedEntries = entries.filter((entry) =>
      entry.segments.some((s) => typeof s.reading === 'string' && s.reading.trim().length > 0),
    );
    assert.ok(
      annotatedEntries.length >= 4,
      `${lang}: expected selective phonetic readings across >= 4 items, got ${annotatedEntries.length}`,
    );

    // Every annotated segment's reading must survive normalizeSegments() intact
    for (const entry of annotatedEntries) {
      const normalized = normalizeSegments(entry.segments, entry.text, lang);
      assert.equal(
        normalized.map((s) => s.text).join(''),
        entry.text,
        `${entry.label}: normalizeSegments() must reconstruct exact text`,
      );
      const originalReadings = entry.segments
        .map((s) => s.reading)
        .filter((r): r is string => Boolean(r));
      const preservedReadings = normalized
        .map((s) => s.reading)
        .filter((r): r is string => Boolean(r));
      assert.deepEqual(
        preservedReadings,
        originalReadings,
        `${entry.label}: normalizeSegments() must preserve all selective phonetic readings`,
      );
    }
  }

  // en-MOB: zero "Sunday Gravy Sauce" and zero "Oh madonne"
  const mobPack = LANGUAGE_PACKS['en-MOB'];
  const mobSample = mobPack.sampleConversation({
    t1: '2026-12-29T00:00:00Z',
    t2: '2026-12-29T00:01:00Z',
    t3: '2026-12-29T00:02:00Z',
  });
  const mobAllText = collectAllStrings({ mobPack, mobSample }).join(' ');
  assert.equal(
    /sunday\s+gravy\s+sauce/i.test(mobAllText),
    false,
    'en-MOB must not contain tautology "Sunday Gravy Sauce"',
  );
  assert.equal(
    /oh\s+madonne/i.test(mobAllText),
    false,
    'en-MOB must not contain "Oh madonne" (replaced with "Oh marone")',
  );

  // en-US: >= 4 bespoke offline echo demos distinct from the generic fallback
  const fallbackDemo = getOfflineEchoDemoCoach({
    id: 'custom_probe_en_us',
    language: 'en-US',
    text: 'Catch you around the corner!',
    segments: [{ text: 'Catch you around the corner!' }],
    meaning: 'See you nearby!',
    contextHint: 'Test probe',
    source: 'phrasebook',
  });
  const bespokeCount = CURATED_ECHO_ITEMS['en-US'].filter((item) => {
    const coach = getOfflineEchoDemoCoach(item);
    return coach.warmFeedback !== fallbackDemo.warmFeedback;
  }).length;
  assert.ok(
    bespokeCount >= 4,
    `en-US must provide >= 4 bespoke offline echo demos, got ${bespokeCount}`,
  );
});
