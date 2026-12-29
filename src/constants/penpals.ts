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
  levels: {
    ja: 'seedling',
    fr: 'seedling',
    'zh-TW': 'seedling',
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
  ];

  return {
    conversations: [jaConversation, frConversation, zhConversation],
    phrases,
  };
}
