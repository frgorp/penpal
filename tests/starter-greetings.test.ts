import assert from 'node:assert/strict';
import test from 'node:test';

import { createStarterConversation } from '../src/constants/penpals.ts';
import {
  ALTERNATE_STARTER_GREETINGS,
  getStarterGreetingsForLanguage,
  pickStarterGreeting,
} from '../src/constants/starterGreetings.ts';
import { ALL_LANGUAGES, getLanguagePack } from '../src/languages/registry.ts';
import type { LanguageCode } from '../src/types/penpal.ts';

const SIMPLIFIED_ONLY_CHARS =
  /[这为说来时们么个国点进过还对会里发关开见经动现后头实长体电学车书门问间谢请边儿俩啥咱]/;
const KANJI_REGEX = /[\u4E00-\u9FFF]/;
const CJK_REGEX = /[\u4E00-\u9FFF]/;

test('all 21 penpals ship 5 distinct starter topics with valid segments, ruby readings, and script invariants', () => {
  for (const lang of ALL_LANGUAGES) {
    const pack = getLanguagePack(lang);
    const alts = ALTERNATE_STARTER_GREETINGS[lang];
    assert.ok(Array.isArray(alts) && alts.length === 4, `${lang} must define 4 alternate starters`);

    const all = getStarterGreetingsForLanguage(lang);
    assert.equal(all.length, 5, `${lang} must have 5 total starter topics`);

    const uniqueTexts = new Set(all.map((opt) => opt.message.text.trim()));
    assert.equal(uniqueTexts.size, 5, `${lang} starter greetings must all have distinct text`);

    for (const opt of all) {
      const msg = opt.message;
      assert.equal(msg.role, 'penpal');
      assert.ok(msg.text.trim().length > 0, `${opt.id} text must be non-empty`);
      assert.ok(msg.meaning && msg.meaning.trim().length > 0, `${opt.id} meaning must be non-empty`);
      assert.equal(
        msg.segments.map((s) => s.text).join(''),
        msg.text,
        `${opt.id} segments must concatenate cleanly back to text`,
      );

      // Traditional Chinese packs must stay 100% Traditional
      if (lang === 'zh-TW' || lang === 'yue' || lang === 'zh-CL') {
        assert.equal(
          SIMPLIFIED_ONLY_CHARS.test(msg.text),
          false,
          `${opt.id} (${lang}) must be 100% Traditional Chinese: "${msg.text}"`,
        );
      }

      // Ruby packs must include readings on every CJK/kanji segment
      if (pack.rubySystem === 'furigana') {
        for (const seg of msg.segments) {
          if (KANJI_REGEX.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${opt.id} kanji segment "${seg.text}" must include furigana reading`,
            );
          }
        }
      } else if (pack.rubySystem === 'pinyin' || pack.rubySystem === 'jyutping') {
        for (const seg of msg.segments) {
          if (CJK_REGEX.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${opt.id} CJK segment "${seg.text}" must include ${pack.rubySystem} reading`,
            );
          }
        }
      }
    }
  }
});

test('pickStarterGreeting and createStarterConversation rotate through fresh topics without repeating', () => {
  const sampleLangs: LanguageCode[] = ['ja', 'ja-OSA', 'zh-TW', 'yue', 'en-VAL', 'fr'];

  for (const lang of sampleLangs) {
    const all = getStarterGreetingsForLanguage(lang);
    const seen: string[] = [];

    // Walking 5 picks while excluding previously seen texts visits all 5 distinct topics
    for (let i = 0; i < 5; i += 1) {
      const picked = pickStarterGreeting(lang, seen, () => 0);
      assert.equal(
        seen.includes(picked.message.text),
        false,
        `${lang} pick #${i + 1} repeated an already-seen topic`,
      );
      seen.push(picked.message.text);
    }
    assert.equal(seen.length, all.length);

    // Even when all 5 texts are excluded, it still avoids repeating excludeTexts[0] (the immediate previous opener)
    const afterFullCycle = pickStarterGreeting(lang, seen, () => 0);
    assert.notEqual(afterFullCycle.message.text, seen[0]);

    // createStarterConversation respects excludeTexts
    const first = createStarterConversation(lang);
    const second = createStarterConversation(lang, {
      excludeTexts: [first.messages[0].text],
      randomFn: () => 0,
    });
    assert.notEqual(second.messages[0].text, first.messages[0].text);
  }
});
