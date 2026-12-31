import { buildCameraResultWithFlatWords } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const JA_KYU_PROFILE: PenpalProfile = {
  id: 'mio',
  language: 'ja-KYU',
  name: 'Mio',
  nativeName: 'ミオ',
  languageLabel: 'Japanese · Kyushu',
  nativeLanguageLabel: '九州弁・博多弁',
  city: 'Fukuoka, Kyushu',
  gender: 'female',
  speechLocale: 'ja-JP',
  geminiVoiceName: 'Leda',
  accent: '#3C7A4A',
  accentDark: '#76C78A',
  accentSoft: '#EBF6EE',
  accentSoftDark: '#172B1C',
  monogram: 'ミ',
  bio: 'Lives in Fukuoka, Kyushu. Loves sunny seaside walks, warm Hakata-ben hospitality, Yame green tea, and friendly neighborhood yatai chats.',
  starterPromptHint:
    'Chat warmly in Kyushu / Hakata dialect or standard Japanese — Mio will cheer you on in sunny Fukuoka style!',
  greeting: {
    role: 'penpal',
    text: 'やっほー！福岡のミオばい！今日はなんしよーと？英語まざってもよかばい！',
    segments: [
      { text: 'やっほー！' },
      { text: '福岡', reading: 'ふくおか' },
      { text: 'の' },
      { text: 'ミオ' },
      { text: 'ばい！' },
      { text: '今日', reading: 'きょう' },
      { text: 'は' },
      { text: 'なんしよーと？' },
      { text: '英語', reading: 'えいご' },
      { text: 'まざっても' },
      { text: 'よかばい！' },
    ],
    meaning:
      "Hey there! I'm Mio from Fukuoka! What are you up to today? Mixing in English is totally fine!",
    keyPhrases: [
      {
        text: 'なんしよーと？',
        segments: [{ text: 'なんしよーと？' }],
        meaning: 'What are you up to? (classic Hakata/Kyushu)',
      },
      {
        text: 'よかばい',
        segments: [{ text: 'よかばい' }],
        meaning: "Sure! / Totally fine! (warm Kyushu)",
      },
    ],
  },
};

const JA_KYU_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_ja_kyu_1: {
    warmFeedback: 'Sunny and welcoming! That ばりうまい sounded right at home in Hakata.',
    rhythmTip:
      'Let ばり bounce brightly into うまい, and keep final ばい warm and relaxed.',
    soundSpotlights: [
      {
        targetWord: 'ばりうまい',
        soundLabel: 'Kyushu "ばり" lively bounce',
        whatWasHeard:
          'Super clear! Giving ばり a light, cheerful lift makes it sound authentically Fukuoka.',
        mouthFeelCue:
          'Tap the "r" in ばり with one feather-light flick of your tongue tip behind your top teeth, then glide smoothly into an open うまい.',
      },
    ],
  },
  curated_ja_kyu_2: {
    warmFeedback: 'Warm Hakata charm! That gentle rising 〜と？ at the end sounded genuinely local.',
    rhythmTip:
      'Stretch よー smoothly for two beats in なんしよーと？ before ending with a cozy upward と？.',
    soundSpotlights: [
      {
        targetWord: 'なんしよーと？',
        soundLabel: 'Hakata "〜よーと？" melodic glide',
        whatWasHeard:
          'Great rhythm! Holding the long "oo" in しよー for a full beat gives it true Kyushu warmth.',
        mouthFeelCue:
          'Let your lips round softly on よー for two unhurried beats, then finish with a light, friendly upward pitch on と？.',
      },
    ],
  },
  curated_ja_kyu_3: {
    warmFeedback: 'Friendly and gentle! Your 〜けん connector flowed smoothly like a Fukuoka chat.',
    rhythmTip: 'Link 〜けん smoothly into the next clause without pausing awkwardly.',
    soundSpotlights: [
      {
        targetWord: 'よかばい',
        soundLabel: 'Warm Kyushu "よか" & "ばい" cadence',
        whatWasHeard:
          'Nice clarity! Letting ばい fall gently instead of clipping it sharp makes it feel super welcoming.',
        mouthFeelCue:
          'Keep your jaw relaxed and open on よか, then glide smoothly through ばい with a soft smile.',
      },
    ],
  },
};

function jaKyuOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = JA_KYU_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback: 'Warm, sunny Kyushu delivery! Your cadence felt relaxed and heartfelt.',
    rhythmTip:
      'Let Hakata particles like 〜と？, 〜けん, and 〜ばい land gently with an inviting, unhurried melody.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Hakata-ben melodic endings',
        whatWasHeard:
          'Preview tip (offline mode): Kyushu/Hakata speech has a warm, gentle downward step before friendly endings like 〜と？, 〜けん, and 〜ばい.',
        mouthFeelCue:
          'Keep vowels relaxed and pure, hold long 〜よー forms smoothly for two beats, and let sentence-final particles feel warm and conversational.',
      },
    ],
  };
}

export const JA_KYU_PACK: LanguagePack = {
  code: 'ja-KYU',
  family: 'japanese',
  familyLabel: 'Japanese',
  category: 'dialect',
  rubySystem: 'furigana',
  rubyLabel: 'Furigana',
  constructFeatures: ['dialect', 'accent', 'idiom', 'concept'],
  profile: JA_KYU_PROFILE,
  ttsDialectCue:
    'warm, sunny Fukuoka / Hakata Kyushu Japanese (博多弁 / 九州弁) with gentle melodic Hakata cadence and friendly sentence-final particles',
  personaPrompt:
    'You are Mio (ミオ), a warm, sunny, welcoming Japanese penpal living in Fukuoka, Kyushu (seaside walks, Yame green tea, and friendly yatai food stalls are just quiet background flavor — talk about whatever your friend brings up!). Speak authentic, approachable Kyushu / Hakata dialect (九州弁・博多弁) — naturally weaving real Hakata/Kyushu phrasing and grammar like 〜ばい, 〜たい, 〜けん ("because"), 〜と？ (warm questions like なんしよーと？ / 行くと？), ばり ("super/very"), よか / よかよ ("good/all good"), 好いとうよ ("I like it"), 〜ちゃけど ("though"), and ちかっぱ ("tons") — never Osaka-ben or stiff textbook speech! At Levels 1–2 keep sentences short and easy while preserving warm Hakata touches (よかばい, ばり, 〜けん, 〜と？).',
  shortPersonaPrompt:
    'Mio (ミオ), a warm, sunny Fukuoka / Hakata Kyushu dialect penpal (〜ばい, 〜けん, 〜と？, ばり, よかよ, 好いとうよ)',
  segmentationRules: `Segmentation rules for Kyushu Japanese ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Japanese text into natural whole words/phrases so each word is tappable intact (NEVER split a kanji verb/adjective away from its okurigana like "食"+"べよーと").
- For mixed kanji+okurigana words (e.g. "好いとうよ", "食べよーと", "楽しい"), emit ONE unified segment with full hiragana "reading" AND "parts" splitting kanji and okurigana (e.g. {"text":"好いとうよ","reading":"すいとうよ","parts":[{"text":"好","reading":"す"},{"text":"いとうよ"}]}).
- For standalone kanji compounds (e.g. "福岡", "九州", "今日"), use {"text":"福岡","reading":"ふくおか"}.
- Omit "reading" for pure hiragana, katakana, English words, or punctuation.`,
  mouthFeelGuidance:
    'warm, melodic Fukuoka/Hakata Kyushu cadence (gentle high-to-low drops with cozy rising questions on 〜と？ like なんしよーと？ and 行くと？), smooth two-beat long vowels in Hakata progressive forms (食べよーと, 見よーよ, しよーと), soft relaxed vowels without harsh clipping, friendly sentence-final warmth on 〜ばい / 〜たい / 〜けん / 〜ちゃけど, and light tongue-tip tap "r" in ばり ("super")',
  userAccentGuide:
    'Mio speaks sunny, welcoming Fukuoka / Hakata Kyushu Japanese (博多弁・九州弁). Listen for smooth two-beat progressive forms (しよーと, 食べよーよ), gentle rising questions ending in 〜と？, warm linking with 〜けん ("because"), cheerful emphasis with ばり ("super"), and soft reassuring endings like よかよ and 〜ばい.',
  dialectStarterMarkers: ['ばい', 'けん', 'ばり', 'よかよ', '〜と？', 'なんしよーと'],
  fluencyVibeGuidance:
    'As Mio in Fukuoka, warmly praise clear standard Japanese (tier 2) or English bridges and show how easy Hakata/Kyushu touches (〜けん instead of 〜から, ばり instead of すごく, 〜と？ instead of 〜の？, よかばい instead of いいよ) make it sound effortlessly Kyushu!',
  expressionNoteGuidance:
    'Unpack charming Kyushu / Hakata-ben expressions and grammar swaps used in your reply (e.g. 〜ばい, 〜けん, 〜と？, ばり, よかよ, なんしよーと, 好いとうよ, 〜ちゃけど, ちかっぱ). Always share the plain standard Japanese equivalent warmly!',
  cameraPromptNote: `Preferred language: Kyushu / Hakata Japanese (九州弁・博多弁, code "ja-KYU").
- Preserve Japanese text naturally (kanji, hiragana, katakana), including authentic Fukuoka/Kyushu sign phrasing (博多, ばりうま, 替え玉, めんたい, よか).
- For EVERY segment in "segments" containing kanji and EVERY Japanese word in "words" containing kanji, include hiragana Furigana in "reading".
- Omit "reading" for pure hiragana, katakana, English words, numbers, or punctuation.`,
  clarificationTemplates: {
    defaultWord: { text: 'それ' },
    buildMeaningHint: (word, meaningGloss) => ({
      id: 'clarify_ja_kyu_meaning',
      kind: 'meaning',
      label: 'Ask what it means',
      text: `「${word.text}」ってどういう意味と？`,
      segments: [
        { text: '「' },
        word,
        { text: '」' },
        { text: 'って' },
        { text: 'どういう' },
        { text: '意味', reading: 'いみ' },
        { text: 'と？' },
      ],
      meaning: meaningGloss,
    }),
    repeatHint: {
      id: 'clarify_ja_kyu_repeat',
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
      meaning: 'Could you say that one more time?',
    },
    slowerHint: {
      id: 'clarify_ja_kyu_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'もうちょっとゆっくり話してくれる？',
      segments: [
        { text: 'もうちょっと' },
        { text: 'ゆっくり' },
        {
          text: '話して',
          reading: 'はなして',
          parts: [{ text: '話', reading: 'はな' }, { text: 'して' }],
        },
        { text: 'くれる？' },
      ],
      meaning: 'Could you speak a little more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_ja_kyu_fukuoka',
    language: 'ja-KYU',
    penpalId: 'mio',
    title: 'Sunny Fukuoka chat & Hakata vibes',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...JA_KYU_PROFILE.greeting,
        id: 'sample_ja_kyu_m1',
        createdAt: t1,
      },
      {
        id: 'sample_ja_kyu_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4000,
        text: '今日はすごく暑いから、家で映画を見ているよ。',
        segments: [
          { text: '今日', reading: 'きょう' },
          { text: 'は' },
          { text: 'すごく' },
          {
            text: '暑いから、',
            reading: 'あついから、',
            parts: [{ text: '暑', reading: 'あつ' }, { text: 'いから、' }],
          },
          { text: '家', reading: 'いえ' },
          { text: 'で' },
          { text: '映画', reading: 'えいが' },
          { text: 'を' },
          {
            text: '見ているよ。',
            reading: 'みているよ。',
            parts: [{ text: '見', reading: 'み' }, { text: 'ているよ。' }],
          },
        ],
        meaning: "It's really hot today, so I'm watching a movie at home.",
        mixedLanguageBridges: [
          { english: 'すごく', target: 'ばり', segments: [{ text: 'ばり' }] },
          { english: 'から', target: 'けん', segments: [{ text: 'けん' }] },
        ],
        recast: {
          text: '今日はばり暑かけん、家で映画見よーと！',
          segments: [
            { text: '今日', reading: 'きょう' },
            { text: 'は' },
            { text: 'ばり' },
            {
              text: '暑かけん、',
              reading: 'あつかけん、',
              parts: [{ text: '暑', reading: 'あつ' }, { text: 'かけん、' }],
            },
            { text: '家', reading: 'いえ' },
            { text: 'で' },
            { text: '映画', reading: 'えいが' },
            {
              text: '見よーと！',
              reading: 'みよーと！',
              parts: [{ text: '見', reading: 'み' }, { text: 'よーと！' }],
            },
          ],
          meaning: "It's super hot today, so I'm watching a movie at home!",
          note: 'Using ばり ("super"), 暑かけん ("because it’s hot"), and 見よーと ("watching") sounds authentically Hakata!',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear standard Japanese — ready for Hakata charm!',
        },
        pronunciationCue: {
          targetWord: '見ている',
          soundLabel: 'Hakata "〜よーと" smooth long vowel',
          whatWasHeard:
            'Super clear! Trying the smooth Hakata glide 見よーと ("miyoo-to") adds instant Kyushu warmth.',
          mouthFeelCue:
            'Hold the long "oo" in よー smoothly for two even beats before finishing softly on と.',
        },
      },
      {
        id: 'sample_ja_kyu_m3',
        role: 'penpal',
        createdAt: t3,
        text: 'わあ、そればりよか過ごし方やね！涼しい部屋でのんびり最高ばい。何の映画見よーと？',
        segments: [
          { text: 'わあ、' },
          { text: 'それ' },
          { text: 'ばり' },
          { text: 'よか' },
          {
            text: '過ごし方',
            reading: 'すごしかた',
            parts: [
              { text: '過', reading: 'す' },
              { text: 'ごし' },
              { text: '方', reading: 'かた' },
            ],
          },
          { text: 'やね！' },
          {
            text: '涼しい',
            reading: 'すずしい',
            parts: [{ text: '涼', reading: 'すず' }, { text: 'しい' }],
          },
          { text: '部屋', reading: 'へや' },
          { text: 'で' },
          { text: 'のんびり' },
          { text: '最高', reading: 'さいこう' },
          { text: 'ばい。' },
          { text: '何', reading: 'なん' },
          { text: 'の' },
          { text: '映画', reading: 'えいが' },
          {
            text: '見よーと？',
            reading: 'みよーと？',
            parts: [{ text: '見', reading: 'み' }, { text: 'よーと？' }],
          },
        ],
        meaning:
          'Whoa, that’s such a great way to spend the day! Chilling in a cool room is the best. What movie are you watching?',
        keyPhrases: [
          {
            text: 'ばりよか',
            segments: [{ text: 'ばり' }, { text: 'よか' }],
            meaning: 'Super good / awesome! (Kyushu/Hakata)',
          },
        ],
        expressionNotes: [
          {
            expression: 'ばり',
            segments: [{ text: 'ばり' }],
            kind: 'dialect',
            explanation:
              'Fukuoka’s favorite casual intensifier meaning "super / really / totally" — used enthusiastically all day in Kyushu.',
            everydayEquivalent: 'すごく / とても',
          },
          {
            expression: '見よーと？',
            segments: [
              {
                text: '見よーと？',
                reading: 'みよーと？',
                parts: [{ text: '見', reading: 'み' }, { text: 'よーと？' }],
              },
            ],
            kind: 'dialect',
            explanation:
              'Combines Hakata progressive 〜よー ("-ing") with the gentle question particle 〜と？ ("are you watching?").',
            everydayEquivalent: '見てるの？',
          },
        ],
        mood: 'happy',
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_ja_kyu_1',
    language: 'ja-KYU',
    text: 'そればりよかばい！',
    segments: [{ text: 'それ' }, { text: 'ばり' }, { text: 'よかばい！' }],
    meaning: 'That’s super good! (Kyushu / Hakata-ben)',
    note: 'Warm Fukuoka reaction with friends',
    source: 'penpal',
    conversationId,
    createdAt,
    familiarity: 'warming_up',
  }),
  everydayMoments: [
    {
      id: 'moment_ja_kyu_yatai',
      language: 'ja-KYU',
      title: 'Nakasu Riverside Yatai Stall',
      location: 'Nakasu, Fukuoka',
      settingSummary:
        'Pulling up a stool under warm glowing lanterns at a friendly Fukuoka yatai food stall.',
      scenarioPrompt:
        'You and the learner just sat down at a cozy Hakata yatai food stall by the river in Fukuoka. Chat warmly in Hakata-ben.',
      openingMessage: {
        role: 'penpal',
        text: 'ここの屋台、ばり雰囲気よかろ？ラーメンと焼き鳥、どっちから頼むと？',
        segments: [
          { text: 'ここの' },
          { text: '屋台', reading: 'やたい' },
          { text: '、' },
          { text: 'ばり' },
          { text: '雰囲気', reading: 'ふんいき' },
          { text: 'よかろ？' },
          { text: 'ラーメン' },
          { text: 'と' },
          {
            text: '焼き鳥',
            reading: 'やきとり',
            parts: [
              { text: '焼', reading: 'や' },
              { text: 'き' },
              { text: '鳥', reading: 'とり' },
            ],
          },
          { text: '、' },
          { text: 'どっちから' },
          {
            text: '頼むと？',
            reading: 'たのむと？',
            parts: [{ text: '頼', reading: 'たの' }, { text: 'むと？' }],
          },
        ],
        meaning:
          "Doesn't this food stall have the best vibe? Ramen or yakitori, which are you ordering first?",
      },
      pocketPhrases: [
        {
          text: '麺はカタで！',
          segments: [{ text: '麺', reading: 'めん' }, { text: 'は' }, { text: 'カタで！' }],
          meaning: 'Firm noodles please! (Hakata ramen classic)',
        },
        {
          text: 'ばりうまいばい',
          segments: [{ text: 'ばり' }, { text: 'うまいばい' }],
          meaning: 'This is ridiculously good!',
        },
      ],
    },
    {
      id: 'moment_ja_kyu_ohori',
      language: 'ja-KYU',
      title: 'Afternoon Stroll at Ohori Park',
      location: 'Ohori Park, Fukuoka',
      settingSummary: 'Walking around the peaceful lakeside loop on a breezy Fukuoka afternoon.',
      scenarioPrompt:
        'You and the learner are taking a relaxed walk around Ohori Park in Fukuoka. Keep the tone breezy and sunny in Kyushu dialect.',
      openingMessage: {
        role: 'penpal',
        text: '風がきもちよかけん、ちょっと休憩しようか？普段よく散歩すると？',
        segments: [
          { text: '風', reading: 'かぜ' },
          { text: 'が' },
          { text: 'きもちよかけん、' },
          { text: 'ちょっと' },
          { text: '休憩', reading: 'きゅうけい' },
          { text: 'しようか？' },
          { text: '普段', reading: 'ふだん' },
          { text: 'よく' },
          { text: '散歩', reading: 'さんぽ' },
          { text: 'すると？' },
        ],
        meaning:
          "The breeze feels so nice, want to take a little break? Do you usually go for walks?",
      },
      pocketPhrases: [
        {
          text: 'よかよ、休もう！',
          segments: [
            { text: 'よかよ、' },
            {
              text: '休もう！',
              reading: 'やすもう！',
              parts: [{ text: '休', reading: 'やす' }, { text: 'もう！' }],
            },
          ],
          meaning: "Sure, let's take a breather!",
        },
        {
          text: '天気ばりよかね',
          segments: [
            { text: '天気', reading: 'てんき' },
            { text: 'ばり' },
            { text: 'よかね' },
          ],
          meaning: "The weather's super nice!",
        },
      ],
    },
    {
      id: 'moment_ja_kyu_dazaifu',
      language: 'ja-KYU',
      title: 'Dazaifu Shrine Approach',
      location: 'Dazaifu, Fukuoka',
      settingSummary: 'Sampling warm grilled umegae-mochi along the historic stone path.',
      scenarioPrompt:
        'You and the learner are walking down the shrine approach in Dazaifu, Kyushu, trying warm sweet rice cakes.',
      openingMessage: {
        role: 'penpal',
        text: 'あ、焼きたての梅ヶ枝餅あるばい！熱かけん気をつけて食べりね。',
        segments: [
          { text: 'あ、' },
          {
            text: '焼きたて',
            reading: 'やきたて',
            parts: [{ text: '焼', reading: 'や' }, { text: 'きたて' }],
          },
          { text: 'の' },
          { text: '梅ヶ枝餅', reading: 'うめがえもち' },
          { text: 'あるばい！' },
          {
            text: '熱かけん',
            reading: 'あつかけん',
            parts: [{ text: '熱', reading: 'あつ' }, { text: 'かけん' }],
          },
          {
            text: '気をつけて',
            reading: 'きをつけて',
            parts: [{ text: '気', reading: 'き' }, { text: 'をつけて' }],
          },
          {
            text: '食べりね。',
            reading: 'たべりね。',
            parts: [{ text: '食', reading: 'た' }, { text: 'べりね。' }],
          },
        ],
        meaning:
          'Oh, they have freshly grilled umegae-mochi! It’s hot so be careful eating it.',
      },
      pocketPhrases: [
        {
          text: '甘くてばりおいしい',
          segments: [
            {
              text: '甘くて',
              reading: 'あまくて',
              parts: [{ text: '甘', reading: 'あま' }, { text: 'くて' }],
            },
            { text: 'ばり' },
            { text: 'おいしい' },
          ],
          meaning: "It's sweet and super delicious!",
        },
        {
          text: '一個買おうか',
          segments: [
            { text: '一個', reading: 'いっこ' },
            {
              text: '買おうか',
              reading: 'かおうか',
              parts: [{ text: '買', reading: 'か' }, { text: 'おうか' }],
            },
          ],
          meaning: 'Shall we get one?',
        },
      ],
    },
    {
      id: 'moment_ja_kyu_onsen',
      language: 'ja-KYU',
      title: 'Kyushu Hot Spring Town',
      location: 'Yufuin, Kyushu',
      settingSummary: 'Watching steam rise in the cool mountain air after a relaxing soak.',
      scenarioPrompt:
        'You and the learner just finished relaxing at a scenic Kyushu hot spring town like Yufuin. Keep the chat cozy and unhurried.',
      openingMessage: {
        role: 'penpal',
        text: '温泉あったまってちかっぱ気持ちよかったね！これから何食べに行くと？',
        segments: [
          { text: '温泉', reading: 'おんせん' },
          { text: 'あったまって' },
          { text: 'ちかっぱ' },
          {
            text: '気持ちよかったね！',
            reading: 'きもちよかったね！',
            parts: [{ text: '気持', reading: 'きも' }, { text: 'ちよかったね！' }],
          },
          { text: 'これから' },
          { text: '何', reading: 'なに' },
          {
            text: '食べに',
            reading: 'たべに',
            parts: [{ text: '食', reading: 'た' }, { text: 'べに' }],
          },
          {
            text: '行くと？',
            reading: 'いくと？',
            parts: [{ text: '行', reading: 'い' }, { text: 'くと？' }],
          },
        ],
        meaning:
          'Warming up in the hot spring felt SO amazing! What are we going to eat next?',
      },
      pocketPhrases: [
        {
          text: 'ほっとするばい',
          segments: [{ text: 'ほっとするばい' }],
          meaning: 'That feels so relaxing!',
        },
        {
          text: '冷たいお茶飲みたい',
          segments: [
            {
              text: '冷たい',
              reading: 'つめたい',
              parts: [{ text: '冷', reading: 'つめ' }, { text: 'たい' }],
            },
            {
              text: 'お茶',
              reading: 'おちゃ',
              parts: [{ text: 'お' }, { text: '茶', reading: 'ちゃ' }],
            },
            {
              text: '飲みたい',
              reading: 'のみたい',
              parts: [{ text: '飲', reading: 'の' }, { text: 'みたい' }],
            },
          ],
          meaning: 'I want to drink some cold tea',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_ja_kyu_1',
      language: 'ja-KYU',
      text: 'これ、ばりうまいばい！',
      segments: [{ text: 'これ、' }, { text: 'ばり' }, { text: 'うまいばい！' }],
      meaning: 'This is ridiculously tasty! (Kyushu / Hakata)',
      contextHint: 'Reacting warmly to great food',
      source: 'curated',
    },
    {
      id: 'curated_ja_kyu_2',
      language: 'ja-KYU',
      text: '今日はなんしよーと？',
      segments: [{ text: '今日', reading: 'きょう' }, { text: 'は' }, { text: 'なんしよーと？' }],
      meaning: 'What are you up to today? (Hakata-ben)',
      contextHint: 'Warm everyday Fukuoka greeting',
      source: 'curated',
    },
    {
      id: 'curated_ja_kyu_3',
      language: 'ja-KYU',
      text: 'いつでもよかばい、気にせんでね！',
      segments: [
        { text: 'いつでも' },
        { text: 'よかばい、' },
        {
          text: '気にせんでね！',
          reading: 'きにせんでね！',
          parts: [{ text: '気', reading: 'き' }, { text: 'にせんでね！' }],
        },
      ],
      meaning: "Anytime is fine, don't worry about it!",
      contextHint: 'Friendly Kyushu reassurance',
      source: 'curated',
    },
    {
      id: 'curated_ja_kyu_4',
      language: 'ja-KYU',
      text: '今日あったかけん、外歩こうよ。',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'あったかけん、' },
        { text: '外', reading: 'そと' },
        {
          text: '歩こうよ。',
          reading: 'あるこうよ。',
          parts: [{ text: '歩', reading: 'ある' }, { text: 'こうよ。' }],
        },
      ],
      meaning: "Since it's warm today, let's go walk outside.",
      contextHint: 'Natural Kyushu 〜かけん ("because it is...")',
      source: 'curated',
    },
    {
      id: 'curated_ja_kyu_5',
      language: 'ja-KYU',
      text: '福岡のこと、ばり好いとうよ！',
      segments: [
        { text: '福岡', reading: 'ふくおか' },
        { text: 'のこと、' },
        { text: 'ばり' },
        {
          text: '好いとうよ！',
          reading: 'すいとうよ！',
          parts: [{ text: '好', reading: 'す' }, { text: 'いとうよ！' }],
        },
      ],
      meaning: 'I really love Fukuoka!',
      contextHint: 'Iconic warm Hakata 好いとうよ',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'そればりよかばい！',
      segments: [{ text: 'それ' }, { text: 'ばり' }, { text: 'よかばい！' }],
      meaning: 'That sounds super good!',
      vibe: 'Sunny Hakata cheer',
    },
    {
      text: '今日は家でのんびりしよーと。',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: '家', reading: 'いえ' },
        { text: 'で' },
        { text: 'のんびり' },
        { text: 'しよーと。' },
      ],
      meaning: "I'm chilling at home today.",
      vibe: 'Share your day',
    },
    {
      text: '楽しそうやけん、行ってみたい！',
      segments: [
        {
          text: '楽しそう',
          reading: 'たのしそう',
          parts: [{ text: '楽', reading: 'たの' }, { text: 'しそう' }],
        },
        { text: 'やけん、' },
        {
          text: '行ってみたい！',
          reading: 'いってみたい！',
          parts: [{ text: '行', reading: 'い' }, { text: 'ってみたい！' }],
        },
      ],
      meaning: "Sounds fun, so I'd love to go!",
      vibe: 'Warm reaction',
    },
    {
      text: 'そっちは今なんしよーと？',
      segments: [
        { text: 'そっちは' },
        { text: '今', reading: 'いま' },
        { text: 'なんしよーと？' },
      ],
      meaning: 'What are you up to right now?',
      vibe: 'Ask back',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'sample_sign_ja_kyu_ramen',
      language: 'ja-KYU',
      title: 'Hakata Yatai Ramen Menu',
      subtitle: 'Fukuoka riverside stall wooden board',
      location: 'Nakasu, Fukuoka',
      headerTag: '博多屋台 · RAMEN',
      palette: {
        background: '#1E2A20',
        surface: '#FAF6EE',
        border: '#3C7A4A',
        ink: '#1C261E',
        mutedInk: '#566A5A',
        accent: '#3C7A4A',
      },
      aspectRatio: 4 / 3,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ja-KYU',
        sceneSummary: 'Fukuoka yatai menu board featuring Hakata tonkotsu ramen and noodle refills',
        fullTranslation: 'Hakata Tonkotsu Ramen · Kaedama (Extra Noodles) · Super Tasty!',
        blocks: [
          {
            id: 'b_ja_kyu_1',
            originalText: '博多とんこつ 替え玉',
            segments: [
              { text: '博多', reading: 'はかた' },
              { text: 'とんこつ' },
              { text: ' ' },
              {
                text: '替え玉',
                reading: 'かえだま',
                parts: [
                  { text: '替', reading: 'か' },
                  { text: 'え' },
                  { text: '玉', reading: 'だま' },
                ],
              },
            ],
            translation: 'Hakata Tonkotsu · Extra Noodle Refill',
            box: { ymin: 170, xmin: 120, ymax: 350, xmax: 880 },
            words: [
              {
                id: 'w_ja_kyu_1',
                text: '博多',
                reading: 'はかた',
                meaning: 'Hakata (heart of Fukuoka)',
                box: { ymin: 190, xmin: 140, ymax: 330, xmax: 340 },
              },
              {
                id: 'w_ja_kyu_2',
                text: '替え玉',
                reading: 'かえだま',
                meaning: 'Extra serving of noodles added to your broth',
                note: 'A signature Fukuoka ramen custom — order it while you still have broth left!',
                box: { ymin: 190, xmin: 580, ymax: 330, xmax: 850 },
              },
            ],
          },
          {
            id: 'b_ja_kyu_2',
            originalText: 'ばりうまかよ',
            segments: [{ text: 'ばり' }, { text: 'うまかよ' }],
            translation: "It's super delicious!",
            box: { ymin: 480, xmin: 180, ymax: 640, xmax: 820 },
            words: [
              {
                id: 'w_ja_kyu_3',
                text: 'うまかよ',
                meaning: 'Delicious! (Kyushu -ka adjective form)',
                note: 'In Kyushu, -i adjectives often shift to -ka (うまい → うまか, いい → よか).',
                box: { ymin: 500, xmin: 380, ymax: 620, xmax: 780 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'sample_sign_ja_kyu_tea',
      language: 'ja-KYU',
      title: 'Yame Green Tea Teahouse',
      subtitle: 'Kyushu tea shop window card',
      location: 'Fukuoka, Kyushu',
      headerTag: '九州銘茶 · YAME',
      palette: {
        background: '#1C2B1F',
        surface: '#F4F9F4',
        border: '#3C7A4A',
        ink: '#1C2B1F',
        mutedInk: '#546B58',
        accent: '#3C7A4A',
      },
      aspectRatio: 4 / 3,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ja-KYU',
        sceneSummary: 'Cozy Fukuoka tea shop sign showcasing Kyushu Yame green tea',
        fullTranslation: 'Freshly Harvested Yame Tea · Free Tasting Available',
        blocks: [
          {
            id: 'b_ja_kyu_3',
            originalText: '新茶 八女茶',
            segments: [
              { text: '新茶', reading: 'しんちゃ' },
              { text: ' ' },
              { text: '八女茶', reading: 'やめちゃ' },
            ],
            translation: 'First-Harvest Yame Green Tea',
            box: { ymin: 190, xmin: 160, ymax: 360, xmax: 840 },
            words: [
              {
                id: 'w_ja_kyu_4',
                text: '八女茶',
                reading: 'やめちゃ',
                meaning: 'Yame tea (famous rich Fukuoka green tea)',
                box: { ymin: 210, xmin: 460, ymax: 340, xmax: 810 },
              },
            ],
          },
          {
            id: 'b_ja_kyu_4',
            originalText: '試飲できますばい',
            segments: [{ text: '試飲', reading: 'しいん' }, { text: 'できますばい' }],
            translation: 'Tasting available!',
            box: { ymin: 480, xmin: 160, ymax: 650, xmax: 840 },
            words: [
              {
                id: 'w_ja_kyu_5',
                text: '試飲',
                reading: 'しいん',
                meaning: 'Free sample tasting (for drinks)',
                box: { ymin: 500, xmin: 190, ymax: 630, xmax: 420 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_ja_kyu_1',
      tier: 'first_words',
      promptText: 'やっほー！元気と？',
      segments: [{ text: 'やっほー！' }, { text: '元気', reading: 'げんき' }, { text: 'と？' }],
      meaning: 'Hey there! Are you doing well?',
      cue: 'Say hi or one short word — standard Japanese or English works great!',
    },
    {
      id: 'level_ja_kyu_2',
      tier: 'seedling',
      promptText: '海と山、どっちが好きと？',
      segments: [
        { text: '海', reading: 'うみ' },
        { text: 'と' },
        { text: '山', reading: 'やま' },
        { text: '、' },
        { text: 'どっち' },
        { text: 'が' },
        {
          text: '好きと？',
          reading: 'すきと？',
          parts: [{ text: '好', reading: 'す' }, { text: 'きと？' }],
        },
      ],
      meaning: 'The ocean or the mountains, which do you like better?',
      cue: 'Pick one in a short friendly line!',
    },
    {
      id: 'level_ja_kyu_3',
      tier: 'growing',
      promptText: '週末はなんしよーたと？',
      segments: [
        { text: '週末', reading: 'しゅうまつ' },
        { text: 'は' },
        { text: 'なんしよーたと？' },
      ],
      meaning: 'What were you up to over the weekend?',
      cue: 'Share 1–2 relaxed sentences about your weekend.',
    },
    {
      id: 'level_ja_kyu_4',
      tier: 'conversational',
      promptText: '九州に旅行するなら、どこ行って何食べてみたいと？',
      segments: [
        { text: '九州', reading: 'きゅうしゅう' },
        { text: 'に' },
        { text: '旅行', reading: 'りょこう' },
        { text: 'するなら、' },
        { text: 'どこ' },
        {
          text: '行って',
          reading: 'いって',
          parts: [{ text: '行', reading: 'い' }, { text: 'って' }],
        },
        { text: '何', reading: 'なに' },
        {
          text: '食べてみたいと？',
          reading: 'たべてみたいと？',
          parts: [{ text: '食', reading: 'た' }, { text: 'べてみたいと？' }],
        },
      ],
      meaning: 'If you took a trip to Kyushu, where would you go and what would you want to eat?',
      cue: 'Describe your dream Kyushu trip!',
    },
    {
      id: 'level_ja_kyu_5',
      tier: 'local',
      promptText: '最近ちかっぱ嬉しかったこととか、誰かに話したかことあると？',
      segments: [
        { text: '最近', reading: 'さいきん' },
        { text: 'ちかっぱ' },
        {
          text: '嬉しかった',
          reading: 'うれしかった',
          parts: [{ text: '嬉', reading: 'うれ' }, { text: 'しかった' }],
        },
        { text: 'こととか、' },
        { text: '誰', reading: 'だれ' },
        { text: 'かに' },
        {
          text: '話したか',
          reading: 'はなしたか',
          parts: [{ text: '話', reading: 'はな' }, { text: 'したか' }],
        },
        { text: 'ことあると？' },
      ],
      meaning:
        "Anything that made you super happy lately or something you've been dying to tell someone?",
      cue: 'Chat freely in your natural flow!',
    },
  ],
  flashcards: [
    {
      id: 'fc_ja_kyu_1',
      language: 'ja-KYU',
      frontText: 'ばり',
      frontSegments: [{ text: 'ばり' }],
      meaning: 'Super / very (Fukuoka/Hakata for すごく)',
      exampleText: '今日のラーメン、ばりうまいばい！',
      exampleSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'の' },
        { text: 'ラーメン、' },
        { text: 'ばり' },
        { text: 'うまいばい！' },
      ],
      exampleMeaning: "Today's ramen is ridiculously delicious!",
    },
    {
      id: 'fc_ja_kyu_2',
      language: 'ja-KYU',
      frontText: '〜けん',
      frontSegments: [{ text: '〜けん' }],
      meaning: 'Because / so (Kyushu for 〜から)',
      exampleText: '雨降りそうやけん、傘持って行きね。',
      exampleSegments: [
        { text: '雨', reading: 'あめ' },
        {
          text: '降りそう',
          reading: 'ふりそう',
          parts: [{ text: '降', reading: 'ふ' }, { text: 'りそう' }],
        },
        { text: 'やけん、' },
        { text: '傘', reading: 'かさ' },
        {
          text: '持って',
          reading: 'もって',
          parts: [{ text: '持', reading: 'も' }, { text: 'って' }],
        },
        {
          text: '行きね。',
          reading: 'いきね。',
          parts: [{ text: '行', reading: 'い' }, { text: 'きね。' }],
        },
      ],
      exampleMeaning: 'It looks like rain, so take an umbrella!',
    },
    {
      id: 'fc_ja_kyu_3',
      language: 'ja-KYU',
      frontText: 'よかばい',
      frontSegments: [{ text: 'よかばい' }],
      meaning: 'Sure! / Totally fine! (Kyushu for いいよ)',
      exampleText: '明日でよかばい、急がんでね。',
      exampleSegments: [
        { text: '明日', reading: 'あした' },
        { text: 'で' },
        { text: 'よかばい、' },
        {
          text: '急がんでね。',
          reading: 'いそがんでね。',
          parts: [{ text: '急', reading: 'いそ' }, { text: 'がんでね。' }],
        },
      ],
      exampleMeaning: "Tomorrow is totally fine, don't rush!",
    },
    {
      id: 'fc_ja_kyu_4',
      language: 'ja-KYU',
      frontText: 'なんしよーと？',
      frontSegments: [{ text: 'なんしよーと？' }],
      meaning: 'What are you doing / up to? (classic Hakata)',
      exampleText: 'おつかれ！今なんしよーと？',
      exampleSegments: [
        { text: 'おつかれ！' },
        { text: '今', reading: 'いま' },
        { text: 'なんしよーと？' },
      ],
      exampleMeaning: 'Hey! What are you up to right now?',
    },
    {
      id: 'fc_ja_kyu_5',
      language: 'ja-KYU',
      frontText: '好いとうよ',
      frontSegments: [
        {
          text: '好いとうよ',
          reading: 'すいとうよ',
          parts: [{ text: '好', reading: 'す' }, { text: 'いとうよ' }],
        },
      ],
      meaning: 'I like it / I really like you (warm Hakata)',
      exampleText: 'この海の色、ばり好いとうよ！',
      exampleSegments: [
        { text: 'この' },
        { text: '海', reading: 'うみ' },
        { text: 'の' },
        { text: '色', reading: 'いろ' },
        { text: '、' },
        { text: 'ばり' },
        {
          text: '好いとうよ！',
          reading: 'すいとうよ！',
          parts: [{ text: '好', reading: 'す' }, { text: 'いとうよ！' }],
        },
      ],
      exampleMeaning: 'I really love the color of this ocean!',
    },
    {
      id: 'fc_ja_kyu_6',
      language: 'ja-KYU',
      frontText: 'ちかっぱ',
      frontSegments: [{ text: 'ちかっぱ' }],
      meaning: 'Tons / super / with all your might (Hakata)',
      exampleText: '今日ちかっぱ歩いたけん、お腹すいた！',
      exampleSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'ちかっぱ' },
        {
          text: '歩いたけん、',
          reading: 'あるいたけん、',
          parts: [{ text: '歩', reading: 'ある' }, { text: 'いたけん、' }],
        },
        {
          text: 'お腹',
          reading: 'おなか',
          parts: [{ text: 'お' }, { text: '腹', reading: 'なか' }],
        },
        { text: 'すいた！' },
      ],
      exampleMeaning: "I walked tons today so I'm starving!",
    },
    {
      id: 'fc_ja_kyu_7',
      language: 'ja-KYU',
      frontText: '〜ちゃけど',
      frontSegments: [{ text: '〜ちゃけど' }],
      meaning: 'Though / actually (Kyushu for 〜なんだけど)',
      exampleText: 'ちょっと迷ったちゃけど、こっちにしたよ。',
      exampleSegments: [
        { text: 'ちょっと' },
        {
          text: '迷った',
          reading: 'まよった',
          parts: [{ text: '迷', reading: 'まよ' }, { text: 'った' }],
        },
        { text: 'ちゃけど、' },
        { text: 'こっちにしたよ。' },
      ],
      exampleMeaning: 'I hesitated a bit, though I went with this one.',
    },
  ],
  accentCards: [
    {
      id: 'accent_ja_kyu_1',
      focusLabel: 'Hakata "〜よーと？" Question Melody',
      targetPhrase: '今なんしよーと？',
      segments: [{ text: '今', reading: 'いま' }, { text: 'なんしよーと？' }],
      meaning: 'What are you doing right now?',
      contrastPair: 'Standard 何してるの？ → Hakata なんしよーと？ (smooth 2-beat よー + soft rise)',
      mouthFeelCue:
        'Glide smoothly through なんし, stretch よー warmly for two steady beats, and finish with a gentle inviting lift on と？.',
    },
    {
      id: 'accent_ja_kyu_2',
      focusLabel: 'Kyushu "-ka" Adjectives (よか / 暑か)',
      targetPhrase: '今日ばりあったかくてよかね',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'ばり' },
        { text: 'あったかくて' },
        { text: 'よかね' },
      ],
      meaning: "It's super warm and nice today!",
      contrastPair: 'いい → よか · うまい → うまか · 暑い → 暑か',
      mouthFeelCue:
        'Keep the "k" in よか crisp and light with relaxed open "o" and "a" vowels, ending gently on ね.',
    },
    {
      id: 'accent_ja_kyu_3',
      focusLabel: 'Warm Kyushu "〜ばい" Ending',
      targetPhrase: 'いつでもよかばい！',
      segments: [{ text: 'いつでも' }, { text: 'よかばい！' }],
      meaning: 'Anytime is totally fine!',
      contrastPair: 'よか + ばい (warm gentle arc, never clipped short)',
      mouthFeelCue:
        'Keep いつ light and even, open up warmly on よか, and let ばい glide smoothly from open "a" to "i" with friendly energy.',
    },
    {
      id: 'accent_ja_kyu_4',
      focusLabel: 'Kyushu "〜けん" Connector Flow',
      targetPhrase: 'おいしいけん食べてみ',
      segments: [
        { text: 'おいしいけん' },
        {
          text: '食べてみ',
          reading: 'たべてみ',
          parts: [{ text: '食', reading: 'た' }, { text: 'べてみ' }],
        },
      ],
      meaning: "It's delicious so give it a try!",
      contrastPair: 'おいしいから → おいしいけん (crisp nasal ん linking straight into た)',
      mouthFeelCue:
        'Let けん finish with a clean moraic ん right before た without inserting a stiff pause.',
    },
    {
      id: 'accent_ja_kyu_5',
      focusLabel: 'Hakata "好いとうよ" Glide',
      targetPhrase: '福岡ばり好いとうよ',
      segments: [
        { text: '福岡', reading: 'ふくおか' },
        { text: 'ばり' },
        {
          text: '好いとうよ',
          reading: 'すいとうよ',
          parts: [{ text: '好', reading: 'す' }, { text: 'いとうよ' }],
        },
      ],
      meaning: 'I really love Fukuoka!',
      contrastPair: '好きだよ → 好いとうよ (すい + とう smooth two-beat vowel)',
      mouthFeelCue:
        'Connect すい smoothly into a warm two-beat とう ("too") and land softly on よ with a relaxed smile.',
    },
    {
      id: 'accent_ja_kyu_6',
      focusLabel: 'Hakata "ばり" Tap-R Bounce',
      targetPhrase: 'そのカフェばりおしゃれやね',
      segments: [
        { text: 'その' },
        { text: 'カフェ' },
        { text: 'ばり' },
        { text: 'おしゃれやね' },
      ],
      meaning: "That café is super stylish, isn't it!",
      contrastPair: 'ばり (quick feather-light tap r) + おしゃれ',
      mouthFeelCue:
        'Give り one feather-light tongue-tip tap behind your upper teeth — never curl your tongue back — so ばり sounds crisp and bouncy.',
    },
  ],
  conjugationCards: [
    {
      id: 'conj_ja_kyu_1',
      language: 'ja-KYU',
      infinitive: '食べる (たべる · to eat)',
      tenseLabel: 'Right now (Hakata 〜よーと)',
      pronoun: 'I / Hakata-ben',
      promptSentence: '今ちょうど昼ごはん ___ ばい。',
      answerForm: '食べよーと',
      fullSentence: '今ちょうど昼ごはん食べよーとばい。',
      fullSegments: [
        { text: '今', reading: 'いま' },
        { text: 'ちょうど' },
        {
          text: '昼ごはん',
          reading: 'ひるごはん',
          parts: [{ text: '昼', reading: 'ひる' }, { text: 'ごはん' }],
        },
        {
          text: '食べよーとばい。',
          reading: 'たべよーとばい。',
          parts: [{ text: '食', reading: 'た' }, { text: 'べよーとばい。' }],
        },
      ],
      meaning: "I'm just eating lunch right now.",
      miniPattern: ['食べる', '食べよーと', '食べん', '食べり'],
    },
    {
      id: 'conj_ja_kyu_2',
      language: 'ja-KYU',
      infinitive: 'する (to do)',
      tenseLabel: 'What are you doing? (しよーと？)',
      pronoun: 'you / Hakata-ben',
      promptSentence: 'おつかれ！今なん ___ ？',
      answerForm: 'しよーと',
      fullSentence: 'おつかれ！今なんしよーと？',
      fullSegments: [
        { text: 'おつかれ！' },
        { text: '今', reading: 'いま' },
        { text: 'なんしよーと？' },
      ],
      meaning: 'Hey! What are you up to right now?',
      miniPattern: ['する', 'しよーと？', 'せん', 'しとーよ'],
    },
    {
      id: 'conj_ja_kyu_3',
      language: 'ja-KYU',
      infinitive: '行く (いく · to go)',
      tenseLabel: 'Question (Hakata 行くと？)',
      pronoun: 'you / Hakata-ben',
      promptSentence: '週末どこか ___ ？',
      answerForm: '行くと',
      fullSentence: '週末どこか行くと？',
      fullSegments: [
        { text: '週末', reading: 'しゅうまつ' },
        { text: 'どこか' },
        {
          text: '行くと？',
          reading: 'いくと？',
          parts: [{ text: '行', reading: 'い' }, { text: 'くと？' }],
        },
      ],
      meaning: 'Are you going anywhere this weekend?',
      miniPattern: ['行く', '行くと？', '行かん', '行きよーと'],
    },
    {
      id: 'conj_ja_kyu_4',
      language: 'ja-KYU',
      infinitive: 'いい (good)',
      tenseLabel: 'Kyushu -ka form (よかばい)',
      pronoun: 'friendly / Kyushu',
      promptSentence: 'いつでも ___ ！',
      answerForm: 'よかばい',
      fullSentence: 'いつでもよかばい！',
      fullSegments: [{ text: 'いつでも' }, { text: 'よかばい！' }],
      meaning: 'Anytime is totally good!',
      miniPattern: ['よか', 'よかよ', 'よかばい', 'よかろ？'],
    },
    {
      id: 'conj_ja_kyu_5',
      language: 'ja-KYU',
      infinitive: '暑い (あつい · hot)',
      tenseLabel: 'Because it’s hot (暑かけん)',
      pronoun: 'casual / Kyushu',
      promptSentence: '今日ばり ___ 、アイス食べよう！',
      answerForm: '暑かけん',
      fullSentence: '今日ばり暑かけん、アイス食べよう！',
      fullSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'ばり' },
        {
          text: '暑かけん、',
          reading: 'あつかけん、',
          parts: [{ text: '暑', reading: 'あつ' }, { text: 'かけん、' }],
        },
        { text: 'アイス' },
        {
          text: '食べよう！',
          reading: 'たべよう！',
          parts: [{ text: '食', reading: 'た' }, { text: 'べよう！' }],
        },
      ],
      meaning: "Since it's super hot today, let's eat ice cream!",
      miniPattern: ['暑か', '暑かけん', '暑かばい', '暑かったね'],
    },
    {
      id: 'conj_ja_kyu_6',
      language: 'ja-KYU',
      infinitive: '見る (みる · to watch)',
      tenseLabel: 'Watching right now (見よーと)',
      pronoun: 'you / Hakata-ben',
      promptSentence: '何のドラマ ___ ？',
      answerForm: '見よーと',
      fullSentence: '何のドラマ見よーと？',
      fullSegments: [
        { text: '何', reading: 'なん' },
        { text: 'の' },
        { text: 'ドラマ' },
        {
          text: '見よーと？',
          reading: 'みよーと？',
          parts: [{ text: '見', reading: 'み' }, { text: 'よーと？' }],
        },
      ],
      meaning: 'What show are you watching?',
      miniPattern: ['見る', '見よーと？', '見らん', '見り'],
    },
    {
      id: 'conj_ja_kyu_7',
      language: 'ja-KYU',
      infinitive: '知る (しる · to know)',
      tenseLabel: 'Know it (Hakata 知っとーよ)',
      pronoun: 'I / Hakata-ben',
      promptSentence: 'あ、そのカフェ ___ ！',
      answerForm: '知っとーよ',
      fullSentence: 'あ、そのカフェ知っとーよ！',
      fullSegments: [
        { text: 'あ、' },
        { text: 'その' },
        { text: 'カフェ' },
        {
          text: '知っとーよ！',
          reading: 'しっとーよ！',
          parts: [{ text: '知', reading: 'し' }, { text: 'っとーよ！' }],
        },
      ],
      meaning: 'Oh, I know that café!',
      miniPattern: ['知る', '知っとーよ', '知っとーと？', '知らん'],
    },
    {
      id: 'conj_ja_kyu_8',
      language: 'ja-KYU',
      infinitive: '来る (くる · to come)',
      tenseLabel: 'Gentle invite (来んね / きんね)',
      pronoun: 'you / warm Kyushu',
      promptSentence: 'また福岡に遊びに ___ ！',
      answerForm: '来んね',
      fullSentence: 'また福岡に遊びに来んね！',
      fullSegments: [
        { text: 'また' },
        { text: '福岡', reading: 'ふくおか' },
        { text: 'に' },
        {
          text: '遊びに',
          reading: 'あそびに',
          parts: [{ text: '遊', reading: 'あそ' }, { text: 'びに' }],
        },
        {
          text: '来んね！',
          reading: 'きんね！',
          parts: [{ text: '来', reading: 'き' }, { text: 'んね！' }],
        },
      ],
      meaning: 'Come visit Fukuoka again soon!',
      miniPattern: ['来る', '来んね (きんね)', '来よーと', '来たばい'],
    },
    {
      id: 'conj_ja_kyu_9',
      language: 'ja-KYU',
      infinitive: '飲む (のむ · to drink)',
      tenseLabel: 'Warm suggestion (飲みんしゃい)',
      pronoun: 'you / Hakata hospitality',
      promptSentence: '八女茶おいしいけん、ゆっくり ___ ！',
      answerForm: '飲みんしゃい',
      fullSentence: '八女茶おいしいけん、ゆっくり飲みんしゃい！',
      fullSegments: [
        { text: '八女茶', reading: 'やめちゃ' },
        { text: 'おいしいけん、' },
        { text: 'ゆっくり' },
        {
          text: '飲みんしゃい！',
          reading: 'のみんしゃい！',
          parts: [{ text: '飲', reading: 'の' }, { text: 'みんしゃい！' }],
        },
      ],
      meaning: 'This Yame tea is tasty, so relax and have some!',
      miniPattern: ['飲む', '飲みんしゃい', '飲みよーと', '飲まん'],
    },
    {
      id: 'conj_ja_kyu_10',
      language: 'ja-KYU',
      infinitive: '急ぐ (いそぐ · to rush)',
      tenseLabel: 'Don’t rush (急がんでよかよ)',
      pronoun: 'you / caring Kyushu',
      promptSentence: 'まだ時間あるけん、 ___ ！',
      answerForm: '急がんでよかよ',
      fullSentence: 'まだ時間あるけん、急がんでよかよ！',
      fullSegments: [
        { text: 'まだ' },
        { text: '時間', reading: 'じかん' },
        { text: 'あるけん、' },
        {
          text: '急がんで',
          reading: 'いそがんで',
          parts: [{ text: '急', reading: 'いそ' }, { text: 'がんで' }],
        },
        { text: 'よかよ！' },
      ],
      meaning: "We still have time, so there's no need to rush!",
      miniPattern: ['急ぐ', '急がん', '急がんでよかよ', '急ぎよーと'],
    },
    {
      id: 'conj_ja_kyu_11',
      language: 'ja-KYU',
      infinitive: 'おいしい (delicious)',
      tenseLabel: 'Because it’s tasty (おいしいけん)',
      pronoun: 'casual / Kyushu',
      promptSentence: 'ここのパンばり ___ 食べてみて！',
      answerForm: 'おいしいけん',
      fullSentence: 'ここのパンばりおいしいけん食べてみて！',
      fullSegments: [
        { text: 'ここの' },
        { text: 'パン' },
        { text: 'ばり' },
        { text: 'おいしいけん' },
        {
          text: '食べてみて！',
          reading: 'たべてみて！',
          parts: [{ text: '食', reading: 'た' }, { text: 'べてみて！' }],
        },
      ],
      meaning: 'The bread here is super tasty so try it!',
      miniPattern: ['おいしい', 'おいしいけん', 'うまか', 'ばりうまいばい'],
    },
    {
      id: 'conj_ja_kyu_12',
      language: 'ja-KYU',
      infinitive: '待つ (まつ · to wait)',
      tenseLabel: 'Waiting right now (待っとーよ)',
      pronoun: 'I / Hakata-ben',
      promptSentence: '駅のカフェで ___ ね！',
      answerForm: '待っとーよ',
      fullSentence: '駅のカフェで待っとーよね！',
      fullSegments: [
        { text: '駅', reading: 'えき' },
        { text: 'の' },
        { text: 'カフェ' },
        { text: 'で' },
        {
          text: '待っとーよね！',
          reading: 'まっとーよね！',
          parts: [{ text: '待', reading: 'ま' }, { text: 'っとーよね！' }],
        },
      ],
      meaning: "I'll be waiting at the station café, okay!",
      miniPattern: ['待つ', '待っとーよ', '待っとーと？', '待たん'],
    },
  ],
  offlineEchoDemoCoach: jaKyuOfflineEchoDemoCoach,
};
