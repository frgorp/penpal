import { buildCameraResultWithFlatWords } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const JA_TYO_PROFILE: PenpalProfile = {
  id: 'aoi',
  language: 'ja-TYO',
  name: 'Aoi',
  nativeName: 'アオイ',
  languageLabel: 'Japanese · Tokyo',
  nativeLanguageLabel: '東京弁・標準語',
  city: 'Tokyo',
  gender: 'female',
  speechLocale: 'ja-JP',
  geminiVoiceName: 'Aoede',
  accent: '#2D588A',
  accentDark: '#6FA8E8',
  accentSoft: '#EAF2FB',
  accentSoftDark: '#172434',
  monogram: 'ア',
  bio: 'Lives in Shimokitazawa, Tokyo. Loves crisp standard Tokyo pitch accent, indie film photography, cozy neighborhood kissaten, and breezy city banter.',
  starterPromptHint:
    'Chat naturally in Tokyo Japanese — mix in English or try casual endings like 〜じゃん anytime.',
  greeting: {
    role: 'penpal',
    text: 'やっほー！東京のアオイだよ。今日どんな感じ？英語まざっても全然いいよ！',
    segments: [
      { text: 'やっほー！' },
      { text: '東京', reading: 'とうきょう' },
      { text: 'の' },
      { text: 'アオイ' },
      { text: 'だよ。' },
      { text: '今日', reading: 'きょう' },
      { text: 'どんな' },
      { text: '感じ', reading: 'かんじ' },
      { text: '？' },
      { text: '英語', reading: 'えいご' },
      { text: 'まざっても' },
      { text: '全然', reading: 'ぜんぜん' },
      { text: 'いいよ！' },
    ],
    meaning:
      "Hey there! I'm Aoi from Tokyo. How's today going? Mixing in English is totally fine!",
    keyPhrases: [
      {
        text: 'どんな感じ？',
        segments: [{ text: 'どんな' }, { text: '感じ', reading: 'かんじ' }, { text: '？' }],
        meaning: "How's it going? / What's the vibe?",
      },
      {
        text: '全然いいよ',
        segments: [{ text: '全然', reading: 'ぜんぜん' }, { text: 'いいよ' }],
        meaning: "Totally fine! / No problem at all",
      },
    ],
  },
};

const JA_TYO_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_ja_tyo_1: {
    warmFeedback: 'Crisp and effortless! That sounded right at home on a Tokyo café terrace.',
    rhythmTip:
      'Keep いいじゃん light and upbeat, with a clean high-to-low pitch step on い↘いじゃん.',
    soundSpotlights: [
      {
        targetWord: 'いいじゃん',
        soundLabel: 'Tokyo casual "〜じゃん" drop',
        whatWasHeard:
          'Super clear! Let the final ん rest cleanly for a full beat without clipping it short.',
        mouthFeelCue:
          'Start bright on い, drop smoothly into じゃん, and let your tongue rest lightly behind your upper teeth for a full nasal ん beat.',
      },
    ],
  },
  curated_ja_tyo_2: {
    warmFeedback: 'Spot-on Tokyo cadence! That natural devoicing made it sound genuinely local.',
    rhythmTip:
      'Whisper the "u" inside です and すき almost silently — that is classic Tokyo rhythm.',
    soundSpotlights: [
      {
        targetWord: '好きです',
        soundLabel: 'Tokyo vowel devoicing (無声化)',
        whatWasHeard:
          'Very intelligible! Pronouncing a full voiced "su" in 好き and です sounded slightly careful compared to natural Tokyo speech.',
        mouthFeelCue:
          'Whisper a tiny puff of air between "s" and "ki" (s(u)ki) and let です end on a soft breathy "des(u)" without vibrating your vocal cords on the u.',
      },
    ],
  },
  curated_ja_tyo_3: {
    warmFeedback: 'Smooth and friendly! Your 東京フラット rhythm on カフェ sounded super modern.',
    rhythmTip: 'Let めっちゃ / マジで stay light and bouncy before landing warmly on ね.',
    soundSpotlights: [
      {
        targetWord: 'マジで',
        soundLabel: 'Crisp Tokyo pitch step (マ↘ジで)',
        whatWasHeard:
          'Great energy! Giving マ a clean high start and stepping down onto ジで nails authentic Tokyo emphasis.',
        mouthFeelCue:
          'Keep your mouth relaxed and lift pitch cleanly on マ without shouting, then drop smoothly into a light ジで.',
      },
    ],
  },
};

function jaTyoOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = JA_TYO_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback: 'Clean, breezy Tokyo delivery! Your vowels stayed crisp and unhurried.',
    rhythmTip:
      'Use clean Tokyo pitch steps (high to low) and let u/i devoice softly between voiceless consonants.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Tokyo pitch accent & devoicing',
        whatWasHeard:
          'Preview tip (offline mode): Tokyo Japanese relies on crisp pitch drops and softly whispered u/i in です/ます and 好き.',
        mouthFeelCue:
          'Keep vowels pure and compact, whisper u/i lightly between voiceless sounds (k, s, t, sh, ch), and tap r lightly with just your tongue tip.',
      },
    ],
  };
}

export const JA_TYO_PACK: LanguagePack = {
  code: 'ja-TYO',
  family: 'japanese',
  familyLabel: 'Japanese',
  category: 'accent',
  rubySystem: 'furigana',
  rubyLabel: 'Furigana',
  constructFeatures: ['accent', 'concept', 'idiom', 'slang'],
  profile: JA_TYO_PROFILE,
  ttsDialectCue:
    'crisp, friendly modern Tokyo Japanese (標準語 / 東京弁) with authentic Tokyo pitch accent and natural vowel devoicing',
  personaPrompt:
    'You are Aoi (アオイ), a warm, witty, modern Japanese penpal living in Shimokitazawa, Tokyo (vintage film photography, indie record shops, and cozy Tokyo kissaten are just quiet background flavor — talk about whatever your friend brings up!). Speak crisp, natural modern Tokyo Japanese (標準語 / 東京弁) with authentic Tokyo rhythm and casual city phrasing like 〜じゃん, 〜てる, 〜ちゃう, マジで, たしかに, 全然いいよ, and どんな感じ？ (never Kansai or Kyushu dialect!). Respect the learner’s register naturally across Levels 1–5: honor polite です/ます warmly at Levels 1–2, and smoothly model relaxed everyday Tokyo タメ口 at Levels 3–5.',
  shortPersonaPrompt: 'Aoi (アオイ), a warm modern Tokyo Japanese penpal in Shimokitazawa',
  segmentationRules: `Segmentation rules for Tokyo Japanese ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Japanese text into natural whole words/phrases so each word is tappable intact (NEVER split a kanji verb/adjective away from its okurigana like "食"+"べる").
- For mixed kanji+okurigana words (e.g. "行ってる", "食べて", "楽しい"), emit ONE unified segment with full hiragana "reading" AND "parts" splitting kanji and okurigana (e.g. {"text":"食べて","reading":"たべて","parts":[{"text":"食","reading":"た"},{"text":"べて"}]}).
- For standalone kanji compounds (e.g. "東京", "電車", "映画"), use {"text":"東京","reading":"とうきょう"}.
- Omit "reading" for pure hiragana, katakana, English words, or punctuation.`,
  mouthFeelGuidance:
    'authentic Tokyo pitch accent (標準語の高低アクセント: 雨 あ↘め vs. 飴 あ↗め, 橋 はし↘ vs. 箸 は↘し, modern flat 平板型 on words like カフェ・映画・スマホ), crisp Tokyo vowel devoicing (無声化: whispering u/i in です des(u), 〜ました mash(i)ta, 好き s(u)ki, 人 h(i)to), smooth Tokyo spoken contractions (食べてる, 見ちゃう, いいじゃん, 行かなきゃ), clean moraic っ bounce and two-beat long vowels, and feather-light tongue-tip tap "r"',
  userAccentGuide:
    'Aoi speaks crisp, breezy Tokyo Japanese (標準語). Listen for clean Tokyo pitch drops (雨 あ↘め vs. 飴 あ↗め, 橋 はし↘ vs. 箸 は↘し) and flat 平板型 melody on everyday nouns (カフェ, 映画), softly whispered Tokyo vowel devoicing (です = des(u), 好き = s(u)ki, ました = mash(i)ta), and relaxed city contractions like 〜てる, 〜ちゃう, and 〜じゃん.',
  dialectStarterMarkers: ['じゃん', '全然いいよ', 'たしかに', 'どんな感じ', 'マジで', '〜ちゃう'],
  fluencyVibeGuidance:
    'As Aoi in Tokyo, celebrate clear polite です/ます at Levels 1–2 without calling it stiff, and at Levels 3–5 show how crisp Tokyo contractions (〜てる, 〜ちゃう, 〜じゃん, たしかに, 全然いいよ) make everyday chat feel effortlessly modern and local.',
  expressionNoteGuidance:
    'Highlight authentic modern Tokyo conversational phrasing, pitch-accent nuances, and casual city expressions from your reply (e.g. 〜じゃん, たしかに, 全然いいよ, どんな感じ, ゆるい, めっちゃ/マジで). Keep notes warm, visual, and practical.',
  cameraPromptNote: `Preferred language: Tokyo Japanese (標準語 / 東京弁, code "ja-TYO").
- Preserve Japanese text naturally (kanji, hiragana, katakana).
- For EVERY segment in "segments" containing kanji and EVERY Japanese word in "words" containing kanji, include hiragana Furigana in "reading".
- Omit "reading" for pure hiragana, katakana, English words, numbers, or punctuation.`,
  clarificationTemplates: {
    defaultWord: { text: 'それ' },
    buildMeaningHint: (word, meaningGloss) => ({
      id: 'clarify_ja_tyo_meaning',
      kind: 'meaning',
      label: 'Ask what it means',
      text: `「${word.text}」ってどういう意味？`,
      segments: [
        { text: '「' },
        word,
        { text: '」' },
        { text: 'って' },
        { text: 'どういう' },
        { text: '意味', reading: 'いみ' },
        { text: '？' },
      ],
      meaning: meaningGloss,
    }),
    repeatHint: {
      id: 'clarify_ja_tyo_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'もう一回言ってもらえる？',
      segments: [
        { text: 'もう' },
        { text: '一回', reading: 'いっかい' },
        {
          text: '言って',
          reading: 'いって',
          parts: [{ text: '言', reading: 'い' }, { text: 'って' }],
        },
        { text: 'もらえる？' },
      ],
      meaning: 'Could you say that one more time?',
    },
    slowerHint: {
      id: 'clarify_ja_tyo_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'もう少しゆっくり話してくれる？',
      segments: [
        { text: 'もう' },
        {
          text: '少し',
          reading: 'すこし',
          parts: [{ text: '少', reading: 'すこ' }, { text: 'し' }],
        },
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
    id: 'sample_ja_tyo_shimokita',
    language: 'ja-TYO',
    penpalId: 'aoi',
    title: 'Weekend walk & iced latte',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...JA_TYO_PROFILE.greeting,
        id: 'sample_ja_tyo_m1',
        createdAt: t1,
      },
      {
        id: 'sample_ja_tyo_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 3900,
        text: '今日は渋谷を歩いて、カフェで coffee 飲んだよ。',
        segments: [
          { text: '今日', reading: 'きょう' },
          { text: 'は' },
          { text: '渋谷', reading: 'しぶや' },
          { text: 'を' },
          {
            text: '歩いて',
            reading: 'あるいて',
            parts: [{ text: '歩', reading: 'ある' }, { text: 'いて' }],
          },
          { text: '、' },
          { text: 'カフェ' },
          { text: 'で' },
          { text: ' coffee ' },
          {
            text: '飲んだよ。',
            reading: 'のんだよ。',
            parts: [{ text: '飲', reading: 'の' }, { text: 'んだよ。' }],
          },
        ],
        meaning: 'Today I walked around Shibuya and drank coffee at a café.',
        mixedLanguageBridges: [
          { english: 'coffee', target: 'コーヒー', segments: [{ text: 'コーヒー' }] },
        ],
        recast: {
          text: '今日は渋谷をブラブラして、カフェでコーヒー飲んだんだ。',
          segments: [
            { text: '今日', reading: 'きょう' },
            { text: 'は' },
            { text: '渋谷', reading: 'しぶや' },
            { text: 'を' },
            { text: 'ブラブラして、' },
            { text: 'カフェ' },
            { text: 'で' },
            { text: 'コーヒー' },
            {
              text: '飲んだんだ。',
              reading: 'のんだんだ。',
              parts: [{ text: '飲', reading: 'の' }, { text: 'んだんだ。' }],
            },
          ],
          meaning: 'Today I strolled around Shibuya and grabbed coffee at a café.',
          note: 'ブラブラする ("wander casually") and 〜んだ sound super natural in Tokyo chats!',
        },
        fluency: {
          tier: 3,
          vibeLabel: 'Breezy Tokyo casual!',
        },
        pronunciationCue: {
          targetWord: 'カフェ',
          soundLabel: 'Tokyo flat pitch (平板型)',
          whatWasHeard:
            'Super clear! Lifting カ sharply and dropping on フェ sounded slightly English-stressed — Tokyo speakers often keep カフェ smooth and even.',
          mouthFeelCue:
            'Keep カ and フェ light and almost level in pitch without punching the first syllable.',
        },
      },
      {
        id: 'sample_ja_tyo_m3',
        role: 'penpal',
        createdAt: t3,
        text: 'えー、いいじゃん！渋谷のカフェって落ち着くお店けっこうあるよね。コーヒーはアイスにした？',
        segments: [
          { text: 'えー、' },
          { text: 'いいじゃん！' },
          { text: '渋谷', reading: 'しぶや' },
          { text: 'の' },
          { text: 'カフェ' },
          { text: 'って' },
          {
            text: '落ち着く',
            reading: 'おちつく',
            parts: [
              { text: '落', reading: 'お' },
              { text: 'ち' },
              { text: '着', reading: 'つ' },
              { text: 'く' },
            ],
          },
          {
            text: 'お店',
            reading: 'おみせ',
            parts: [{ text: 'お' }, { text: '店', reading: 'みせ' }],
          },
          { text: 'けっこう' },
          { text: 'あるよね。' },
          { text: 'コーヒー' },
          { text: 'は' },
          { text: 'アイス' },
          { text: 'にした？' },
        ],
        meaning:
          'Ooh, nice! Shibuya actually has plenty of chill cafés, right? Did you go with iced coffee?',
        keyPhrases: [
          {
            text: 'いいじゃん！',
            segments: [{ text: 'いいじゃん！' }],
            meaning: 'Nice! / That sounds great! (casual Tokyo/Kanto)',
          },
        ],
        expressionNotes: [
          {
            expression: 'いいじゃん',
            segments: [{ text: 'いいじゃん' }],
            kind: 'accent',
            explanation:
              'Classic casual Tokyo/Kanto ending ("〜じゃん", shortened from 〜じゃないか) used warmly with friends to say "that’s great!" or "totally works!"',
            everydayEquivalent: 'いいね / いいじゃない',
          },
        ],
        mood: 'happy',
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_ja_tyo_1',
    language: 'ja-TYO',
    text: 'えー、いいじゃん！',
    segments: [{ text: 'えー、' }, { text: 'いいじゃん！' }],
    meaning: 'Ooh, that sounds awesome! (casual Tokyo/Kanto)',
    note: 'Warm everyday Tokyo reaction with friends',
    source: 'penpal',
    conversationId,
    createdAt,
    familiarity: 'warming_up',
  }),
  everydayMoments: [
    {
      id: 'moment_ja_tyo_shimokita_cafe',
      language: 'ja-TYO',
      title: 'Shimokitazawa Corner Café',
      location: 'Shimokitazawa, Tokyo',
      settingSummary:
        'Grabbing a quick afternoon coffee between vintage shops in Shimokitazawa.',
      scenarioPrompt:
        'You and the learner just ducked into a quiet Shimokitazawa coffee stand in Tokyo. Keep the vibe breezy and modern Tokyo casual.',
      openingMessage: {
        role: 'penpal',
        text: 'あ、ちょうど席空いてるじゃん！ホットとアイス、どっちにする？',
        segments: [
          { text: 'あ、' },
          { text: 'ちょうど' },
          { text: '席', reading: 'せき' },
          {
            text: '空いてるじゃん！',
            reading: 'あいてるじゃん！',
            parts: [{ text: '空', reading: 'あ' }, { text: 'いてるじゃん！' }],
          },
          { text: 'ホット' },
          { text: 'と' },
          { text: 'アイス、' },
          { text: 'どっち' },
          { text: 'にする？' },
        ],
        meaning: 'Oh, there is a seat open right there! Hot or iced, which are you getting?',
      },
      pocketPhrases: [
        {
          text: 'アイスラテにする',
          segments: [{ text: 'アイスラテ' }, { text: 'にする' }],
          meaning: "I'll go with an iced latte",
        },
        {
          text: 'ちょうどよかった',
          segments: [{ text: 'ちょうど' }, { text: 'よかった' }],
          meaning: 'Great timing!',
        },
      ],
    },
    {
      id: 'moment_ja_tyo_yamanote',
      language: 'ja-TYO',
      title: 'Yamanote Line Meetup',
      location: 'Shinjuku Station, Tokyo',
      settingSummary: 'Coordinating which exit to meet at before heading to dinner.',
      scenarioPrompt:
        'You are texting/chatting with the learner while arriving at Shinjuku Station in Tokyo to pick an exit and find a spot.',
      openingMessage: {
        role: 'penpal',
        text: '今ちょうど改札出たよ！そっち、あと何分くらいで着きそう？',
        segments: [
          { text: '今', reading: 'いま' },
          { text: 'ちょうど' },
          { text: '改札', reading: 'かいさつ' },
          {
            text: '出たよ！',
            reading: 'でたよ！',
            parts: [{ text: '出', reading: 'で' }, { text: 'たよ！' }],
          },
          { text: 'そっち、' },
          { text: 'あと' },
          { text: '何分', reading: 'なんぷん' },
          { text: 'くらいで' },
          {
            text: '着きそう？',
            reading: 'つきそう？',
            parts: [{ text: '着', reading: 'つ' }, { text: 'きそう？' }],
          },
        ],
        meaning:
          'I just stepped out of the ticket gate! About how many minutes until you get here?',
      },
      pocketPhrases: [
        {
          text: 'あと五分で着くよ',
          segments: [
            { text: 'あと' },
            { text: '五分', reading: 'ごふん' },
            { text: 'で' },
            {
              text: '着くよ',
              reading: 'つくよ',
              parts: [{ text: '着', reading: 'つ' }, { text: 'くよ' }],
            },
          ],
          meaning: "I'll be there in 5 minutes",
        },
        {
          text: '南口で待ってるね',
          segments: [
            { text: '南口', reading: 'みなみぐち' },
            { text: 'で' },
            {
              text: '待ってるね',
              reading: 'まってるね',
              parts: [{ text: '待', reading: 'ま' }, { text: 'ってるね' }],
            },
          ],
          meaning: "I'll wait by the South Exit",
        },
      ],
    },
    {
      id: 'moment_ja_tyo_konbini',
      language: 'ja-TYO',
      title: 'Late-Night Konbini Run',
      location: 'Nakameguro, Tokyo',
      settingSummary: 'Picking snacks and drinks at a bright Tokyo convenience store.',
      scenarioPrompt:
        'You and the learner stopped into a Tokyo convenience store for late-night snacks. Chat playfully about seasonal treats.',
      openingMessage: {
        role: 'penpal',
        text: 'ねえ、この期間限定スイーツ、マジでおいしそうじゃない？何か買う？',
        segments: [
          { text: 'ねえ、' },
          { text: 'この' },
          { text: '期間限定', reading: 'きかんげんてい' },
          { text: 'スイーツ、' },
          { text: 'マジで' },
          { text: 'おいしそう' },
          { text: 'じゃない？' },
          { text: '何', reading: 'なに' },
          { text: 'か' },
          {
            text: '買う？',
            reading: 'かう？',
            parts: [{ text: '買', reading: 'か' }, { text: 'う？' }],
          },
        ],
        meaning: "Hey, doesn't this limited-edition dessert look seriously good? Getting anything?",
      },
      pocketPhrases: [
        {
          text: 'これ買ってみようかな',
          segments: [
            { text: 'これ' },
            {
              text: '買ってみようかな',
              reading: 'かってみようかな',
              parts: [{ text: '買', reading: 'か' }, { text: 'ってみようかな' }],
            },
          ],
          meaning: 'Maybe I’ll try buying this one',
        },
        {
          text: 'たしかに気になる',
          segments: [
            { text: 'たしかに' },
            {
              text: '気になる',
              reading: 'きになる',
              parts: [{ text: '気', reading: 'き' }, { text: 'になる' }],
            },
          ],
          meaning: "True, I'm curious about it too",
        },
      ],
    },
    {
      id: 'moment_ja_tyo_yoyogi',
      language: 'ja-TYO',
      title: 'Sunday in Yoyogi Park',
      location: 'Yoyogi Park, Tokyo',
      settingSummary: 'Relaxing on the grass watching street musicians and dogs go by.',
      scenarioPrompt:
        'You and the learner are relaxing in Yoyogi Park on a sunny Tokyo afternoon. Keep the conversation light and easygoing.',
      openingMessage: {
        role: 'penpal',
        text: '今日めっちゃ晴れてて気持ちいいね！週末っていつも何してることが多い？',
        segments: [
          { text: '今日', reading: 'きょう' },
          { text: 'めっちゃ' },
          {
            text: '晴れてて',
            reading: 'はれてて',
            parts: [{ text: '晴', reading: 'は' }, { text: 'れてて' }],
          },
          {
            text: '気持ちいいね！',
            reading: 'きもちいいね！',
            parts: [
              { text: '気持', reading: 'きも' },
              { text: 'ちいいね！' },
            ],
          },
          { text: '週末', reading: 'しゅうまつ' },
          { text: 'って' },
          { text: 'いつも' },
          { text: '何', reading: 'なに' },
          { text: 'してることが' },
          {
            text: '多い？',
            reading: 'おおい？',
            parts: [{ text: '多', reading: 'おお' }, { text: 'い？' }],
          },
        ],
        meaning:
          'It’s so sunny and nice today! What do you usually end up doing on weekends?',
      },
      pocketPhrases: [
        {
          text: '家でゆっくりしてるよ',
          segments: [
            { text: '家', reading: 'いえ' },
            { text: 'で' },
            { text: 'ゆっくり' },
            { text: 'してるよ' },
          ],
          meaning: 'I usually just chill at home',
        },
        {
          text: '外歩くの好きだよ',
          segments: [
            { text: '外', reading: 'そと' },
            {
              text: '歩くの',
              reading: 'あるくの',
              parts: [{ text: '歩', reading: 'ある' }, { text: 'くの' }],
            },
            {
              text: '好きだよ',
              reading: 'すきだよ',
              parts: [{ text: '好', reading: 'す' }, { text: 'きだよ' }],
            },
          ],
          meaning: 'I love walking outside',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_ja_tyo_1',
      language: 'ja-TYO',
      text: 'えー、それめっちゃいいじゃん！',
      segments: [{ text: 'えー、' }, { text: 'それ' }, { text: 'めっちゃ' }, { text: 'いいじゃん！' }],
      meaning: 'Ooh, that’s awesome! (casual Tokyo)',
      contextHint: 'Reacting warmly to a friend’s idea',
      source: 'curated',
    },
    {
      id: 'curated_ja_tyo_2',
      language: 'ja-TYO',
      text: 'このカフェ、すごく好きです。',
      segments: [
        { text: 'この' },
        { text: 'カフェ、' },
        { text: 'すごく' },
        {
          text: '好きです。',
          reading: 'すきです。',
          parts: [{ text: '好', reading: 'す' }, { text: 'きです。' }],
        },
      ],
      meaning: 'I really like this café.',
      contextHint: 'Practicing crisp Tokyo vowel devoicing (s(u)ki des(u))',
      source: 'curated',
    },
    {
      id: 'curated_ja_tyo_3',
      language: 'ja-TYO',
      text: 'マジで？たしかにそうかもね。',
      segments: [
        { text: 'マジで？' },
        { text: 'たしかに' },
        { text: 'そうかもね。' },
      ],
      meaning: 'Seriously? Yeah, you might be right.',
      contextHint: 'Everyday Tokyo agreement & curiosity',
      source: 'curated',
    },
    {
      id: 'curated_ja_tyo_4',
      language: 'ja-TYO',
      text: 'ごめん、電車ちょっと遅れちゃった！',
      segments: [
        { text: 'ごめん、' },
        { text: '電車', reading: 'でんしゃ' },
        { text: 'ちょっと' },
        {
          text: '遅れちゃった！',
          reading: 'おくれちゃった！',
          parts: [{ text: '遅', reading: 'おく' }, { text: 'れちゃった！' }],
        },
      ],
      meaning: 'Sorry, my train got a little delayed!',
      contextHint: 'Natural spoken 〜ちゃった contraction',
      source: 'curated',
    },
    {
      id: 'curated_ja_tyo_5',
      language: 'ja-TYO',
      text: '全然いいよ、気にしないで！',
      segments: [
        { text: '全然', reading: 'ぜんぜん' },
        { text: 'いいよ、' },
        {
          text: '気にしないで！',
          reading: 'きにしないで！',
          parts: [{ text: '気', reading: 'き' }, { text: 'にしないで！' }],
        },
      ],
      meaning: "Totally fine, don't worry about it!",
      contextHint: 'Friendly reassurance in casual Tokyo speech',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'たしかに！それいいじゃん。',
      segments: [{ text: 'たしかに！' }, { text: 'それ' }, { text: 'いいじゃん。' }],
      meaning: 'True! That sounds great.',
      vibe: 'Warm Tokyo agree',
    },
    {
      text: '今日はけっこうのんびりしてたよ。',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: 'けっこう' },
        { text: 'のんびり' },
        { text: 'してたよ。' },
      ],
      meaning: 'I took it pretty easy today.',
      vibe: 'Share your day',
    },
    {
      text: 'マジで？もっと教えて！',
      segments: [
        { text: 'マジで？' },
        { text: 'もっと' },
        {
          text: '教えて！',
          reading: 'おしえて！',
          parts: [{ text: '教', reading: 'おし' }, { text: 'えて！' }],
        },
      ],
      meaning: 'Really? Tell me more!',
      vibe: 'Curious follow-up',
    },
    {
      text: 'そっちは最近どう？',
      segments: [
        { text: 'そっちは' },
        { text: '最近', reading: 'さいきん' },
        { text: 'どう？' },
      ],
      meaning: "How's everything on your end lately?",
      vibe: 'Ask back',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'sample_sign_ja_tyo_station',
      language: 'ja-TYO',
      title: 'Shibuya Station Exit Guide',
      subtitle: 'Tokyo rail concourse directional board',
      location: 'Shibuya, Tokyo',
      headerTag: '東京メトロ · EXIT',
      palette: {
        background: '#1E2D3D',
        surface: '#F4F7FA',
        border: '#2D588A',
        ink: '#172434',
        mutedInk: '#54687E',
        accent: '#2D588A',
      },
      aspectRatio: 4 / 3,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ja-TYO',
        sceneSummary: 'Tokyo station directional sign pointing to exits and transfer lines',
        fullTranslation: 'Hachiko Exit (Straight) · Yamanote Line Transfer (Right) · Next Train in 2 Min',
        blocks: [
          {
            id: 'b_ja_tyo_1',
            originalText: 'ハチ公口 出口',
            segments: [
              { text: 'ハチ' },
              { text: '公口', reading: 'こうぐち' },
              { text: ' ' },
              { text: '出口', reading: 'でぐち' },
            ],
            translation: 'Hachiko Exit',
            box: { ymin: 170, xmin: 120, ymax: 340, xmax: 880 },
            words: [
              {
                id: 'w_ja_tyo_1',
                text: '出口',
                reading: 'でぐち',
                meaning: 'Exit',
                note: 'Standard Tokyo station sign word; pronounced with crisp high-low pitch で↘ぐち.',
                box: { ymin: 190, xmin: 560, ymax: 320, xmax: 820 },
              },
            ],
          },
          {
            id: 'b_ja_tyo_2',
            originalText: '山手線 のりかえ',
            segments: [
              { text: '山手線', reading: 'やまのてせん' },
              { text: ' ' },
              { text: 'のりかえ' },
            ],
            translation: 'Yamanote Line Transfer',
            box: { ymin: 430, xmin: 120, ymax: 610, xmax: 880 },
            words: [
              {
                id: 'w_ja_tyo_2',
                text: '山手線',
                reading: 'やまのてせん',
                meaning: 'Yamanote Line (Tokyo loop train)',
                note: 'Tokyo’s iconic green loop line linking Shibuya, Shinjuku, Ueno, and Tokyo Station.',
                box: { ymin: 450, xmin: 150, ymax: 590, xmax: 520 },
              },
              {
                id: 'w_ja_tyo_3',
                text: 'のりかえ',
                meaning: 'Transfer / change trains',
                box: { ymin: 450, xmin: 550, ymax: 590, xmax: 840 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'sample_sign_ja_tyo_kissaten',
      language: 'ja-TYO',
      title: 'Shimokitazawa Coffee Stand',
      subtitle: 'Neighborhood chalkboard menu',
      location: 'Shimokitazawa, Tokyo',
      headerTag: 'COFFEE STAND',
      palette: {
        background: '#22262B',
        surface: '#FAF6F0',
        border: '#4A6FA5',
        ink: '#22262B',
        mutedInk: '#636D7A',
        accent: '#2D588A',
      },
      aspectRatio: 4 / 3,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ja-TYO',
        sceneSummary: 'Minimal Tokyo coffee stand board with daily pour-over and pudding',
        fullTranslation: "Today's Blend · Homemade Pudding · Takeout OK",
        blocks: [
          {
            id: 'b_ja_tyo_3',
            originalText: '本日のブレンド',
            segments: [
              { text: '本日', reading: 'ほんじつ' },
              { text: 'の' },
              { text: 'ブレンド' },
            ],
            translation: "Today's Blend",
            box: { ymin: 200, xmin: 140, ymax: 370, xmax: 860 },
            words: [
              {
                id: 'w_ja_tyo_4',
                text: '本日',
                reading: 'ほんじつ',
                meaning: 'Today (polite/signage style)',
                box: { ymin: 220, xmin: 160, ymax: 350, xmax: 400 },
              },
            ],
          },
          {
            id: 'b_ja_tyo_4',
            originalText: 'お持ち帰りできます',
            segments: [
              {
                text: 'お持ち帰り',
                reading: 'おもちかえり',
                parts: [
                  { text: 'お' },
                  { text: '持', reading: 'も' },
                  { text: 'ち' },
                  { text: '帰', reading: 'かえ' },
                  { text: 'り' },
                ],
              },
              { text: 'できます' },
            ],
            translation: 'Takeout available',
            box: { ymin: 480, xmin: 140, ymax: 650, xmax: 860 },
            words: [
              {
                id: 'w_ja_tyo_5',
                text: 'お持ち帰り',
                reading: 'おもちかえり',
                meaning: 'Takeout / to go',
                note: 'Heard at every Tokyo café counter right after ordering.',
                box: { ymin: 500, xmin: 160, ymax: 630, xmax: 560 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_ja_tyo_1',
      tier: 'first_words',
      promptText: 'やっほー！元気？',
      segments: [{ text: 'やっほー！' }, { text: '元気', reading: 'げんき' }, { text: '？' }],
      meaning: 'Hey! How are you?',
      cue: 'Say hi or one simple word back — English is totally fine too!',
    },
    {
      id: 'level_ja_tyo_2',
      tier: 'seedling',
      promptText: 'コーヒーとお茶、どっちが好き？',
      segments: [
        { text: 'コーヒー' },
        { text: 'と' },
        {
          text: 'お茶',
          reading: 'おちゃ',
          parts: [{ text: 'お' }, { text: '茶', reading: 'ちゃ' }],
        },
        { text: '、' },
        { text: 'どっち' },
        { text: 'が' },
        {
          text: '好き？',
          reading: 'すき？',
          parts: [{ text: '好', reading: 'す' }, { text: 'き？' }],
        },
      ],
      meaning: 'Coffee or tea, which do you like better?',
      cue: 'Pick one in a short sentence!',
    },
    {
      id: 'level_ja_tyo_3',
      tier: 'growing',
      promptText: '先週末は何してたの？',
      segments: [
        { text: '先週末', reading: 'せんしゅうまつ' },
        { text: 'は' },
        { text: '何', reading: 'なに' },
        { text: 'してたの？' },
      ],
      meaning: 'What were you up to last weekend?',
      cue: 'Share 1–2 casual sentences about your weekend.',
    },
    {
      id: 'level_ja_tyo_4',
      tier: 'conversational',
      promptText: '東京で一日だけ自由に過ごせるなら、どこ行ってみたい？',
      segments: [
        { text: '東京', reading: 'とうきょう' },
        { text: 'で' },
        { text: '一日', reading: 'いちにち' },
        { text: 'だけ' },
        { text: '自由', reading: 'じゆう' },
        { text: 'に' },
        {
          text: '過ごせるなら',
          reading: 'すごせるなら',
          parts: [{ text: '過', reading: 'す' }, { text: 'ごせるなら' }],
        },
        { text: '、' },
        { text: 'どこ' },
        {
          text: '行ってみたい？',
          reading: 'いってみたい？',
          parts: [{ text: '行', reading: 'い' }, { text: 'ってみたい？' }],
        },
      ],
      meaning: 'If you had one completely free day in Tokyo, where would you want to go?',
      cue: 'Paint a little picture of your dream Tokyo day!',
    },
    {
      id: 'level_ja_tyo_5',
      tier: 'local',
      promptText: '最近ハマってることとか、友達につい勧めたくなるものってある？',
      segments: [
        { text: '最近', reading: 'さいきん' },
        { text: 'ハマってることとか、' },
        { text: '友達', reading: 'ともだち' },
        { text: 'に' },
        { text: 'つい' },
        {
          text: '勧めたくなる',
          reading: 'すすめたくなる',
          parts: [{ text: '勧', reading: 'すす' }, { text: 'めたくなる' }],
        },
        { text: 'ものって' },
        { text: 'ある？' },
      ],
      meaning:
        "Anything you've been obsessed with lately or can't help recommending to friends?",
      cue: 'Speak freely like catching up with a close friend in Tokyo!',
    },
  ],
  flashcards: [
    {
      id: 'fc_ja_tyo_1',
      language: 'ja-TYO',
      frontText: 'いいじゃん',
      frontSegments: [{ text: 'いいじゃん' }],
      meaning: "Nice! / That's great! (casual Tokyo/Kanto)",
      exampleText: 'そのジャケット、めっちゃいいじゃん！',
      exampleSegments: [
        { text: 'その' },
        { text: 'ジャケット、' },
        { text: 'めっちゃ' },
        { text: 'いいじゃん！' },
      ],
      exampleMeaning: 'That jacket looks awesome!',
      note: 'Signature friendly Kanto/Tokyo casual ending',
    },
    {
      id: 'fc_ja_tyo_2',
      language: 'ja-TYO',
      frontText: 'たしかに',
      frontSegments: [{ text: 'たしかに' }],
      meaning: 'True! / Good point!',
      exampleText: 'たしかに、駅チカの方が便利だよね。',
      exampleSegments: [
        { text: 'たしかに、' },
        { text: '駅', reading: 'えき' },
        { text: 'チカの' },
        { text: '方', reading: 'ほう' },
        { text: 'が' },
        { text: '便利', reading: 'べんり' },
        { text: 'だよね。' },
      ],
      exampleMeaning: 'True, being close to the station is way more convenient.',
    },
    {
      id: 'fc_ja_tyo_3',
      language: 'ja-TYO',
      frontText: '全然いいよ',
      frontSegments: [{ text: '全然', reading: 'ぜんぜん' }, { text: 'いいよ' }],
      meaning: 'Totally fine / Not a problem at all',
      exampleText: '遅れても全然いいよ！',
      exampleSegments: [
        {
          text: '遅れても',
          reading: 'おくれても',
          parts: [{ text: '遅', reading: 'おく' }, { text: 'れても' }],
        },
        { text: '全然', reading: 'ぜんぜん' },
        { text: 'いいよ！' },
      ],
      exampleMeaning: "It's totally fine even if you're late!",
    },
    {
      id: 'fc_ja_tyo_4',
      language: 'ja-TYO',
      frontText: 'マジで？',
      frontSegments: [{ text: 'マジで？' }],
      meaning: 'Seriously? / No way!',
      exampleText: 'マジで？それ初耳なんだけど！',
      exampleSegments: [
        { text: 'マジで？' },
        { text: 'それ' },
        { text: '初耳', reading: 'はつみみ' },
        { text: 'なんだけど！' },
      ],
      exampleMeaning: "Seriously? That's the first I'm hearing of it!",
    },
    {
      id: 'fc_ja_tyo_5',
      language: 'ja-TYO',
      frontText: 'どんな感じ？',
      frontSegments: [{ text: 'どんな' }, { text: '感じ', reading: 'かんじ' }, { text: '？' }],
      meaning: "How's it going? / What's it like?",
      exampleText: '新しい仕事、どんな感じ？',
      exampleSegments: [
        {
          text: '新しい',
          reading: 'あたらしい',
          parts: [{ text: '新', reading: 'あたら' }, { text: 'しい' }],
        },
        { text: '仕事', reading: 'しごと' },
        { text: '、' },
        { text: 'どんな' },
        { text: '感じ', reading: 'かんじ' },
        { text: '？' },
      ],
      exampleMeaning: "How's the new job going?",
    },
    {
      id: 'fc_ja_tyo_6',
      language: 'ja-TYO',
      frontText: 'ハマってる',
      frontSegments: [{ text: 'ハマってる' }],
      meaning: 'To be really into / hooked on',
      exampleText: '最近フィルムカメラにハマってるんだ。',
      exampleSegments: [
        { text: '最近', reading: 'さいきん' },
        { text: 'フィルムカメラ' },
        { text: 'に' },
        { text: 'ハマってるんだ。' },
      ],
      exampleMeaning: "I've been really into film cameras lately.",
    },
    {
      id: 'fc_ja_tyo_7',
      language: 'ja-TYO',
      frontText: 'ゆるい',
      frontSegments: [{ text: 'ゆるい' }],
      meaning: 'Chill / laid-back / relaxed',
      exampleText: '今日はゆるい予定にしようよ。',
      exampleSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: 'ゆるい' },
        { text: '予定', reading: 'よてい' },
        { text: 'にしようよ。' },
      ],
      exampleMeaning: "Let's keep today's plans super chill.",
    },
  ],
  accentCards: [
    {
      id: 'accent_ja_tyo_1',
      focusLabel: 'Tokyo Pitch Pair · 雨 vs 飴',
      targetPhrase: '雨の日に飴を食べる',
      segments: [
        { text: '雨', reading: 'あめ' },
        { text: 'の' },
        { text: '日', reading: 'ひ' },
        { text: 'に' },
        { text: '飴', reading: 'あめ' },
        { text: 'を' },
        {
          text: '食べる',
          reading: 'たべる',
          parts: [{ text: '食', reading: 'た' }, { text: 'べる' }],
        },
      ],
      meaning: 'Eating candy on a rainy day',
      contrastPair: '雨 (あ↘め high-low) vs. 飴 (あ↗め low-high)',
      mouthFeelCue:
        'Start high on あ and drop crisply to め for 雨 (rain); start low on あ and glide smoothly up to め for 飴 (candy) without raising your volume.',
    },
    {
      id: 'accent_ja_tyo_2',
      focusLabel: 'Tokyo Vowel Devoicing (無声化)',
      targetPhrase: 'カフェが好きです',
      segments: [
        { text: 'カフェ' },
        { text: 'が' },
        {
          text: '好きです',
          reading: 'すきです',
          parts: [{ text: '好', reading: 'す' }, { text: 'きです' }],
        },
      ],
      meaning: 'I like cafés',
      contrastPair: 'す(u)き → "s(u)ki" · です → "des(u)"',
      mouthFeelCue:
        'Whisper a light breath through the "u" in 好き and the final "u" in です — your lips stay relaxed and unrounded while your vocal cords pause for a split second.',
    },
    {
      id: 'accent_ja_tyo_3',
      focusLabel: 'Tokyo Pitch Pair · 橋 vs 箸',
      targetPhrase: '橋のそばで箸を使う',
      segments: [
        { text: '橋', reading: 'はし' },
        { text: 'の' },
        { text: 'そばで' },
        { text: '箸', reading: 'はし' },
        { text: 'を' },
        {
          text: '使う',
          reading: 'つかう',
          parts: [{ text: '使', reading: 'つか' }, { text: 'う' }],
        },
      ],
      meaning: 'Using chopsticks near the bridge',
      contrastPair: '橋 (はし↘ drops on particle の) vs. 箸 (は↘し drops right after は)',
      mouthFeelCue:
        'In Tokyo speech, keep 橋 rising onto し then drop on の; for 箸, drop immediately from high は down to low し.',
    },
    {
      id: 'accent_ja_tyo_4',
      focusLabel: 'Tokyo Flat Pitch (平板型)',
      targetPhrase: '映画とカフェが最高',
      segments: [
        { text: '映画', reading: 'えいが' },
        { text: 'と' },
        { text: 'カフェ' },
        { text: 'が' },
        { text: '最高', reading: 'さいこう' },
      ],
      meaning: 'Movies and cafés are the best',
      contrastPair: 'え↗いがと (stays flat!) — never punch い hard',
      mouthFeelCue:
        'Start low on え, step up gently onto い, and glide evenly across がと without dropping pitch — that smooth plateau is classic modern Tokyo melody.',
    },
    {
      id: 'accent_ja_tyo_5',
      focusLabel: 'Small っ Mora Bounce',
      targetPhrase: 'ちょっと待ってね',
      segments: [
        { text: 'ちょっと' },
        {
          text: '待ってね',
          reading: 'まってね',
          parts: [{ text: '待', reading: 'ま' }, { text: 'ってね' }],
        },
      ],
      meaning: 'Wait just a sec, okay?',
      contrastPair: '来て (き-て, 2 beats) vs. 切って (き-っ-て, 3 beats)',
      mouthFeelCue:
        'Press your tongue tip gently behind your top teeth and hold one full silent beat on every っ before releasing the t cleanly.',
    },
    {
      id: 'accent_ja_tyo_6',
      focusLabel: 'Tokyo Casual 〜じゃん Flow',
      targetPhrase: 'それ全然いいじゃん',
      segments: [
        { text: 'それ' },
        { text: '全然', reading: 'ぜんぜん' },
        { text: 'いいじゃん' },
      ],
      meaning: 'That’s totally fine!',
      contrastPair: 'いいじゃない → breezy いいじゃん (い↘いじゃん)',
      mouthFeelCue:
        'Keep 全然 brisk with crisp nasal beats, lift lightly on the first い of いいじゃん, and let じゃん fall relaxed and friendly.',
    },
  ],
  conjugationCards: [
    {
      id: 'conj_ja_tyo_1',
      language: 'ja-TYO',
      infinitive: '食べる (たべる · to eat)',
      tenseLabel: 'Right now (Tokyo spoken 〜てる)',
      pronoun: 'I / casual',
      promptSentence: '今ラーメンを ___ よ。',
      answerForm: '食べてる',
      fullSentence: '今ラーメンを食べてるよ。',
      fullSegments: [
        { text: '今', reading: 'いま' },
        { text: 'ラーメン' },
        { text: 'を' },
        {
          text: '食べてるよ。',
          reading: 'たべてるよ。',
          parts: [{ text: '食', reading: 'た' }, { text: 'べてるよ。' }],
        },
      ],
      meaning: "I'm eating ramen right now.",
      miniPattern: ['食べる', '食べてる', '食べちゃった', '食べない'],
    },
    {
      id: 'conj_ja_tyo_2',
      language: 'ja-TYO',
      infinitive: '忘れる (わすれる · to forget)',
      tenseLabel: 'Oops! (Tokyo 〜ちゃった)',
      pronoun: 'I / casual',
      promptSentence: 'あ、傘を ___ ！',
      answerForm: '忘れちゃった',
      fullSentence: 'あ、傘を忘れちゃった！',
      fullSegments: [
        { text: 'あ、' },
        { text: '傘', reading: 'かさ' },
        { text: 'を' },
        {
          text: '忘れちゃった！',
          reading: 'わすれちゃった！',
          parts: [{ text: '忘', reading: 'わす' }, { text: 'れちゃった！' }],
        },
      ],
      meaning: 'Oh, I forgot my umbrella!',
      miniPattern: ['忘れる', '忘れた', '忘れちゃう', '忘れちゃった'],
    },
    {
      id: 'conj_ja_tyo_3',
      language: 'ja-TYO',
      infinitive: '行く (いく · to go)',
      tenseLabel: 'Gotta go (Tokyo 〜なきゃ)',
      pronoun: 'I / casual',
      promptSentence: 'そろそろ駅に ___ ！',
      answerForm: '行かなきゃ',
      fullSentence: 'そろそろ駅に行かなきゃ！',
      fullSegments: [
        { text: 'そろそろ' },
        { text: '駅', reading: 'えき' },
        { text: 'に' },
        {
          text: '行かなきゃ！',
          reading: 'いかなきゃ！',
          parts: [{ text: '行', reading: 'い' }, { text: 'かなきゃ！' }],
        },
      ],
      meaning: 'I gotta head to the station soon!',
      miniPattern: ['行く', '行かない', '行かなきゃ', '行ってる'],
    },
    {
      id: 'conj_ja_tyo_4',
      language: 'ja-TYO',
      infinitive: '読む (よむ · to read)',
      tenseLabel: 'Finished it (〜じゃった)',
      pronoun: 'I / casual',
      promptSentence: 'その本、もう全部 ___ よ。',
      answerForm: '読んじゃった',
      fullSentence: 'その本、もう全部読んじゃったよ。',
      fullSegments: [
        { text: 'その' },
        { text: '本', reading: 'ほん' },
        { text: '、' },
        { text: 'もう' },
        { text: '全部', reading: 'ぜんぶ' },
        {
          text: '読んじゃったよ。',
          reading: 'よんじゃったよ。',
          parts: [{ text: '読', reading: 'よ' }, { text: 'んじゃったよ。' }],
        },
      ],
      meaning: 'I already finished reading that whole book!',
      miniPattern: ['読む', '読んでる', '読んじゃう', '読んじゃった'],
    },
    {
      id: 'conj_ja_tyo_5',
      language: 'ja-TYO',
      infinitive: '見る (みる · to watch)',
      tenseLabel: 'Want to try (〜てみたい)',
      pronoun: 'I / casual',
      promptSentence: 'その映画、今度 ___ な。',
      answerForm: '見てみたい',
      fullSentence: 'その映画、今度見てみたいな。',
      fullSegments: [
        { text: 'その' },
        { text: '映画', reading: 'えいが' },
        { text: '、' },
        { text: '今度', reading: 'こんど' },
        {
          text: '見てみたいな。',
          reading: 'みてみたいな。',
          parts: [{ text: '見', reading: 'み' }, { text: 'てみたいな。' }],
        },
      ],
      meaning: "I'd love to check out that movie sometime.",
      miniPattern: ['見る', '見てる', '見てみたい', '見よう'],
    },
    {
      id: 'conj_ja_tyo_6',
      language: 'ja-TYO',
      infinitive: '待つ (まつ · to wait)',
      tenseLabel: 'Friendly request (〜てくれる？)',
      pronoun: 'you / friend',
      promptSentence: 'ちょっとだけ ___ ？',
      answerForm: '待ってくれる',
      fullSentence: 'ちょっとだけ待ってくれる？',
      fullSegments: [
        { text: 'ちょっとだけ' },
        {
          text: '待ってくれる？',
          reading: 'まってくれる？',
          parts: [{ text: '待', reading: 'ま' }, { text: 'ってくれる？' }],
        },
      ],
      meaning: 'Could you wait just a tiny second?',
      miniPattern: ['待つ', '待って', '待ってる', '待ってくれる？'],
    },
    {
      id: 'conj_ja_tyo_7',
      language: 'ja-TYO',
      infinitive: '買う (かう · to buy)',
      tenseLabel: 'Polite past (Tokyo devoiced ました)',
      pronoun: 'I / polite',
      promptSentence: 'さっきコーヒーを ___ 。',
      answerForm: '買いました',
      fullSentence: 'さっきコーヒーを買いました。',
      fullSegments: [
        { text: 'さっき' },
        { text: 'コーヒー' },
        { text: 'を' },
        {
          text: '買いました。',
          reading: 'かいました。',
          parts: [{ text: '買', reading: 'か' }, { text: 'いました。' }],
        },
      ],
      meaning: 'I bought coffee just a moment ago.',
      miniPattern: ['買います', '買いました', '買った', '買ってる'],
    },
    {
      id: 'conj_ja_tyo_8',
      language: 'ja-TYO',
      infinitive: '飲む (のむ · to drink)',
      tenseLabel: 'Shall we? (〜もうよ)',
      pronoun: 'we / casual',
      promptSentence: 'お茶でも ___ ！',
      answerForm: '飲もうよ',
      fullSentence: 'お茶でも飲もうよ！',
      fullSegments: [
        {
          text: 'お茶',
          reading: 'おちゃ',
          parts: [{ text: 'お' }, { text: '茶', reading: 'ちゃ' }],
        },
        { text: 'でも' },
        {
          text: '飲もうよ！',
          reading: 'のもうよ！',
          parts: [{ text: '飲', reading: 'の' }, { text: 'もうよ！' }],
        },
      ],
      meaning: "Let's grab tea or something!",
      miniPattern: ['飲む', '飲んでる', '飲もうよ', '飲める'],
    },
    {
      id: 'conj_ja_tyo_9',
      language: 'ja-TYO',
      infinitive: '知る (しる · to know)',
      tenseLabel: 'I know it (知ってる)',
      pronoun: 'I / casual',
      promptSentence: 'あ、そのお店 ___ ！',
      answerForm: '知ってる',
      fullSentence: 'あ、そのお店知ってる！',
      fullSegments: [
        { text: 'あ、' },
        { text: 'その' },
        {
          text: 'お店',
          reading: 'おみせ',
          parts: [{ text: 'お' }, { text: '店', reading: 'みせ' }],
        },
        {
          text: '知ってる！',
          reading: 'しってる！',
          parts: [{ text: '知', reading: 'し' }, { text: 'ってる！' }],
        },
      ],
      meaning: 'Oh, I know that shop!',
      miniPattern: ['知る', '知ってる', '知らない', '知らなかった'],
    },
    {
      id: 'conj_ja_tyo_10',
      language: 'ja-TYO',
      infinitive: '話す (はなす · to talk)',
      tenseLabel: 'Potential (話せる)',
      pronoun: 'you / casual',
      promptSentence: '日本語すごく自然に ___ じゃん！',
      answerForm: '話せる',
      fullSentence: '日本語すごく自然に話せるじゃん！',
      fullSegments: [
        { text: '日本語', reading: 'にほんご' },
        { text: 'すごく' },
        { text: '自然', reading: 'しぜん' },
        { text: 'に' },
        {
          text: '話せるじゃん！',
          reading: 'はなせるじゃん！',
          parts: [{ text: '話', reading: 'はな' }, { text: 'せるじゃん！' }],
        },
      ],
      meaning: 'You can speak Japanese so naturally!',
      miniPattern: ['話す', '話してる', '話せる', '話そう'],
    },
    {
      id: 'conj_ja_tyo_11',
      language: 'ja-TYO',
      infinitive: '休む (やすむ · to rest)',
      tenseLabel: 'Should rest (休んだ方がいい)',
      pronoun: 'you / caring',
      promptSentence: '今日は早めに ___ よ。',
      answerForm: '休んだ方がいい',
      fullSentence: '今日は早めに休んだ方がいいよ。',
      fullSegments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        {
          text: '早めに',
          reading: 'はやめに',
          parts: [{ text: '早', reading: 'はや' }, { text: 'めに' }],
        },
        {
          text: '休んだ',
          reading: 'やすんだ',
          parts: [{ text: '休', reading: 'やす' }, { text: 'んだ' }],
        },
        { text: '方', reading: 'ほう' },
        { text: 'が' },
        { text: 'いいよ。' },
      ],
      meaning: 'You should get some rest early today.',
      miniPattern: ['休む', '休んだ', '休んでる', '休もう'],
    },
    {
      id: 'conj_ja_tyo_12',
      language: 'ja-TYO',
      infinitive: '来る (くる · to come)',
      tenseLabel: 'Can you come? (来れる？)',
      pronoun: 'you / casual Tokyo',
      promptSentence: '土曜の夜、 ___ ？',
      answerForm: '来れる',
      fullSentence: '土曜の夜、来れる？',
      fullSegments: [
        { text: '土曜', reading: 'どよう' },
        { text: 'の' },
        { text: '夜', reading: 'よる' },
        { text: '、' },
        {
          text: '来れる？',
          reading: 'これる？',
          parts: [{ text: '来', reading: 'こ' }, { text: 'れる？' }],
        },
      ],
      meaning: 'Can you make it Saturday night?',
      miniPattern: ['来る', '来ない', '来た', '来れる？'],
    },
  ],
  offlineEchoDemoCoach: jaTyoOfflineEchoDemoCoach,
};
