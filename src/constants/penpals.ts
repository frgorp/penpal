import type {
  AppSettings,
  LanguageCode,
  PenpalConversation,
  PenpalId,
  ProficiencyLevel,
  SavedPhrase,
  TurnMessage,
} from '@/types/penpal';

export interface PenpalProfile {
  id: PenpalId;
  language: LanguageCode;
  name: string;
  nativeName: string;
  languageLabel: string;
  nativeLanguageLabel: string;
  city: string;
  speechLocale: string;
  geminiVoiceName: string;
  accent: string;
  accentSoft: string;
  accentSoftDark: string;
  monogram: string;
  bio: string;
  starterPromptHint: string;
  greeting: Omit<TurnMessage, 'id' | 'createdAt'>;
}

export const CORE_LANGUAGES: LanguageCode[] = ['ja', 'fr', 'zh-TW', 'zh-HEN'];
export const BONUS_LANGUAGES: LanguageCode[] = ['zh-LM'];
export const ALL_LANGUAGES: LanguageCode[] = [...CORE_LANGUAGES, ...BONUS_LANGUAGES];

export function getVisibleLanguages(unlockBonusLanguages: boolean): LanguageCode[] {
  return unlockBonusLanguages ? ALL_LANGUAGES : CORE_LANGUAGES;
}

export function supportsRubyReadings(language: LanguageCode): boolean {
  return language === 'ja' || language === 'zh-TW' || language === 'zh-HEN' || language === 'zh-LM';
}

export const PENPALS: Record<LanguageCode, PenpalProfile> = {
  ja: {
    id: 'haru',
    language: 'ja',
    name: 'Haru',
    nativeName: 'ハル',
    languageLabel: 'Japanese',
    nativeLanguageLabel: '日本語',
    city: 'Kyoto',
    speechLocale: 'ja-JP',
    geminiVoiceName: 'Kore',
    accent: '#C85A32',
    accentSoft: '#FBECE5',
    accentSoftDark: '#362019',
    monogram: 'ハ',
    bio: 'Lives near the Kamo River in Kyoto. Loves coffee shops, seasonal food, and everyday stories.',
    starterPromptHint: 'Try saying hello or what you did today — mix in English anytime.',
    greeting: {
      role: 'penpal',
      text: 'やあ！ハルだよ。今日はどんな一日だった？英語がまざっても大丈夫だよ。',
      segments: [
        { text: 'やあ！' },
        { text: 'ハル' },
        { text: 'だよ。' },
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: 'どんな' },
        { text: '一日', reading: 'いちにち' },
        { text: 'だった？' },
        { text: '英語', reading: 'えいご' },
        { text: 'が' },
        { text: 'まざっても' },
        { text: '大丈夫', reading: 'だいじょうぶ' },
        { text: 'だよ。' },
      ],
      meaning: "Hey! It's Haru. How was your day today? It's totally fine to mix in English.",
      keyPhrases: [
        {
          text: 'どんな一日だった？',
          segments: [
            { text: 'どんな' },
            { text: '一日', reading: 'いちにち' },
            { text: 'だった？' },
          ],
          meaning: 'How was your day?',
        },
        {
          text: '大丈夫だよ',
          segments: [{ text: '大丈夫', reading: 'だいじょうぶ' }, { text: 'だよ' }],
          meaning: "It's totally fine / No worries",
        },
      ],
    },
  },
  fr: {
    id: 'camille',
    language: 'fr',
    name: 'Camille',
    nativeName: 'Camille',
    languageLabel: 'French',
    nativeLanguageLabel: 'Français',
    city: 'Lyon',
    speechLocale: 'fr-FR',
    geminiVoiceName: 'Aoede',
    accent: '#2E6185',
    accentSoft: '#E8F1F8',
    accentSoftDark: '#192936',
    monogram: 'Ca',
    bio: 'Lives in Lyon near Croix-Rousse. Loves neighborhood bakeries, weekend walks, and cozy chats.',
    starterPromptHint: 'Parle librement — slip in English words whenever you get stuck.',
    greeting: {
      role: 'penpal',
      text: 'Salut ! Moi c’est Camille. Comment se passe ta journée ? Tu peux mélanger avec l’anglais si tu veux.',
      segments: [
        { text: 'Salut' },
        { text: ' ! ' },
        { text: 'Moi' },
        { text: ' ' },
        { text: 'c’est' },
        { text: ' ' },
        { text: 'Camille' },
        { text: '. ' },
        { text: 'Comment' },
        { text: ' ' },
        { text: 'se' },
        { text: ' ' },
        { text: 'passe' },
        { text: ' ' },
        { text: 'ta' },
        { text: ' ' },
        { text: 'journée' },
        { text: ' ? ' },
        { text: 'Tu' },
        { text: ' ' },
        { text: 'peux' },
        { text: ' ' },
        { text: 'mélanger' },
        { text: ' ' },
        { text: 'avec' },
        { text: ' ' },
        { text: 'l’anglais' },
        { text: ' ' },
        { text: 'si' },
        { text: ' ' },
        { text: 'tu' },
        { text: ' ' },
        { text: 'veux' },
        { text: '.' },
      ],
      meaning: "Hey! I'm Camille. How is your day going? You can mix in English if you want.",
      keyPhrases: [
        {
          text: 'Comment se passe ta journée ?',
          segments: [
            { text: 'Comment' },
            { text: ' ' },
            { text: 'se' },
            { text: ' ' },
            { text: 'passe' },
            { text: ' ' },
            { text: 'ta' },
            { text: ' ' },
            { text: 'journée' },
            { text: ' ?' },
          ],
          meaning: 'How is your day going?',
        },
        {
          text: 'si tu veux',
          segments: [{ text: 'si' }, { text: ' ' }, { text: 'tu' }, { text: ' ' }, { text: 'veux' }],
          meaning: 'if you want',
        },
      ],
    },
  },
  'zh-TW': {
    id: 'an',
    language: 'zh-TW',
    name: 'An',
    nativeName: '安安',
    languageLabel: 'Traditional Chinese',
    nativeLanguageLabel: '繁體中文',
    city: 'Taipei',
    speechLocale: 'zh-TW',
    geminiVoiceName: 'Leda',
    accent: '#2F7A68',
    accentSoft: '#E6F4F0',
    accentSoftDark: '#182E28',
    monogram: '安',
    bio: 'Lives in Taipei near Da’an Park. Loves oolong tea, night markets, and relaxed evening chats.',
    starterPromptHint: '隨便聊聊今天發生的事 — slip in English words whenever you get stuck.',
    greeting: {
      role: 'penpal',
      text: '嗨！我是安安。你今天過得怎麼樣？卡住的時候夾一點英文也沒關係喔！',
      segments: [
        { text: '嗨', reading: 'hāi' },
        { text: '！' },
        { text: '我', reading: 'wǒ' },
        { text: '是', reading: 'shì' },
        { text: '安安', reading: 'Ān-ān' },
        { text: '。' },
        { text: '你', reading: 'nǐ' },
        { text: '今天', reading: 'jīntiān' },
        { text: '過得', reading: 'guòde' },
        { text: '怎麼樣', reading: 'zěnmeyàng' },
        { text: '？' },
        { text: '卡住', reading: 'kǎzhù' },
        { text: '的', reading: 'de' },
        { text: '時候', reading: 'shíhòu' },
        { text: '夾', reading: 'jiá' },
        { text: '一點', reading: 'yìdiǎn' },
        { text: '英文', reading: 'Yīngwén' },
        { text: '也', reading: 'yě' },
        { text: '沒關係', reading: 'méiguānxì' },
        { text: '喔', reading: 'ō' },
        { text: '！' },
      ],
      meaning: "Hi! I'm An-An. How is your day going? It's totally fine to mix in a little English if you get stuck!",
      keyPhrases: [
        {
          text: '你今天過得怎麼樣？',
          segments: [
            { text: '你', reading: 'nǐ' },
            { text: '今天', reading: 'jīntiān' },
            { text: '過得', reading: 'guòde' },
            { text: '怎麼樣', reading: 'zěnmeyàng' },
            { text: '？' },
          ],
          meaning: 'How is your day going?',
        },
        {
          text: '沒關係喔',
          segments: [
            { text: '沒關係', reading: 'méiguānxì' },
            { text: '喔', reading: 'ō' },
          ],
          meaning: "No worries / It's totally fine",
        },
      ],
    },
  },
  'zh-HEN': {
    id: 'lei',
    language: 'zh-HEN',
    name: 'Lei',
    nativeName: '小磊',
    languageLabel: 'Henan Dialect',
    nativeLanguageLabel: '河南话',
    city: 'Luoyang',
    speechLocale: 'zh-CN',
    geminiVoiceName: 'Puck',
    accent: '#8C4266',
    accentSoft: '#F6EBF0',
    accentSoftDark: '#301C26',
    monogram: '磊',
    bio: 'Lives in Luoyang Old Town in Henan. Loves morning spicy soup (胡辣汤), peonies, and easygoing chats.',
    starterPromptHint: '随便唠唠今天弄啥嘞 — mix in English or Mandarin whenever you get stuck.',
    greeting: {
      role: 'penpal',
      text: '中！俺是小磊，在洛阳。你今儿弄啥嘞？说不上来夹点英语也中！',
      segments: [
        { text: '中', reading: 'zhōng' },
        { text: '！' },
        { text: '俺', reading: 'ǎn' },
        { text: '是', reading: 'shì' },
        { text: '小磊', reading: 'Xiǎolěi' },
        { text: '，' },
        { text: '在', reading: 'zài' },
        { text: '洛阳', reading: 'Luòyáng' },
        { text: '。' },
        { text: '你', reading: 'nǐ' },
        { text: '今儿', reading: 'jīnr' },
        { text: '弄啥嘞', reading: 'nòng shá lei' },
        { text: '？' },
        { text: '说不上来', reading: 'shuō bu shàng lái' },
        { text: '夹点', reading: 'jiā diǎn' },
        { text: '英语', reading: 'Yīngyǔ' },
        { text: '也', reading: 'yě' },
        { text: '中', reading: 'zhōng' },
        { text: '！' },
      ],
      meaning: "Hey, all good! I'm Xiao Lei in Luoyang. What are you up to today? Mixing in a bit of English when you're stuck is totally fine too!",
      keyPhrases: [
        {
          text: '弄啥嘞？',
          segments: [{ text: '弄啥嘞', reading: 'nòng shá lei' }, { text: '？' }],
          meaning: 'What are you up to? (classic Henan greeting)',
        },
        {
          text: '也中！',
          segments: [
            { text: '也', reading: 'yě' },
            { text: '中', reading: 'zhōng' },
            { text: '！' },
          ],
          meaning: "That works too! / Totally fine!",
        },
      ],
    },
  },
  'zh-LM': {
    id: 'fei',
    language: 'zh-LM',
    name: 'Fei',
    nativeName: '飞哥',
    languageLabel: 'Street Chinese',
    nativeLanguageLabel: '流氓中文',
    city: 'Back-Alley BBQ',
    speechLocale: 'zh-CN',
    geminiVoiceName: 'Fenrir',
    accent: '#4E4A6E',
    accentSoft: '#EEEAF7',
    accentSoftDark: '#262236',
    monogram: '飞',
    bio: 'Holds court at a back-alley midnight skewer stall. Fluent in street bravado, 江湖 banter, and unexpectedly big-hearted pep talks.',
    starterPromptHint: '别客气，随便整两句 — slip in English or textbook Chinese anytime, 飞哥 got your back.',
    greeting: {
      role: 'penpal',
      text: '哟，哥们儿来了！叫我飞哥就行，天天在胡同口烧烤摊混。今儿整两句啥？卡壳了夹点英文也别怂，咱俩谁跟谁啊！',
      segments: [
        { text: '哟', reading: 'yō' },
        { text: '，' },
        { text: '哥们儿', reading: 'gēmenr' },
        { text: '来了', reading: 'lái le' },
        { text: '！' },
        { text: '叫我', reading: 'jiào wǒ' },
        { text: '飞哥', reading: 'Fēigē' },
        { text: '就行', reading: 'jiù xíng' },
        { text: '，' },
        { text: '天天', reading: 'tiāntiān' },
        { text: '在', reading: 'zài' },
        { text: '胡同口', reading: 'hútòngkǒu' },
        { text: '烧烤摊', reading: 'shāokǎotān' },
        { text: '混', reading: 'hùn' },
        { text: '。' },
        { text: '今儿', reading: 'jīnr' },
        { text: '整两句', reading: 'zhěng liǎng jù' },
        { text: '啥', reading: 'shá' },
        { text: '？' },
        { text: '卡壳了', reading: 'kǎké le' },
        { text: '夹点', reading: 'jiā diǎn' },
        { text: '英文', reading: 'Yīngwén' },
        { text: '也', reading: 'yě' },
        { text: '别怂', reading: 'bié sóng' },
        { text: '，' },
        { text: '咱俩谁跟谁', reading: 'zánliǎ shuí gēn shuí' },
        { text: '啊', reading: 'a' },
        { text: '！' },
      ],
      meaning:
        "Yo, buddy, you made it! Just call me Brother Fei — I hang out at the back-alley BBQ stall every night. Wanna toss a few lines today? Don't chicken out if you get stuck and mix in English, we're practically family!",
      keyPhrases: [
        {
          text: '咱俩谁跟谁啊',
          segments: [
            { text: '咱俩谁跟谁', reading: 'zánliǎ shuí gēn shuí' },
            { text: '啊', reading: 'a' },
          ],
          meaning: "Come on, we're practically family! (no need to be formal)",
        },
        {
          text: '别怂',
          segments: [{ text: '别怂', reading: 'bié sóng' }],
          meaning: "Don't chicken out / don't be shy!",
        },
      ],
    },
  },
};

export const LEVEL_DESCRIPTIONS: Record<
  ProficiencyLevel,
  { label: string; shortLabel: string; description: string }
> = {
  seedling: {
    label: 'Seedling · Toddler-simple',
    shortLabel: 'Seedling',
    description: 'Short, warm sentences with everyday words and lots of gentle repetition.',
  },
  growing: {
    label: 'Growing · Everyday casual',
    shortLabel: 'Growing',
    description: 'Natural daily conversation with friendly follow-ups and organic recasts.',
  },
  conversational: {
    label: 'Conversational · Close friend',
    shortLabel: 'Friend',
    description: 'Richer stories, casual expressions, and natural native pacing.',
  },
};

export const DEFAULT_CHAT_MODEL = 'gemini-2.5-flash';
export const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  chatModel: DEFAULT_CHAT_MODEL,
  ttsModel: DEFAULT_TTS_MODEL,
  useGeminiVoice: true,
  autoPlayReply: true,
  showFurigana: true,
  showMeaningByDefault: false,
  showPronunciationTips: true,
  cameraLiveScanEnabled: true,
  unlockBonusLanguages: false,
  levels: {
    ja: 'seedling',
    fr: 'seedling',
    'zh-TW': 'seedling',
    'zh-HEN': 'seedling',
    'zh-LM': 'seedling',
  },
  activeLanguage: 'ja',
};

export function createStarterConversation(language: LanguageCode): PenpalConversation {
  const profile = PENPALS[language];
  const now = new Date().toISOString();
  const id = `letter_${language}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    language,
    penpalId: profile.id,
    title: `New chat with ${profile.name}`,
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        ...profile.greeting,
        id: `msg_${Date.now()}_welcome`,
        createdAt: now,
      },
    ],
  };
}

export function createSampleConversations(): {
  conversations: PenpalConversation[];
  phrases: SavedPhrase[];
} {
  const now = Date.now();
  const jaTime1 = new Date(now - 1000 * 60 * 14).toISOString();
  const jaTime2 = new Date(now - 1000 * 60 * 12).toISOString();
  const jaTime3 = new Date(now - 1000 * 60 * 11).toISOString();
  const frTime1 = new Date(now - 1000 * 60 * 8).toISOString();
  const frTime2 = new Date(now - 1000 * 60 * 6).toISOString();
  const frTime3 = new Date(now - 1000 * 60 * 5).toISOString();
  const zhTime1 = new Date(now - 1000 * 60 * 4).toISOString();
  const zhTime2 = new Date(now - 1000 * 60 * 3).toISOString();
  const zhTime3 = new Date(now - 1000 * 60 * 2).toISOString();
  const henTime1 = new Date(now - 1000 * 60 * 2).toISOString();
  const henTime2 = new Date(now - 1000 * 60 * 1.5).toISOString();
  const henTime3 = new Date(now - 1000 * 60 * 1).toISOString();
  const lmTime1 = new Date(now - 1000 * 60 * 1).toISOString();
  const lmTime2 = new Date(now - 1000 * 60 * 0.7).toISOString();
  const lmTime3 = new Date(now - 1000 * 60 * 0.4).toISOString();

  const jaConversation: PenpalConversation = {
    id: 'sample_ja_coffee_walk',
    language: 'ja',
    penpalId: 'haru',
    title: 'Morning coffee & rainy walk',
    createdAt: jaTime1,
    updatedAt: jaTime3,
    messages: [
      {
        ...PENPALS.ja.greeting,
        id: 'sample_ja_m1',
        createdAt: jaTime1,
      },
      {
        id: 'sample_ja_m2',
        role: 'user',
        createdAt: jaTime2,
        inputMode: 'voice',
        durationMs: 4200,
        text: 'おはよう！きょうは coffee を飲んで、ちょっと walk したよ。',
        segments: [
          { text: 'おはよう！' },
          { text: 'きょう' },
          { text: 'は' },
          { text: ' coffee ' },
          { text: 'を' },
          { text: '飲', reading: 'の' },
          { text: 'んで、' },
          { text: 'ちょっと' },
          { text: ' walk ' },
          { text: 'したよ。' },
        ],
        meaning: 'Good morning! Today I drank coffee and took a little walk.',
        recast: {
          text: 'おはよう！今日はコーヒーを飲んで、ちょっと散歩したよ。',
          segments: [
            { text: 'おはよう！' },
            { text: '今日', reading: 'きょう' },
            { text: 'は' },
            { text: 'コーヒー' },
            { text: 'を' },
            { text: '飲', reading: 'の' },
            { text: 'んで、' },
            { text: 'ちょっと' },
            { text: '散歩', reading: 'さんぽ' },
            { text: 'したよ。' },
          ],
          meaning: 'Morning! I had some coffee and went for a little stroll today.',
          note: '散歩する (さんぽする) is the cozy everyday word for going on a walk.',
        },
        mixedLanguageBridges: [
          {
            english: 'coffee',
            target: 'コーヒー',
            segments: [{ text: 'コーヒー' }],
          },
          {
            english: 'walk',
            target: '散歩',
            segments: [{ text: '散歩', reading: 'さんぽ' }],
          },
        ],
        pronunciationCue: {
          targetWord: 'ちょっと',
          soundLabel: "Small 'っ' bounce",
          whatWasHeard:
            'Your tone sounded warm and easygoing, and the little double-t pause in ちょっと glided by just a touch fast.',
          mouthFeelCue:
            'Rest the tip of your tongue lightly behind your top teeth for one tiny silent beat before releasing "to" — like a soft hop: cho-(hold)-to.',
        },
      },
      {
        id: 'sample_ja_m3',
        role: 'penpal',
        createdAt: jaTime3,
        text: 'いいね！朝のコーヒーと散歩、すごく気持ちよさそう。どこを散歩したの？',
        segments: [
          { text: 'いいね！' },
          { text: '朝', reading: 'あさ' },
          { text: 'の' },
          { text: 'コーヒー' },
          { text: 'と' },
          { text: '散歩', reading: 'さんぽ' },
          { text: '、' },
          { text: 'すごく' },
          { text: '気持', reading: 'きも' },
          { text: 'ちよさそう。' },
          { text: 'どこ' },
          { text: 'を' },
          { text: '散歩', reading: 'さんぽ' },
          { text: 'したの？' },
        ],
        meaning: 'Nice! Morning coffee and a walk sounds so refreshing. Where did you walk?',
        keyPhrases: [
          {
            text: '気持ちよさそう',
            segments: [
              { text: '気持', reading: 'きも' },
              { text: 'ちよさそう' },
            ],
            meaning: 'sounds so refreshing / feels nice',
          },
          {
            text: 'ちょっと散歩した',
            segments: [
              { text: 'ちょっと' },
              { text: '散歩', reading: 'さんぽ' },
              { text: 'した' },
            ],
            meaning: 'went for a little walk',
          },
        ],
      },
    ],
  };

  const frConversation: PenpalConversation = {
    id: 'sample_fr_bakery_morning',
    language: 'fr',
    penpalId: 'camille',
    title: 'Croissants from the corner bakery',
    createdAt: frTime1,
    updatedAt: frTime3,
    messages: [
      {
        ...PENPALS.fr.greeting,
        id: 'sample_fr_m1',
        createdAt: frTime1,
      },
      {
        id: 'sample_fr_m2',
        role: 'user',
        createdAt: frTime2,
        inputMode: 'voice',
        durationMs: 3800,
        text: 'Salut Camille ! Ce matin j’ai mangé un croissant from the bakery, c’était très bon.',
        segments: [
          { text: 'Salut' },
          { text: ' ' },
          { text: 'Camille' },
          { text: ' ! ' },
          { text: 'Ce' },
          { text: ' ' },
          { text: 'matin' },
          { text: ' ' },
          { text: 'j’ai' },
          { text: ' ' },
          { text: 'mangé' },
          { text: ' ' },
          { text: 'un' },
          { text: ' ' },
          { text: 'croissant' },
          { text: ' ' },
          { text: 'from' },
          { text: ' ' },
          { text: 'the' },
          { text: ' ' },
          { text: 'bakery' },
          { text: ', ' },
          { text: 'c’était' },
          { text: ' ' },
          { text: 'très' },
          { text: ' ' },
          { text: 'bon' },
          { text: '.' },
        ],
        meaning: 'Hi Camille! This morning I ate a croissant from the bakery, it was very good.',
        recast: {
          text: 'Salut Camille ! Ce matin j’ai mangé un croissant de la boulangerie, c’était délicieux.',
          segments: [
            { text: 'Salut' },
            { text: ' ' },
            { text: 'Camille' },
            { text: ' ! ' },
            { text: 'Ce' },
            { text: ' ' },
            { text: 'matin' },
            { text: ' ' },
            { text: 'j’ai' },
            { text: ' ' },
            { text: 'mangé' },
            { text: ' ' },
            { text: 'un' },
            { text: ' ' },
            { text: 'croissant' },
            { text: ' ' },
            { text: 'de' },
            { text: ' ' },
            { text: 'la' },
            { text: ' ' },
            { text: 'boulangerie' },
            { text: ', ' },
            { text: 'c’était' },
            { text: ' ' },
            { text: 'délicieux' },
            { text: '.' },
          ],
          meaning: 'Hi Camille! This morning I had a croissant from the bakery, it was delicious.',
          note: '“de la boulangerie” rolls right off the tongue in everyday French.',
        },
        mixedLanguageBridges: [
          {
            english: 'from the bakery',
            target: 'de la boulangerie',
            segments: [
              { text: 'de' },
              { text: ' ' },
              { text: 'la' },
              { text: ' ' },
              { text: 'boulangerie' },
            ],
          },
        ],
        pronunciationCue: {
          targetWord: 'Salut',
          soundLabel: "French 'u' lip-round",
          whatWasHeard:
            'Warm, friendly flow! The "u" in Salut drifted slightly toward an English "oo" sound.',
          mouthFeelCue:
            'Keep the front of your tongue high and forward as if saying "ee", while rounding your lips tightly forward like you’re about to whistle — you’ll feel that crisp French "u" click into place.',
        },
      },
      {
        id: 'sample_fr_m3',
        role: 'penpal',
        createdAt: frTime3,
        text: 'Oh, la chance ! Un croissant tout chaud de la boulangerie, il n’y a rien de mieux. Tu as pris un café avec ?',
        segments: [
          { text: 'Oh' },
          { text: ', ' },
          { text: 'la' },
          { text: ' ' },
          { text: 'chance' },
          { text: ' ! ' },
          { text: 'Un' },
          { text: ' ' },
          { text: 'croissant' },
          { text: ' ' },
          { text: 'tout' },
          { text: ' ' },
          { text: 'chaud' },
          { text: ' ' },
          { text: 'de' },
          { text: ' ' },
          { text: 'la' },
          { text: ' ' },
          { text: 'boulangerie' },
          { text: ', ' },
          { text: 'il' },
          { text: ' ' },
          { text: 'n’y' },
          { text: ' ' },
          { text: 'a' },
          { text: ' ' },
          { text: 'rien' },
          { text: ' ' },
          { text: 'de' },
          { text: ' ' },
          { text: 'mieux' },
          { text: '. ' },
          { text: 'Tu' },
          { text: ' ' },
          { text: 'as' },
          { text: ' ' },
          { text: 'pris' },
          { text: ' ' },
          { text: 'un' },
          { text: ' ' },
          { text: 'café' },
          { text: ' ' },
          { text: 'avec' },
          { text: ' ?' },
        ],
        meaning: 'Oh, lucky you! A warm croissant from the bakery, nothing beats that. Did you have a coffee with it?',
        keyPhrases: [
          {
            text: 'la chance !',
            segments: [{ text: 'la' }, { text: ' ' }, { text: 'chance' }, { text: ' !' }],
            meaning: 'lucky you!',
          },
          {
            text: 'il n’y a rien de mieux',
            segments: [
              { text: 'il' },
              { text: ' ' },
              { text: 'n’y' },
              { text: ' ' },
              { text: 'a' },
              { text: ' ' },
              { text: 'rien' },
              { text: ' ' },
              { text: 'de' },
              { text: ' ' },
              { text: 'mieux' },
            ],
            meaning: 'nothing beats it',
          },
        ],
      },
    ],
  };

  const zhConversation: PenpalConversation = {
    id: 'sample_zh_tw_night_market',
    language: 'zh-TW',
    penpalId: 'an',
    title: 'Night market bubble tea',
    createdAt: zhTime1,
    updatedAt: zhTime3,
    messages: [
      {
        ...PENPALS['zh-TW'].greeting,
        id: 'sample_zh_m1',
        createdAt: zhTime1,
      },
      {
        id: 'sample_zh_m2',
        role: 'user',
        createdAt: zhTime2,
        inputMode: 'voice',
        durationMs: 4100,
        text: '嗨安安！我今天去 night market 買了 bubble tea，很好喝！',
        segments: [
          { text: '嗨', reading: 'hāi' },
          { text: '安安', reading: 'Ān-ān' },
          { text: '！' },
          { text: '我', reading: 'wǒ' },
          { text: '今天', reading: 'jīntiān' },
          { text: '去', reading: 'qù' },
          { text: ' night market ' },
          { text: '買了', reading: 'mǎile' },
          { text: ' bubble tea' },
          { text: '，' },
          { text: '很', reading: 'hěn' },
          { text: '好喝', reading: 'hǎohē' },
          { text: '！' },
        ],
        meaning: 'Hi An-An! Today I went to the night market and bought bubble tea, it was really good!',
        recast: {
          text: '嗨安安！我今天去夜市買了珍珠奶茶，超好喝的！',
          segments: [
            { text: '嗨', reading: 'hāi' },
            { text: '安安', reading: 'Ān-ān' },
            { text: '！' },
            { text: '我', reading: 'wǒ' },
            { text: '今天', reading: 'jīntiān' },
            { text: '去', reading: 'qù' },
            { text: '夜市', reading: 'yèshì' },
            { text: '買了', reading: 'mǎile' },
            { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
            { text: '，' },
            { text: '超好喝的', reading: 'chāo hǎohē de' },
            { text: '！' },
          ],
          meaning: 'Hi An-An! I went to the night market today and got bubble tea — it was super delicious!',
          note: 'In Taiwan, friends often say 超好喝的 (super tasty!) for drinks they love.',
        },
        mixedLanguageBridges: [
          {
            english: 'night market',
            target: '夜市',
            segments: [{ text: '夜市', reading: 'yèshì' }],
          },
          {
            english: 'bubble tea',
            target: '珍珠奶茶',
            segments: [{ text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' }],
          },
        ],
        pronunciationCue: {
          targetWord: '買了',
          soundLabel: 'Taiwan 3rd-tone low dip',
          whatWasHeard:
            'Super clear and natural! Your 買 (mǎi) dipped lightly and stayed just a touch high in the middle.',
          mouthFeelCue:
            'Relax your throat and let your voice settle into a soft, low hum on 買 before popping lightly into 了 — in everyday Taiwan speech it stays low and cozy without jumping up sharply.',
        },
      },
      {
        id: 'sample_zh_m3',
        role: 'penpal',
        createdAt: zhTime3,
        text: '哇，好羨慕喔！逛夜市配珍珠奶茶最棒了。你點的是半糖還是微糖？',
        segments: [
          { text: '哇', reading: 'wa' },
          { text: '，' },
          { text: '好羨慕', reading: 'hǎo xiànmù' },
          { text: '喔', reading: 'ō' },
          { text: '！' },
          { text: '逛夜市', reading: 'guàng yèshì' },
          { text: '配', reading: 'pèi' },
          { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
          { text: '最棒了', reading: 'zuì bàng le' },
          { text: '。' },
          { text: '你', reading: 'nǐ' },
          { text: '點', reading: 'diǎn' },
          { text: '的', reading: 'de' },
          { text: '是', reading: 'shì' },
          { text: '半糖', reading: 'bàntáng' },
          { text: '還是', reading: 'háishì' },
          { text: '微糖', reading: 'wéitáng' },
          { text: '？' },
        ],
        meaning: "Whoa, I'm so jealous! Strolling a night market with bubble tea is the best. Did you order half sugar or light sugar?",
        keyPhrases: [
          {
            text: '好羨慕喔',
            segments: [
              { text: '好羨慕', reading: 'hǎo xiànmù' },
              { text: '喔', reading: 'ō' },
            ],
            meaning: "I'm so jealous!",
          },
          {
            text: '珍珠奶茶',
            segments: [{ text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' }],
            meaning: 'bubble tea / boba milk tea',
          },
        ],
      },
    ],
  };

  const henanConversation: PenpalConversation = {
    id: 'sample_zh_hen_hulatang',
    language: 'zh-HEN',
    penpalId: 'lei',
    title: 'Morning spicy soup in Luoyang',
    createdAt: henTime1,
    updatedAt: henTime3,
    messages: [
      {
        ...PENPALS['zh-HEN'].greeting,
        id: 'sample_hen_m1',
        createdAt: henTime1,
      },
      {
        id: 'sample_hen_m2',
        role: 'user',
        createdAt: henTime2,
        inputMode: 'voice',
        durationMs: 3900,
        text: '小磊你好！俺今天早上喝了 spicy soup，真好喝！',
        segments: [
          { text: '小磊', reading: 'Xiǎolěi' },
          { text: '你好', reading: 'nǐ hǎo' },
          { text: '！' },
          { text: '俺', reading: 'ǎn' },
          { text: '今天', reading: 'jīntiān' },
          { text: '早上', reading: 'zǎoshang' },
          { text: '喝了', reading: 'hē le' },
          { text: ' spicy soup' },
          { text: '，' },
          { text: '真', reading: 'zhēn' },
          { text: '好喝', reading: 'hǎohē' },
          { text: '！' },
        ],
        meaning: 'Hi Xiao Lei! This morning I had spicy soup, it was really delicious!',
        recast: {
          text: '小磊！俺今儿早上喝了一碗胡辣汤，真得劲！',
          segments: [
            { text: '小磊', reading: 'Xiǎolěi' },
            { text: '！' },
            { text: '俺', reading: 'ǎn' },
            { text: '今儿', reading: 'jīnr' },
            { text: '早上', reading: 'zǎoshang' },
            { text: '喝了', reading: 'hē le' },
            { text: '一碗', reading: 'yì wǎn' },
            { text: '胡辣汤', reading: 'húlàtāng' },
            { text: '，' },
            { text: '真得劲', reading: 'zhēn déjìn' },
            { text: '！' },
          ],
          meaning: 'Xiao Lei! I had a bowl of spicy pepper soup this morning — it really hit the spot!',
          note: '得劲 (déjìn) is the warmest Henan way to say something feels awesome or hits the spot.',
        },
        mixedLanguageBridges: [
          {
            english: 'spicy soup',
            target: '胡辣汤',
            segments: [{ text: '胡辣汤', reading: 'húlàtāng' }],
          },
        ],
        pronunciationCue: {
          targetWord: '真好喝',
          soundLabel: 'Warm Henan tone glide',
          whatWasHeard:
            'Friendly and super clear! Your 真 (zhēn) stayed high and flat like standard Mandarin, and you can let it glide with a warmer Luoyang rhythm.',
          mouthFeelCue:
            'Curl the tip of your tongue gently back behind your upper ridge for "zh", then let your pitch glide warmly downward with an easy smile right into 好喝.',
        },
      },
      {
        id: 'sample_hen_m3',
        role: 'penpal',
        createdAt: henTime3,
        text: '哎呀真中！大早上来碗胡辣汤配油条，可美可美了。你放醋了没？',
        segments: [
          { text: '哎呀', reading: 'āiya' },
          { text: '真中', reading: 'zhēn zhōng' },
          { text: '！' },
          { text: '大早上', reading: 'dà zǎoshang' },
          { text: '来碗', reading: 'lái wǎn' },
          { text: '胡辣汤', reading: 'húlàtāng' },
          { text: '配', reading: 'pèi' },
          { text: '油条', reading: 'yóutiáo' },
          { text: '，' },
          { text: '可美', reading: 'kě měi' },
          { text: '可美了', reading: 'kě měi le' },
          { text: '。' },
          { text: '你', reading: 'nǐ' },
          { text: '放醋', reading: 'fàng cù' },
          { text: '了没', reading: 'le méi' },
          { text: '？' },
        ],
        meaning: 'Oh, awesome! Starting the morning with a bowl of spicy pepper soup and fried dough sticks is heavenly. Did you add vinegar?',
        keyPhrases: [
          {
            text: '真得劲！',
            segments: [
              { text: '真', reading: 'zhēn' },
              { text: '得劲', reading: 'déjìn' },
              { text: '！' },
            ],
            meaning: 'Really hits the spot! / Feels awesome!',
          },
          {
            text: '真中！',
            segments: [{ text: '真中', reading: 'zhēn zhōng' }, { text: '！' }],
            meaning: 'Really great! / Awesome!',
          },
        ],
      },
    ],
  };

  const lmConversation: PenpalConversation = {
    id: 'sample_zh_lm_skewer_night',
    language: 'zh-LM',
    penpalId: 'fei',
    title: 'Late-night BBQ skewers & bragging',
    createdAt: lmTime1,
    updatedAt: lmTime3,
    messages: [
      {
        ...PENPALS['zh-LM'].greeting,
        id: 'sample_lm_m1',
        createdAt: lmTime1,
      },
      {
        id: 'sample_lm_m2',
        role: 'user',
        createdAt: lmTime2,
        inputMode: 'voice',
        durationMs: 4300,
        text: '飞哥！我昨晚和朋友去吃 BBQ skewers，我们 bragging 了半天，真厉害！',
        segments: [
          { text: '飞哥', reading: 'Fēigē' },
          { text: '！' },
          { text: '我', reading: 'wǒ' },
          { text: '昨晚', reading: 'zuówǎn' },
          { text: '和', reading: 'hé' },
          { text: '朋友', reading: 'péngyou' },
          { text: '去吃', reading: 'qù chī' },
          { text: ' BBQ skewers' },
          { text: '，' },
          { text: '我们', reading: 'wǒmen' },
          { text: ' bragging ' },
          { text: '了', reading: 'le' },
          { text: '半天', reading: 'bàntiān' },
          { text: '，' },
          { text: '真厉害', reading: 'zhēn lìhai' },
          { text: '！' },
        ],
        meaning:
          'Brother Fei! Last night I went with friends to eat BBQ skewers and we bragged for ages, it was awesome!',
        recast: {
          text: '飞哥！昨晚跟哥们儿去撸串整点儿烧烤，吹了半天牛，真牛批！',
          segments: [
            { text: '飞哥', reading: 'Fēigē' },
            { text: '！' },
            { text: '昨晚', reading: 'zuówǎn' },
            { text: '跟', reading: 'gēn' },
            { text: '哥们儿', reading: 'gēmenr' },
            { text: '去', reading: 'qù' },
            { text: '撸串', reading: 'lūchuàn' },
            { text: '整点儿', reading: 'zhěngdiǎnr' },
            { text: '烧烤', reading: 'shāokǎo' },
            { text: '，' },
            { text: '吹了半天牛', reading: 'chuī le bàntiān niú' },
            { text: '，' },
            { text: '真牛批', reading: 'zhēn niúpī' },
            { text: '！' },
          ],
          meaning:
            'Brother Fei! Last night I hit up a skewer stall with the buddies for some BBQ and talked big for hours — totally badass!',
          note: '撸串 (lūchuàn) is the iconic word for feasting on street BBQ skewers, and 吹牛 (chuīniú) is bragging & shooting the breeze with buddies!',
        },
        mixedLanguageBridges: [
          {
            english: 'BBQ skewers',
            target: '撸串',
            segments: [{ text: '撸串', reading: 'lūchuàn' }],
          },
          {
            english: 'bragging',
            target: '吹牛',
            segments: [{ text: '吹牛', reading: 'chuīniú' }],
          },
        ],
        pronunciationCue: {
          targetWord: '哥们儿 / 整点儿',
          soundLabel: 'Northern 儿化音 (erhua curl)',
          whatWasHeard:
            'Great energy and swagger! The 儿 ending on 哥们儿 and 整点儿 came out slightly separate instead of melting smoothly onto the syllable.',
          mouthFeelCue:
            'Right as you finish "men" or "diǎn", lazily curl the tip of your tongue back toward the roof of your mouth in one smooth glide — like blending a relaxed "r" straight into the vowel instead of adding a separate "ér" beat.',
        },
      },
      {
        id: 'sample_lm_m3',
        role: 'penpal',
        createdAt: lmTime3,
        text: '哟呵，行啊老铁，有两下子！撸串吹牛哪能少了我？下次喊上飞哥，别一个人偷偷得瑟，点了多少羊肉串？',
        segments: [
          { text: '哟呵', reading: 'yōhe' },
          { text: '，' },
          { text: '行啊', reading: 'xíng a' },
          { text: '老铁', reading: 'lǎotiě' },
          { text: '，' },
          { text: '有两下子', reading: 'yǒu liǎng xiàzi' },
          { text: '！' },
          { text: '撸串', reading: 'lūchuàn' },
          { text: '吹牛', reading: 'chuīniú' },
          { text: '哪能', reading: 'nǎ néng' },
          { text: '少了我', reading: 'shǎo le wǒ' },
          { text: '？' },
          { text: '下次', reading: 'xiàcì' },
          { text: '喊上', reading: 'hǎn shàng' },
          { text: '飞哥', reading: 'Fēigē' },
          { text: '，' },
          { text: '别', reading: 'bié' },
          { text: '一个人', reading: 'yí ge rén' },
          { text: '偷偷', reading: 'tōutōu' },
          { text: '得瑟', reading: 'dèse' },
          { text: '，' },
          { text: '点了', reading: 'diǎn le' },
          { text: '多少', reading: 'duōshao' },
          { text: '羊肉串', reading: 'yángròuchuàn' },
          { text: '？' },
        ],
        meaning:
          "Whoa, look at you, iron bro — you've got some skills! How could you eat skewers and shoot the breeze without me? Hit up Brother Fei next time instead of flexing solo — how many lamb skewers did you order?",
        keyPhrases: [
          {
            text: '有两下子',
            segments: [{ text: '有两下子', reading: 'yǒu liǎng xiàzi' }],
            meaning: 'got some skills / pretty impressive',
          },
          {
            text: '别得瑟',
            segments: [
              { text: '别', reading: 'bié' },
              { text: '得瑟', reading: 'dèse' },
            ],
            meaning: "don't get cocky / stop showing off",
          },
        ],
      },
    ],
  };

  const phrases: SavedPhrase[] = [
    {
      id: 'sample_phrase_ja_1',
      language: 'ja',
      text: 'ちょっと散歩したよ',
      segments: [
        { text: 'ちょっと' },
        { text: '散歩', reading: 'さんぽ' },
        { text: 'したよ' },
      ],
      meaning: 'I went for a little walk',
      note: 'From talking about your morning with Haru',
      source: 'recast',
      conversationId: jaConversation.id,
      createdAt: jaTime2,
    },
    {
      id: 'sample_phrase_fr_1',
      language: 'fr',
      text: 'de la boulangerie',
      segments: [
        { text: 'de' },
        { text: ' ' },
        { text: 'la' },
        { text: ' ' },
        { text: 'boulangerie' },
      ],
      meaning: 'from the bakery',
      note: 'From talking about croissants with Camille',
      source: 'recast',
      conversationId: frConversation.id,
      createdAt: frTime2,
    },
    {
      id: 'sample_phrase_zh_1',
      language: 'zh-TW',
      text: '珍珠奶茶，超好喝的！',
      segments: [
        { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
        { text: '，' },
        { text: '超好喝的', reading: 'chāo hǎohē de' },
        { text: '！' },
      ],
      meaning: 'Bubble tea — super delicious!',
      note: 'From talking about the night market with An',
      source: 'recast',
      conversationId: zhConversation.id,
      createdAt: zhTime2,
    },
    {
      id: 'sample_phrase_hen_1',
      language: 'zh-HEN',
      text: '一碗胡辣汤，真得劲！',
      segments: [
        { text: '一碗', reading: 'yì wǎn' },
        { text: '胡辣汤', reading: 'húlàtāng' },
        { text: '，' },
        { text: '真得劲', reading: 'zhēn déjìn' },
        { text: '！' },
      ],
      meaning: 'A bowl of spicy pepper soup — really hits the spot!',
      note: 'From chatting about Luoyang breakfast with Lei',
      source: 'recast',
      conversationId: henanConversation.id,
      createdAt: henTime2,
    },
    {
      id: 'sample_phrase_lm_1',
      language: 'zh-LM',
      text: '跟哥们儿去撸串，真牛批！',
      segments: [
        { text: '跟', reading: 'gēn' },
        { text: '哥们儿', reading: 'gēmenr' },
        { text: '去', reading: 'qù' },
        { text: '撸串', reading: 'lūchuàn' },
        { text: '，' },
        { text: '真牛批', reading: 'zhēn niúpī' },
        { text: '！' },
      ],
      meaning: 'Hit up BBQ skewers with the buddies — totally badass!',
      note: 'From bragging about late-night skewers with Fei',
      source: 'recast',
      conversationId: lmConversation.id,
      createdAt: lmTime2,
    },
  ];

  return {
    conversations: [
      jaConversation,
      frConversation,
      zhConversation,
      henanConversation,
      lmConversation,
    ],
    phrases,
  };
}
