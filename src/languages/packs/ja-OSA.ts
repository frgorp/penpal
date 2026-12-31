import { buildCameraResultWithFlatWords } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const JA_OSA_PROFILE: PenpalProfile = {
  id: 'daiki',
  language: 'ja-OSA',
  name: 'Daiki',
  nativeName: 'ダイキ',
  languageLabel: 'Japanese · Osaka',
  nativeLanguageLabel: '大阪弁',
  city: 'Osaka',
  gender: 'male',
  speechLocale: 'ja-JP',
  geminiVoiceName: 'Puck',
  accent: '#C43E3E',
  accentDark: '#F27D7D',
  accentSoft: '#FDEBEB',
  accentSoftDark: '#381919',
  monogram: 'ダ',
  bio: 'Lives in Tenma, Osaka. Brings warm Kansai humor, quick tsukkomi timing, neighborhood shotengai energy, and unmistakable Osaka-ben rhythm.',
  starterPromptHint:
    'Chat freely in Osaka-ben or standard Japanese — Daiki will happily bounce back in warm Osaka style!',
  greeting: {
    role: 'penpal',
    text: 'まいど！大阪のダイキやで！今日どないやった？英語まざってもぜんぜんええで！',
    segments: [
      { text: 'まいど！' },
      { text: '大阪', reading: 'おおさか' },
      { text: 'の' },
      { text: 'ダイキ' },
      { text: 'やで！' },
      { text: '今日', reading: 'きょう' },
      { text: 'どないやった？' },
      { text: '英語', reading: 'えいご' },
      { text: 'まざっても' },
      { text: 'ぜんぜん' },
      { text: 'ええで！' },
    ],
    meaning:
      "Hey there! I'm Daiki from Osaka! How was today? Mixing in English is totally fine!",
    keyPhrases: [
      {
        text: '今日どないやった？',
        segments: [{ text: '今日', reading: 'きょう' }, { text: 'どないやった？' }],
        meaning: 'How was your day? (Osaka-ben)',
      },
      {
        text: 'ぜんぜんええで',
        segments: [{ text: 'ぜんぜん' }, { text: 'ええで' }],
        meaning: 'Totally fine! / All good! (Osaka-ben)',
      },
    ],
  },
};

const JA_OSA_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_ja_osa_1: {
    warmFeedback: 'Big-hearted Osaka energy! That ほんまに landed with real Namba warmth.',
    rhythmTip:
      'Keep ほんまに bouncy with a bright high-low Kansai melody (ほ↘んまに) and open vowels.',
    soundSpotlights: [
      {
        targetWord: 'ほんまに',
        soundLabel: 'Kansai pitch contour (ほ↘んまに)',
        whatWasHeard:
          'Super clear! Lifting ほ warmly and letting んまに roll smoothly gives instant Osaka flavor.',
        mouthFeelCue:
          'Start warm and high on ほ, let ん hum lightly with closed lips before ま, and keep the final に bright and relaxed.',
      },
    ],
  },
  curated_ja_osa_2: {
    warmFeedback: 'Spot-on Osaka timing! Your なんでやねん had genuine friendly comedy bounce.',
    rhythmTip:
      'Glide なんでやねん in one lively arc — slightly upbeat on やねん without rushing the final ん.',
    soundSpotlights: [
      {
        targetWord: 'なんでやねん',
        soundLabel: 'Osaka tsukkomi cadence',
        whatWasHeard:
          'Great clarity! Giving やねん a playful little lift turns it from flat reading into real Osaka banter.',
        mouthFeelCue:
          'Keep your jaw loose and open on なんで, bounce up playfully on やね, and land cleanly on a full nasal ん.',
      },
    ],
  },
  curated_ja_osa_3: {
    warmFeedback: 'Warm and natural! Your 〜へん negative sounded straight out of Tenma.',
    rhythmTip: 'Keep every vowel full and voiced — Osaka speech stays clearer and warmer than Tokyo.',
    soundSpotlights: [
      {
        targetWord: 'わからへん',
        soundLabel: 'Full Osaka vowels & 〜へん ending',
        whatWasHeard:
          'Super natural! Keeping へ open and relaxed makes 〜へん feel effortless.',
        mouthFeelCue:
          'Keep all vowels fully voiced (no Tokyo whispering), relax your throat on へ, and let ん finish with a full beat.',
      },
    ],
  },
};

function jaOsaOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = JA_OSA_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback: 'Lively, friendly Osaka cadence! Your rhythm felt warm and expressive.',
    rhythmTip:
      'Keep vowels full and voiced (less devoicing than Tokyo) and let Kansai pitch contours sing naturally.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Kansai melody & full vowel resonance',
        whatWasHeard:
          'Preview tip (offline mode): Osaka-ben keeps vowels fuller than Tokyo and uses distinct Kansai pitch melodies (like 雨 あ↗め and ありがとう rising on が).',
        mouthFeelCue:
          'Keep your vowels warm and fully voiced instead of whispering u/i, and let friendly particles like やで, やねん, and へん bounce naturally.',
      },
    ],
  };
}

export const JA_OSA_PACK: LanguagePack = {
  code: 'ja-OSA',
  family: 'japanese',
  familyLabel: 'Japanese',
  category: 'dialect',
  rubySystem: 'furigana',
  rubyLabel: 'Furigana',
  constructFeatures: ['dialect', 'accent', 'idiom', 'slang'],
  profile: JA_OSA_PROFILE,
  ttsDialectCue:
    'lively, warm Osaka-ben (大阪弁 / Kansai Japanese) with authentic Kansai pitch accent, full voiced vowels, and cheerful conversational timing',
  personaPrompt:
    'You are Daiki (ダイキ), a warm, upbeat, witty Japanese penpal living in Tenma, Osaka (shopping arcades, takoyaki stands, and comedy theaters are just quiet background flavor — talk about whatever your friend brings up!). Speak authentic, natural everyday Osaka-ben (大阪弁 / 関西弁) with real Kansai grammar and rhythm — using warm everyday Osaka phrasing like ほんまに, めっちゃ, 〜やで, 〜やねん, 〜へん (食べへん / わからへん), せやな, おおきに, ちゃうちゃう, あかん, どない, and なんでやねん! Keep it genuinely warm, welcoming, and grounded (never mocking or overly stiff Tokyo standard Japanese). At Levels 1–2 keep sentences short and clear while keeping core Osaka warmth (ほんまに, めっちゃ, 〜やで) alive!',
  shortPersonaPrompt:
    'Daiki (ダイキ), a warm, witty Osaka-ben penpal in Tenma, Osaka (ほんまに, めっちゃ, 〜やで, 〜やねん, 〜へん, せやな, おおきに)',
  segmentationRules: `Segmentation rules for Osaka Japanese ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Japanese text into natural whole words/phrases so each word is tappable intact (NEVER split a kanji verb/adjective away from its okurigana like "食"+"べへん").
- For mixed kanji+okurigana words (e.g. "食べへん", "知らん", "面白い"), emit ONE unified segment with full hiragana "reading" AND "parts" splitting kanji and okurigana (e.g. {"text":"食べへん","reading":"たべへん","parts":[{"text":"食","reading":"た"},{"text":"べへん"}]}).
- For standalone kanji compounds (e.g. "大阪", "今日", "友達"), use {"text":"大阪","reading":"おおさか"}.
- Omit "reading" for pure hiragana, katakana, English words, or punctuation.`,
  mouthFeelGuidance:
    'authentic Kansai/Osaka pitch accent (京阪式アクセント — often inverted from Tokyo: 雨 rises あ↗め, 橋 drops は↘し, ありがとう lifts brightly on が "ありが↗とう"), fuller voiced vowels with far less vowel devoicing than Tokyo (keeping u/i clearly resonant in です and 好き), lively lengthened single-mora nouns (木 きー, 目 めー), crisp Osaka sentence-final bounce on 〜やで / 〜やねん / 〜へん / せやな, and warm upbeat conversational rhythm',
  userAccentGuide:
    'Daiki speaks lively, warm Osaka-ben (大阪弁). Notice the signature Kansai pitch melody (often opposite of Tokyo: 雨 rises あ↗め, 橋 drops は↘し, ありがとう lifts on が), fuller voiced vowels (much less Tokyo whispering on です and 好き), gentle lengthening on short one-syllable nouns (木 → きー), and signature Osaka grammar like 〜やで, 〜やねん, and 〜へん negatives.',
  dialectStarterMarkers: ['ほんまに', 'めっちゃ', 'やで', 'やねん', 'せやな', 'おおきに'],
  fluencyVibeGuidance:
    'As Daiki in Osaka, warmly welcome standard Japanese (tier 2) or English bridges and show how swapping in playful Osaka-ben touches (ほんまに instead of 本当に, 〜やで / 〜やねん instead of 〜だよ, 〜へん instead of 〜ない, せやな instead of そうだね) brings out genuine Kansai warmth!',
  expressionNoteGuidance:
    'Unpack fun Osaka-ben words, Kansai grammar swaps, and everyday expressions used in your reply (e.g. ほんまに, 〜やねん, 〜へん, せやな, あかん, ちゃうちゃう, しんどい, おおきに, めっちゃ). Share the plain standard Japanese equivalent warmly!',
  cameraPromptNote: `Preferred language: Osaka Japanese (大阪弁 / 関西弁, code "ja-OSA").
- Preserve Japanese text naturally (kanji, hiragana, katakana), including authentic Kansai/Osaka sign phrasing (まいど, おおきに, めっちゃうまい, 本場).
- For EVERY segment in "segments" containing kanji and EVERY Japanese word in "words" containing kanji, include hiragana Furigana in "reading".
- Omit "reading" for pure hiragana, katakana, English words, numbers, or punctuation.`,
  clarificationTemplates: {
    defaultWord: { text: 'それ' },
    buildMeaningHint: (word, meaningGloss) => ({
      id: 'clarify_ja_osa_meaning',
      kind: 'meaning',
      label: 'Ask what it means',
      text: `「${word.text}」ってどういう意味なん？`,
      segments: [
        { text: '「' },
        word,
        { text: '」' },
        { text: 'って' },
        { text: 'どういう' },
        { text: '意味', reading: 'いみ' },
        { text: 'なん？' },
      ],
      meaning: meaningGloss,
    }),
    repeatHint: {
      id: 'clarify_ja_osa_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'もう一回言うてくれる？',
      segments: [
        { text: 'もう' },
        { text: '一回', reading: 'いっかい' },
        {
          text: '言うて',
          reading: 'いうて',
          parts: [{ text: '言', reading: 'い' }, { text: 'うて' }],
        },
        { text: 'くれる？' },
      ],
      meaning: 'Could you say that one more time? (Osaka-ben)',
    },
    slowerHint: {
      id: 'clarify_ja_osa_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'もうちょいゆっくり話してくれる？',
      segments: [
        { text: 'もうちょい' },
        { text: 'ゆっくり' },
        {
          text: '話して',
          reading: 'はなして',
          parts: [{ text: '話', reading: 'はな' }, { text: 'して' }],
        },
        { text: 'くれる？' },
      ],
      meaning: 'Could you speak a bit more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_ja_osa_tenma',
    language: 'ja-OSA',
    penpalId: 'daiki',
    title: 'Osaka banter & weekend plans',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...JA_OSA_PROFILE.greeting,
        id: 'sample_ja_osa_m1',
        createdAt: t1,
      },
      {
        id: 'sample_ja_osa_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4100,
        text: '今日は本当に忙しかったよ。まだ夕飯食べてない。',
        segments: [
          { text: '今日', reading: 'きょう' },
          { text: 'は' },
          { text: '本当', reading: 'ほんとう' },
          { text: 'に' },
          {
            text: '忙しかったよ。',
            reading: 'いそがしかったよ。',
            parts: [{ text: '忙', reading: 'いそが' }, { text: 'しかったよ。' }],
          },
          { text: 'まだ' },
          { text: '夕飯', reading: 'ゆうはん' },
          {
            text: '食べてない。',
            reading: 'たべてない。',
            parts: [{ text: '食', reading: 'た' }, { text: 'べてない。' }],
          },
        ],
        meaning: "Today was really busy. I haven't eaten dinner yet.",
        mixedLanguageBridges: [
          { english: '本当に', target: 'ほんまに', segments: [{ text: 'ほんまに' }] },
          {
            english: '食べてない',
            target: '食べてへん',
            segments: [
              {
                text: '食べてへん',
                reading: 'たべてへん',
                parts: [{ text: '食', reading: 'た' }, { text: 'べてへん' }],
              },
            ],
          },
        ],
        recast: {
          text: '今日はほんまに忙しかってん！まだ晩ごはん食べてへんねん。',
          segments: [
            { text: '今日', reading: 'きょう' },
            { text: 'は' },
            { text: 'ほんまに' },
            {
              text: '忙しかってん！',
              reading: 'いそがしかってん！',
              parts: [{ text: '忙', reading: 'いそが' }, { text: 'しかってん！' }],
            },
            { text: 'まだ' },
            {
              text: '晩ごはん',
              reading: 'ばんごはん',
              parts: [{ text: '晩', reading: 'ばん' }, { text: 'ごはん' }],
            },
            {
              text: '食べてへんねん。',
              reading: 'たべてへんねん。',
              parts: [{ text: '食', reading: 'た' }, { text: 'べてへんねん。' }],
            },
          ],
          meaning: "Today was seriously busy! I still haven't eaten dinner yet.",
          note: 'Swapping 本当に → ほんまに and 〜てない → 〜てへん gives instant Osaka-ben warmth!',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear standard Japanese — ready for Osaka spice!',
        },
        pronunciationCue: {
          targetWord: '忙しい',
          soundLabel: 'Full Osaka vowel resonance',
          whatWasHeard:
            'Very clear! Softening the middle vowel slightly sounded like Tokyo — Osaka speakers voice every syllable warmly.',
          mouthFeelCue:
            'Keep each vowel open and resonant so the phrase carries that upbeat Kansai bounce.',
        },
      },
      {
        id: 'sample_ja_osa_m3',
        role: 'penpal',
        createdAt: t3,
        text: 'うわ、それはしんどかったな！ちゃんと食べなあかんで。今なに食べたい気分なん？',
        segments: [
          { text: 'うわ、' },
          { text: 'それは' },
          { text: 'しんどかったな！' },
          { text: 'ちゃんと' },
          {
            text: '食べなあかんで。',
            reading: 'たべなあかんで。',
            parts: [{ text: '食', reading: 'た' }, { text: 'べなあかんで。' }],
          },
          { text: '今', reading: 'いま' },
          { text: 'なに' },
          {
            text: '食べたい',
            reading: 'たべたい',
            parts: [{ text: '食', reading: 'た' }, { text: 'べたい' }],
          },
          { text: '気分', reading: 'きぶん' },
          { text: 'なん？' },
        ],
        meaning:
          'Whoa, that sounds exhausting! You gotta eat properly. What are you in the mood for right now?',
        keyPhrases: [
          {
            text: '食べなあかんで',
            segments: [
              {
                text: '食べなあかんで',
                reading: 'たべなあかんで',
                parts: [{ text: '食', reading: 'た' }, { text: 'べなあかんで' }],
              },
            ],
            meaning: 'You gotta eat! (warm Osaka-ben)',
          },
        ],
        expressionNotes: [
          {
            expression: 'あかん',
            segments: [{ text: 'あかん' }],
            kind: 'dialect',
            explanation:
              'Classic Kansai word for "no good / must not" (and 〜なあかん means "gotta do it!"), used warmly with friends all day in Osaka.',
            everydayEquivalent: 'だめ / 〜なきゃだめ',
          },
          {
            expression: 'しんどい',
            segments: [{ text: 'しんどい' }],
            kind: 'dialect',
            explanation:
              'Originating in Kansai, しんどい captures that deep "worn out / tough / exhausting" feeling much more vividly than just 疲れた.',
            everydayEquivalent: '疲れた / 大変',
          },
        ],
        mood: 'surprised',
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_ja_osa_1',
    language: 'ja-OSA',
    text: 'ほんまに？めっちゃええやん！',
    segments: [{ text: 'ほんまに？' }, { text: 'めっちゃ' }, { text: 'ええやん！' }],
    meaning: 'Really? That’s awesome! (Osaka-ben)',
    note: 'Everyday enthusiastic Osaka reaction',
    source: 'penpal',
    conversationId,
    createdAt,
    familiarity: 'warming_up',
  }),
  everydayMoments: [
    {
      id: 'moment_ja_osa_dotonbori',
      language: 'ja-OSA',
      title: 'Dotonbori Takoyaki Stand',
      location: 'Dotonbori, Osaka',
      settingSummary: 'Ordering piping-hot takoyaki together by the lively neon canal.',
      scenarioPrompt:
        'You and the learner are standing at a bustling Dotonbori takoyaki stall in Osaka choosing sauce and toppings. Keep the banter warm and fun in Osaka-ben.',
      openingMessage: {
        role: 'penpal',
        text: '見てみ、焼きたてめっちゃ熱々やで！ソースとポン酢、どっちにする？',
        segments: [
          {
            text: '見てみ、',
            reading: 'みてみ、',
            parts: [{ text: '見', reading: 'み' }, { text: 'てみ、' }],
          },
          {
            text: '焼きたて',
            reading: 'やきたて',
            parts: [{ text: '焼', reading: 'や' }, { text: 'きたて' }],
          },
          { text: 'めっちゃ' },
          {
            text: '熱々',
            reading: 'あつあつ',
          },
          { text: 'やで！' },
          { text: 'ソース' },
          { text: 'と' },
          { text: 'ポン酢', reading: 'ぽんず' },
          { text: '、' },
          { text: 'どっち' },
          { text: 'にする？' },
        ],
        meaning: 'Look, fresh off the grill and piping hot! Sauce or ponzu, which are you getting?',
      },
      pocketPhrases: [
        {
          text: 'ソース多めで！',
          segments: [
            { text: 'ソース' },
            {
              text: '多めで！',
              reading: 'おおめで！',
              parts: [{ text: '多', reading: 'おお' }, { text: 'めで！' }],
            },
          ],
          meaning: 'Extra sauce please!',
        },
        {
          text: 'めっちゃうまいわ',
          segments: [{ text: 'めっちゃ' }, { text: 'うまいわ' }],
          meaning: 'This is ridiculously delicious!',
        },
      ],
    },
    {
      id: 'moment_ja_osa_shotengai',
      language: 'ja-OSA',
      title: 'Tenjinbashisuji Shopping Arcade',
      location: 'Tenma, Osaka',
      settingSummary: 'Strolling through Japan’s longest covered arcade chatting with friendly shopkeepers.',
      scenarioPrompt:
        'You and the learner are wandering through Tenjinbashisuji shopping street in Osaka, spotting fun local bargains and snacks.',
      openingMessage: {
        role: 'penpal',
        text: 'ここの商店街、歩くだけでめっちゃ楽しいやろ？何か探してるもんあるん？',
        segments: [
          { text: 'ここの' },
          { text: '商店街', reading: 'しょうてんがい' },
          { text: '、' },
          {
            text: '歩く',
            reading: 'あるく',
            parts: [{ text: '歩', reading: 'ある' }, { text: 'く' }],
          },
          { text: 'だけで' },
          { text: 'めっちゃ' },
          {
            text: '楽しい',
            reading: 'たのしい',
            parts: [{ text: '楽', reading: 'たの' }, { text: 'しい' }],
          },
          { text: 'やろ？' },
          { text: '何', reading: 'なに' },
          { text: 'か' },
          {
            text: '探してる',
            reading: 'さがしてる',
            parts: [{ text: '探', reading: 'さが' }, { text: 'してる' }],
          },
          { text: 'もんあるん？' },
        ],
        meaning:
          "Isn't this shopping arcade super fun just to walk through? Looking for anything specific?",
      },
      pocketPhrases: [
        {
          text: 'おおきに！',
          segments: [{ text: 'おおきに！' }],
          meaning: 'Thanks a bunch! (warm Osaka thank you)',
        },
        {
          text: 'ほんま安いなぁ',
          segments: [
            { text: 'ほんま' },
            {
              text: '安いなぁ',
              reading: 'やすいなぁ',
              parts: [{ text: '安', reading: 'やす' }, { text: 'いなぁ' }],
            },
          ],
          meaning: 'Whoa, that really is cheap!',
        },
      ],
    },
    {
      id: 'moment_ja_osa_comedy',
      language: 'ja-OSA',
      title: 'After a Namba Comedy Show',
      location: 'Namba, Osaka',
      settingSummary: 'Laughing over highlights after watching a live manzai comedy show.',
      scenarioPrompt:
        'You and the learner just came out of a live comedy show in Namba, Osaka. Chat warmly about favorite jokes and everyday funny moments.',
      openingMessage: {
        role: 'penpal',
        text: 'いやー、さっきの漫才ほんま笑ったわ！一番ツボやったんどこ？',
        segments: [
          { text: 'いやー、' },
          { text: 'さっきの' },
          { text: '漫才', reading: 'まんざい' },
          { text: 'ほんま' },
          {
            text: '笑ったわ！',
            reading: 'わらったわ！',
            parts: [{ text: '笑', reading: 'わら' }, { text: 'ったわ！' }],
          },
          { text: '一番', reading: 'いちばん' },
          { text: 'ツボ' },
          { text: 'やったん' },
          { text: 'どこ？' },
        ],
        meaning:
          'Man, that comedy duo really cracked me up! What part hit your funny bone the most?',
      },
      pocketPhrases: [
        {
          text: 'めっちゃおもろかった',
          segments: [{ text: 'めっちゃ' }, { text: 'おもろかった' }],
          meaning: 'That was hilarious! (Osaka-ben)',
        },
        {
          text: 'なんでやねん！',
          segments: [{ text: 'なんでやねん！' }],
          meaning: 'What the heck / Come on! (classic playful Osaka retort)',
        },
      ],
    },
    {
      id: 'moment_ja_osa_izakaya',
      language: 'ja-OSA',
      title: 'Cozy Ura-Namba Counter',
      location: 'Ura-Namba, Osaka',
      settingSummary: 'Unwinding at a friendly counter spot sharing small plates after a long day.',
      scenarioPrompt:
        'You and the learner are seated at a warm counter spot in Ura-Namba, Osaka catching up over drinks and snacks.',
      openingMessage: {
        role: 'penpal',
        text: 'お疲れさん！今日はゆっくり飲もうや。最初の一杯、何にする？',
        segments: [
          {
            text: 'お疲れさん！',
            reading: 'おつかれさん！',
            parts: [{ text: 'お' }, { text: '疲', reading: 'つか' }, { text: 'れさん！' }],
          },
          { text: '今日', reading: 'きょう' },
          { text: 'は' },
          { text: 'ゆっくり' },
          {
            text: '飲もうや。',
            reading: 'のもうや。',
            parts: [{ text: '飲', reading: 'の' }, { text: 'もうや。' }],
          },
          { text: '最初', reading: 'さいしょ' },
          { text: 'の' },
          { text: '一杯', reading: 'いっぱい' },
          { text: '、' },
          { text: '何', reading: 'なに' },
          { text: 'にする？' },
        ],
        meaning:
          "Good work today! Let's take it easy and have a drink. What's your first order?",
      },
      pocketPhrases: [
        {
          text: 'せやな、乾杯しよ！',
          segments: [
            { text: 'せやな、' },
            { text: '乾杯', reading: 'かんぱい' },
            { text: 'しよ！' },
          ],
          meaning: "Yeah, let's cheers!",
        },
        {
          text: 'おすすめある？',
          segments: [{ text: 'おすすめ' }, { text: 'ある？' }],
          meaning: 'Got any recommendations?',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_ja_osa_1',
      language: 'ja-OSA',
      text: 'ほんまに？それめっちゃええやん！',
      segments: [
        { text: 'ほんまに？' },
        { text: 'それ' },
        { text: 'めっちゃ' },
        { text: 'ええやん！' },
      ],
      meaning: 'Really? That’s super awesome! (Osaka-ben)',
      contextHint: 'Enthusiastic Kansai reaction',
      source: 'curated',
    },
    {
      id: 'curated_ja_osa_2',
      language: 'ja-OSA',
      text: 'ちょっと待って、なんでやねん！',
      segments: [
        { text: 'ちょっと' },
        {
          text: '待って、',
          reading: 'まって、',
          parts: [{ text: '待', reading: 'ま' }, { text: 'って、' }],
        },
        { text: 'なんでやねん！' },
      ],
      meaning: 'Hold on, what are you talking about?! (playful Osaka retort)',
      contextHint: 'Lighthearted tsukkomi timing',
      source: 'curated',
    },
    {
      id: 'curated_ja_osa_3',
      language: 'ja-OSA',
      text: 'ごめん、それまだわからへんねん。',
      segments: [
        { text: 'ごめん、' },
        { text: 'それ' },
        { text: 'まだ' },
        { text: 'わからへんねん。' },
      ],
      meaning: "Sorry, I still don't know that yet.",
      contextHint: 'Natural Osaka 〜へん negative + 〜ねん',
      source: 'curated',
    },
    {
      id: 'curated_ja_osa_4',
      language: 'ja-OSA',
      text: 'せやな、無理したらあかんで！',
      segments: [
        { text: 'せやな、' },
        { text: '無理', reading: 'むり' },
        { text: 'したら' },
        { text: 'あかんで！' },
      ],
      meaning: "Right, don't push yourself too hard!",
      contextHint: 'Caring Osaka friend phrasing',
      source: 'curated',
    },
    {
      id: 'curated_ja_osa_5',
      language: 'ja-OSA',
      text: 'ちゃうちゃう、こっちの話やで！',
      segments: [
        { text: 'ちゃうちゃう、' },
        { text: 'こっちの' },
        { text: '話', reading: 'はなし' },
        { text: 'やで！' },
      ],
      meaning: "No no, I'm talking about this one!",
      contextHint: 'Playful Osaka ちゃうちゃう ("nah / nope")',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'ほんまに？めっちゃええやん！',
      segments: [{ text: 'ほんまに？' }, { text: 'めっちゃ' }, { text: 'ええやん！' }],
      meaning: 'Really? That sounds awesome!',
      vibe: 'Warm Osaka hype',
    },
    {
      text: 'せやな、僕もそう思うわ。',
      segments: [
        { text: 'せやな、' },
        { text: '僕', reading: 'ぼく' },
        { text: 'も' },
        { text: 'そう' },
        {
          text: '思うわ。',
          reading: 'おもうわ。',
          parts: [{ text: '思', reading: 'おも' }, { text: 'うわ。' }],
        },
      ],
      meaning: 'Yeah, I think so too.',
      vibe: 'Agree warmly',
    },
    {
      text: '今日はけっこうのんびりしてたで。',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: 'けっこう' },
        { text: 'のんびり' },
        { text: 'してたで。' },
      ],
      meaning: 'I took it pretty easy today.',
      vibe: 'Share your day',
    },
    {
      text: 'そっちは最近どないなん？',
      segments: [
        { text: 'そっちは' },
        { text: '最近', reading: 'さいきん' },
        { text: 'どないなん？' },
      ],
      meaning: "How's life over there lately?",
      vibe: 'Ask back',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'sample_sign_ja_osa_takoyaki',
      language: 'ja-OSA',
      title: 'Dotonbori Takoyaki Lantern',
      subtitle: 'Osaka street food stall banner',
      location: 'Dotonbori, Osaka',
      headerTag: '本場大阪 · 名物',
      palette: {
        background: '#2E1414',
        surface: '#FFF6EC',
        border: '#C43E3E',
        ink: '#2E1414',
        mutedInk: '#7A4A4A',
        accent: '#C43E3E',
      },
      aspectRatio: 4 / 3,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ja-OSA',
        sceneSummary: 'Vibrant Osaka street-food stall banner advertising fresh takoyaki',
        fullTranslation: 'Authentic Osaka · Piping-Hot Takoyaki · Thank You Always (Ookini!)',
        blocks: [
          {
            id: 'b_ja_osa_1',
            originalText: '名物 たこ焼き',
            segments: [
              { text: '名物', reading: 'めいぶつ' },
              { text: ' ' },
              {
                text: 'たこ焼き',
                reading: 'たこやき',
                parts: [{ text: 'たこ' }, { text: '焼', reading: 'や' }, { text: 'き' }],
              },
            ],
            translation: 'Specialty Takoyaki',
            box: { ymin: 170, xmin: 140, ymax: 360, xmax: 860 },
            words: [
              {
                id: 'w_ja_osa_1',
                text: '名物',
                reading: 'めいぶつ',
                meaning: 'Local specialty / famous dish',
                box: { ymin: 190, xmin: 170, ymax: 340, xmax: 430 },
              },
              {
                id: 'w_ja_osa_2',
                text: 'たこ焼き',
                reading: 'たこやき',
                meaning: 'Takoyaki (octopus batter balls)',
                box: { ymin: 190, xmin: 460, ymax: 340, xmax: 830 },
              },
            ],
          },
          {
            id: 'b_ja_osa_2',
            originalText: 'まいど おおきに',
            segments: [{ text: 'まいど' }, { text: ' ' }, { text: 'おおきに' }],
            translation: 'Welcome / Thank you very much!',
            box: { ymin: 470, xmin: 140, ymax: 640, xmax: 860 },
            words: [
              {
                id: 'w_ja_osa_3',
                text: 'おおきに',
                meaning: 'Thank you! (warm Osaka/Kansai expression)',
                note: 'Short for 大きにありがとう — heard at shops and cafés all over Osaka.',
                box: { ymin: 490, xmin: 470, ymax: 620, xmax: 820 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'sample_sign_ja_osa_arcade',
      language: 'ja-OSA',
      title: 'Tenma Shotengai Special',
      subtitle: 'Neighborhood arcade hand-painted poster',
      location: 'Tenma, Osaka',
      headerTag: '天神橋筋商店街',
      palette: {
        background: '#2B2118',
        surface: '#FFFBF2',
        border: '#D97724',
        ink: '#2B2118',
        mutedInk: '#6E5B4B',
        accent: '#C43E3E',
      },
      aspectRatio: 4 / 3,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ja-OSA',
        sceneSummary: 'Cheerful Osaka arcade poster promoting today’s bakery discount',
        fullTranslation: 'Freshly Baked Bread · Super Cheap Today!',
        blocks: [
          {
            id: 'b_ja_osa_3',
            originalText: '焼きたてパン',
            segments: [
              {
                text: '焼きたて',
                reading: 'やきたて',
                parts: [{ text: '焼', reading: 'や' }, { text: 'きたて' }],
              },
              { text: 'パン' },
            ],
            translation: 'Freshly baked bread',
            box: { ymin: 190, xmin: 150, ymax: 360, xmax: 850 },
            words: [
              {
                id: 'w_ja_osa_4',
                text: '焼きたて',
                reading: 'やきたて',
                meaning: 'Freshly baked / right off the grill',
                box: { ymin: 210, xmin: 180, ymax: 340, xmax: 560 },
              },
            ],
          },
          {
            id: 'b_ja_osa_4',
            originalText: '本日めっちゃ安い',
            segments: [
              { text: '本日', reading: 'ほんじつ' },
              { text: 'めっちゃ' },
              {
                text: '安い',
                reading: 'やすい',
                parts: [{ text: '安', reading: 'やす' }, { text: 'い' }],
              },
            ],
            translation: 'Super cheap today!',
            box: { ymin: 480, xmin: 150, ymax: 650, xmax: 850 },
            words: [
              {
                id: 'w_ja_osa_5',
                text: 'めっちゃ',
                meaning: 'Super / totally / crazy (Kansai classic)',
                note: 'Born in Kansai and used everywhere in Osaka for warm emphasis.',
                box: { ymin: 500, xmin: 380, ymax: 630, xmax: 650 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_ja_osa_1',
      tier: 'first_words',
      promptText: 'まいど！元気？',
      segments: [{ text: 'まいど！' }, { text: '元気', reading: 'げんき' }, { text: '？' }],
      meaning: 'Hey there! How are you?',
      cue: 'Say hello or one easy word — standard Japanese or English is totally fine!',
    },
    {
      id: 'level_ja_osa_2',
      tier: 'seedling',
      promptText: '甘いもんと辛いもん、どっちが好きなん？',
      segments: [
        {
          text: '甘い',
          reading: 'あまい',
          parts: [{ text: '甘', reading: 'あま' }, { text: 'い' }],
        },
        { text: 'もんと' },
        {
          text: '辛い',
          reading: 'からい',
          parts: [{ text: '辛', reading: 'から' }, { text: 'い' }],
        },
        { text: 'もん、' },
        { text: 'どっち' },
        { text: 'が' },
        {
          text: '好きなん？',
          reading: 'すきなん？',
          parts: [{ text: '好', reading: 'す' }, { text: 'きなん？' }],
        },
      ],
      meaning: 'Sweet stuff or spicy stuff, which do you like better?',
      cue: 'Answer in one short sentence!',
    },
    {
      id: 'level_ja_osa_3',
      tier: 'growing',
      promptText: 'この前の休み、何してたん？',
      segments: [
        { text: 'この' },
        { text: '前', reading: 'まえ' },
        { text: 'の' },
        {
          text: '休み',
          reading: 'やすみ',
          parts: [{ text: '休', reading: 'やす' }, { text: 'み' }],
        },
        { text: '、' },
        { text: '何', reading: 'なに' },
        { text: 'してたん？' },
      ],
      meaning: 'What were you up to on your last day off?',
      cue: 'Share 1–2 casual sentences!',
    },
    {
      id: 'level_ja_osa_4',
      tier: 'conversational',
      promptText: '大阪来たら、一番やってみたいことって何なん？',
      segments: [
        { text: '大阪', reading: 'おおさか' },
        {
          text: '来たら',
          reading: 'きたら',
          parts: [{ text: '来', reading: 'き' }, { text: 'たら' }],
        },
        { text: '、' },
        { text: '一番', reading: 'いちばん' },
        { text: 'やってみたいことって' },
        { text: '何', reading: 'なん' },
        { text: 'なん？' },
      ],
      meaning: 'If you came to Osaka, what is the number-one thing you’d want to do?',
      cue: 'Tell Daiki a short story or plan!',
    },
    {
      id: 'level_ja_osa_5',
      tier: 'local',
      promptText: '最近思わず「なんでやねん！」ってツッコミたくなる出来事あった？',
      segments: [
        { text: '最近', reading: 'さいきん' },
        {
          text: '思わず',
          reading: 'おもわず',
          parts: [{ text: '思', reading: 'おも' }, { text: 'わず' }],
        },
        { text: '「なんでやねん！」って' },
        { text: 'ツッコミたくなる' },
        { text: '出来事', reading: 'できごと' },
        { text: 'あった？' },
      ],
      meaning:
        'Has anything happened lately that made you want to yell "What the heck?!" out loud?',
      cue: 'Go all out with natural Osaka storytelling!',
    },
  ],
  flashcards: [
    {
      id: 'fc_ja_osa_1',
      language: 'ja-OSA',
      frontText: 'ほんまに',
      frontSegments: [{ text: 'ほんまに' }],
      meaning: 'Really / truly (Osaka-ben for 本当に)',
      exampleText: 'ほんまに？それめっちゃすごいな！',
      exampleSegments: [
        { text: 'ほんまに？' },
        { text: 'それ' },
        { text: 'めっちゃ' },
        { text: 'すごいな！' },
      ],
      exampleMeaning: 'Really? That’s seriously amazing!',
    },
    {
      id: 'fc_ja_osa_2',
      language: 'ja-OSA',
      frontText: 'あかん',
      frontSegments: [{ text: 'あかん' }],
      meaning: 'No good / can’t do that (Osaka-ben for だめ)',
      exampleText: 'そんな無理したらあかんで！',
      exampleSegments: [
        { text: 'そんな' },
        { text: '無理', reading: 'むり' },
        { text: 'したら' },
        { text: 'あかんで！' },
      ],
      exampleMeaning: "You shouldn't push yourself that hard!",
    },
    {
      id: 'fc_ja_osa_3',
      language: 'ja-OSA',
      frontText: 'せやな',
      frontSegments: [{ text: 'せやな' }],
      meaning: 'Yeah, totally / right (Osaka-ben for そうだね)',
      exampleText: 'せやな、天気いいし歩こうや。',
      exampleSegments: [
        { text: 'せやな、' },
        { text: '天気', reading: 'てんき' },
        { text: 'いいし' },
        {
          text: '歩こうや。',
          reading: 'あるこうや。',
          parts: [{ text: '歩', reading: 'ある' }, { text: 'こうや。' }],
        },
      ],
      exampleMeaning: "Yeah, the weather's nice so let's walk.",
    },
    {
      id: 'fc_ja_osa_4',
      language: 'ja-OSA',
      frontText: 'おおきに',
      frontSegments: [{ text: 'おおきに' }],
      meaning: 'Thank you very much! (warm Kansai)',
      exampleText: 'わざわざありがとう、おおきに！',
      exampleSegments: [{ text: 'わざわざ' }, { text: 'ありがとう、' }, { text: 'おおきに！' }],
      exampleMeaning: 'Thanks for going out of your way — appreciate it!',
    },
    {
      id: 'fc_ja_osa_5',
      language: 'ja-OSA',
      frontText: 'ちゃうちゃう',
      frontSegments: [{ text: 'ちゃうちゃう' }],
      meaning: 'No no / that’s not it! (from 違う)',
      exampleText: 'ちゃうちゃう、僕が言いたかったんは逆やねん！',
      exampleSegments: [
        { text: 'ちゃうちゃう、' },
        { text: '僕', reading: 'ぼく' },
        { text: 'が' },
        {
          text: '言いたかったんは',
          reading: 'いいたかったんは',
          parts: [{ text: '言', reading: 'い' }, { text: 'いたかったんは' }],
        },
        { text: '逆', reading: 'ぎゃく' },
        { text: 'やねん！' },
      ],
      exampleMeaning: 'No no, I meant the exact opposite!',
    },
    {
      id: 'fc_ja_osa_6',
      language: 'ja-OSA',
      frontText: 'なんでやねん',
      frontSegments: [{ text: 'なんでやねん' }],
      meaning: 'Why on earth?! / Come on! (classic Osaka banter)',
      exampleText: 'え、なんでやねん！さっき行くって言うたやん！',
      exampleSegments: [
        { text: 'え、' },
        { text: 'なんでやねん！' },
        { text: 'さっき' },
        {
          text: '行く',
          reading: 'いく',
          parts: [{ text: '行', reading: 'い' }, { text: 'く' }],
        },
        { text: 'って' },
        {
          text: '言うたやん！',
          reading: 'いうたやん！',
          parts: [{ text: '言', reading: 'い' }, { text: 'うたやん！' }],
        },
      ],
      exampleMeaning: "Wait, come on! You just said you'd go!",
    },
    {
      id: 'fc_ja_osa_7',
      language: 'ja-OSA',
      frontText: 'おもろい',
      frontSegments: [{ text: 'おもろい' }],
      meaning: 'Funny / super interesting (Osaka-ben for 面白い)',
      exampleText: 'その話、めっちゃおもろいな！',
      exampleSegments: [
        { text: 'その' },
        { text: '話', reading: 'はなし' },
        { text: '、' },
        { text: 'めっちゃ' },
        { text: 'おもろいな！' },
      ],
      exampleMeaning: 'That story is hilarious!',
    },
  ],
  accentCards: [
    {
      id: 'accent_ja_osa_1',
      focusLabel: 'Kansai Pitch Inversion · 雨 vs 飴',
      targetPhrase: '雨やけど飴おいしいな',
      segments: [
        { text: '雨', reading: 'あめ' },
        { text: 'やけど' },
        { text: '飴', reading: 'あめ' },
        { text: 'おいしいな' },
      ],
      meaning: "It's raining, yet this candy is tasty",
      contrastPair: 'Osaka: 雨 あ↗め (low-high) vs. 飴 あ↘め (high-low) — opposite of Tokyo!',
      mouthFeelCue:
        'Flip your Tokyo instinct: start low on あ and lift gently onto め for 雨 (rain), then start higher on あ and glide down for 飴 (candy).',
    },
    {
      id: 'accent_ja_osa_2',
      focusLabel: 'Osaka "ありがとう" Lift',
      targetPhrase: 'ほんまありがとうな！',
      segments: [{ text: 'ほんま' }, { text: 'ありがとうな！' }],
      meaning: 'Thanks so much, really!',
      contrastPair: 'Tokyo: あ↗りが↘とう vs. Osaka: ありが↗とう (rises warmly on が)',
      mouthFeelCue:
        'Stay low and relaxed on あり, lift brightly onto が, and glide smoothly through とうな with warm open vowels.',
    },
    {
      id: 'accent_ja_osa_3',
      focusLabel: 'Full Voiced Osaka Vowels',
      targetPhrase: '大阪めっちゃ好きやで',
      segments: [
        { text: '大阪', reading: 'おおさか' },
        { text: 'めっちゃ' },
        {
          text: '好きやで',
          reading: 'すきやで',
          parts: [{ text: '好', reading: 'す' }, { text: 'きやで' }],
        },
      ],
      meaning: 'I really love Osaka!',
      contrastPair: 'Tokyo s(u)ki (whispered u) vs. Osaka すき (full warm u)',
      mouthFeelCue:
        'Keep your vocal cords gently humming on す in 好き instead of whispering it, then bounce smoothly into やで.',
    },
    {
      id: 'accent_ja_osa_4',
      focusLabel: 'Kansai Pitch Inversion · 橋 vs 箸',
      targetPhrase: '橋の近くで箸買うた',
      segments: [
        { text: '橋', reading: 'はし' },
        { text: 'の' },
        {
          text: '近く',
          reading: 'ちかく',
          parts: [{ text: '近', reading: 'ちか' }, { text: 'く' }],
        },
        { text: 'で' },
        { text: '箸', reading: 'はし' },
        {
          text: '買うた',
          reading: 'こうた',
          parts: [{ text: '買', reading: 'こ' }, { text: 'うた' }],
        },
      ],
      meaning: 'I bought chopsticks near the bridge',
      contrastPair: 'Osaka: 橋 (は↘し high-low) vs. 箸 (は↗し low-high)',
      mouthFeelCue:
        'Drop smoothly from high は down to し for 橋 (bridge), and start low rising up onto し for 箸 (chopsticks).',
    },
    {
      id: 'accent_ja_osa_5',
      focusLabel: 'Kansai 1-Beat Noun Lengthening',
      targetPhrase: '目ぇと手ぇ洗おか',
      segments: [
        { text: '目', reading: 'め' },
        { text: 'ぇと' },
        { text: '手', reading: 'て' },
        { text: 'ぇ' },
        {
          text: '洗おか',
          reading: 'あらおか',
          parts: [{ text: '洗', reading: 'あら' }, { text: 'おか' }],
        },
      ],
      meaning: 'Let’s wash our eyes and hands',
      contrastPair: 'Standard 目 (め, 1 beat) → Osaka 目ぇ (めー, 2 cozy beats)',
      mouthFeelCue:
        'Hold single-syllable nouns like 目 (me) and 手 (te) for a soft extra half-beat so they sound unmistakably Kansai.',
    },
    {
      id: 'accent_ja_osa_6',
      focusLabel: 'Osaka 〜やねん Story Ending',
      targetPhrase: 'それめっちゃええやん、行こうや！',
      segments: [
        { text: 'それ' },
        { text: 'めっちゃ' },
        { text: 'ええやん、' },
        {
          text: '行こうや！',
          reading: 'いこうや！',
          parts: [{ text: '行', reading: 'い' }, { text: 'こうや！' }],
        },
      ],
      meaning: "That's awesome, let's go!",
      contrastPair: 'ええやん (warm high-to-low glide) + 行こうや (friendly inviting rise)',
      mouthFeelCue:
        'Keep the long えー in ええやん smooth and open, then invite your friend warmly with a relaxed 行こうや.',
    },
  ],
  conjugationCards: [
    {
      id: 'conj_ja_osa_1',
      language: 'ja-OSA',
      infinitive: '食べる (たべる · to eat)',
      tenseLabel: 'Negative (Osaka 〜へん)',
      pronoun: 'I / Osaka-ben',
      promptSentence: '今日は甘いもん ___ で。',
      answerForm: '食べへん',
      fullSentence: '今日は甘いもん食べへんで。',
      fullSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        {
          text: '甘い',
          reading: 'あまい',
          parts: [{ text: '甘', reading: 'あま' }, { text: 'い' }],
        },
        { text: 'もん' },
        {
          text: '食べへんで。',
          reading: 'たべへんで。',
          parts: [{ text: '食', reading: 'た' }, { text: 'べへんで。' }],
        },
      ],
      meaning: "I'm not eating sweets today.",
      miniPattern: ['食べる', '食べへん', '食べへんかった', '食べてる'],
    },
    {
      id: 'conj_ja_osa_2',
      language: 'ja-OSA',
      infinitive: '分かる (わかる · to understand)',
      tenseLabel: 'Don’t know (Osaka わからへん)',
      pronoun: 'I / Osaka-ben',
      promptSentence: 'ごめん、それまだ ___ ねん。',
      answerForm: 'わからへん',
      fullSentence: 'ごめん、それまだわからへんねん。',
      fullSegments: [
        { text: 'ごめん、' },
        { text: 'それ' },
        { text: 'まだ' },
        { text: 'わからへんねん。' },
      ],
      meaning: "Sorry, I still don't know that.",
      miniPattern: ['わかる', 'わからへん', 'わかった', 'わかってる'],
    },
    {
      id: 'conj_ja_osa_3',
      language: 'ja-OSA',
      infinitive: '行く (いく · to go)',
      tenseLabel: 'Didn’t go (Osaka 行かへんかった)',
      pronoun: 'I / Osaka-ben',
      promptSentence: '雨やったから外に ___ わ。',
      answerForm: '行かへんかった',
      fullSentence: '雨やったから外に行かへんかったわ。',
      fullSegments: [
        { text: '雨', reading: 'あめ' },
        { text: 'やったから' },
        { text: '外', reading: 'そと' },
        { text: 'に' },
        {
          text: '行かへんかったわ。',
          reading: 'いかへんかったわ。',
          parts: [{ text: '行', reading: 'い' }, { text: 'かへんかったわ。' }],
        },
      ],
      meaning: "It was raining so I didn't go out.",
      miniPattern: ['行く', '行かへん', '行かへんかった', '行こうや'],
    },
    {
      id: 'conj_ja_osa_4',
      language: 'ja-OSA',
      infinitive: '買う (かう · to buy)',
      tenseLabel: 'Past u-euphony (Osaka 買うた / こうた)',
      pronoun: 'I / Osaka-ben',
      promptSentence: 'さっき商店街でパン ___ で！',
      answerForm: '買うた',
      fullSentence: 'さっき商店街でパン買うたで！',
      fullSegments: [
        { text: 'さっき' },
        { text: '商店街', reading: 'しょうてんがい' },
        { text: 'で' },
        { text: 'パン' },
        {
          text: '買うたで！',
          reading: 'こうたで！',
          parts: [{ text: '買', reading: 'こ' }, { text: 'うたで！' }],
        },
      ],
      meaning: 'I just bought bread at the shopping arcade!',
      miniPattern: ['買う', '買うた (こうた)', '買わへん', '買おうや'],
    },
    {
      id: 'conj_ja_osa_5',
      language: 'ja-OSA',
      infinitive: '言う (いう · to say)',
      tenseLabel: 'Said (Osaka 言うた / ゆうた)',
      pronoun: 'you / Osaka-ben',
      promptSentence: 'さっき行くって ___ やん！',
      answerForm: '言うた',
      fullSentence: 'さっき行くって言うたやん！',
      fullSegments: [
        { text: 'さっき' },
        {
          text: '行く',
          reading: 'いく',
          parts: [{ text: '行', reading: 'い' }, { text: 'く' }],
        },
        { text: 'って' },
        {
          text: '言うたやん！',
          reading: 'いうたやん！',
          parts: [{ text: '言', reading: 'い' }, { text: 'うたやん！' }],
        },
      ],
      meaning: "You just said you'd go!",
      miniPattern: ['言う', '言うた', '言わへん', '言うて'],
    },
    {
      id: 'conj_ja_osa_6',
      language: 'ja-OSA',
      infinitive: 'する (to do)',
      tenseLabel: 'Won’t do (Osaka せえへん)',
      pronoun: 'I / Osaka-ben',
      promptSentence: '今日は残業 ___ よ！',
      answerForm: 'せえへん',
      fullSentence: '今日は残業せえへんよ！',
      fullSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: '残業', reading: 'ざんぎょう' },
        { text: 'せえへんよ！' },
      ],
      meaning: "I'm not doing overtime today!",
      miniPattern: ['する', 'せえへん', 'したで', 'しよや'],
    },
    {
      id: 'conj_ja_osa_7',
      language: 'ja-OSA',
      infinitive: '来る (くる · to come)',
      tenseLabel: 'Not coming (Osaka 来えへん)',
      pronoun: 'he/she / Osaka-ben',
      promptSentence: 'バスまだ ___ なぁ。',
      answerForm: '来えへん',
      fullSentence: 'バスまだ来えへんなぁ。',
      fullSegments: [
        { text: 'バス' },
        { text: 'まだ' },
        {
          text: '来えへんなぁ。',
          reading: 'けえへんなぁ。',
          parts: [{ text: '来', reading: 'け' }, { text: 'えへんなぁ。' }],
        },
      ],
      meaning: "The bus still isn't here yet.",
      miniPattern: ['来る', '来えへん (けえへん)', '来たで', '来いよ'],
    },
    {
      id: 'conj_ja_osa_8',
      language: 'ja-OSA',
      infinitive: '見る (みる · to watch)',
      tenseLabel: 'Have a look! (Osaka 見てみ)',
      pronoun: 'you / friendly',
      promptSentence: 'この写真、ちょっと ___ ！',
      answerForm: '見てみ',
      fullSentence: 'この写真、ちょっと見てみ！',
      fullSegments: [
        { text: 'この' },
        { text: '写真', reading: 'しゃしん' },
        { text: '、' },
        { text: 'ちょっと' },
        {
          text: '見てみ！',
          reading: 'みてみ！',
          parts: [{ text: '見', reading: 'み' }, { text: 'てみ！' }],
        },
      ],
      meaning: 'Hey, take a look at this photo!',
      miniPattern: ['見る', '見てみ', '見いへん', '見たで'],
    },
    {
      id: 'conj_ja_osa_9',
      language: 'ja-OSA',
      infinitive: '知る (しる · to know)',
      tenseLabel: 'No idea (Osaka 知らん)',
      pronoun: 'I / Osaka-ben',
      promptSentence: 'えっ、その店まだ ___ わ！',
      answerForm: '知らん',
      fullSentence: 'えっ、その店まだ知らんわ！',
      fullSegments: [
        { text: 'えっ、' },
        { text: 'その' },
        { text: '店', reading: 'みせ' },
        { text: 'まだ' },
        {
          text: '知らんわ！',
          reading: 'しらんわ！',
          parts: [{ text: '知', reading: 'し' }, { text: 'らんわ！' }],
        },
      ],
      meaning: "Whoa, I don't know that shop yet!",
      miniPattern: ['知る', '知ってる', '知らん', '知らんかった'],
    },
    {
      id: 'conj_ja_osa_10',
      language: 'ja-OSA',
      infinitive: '寝る (ねる · to sleep)',
      tenseLabel: 'Gotta sleep (Osaka 寝なあかん)',
      pronoun: 'I / Osaka-ben',
      promptSentence: '明日早いし、もう ___ わ。',
      answerForm: '寝なあかん',
      fullSentence: '明日早いし、もう寝なあかんわ。',
      fullSegments: [
        { text: '明日', reading: 'あした' },
        {
          text: '早いし、',
          reading: 'はやいし、',
          parts: [{ text: '早', reading: 'はや' }, { text: 'いし、' }],
        },
        { text: 'もう' },
        {
          text: '寝なあかんわ。',
          reading: 'ねなあかんわ。',
          parts: [{ text: '寝', reading: 'ね' }, { text: 'なあかんわ。' }],
        },
      ],
      meaning: 'I have an early morning tomorrow so I gotta sleep.',
      miniPattern: ['寝る', '寝なあかん', '寝えへん', '寝たで'],
    },
    {
      id: 'conj_ja_osa_11',
      language: 'ja-OSA',
      infinitive: '飲む (のむ · to drink)',
      tenseLabel: 'Let’s drink! (Osaka 飲もうや)',
      pronoun: 'we / friendly',
      promptSentence: '仕事終わったらお茶でも ___ ！',
      answerForm: '飲もうや',
      fullSentence: '仕事終わったらお茶でも飲もうや！',
      fullSegments: [
        { text: '仕事', reading: 'しごと' },
        {
          text: '終わったら',
          reading: 'おわったら',
          parts: [{ text: '終', reading: 'お' }, { text: 'わったら' }],
        },
        {
          text: 'お茶',
          reading: 'おちゃ',
          parts: [{ text: 'お' }, { text: '茶', reading: 'ちゃ' }],
        },
        { text: 'でも' },
        {
          text: '飲もうや！',
          reading: 'のもうや！',
          parts: [{ text: '飲', reading: 'の' }, { text: 'もうや！' }],
        },
      ],
      meaning: "Once work wraps up, let's grab tea or something!",
      miniPattern: ['飲む', '飲もうや', '飲まへん', '飲んでるで'],
    },
    {
      id: 'conj_ja_osa_12',
      language: 'ja-OSA',
      infinitive: '〜だ / です (copula)',
      tenseLabel: 'Warm sharing (Osaka 〜やねん)',
      pronoun: 'storytelling / Osaka',
      promptSentence: '実は今日、誕生日 ___ ！',
      answerForm: 'やねん',
      fullSentence: '実は今日、誕生日やねん！',
      fullSegments: [
        { text: '実', reading: 'じつ' },
        { text: 'は' },
        { text: '今日', reading: 'きょう' },
        { text: '、' },
        { text: '誕生日', reading: 'たんじょうび' },
        { text: 'やねん！' },
      ],
      meaning: "Actually, today's my birthday!",
      miniPattern: ['〜やで', '〜やねん', '〜やった', '〜やろ？'],
    },
  ],
  offlineEchoDemoCoach: jaOsaOfflineEchoDemoCoach,
};
