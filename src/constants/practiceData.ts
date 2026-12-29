import type {
  EchoCoachResponse,
  EchoPracticeItem,
  EverydayMoment,
  LanguageCode,
  ReplySpark,
  SavedPhrase,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';

function frSegments(text: string): TextSegment[] {
  const tokens = text.match(/[\p{L}\p{N}’'-]+|[^\p{L}\p{N}’'-]+/gu);
  if (!tokens) {
    return [{ text }];
  }
  return tokens.map((token) => ({ text: token }));
}

function normalizePhraseKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export const EVERYDAY_MOMENTS: Record<LanguageCode, EverydayMoment[]> = {
  ja: [
    {
      id: 'moment_ja_rainy_cafe',
      language: 'ja',
      title: 'Rainy Day Café Order',
      location: 'Kamo River Café, Kyoto',
      settingSummary:
        'Rain taps softly on the wooden window of a tiny Kyoto kissaten while Haru shares the warm drink menu with you.',
      scenarioPrompt:
        'You and the learner just ducked out of a gentle Kyoto rain into a cozy wooden kissaten near the Kamo River. Soft jazz plays, the window is misty, and you are deciding what warm or cold drinks and little sweets to order together. Chat naturally like friends sharing a table and help them feel comfortable ordering.',
      openingMessage: {
        role: 'penpal',
        text: '外は雨だね。ここは静かで落ち着くよ。温かい飲み物にする？それとも冷たいの？',
        segments: [
          { text: '外', reading: 'そと' },
          { text: 'は' },
          { text: '雨', reading: 'あめ' },
          { text: 'だね。' },
          { text: 'ここは' },
          { text: '静', reading: 'しず' },
          { text: 'かで' },
          { text: '落', reading: 'お' },
          { text: 'ち' },
          { text: '着', reading: 'つ' },
          { text: 'くよ。' },
          { text: '温', reading: 'あたた' },
          { text: 'かい' },
          { text: '飲', reading: 'の' },
          { text: 'み' },
          { text: '物', reading: 'もの' },
          { text: 'にする？' },
          { text: 'それとも' },
          { text: '冷', reading: 'つめ' },
          { text: 'たいの？' },
        ],
        meaning:
          "It's raining outside. It's so quiet and cozy in here. Are you getting a warm drink, or something cold?",
        keyPhrases: [
          {
            text: '落ち着くよ',
            segments: [
              { text: '落', reading: 'お' },
              { text: 'ち' },
              { text: '着', reading: 'つ' },
              { text: 'くよ' },
            ],
            meaning: "It's so calming / cozy",
          },
          {
            text: '温かい飲み物',
            segments: [
              { text: '温', reading: 'あたた' },
              { text: 'かい' },
              { text: '飲', reading: 'の' },
              { text: 'み' },
              { text: '物', reading: 'もの' },
            ],
            meaning: 'a warm drink',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'ホットコーヒーをお願いします',
          segments: [
            { text: 'ホットコーヒー' },
            { text: 'を' },
            { text: 'お' },
            { text: '願', reading: 'ねが' },
            { text: 'いします' },
          ],
          meaning: "I'd like a hot coffee, please",
        },
        {
          text: '抹茶ラテもいいな',
          segments: [
            { text: '抹茶', reading: 'まっちゃ' },
            { text: 'ラテ' },
            { text: 'もいいな' },
          ],
          meaning: 'A matcha latte sounds nice too',
        },
        {
          text: 'おすすめはどれ？',
          segments: [{ text: 'おすすめ' }, { text: 'は' }, { text: 'どれ？' }],
          meaning: 'Which one do you recommend?',
        },
        {
          text: 'ちょっと甘いのかな？',
          segments: [
            { text: 'ちょっと' },
            { text: '甘', reading: 'あま' },
            { text: 'いのかな？' },
          ],
          meaning: 'Is it a little sweet?',
        },
      ],
    },
    {
      id: 'moment_ja_ramen_counter',
      language: 'ja',
      title: 'Late-Night Ramen Counter',
      location: 'Pontocho Alley, Kyoto',
      settingSummary:
        'Steam rises from an eight-seat ramen counter after an evening walk as Haru helps you pick your broth and toppings.',
      scenarioPrompt:
        'You and the learner just slipped under the noren curtain of a tiny, steamy late-night ramen counter in Pontocho, Kyoto. There are two seats open at the wooden counter, the broth smells incredible, and you are happily chatting about shoyu vs. miso broth, soft-boiled eggs, and how hungry you both are.',
      openingMessage: {
        role: 'penpal',
        text: 'わあ、すごくいい匂い！カウンター席が空いてるよ。しょうゆとみそ、どっちが食べたい気分？',
        segments: [
          { text: 'わあ、' },
          { text: 'すごく' },
          { text: 'いい' },
          { text: '匂', reading: 'にお' },
          { text: 'い！' },
          { text: 'カウンター' },
          { text: '席', reading: 'せき' },
          { text: 'が' },
          { text: '空', reading: 'あ' },
          { text: 'いてるよ。' },
          { text: 'しょうゆ' },
          { text: 'と' },
          { text: 'みそ' },
          { text: '、' },
          { text: 'どっち' },
          { text: 'が' },
          { text: '食', reading: 'た' },
          { text: 'べたい' },
          { text: '気分', reading: 'きぶん' },
          { text: '？' },
        ],
        meaning:
          'Whoa, it smells so good! Counter seats are open. Are you in the mood for soy sauce or miso ramen?',
        keyPhrases: [
          {
            text: 'すごくいい匂い',
            segments: [
              { text: 'すごく' },
              { text: 'いい' },
              { text: '匂', reading: 'にお' },
              { text: 'い' },
            ],
            meaning: 'it smells so good',
          },
          {
            text: '食べたい気分',
            segments: [
              { text: '食', reading: 'た' },
              { text: 'べたい' },
              { text: '気分', reading: 'きぶん' },
            ],
            meaning: 'in the mood to eat',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'しょうゆラーメンを一つください',
          segments: [
            { text: 'しょうゆ' },
            { text: 'ラーメン' },
            { text: 'を' },
            { text: '一', reading: 'ひと' },
            { text: 'つ' },
            { text: 'ください' },
          ],
          meaning: 'One soy-sauce ramen, please',
        },
        {
          text: 'たまごも付けたいな',
          segments: [
            { text: 'たまご' },
            { text: 'も' },
            { text: '付', reading: 'つ' },
            { text: 'けたいな' },
          ],
          meaning: "I'd like to add an egg too",
        },
        {
          text: 'お腹ぺこぺこだよ',
          segments: [
            { text: 'お' },
            { text: '腹', reading: 'なか' },
            { text: 'ぺこぺこだよ' },
          ],
          meaning: "I'm starving!",
        },
        {
          text: 'スープがあったかいね',
          segments: [{ text: 'スープ' }, { text: 'が' }, { text: 'あったかいね' }],
          meaning: 'The broth is so warm',
        },
      ],
    },
    {
      id: 'moment_ja_quiet_shrine',
      language: 'ja',
      title: 'Finding a Quiet Shrine',
      location: 'Higashiyama, Kyoto',
      settingSummary:
        'Late afternoon sun filters through cedar trees on a stone lane as you and Haru spot a tucked-away shrine.',
      scenarioPrompt:
        'You and the learner are taking a slow afternoon walk up a leafy stone slope in Higashiyama, Kyoto, away from the crowds. A vermilion torii gate peeks out between tall cedar trees, birds are chirping, and you are enjoying the peaceful atmosphere together.',
      openingMessage: {
        role: 'penpal',
        text: 'この坂を少し登ると、静かな神社があるんだ。赤い鳥居が見えてきたよ！中に入ってみる？',
        segments: [
          { text: 'この' },
          { text: '坂', reading: 'さか' },
          { text: 'を' },
          { text: '少', reading: 'すこ' },
          { text: 'し' },
          { text: '登', reading: 'のぼ' },
          { text: 'ると、' },
          { text: '静', reading: 'しず' },
          { text: 'かな' },
          { text: '神社', reading: 'じんじゃ' },
          { text: 'が' },
          { text: 'あるんだ。' },
          { text: '赤', reading: 'あか' },
          { text: 'い' },
          { text: '鳥居', reading: 'とりい' },
          { text: 'が' },
          { text: '見', reading: 'み' },
          { text: 'えてきたよ！' },
          { text: '中', reading: 'なか' },
          { text: 'に' },
          { text: '入', reading: 'はい' },
          { text: 'ってみる？' },
        ],
        meaning:
          "If we walk up this slope a little, there's a quiet shrine. Oh, the red torii gate is coming into view! Want to go inside?",
        keyPhrases: [
          {
            text: '見えてきたよ',
            segments: [{ text: '見', reading: 'み' }, { text: 'えてきたよ' }],
            meaning: "it's coming into view",
          },
          {
            text: '中に入ってみる？',
            segments: [
              { text: '中', reading: 'なか' },
              { text: 'に' },
              { text: '入', reading: 'はい' },
              { text: 'ってみる？' },
            ],
            meaning: 'Want to step inside?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'ここから近い？',
          segments: [
            { text: 'ここから' },
            { text: '近', reading: 'ちか' },
            { text: 'い？' },
          ],
          meaning: 'Is it close from here?',
        },
        {
          text: 'すごくきれいな景色だね',
          segments: [
            { text: 'すごく' },
            { text: 'きれいな' },
            { text: '景色', reading: 'けしき' },
            { text: 'だね' },
          ],
          meaning: 'What a gorgeous view',
        },
        {
          text: '写真を撮ってもいい？',
          segments: [
            { text: '写真', reading: 'しゃしん' },
            { text: 'を' },
            { text: '撮', reading: 'と' },
            { text: 'ってもいい？' },
          ],
          meaning: 'Is it okay to take a photo?',
        },
        {
          text: 'ちょっと一休みしよう',
          segments: [
            { text: 'ちょっと' },
            { text: '一休', reading: 'ひとやす' },
            { text: 'みしよう' },
          ],
          meaning: "Let's take a little breather",
        },
      ],
    },
    {
      id: 'moment_ja_konbini_snacks',
      language: 'ja',
      title: 'Evening Konbini Snack Run',
      location: 'Neighborhood Corner, Kyoto',
      settingSummary:
        'You duck into a bright convenience store with Haru before heading home to pick out onigiri and seasonal sweets.',
      scenarioPrompt:
        'You and the learner just stepped into a glowing neighborhood konbini in Kyoto at night to pick up late-evening snacks together — rows of onigiri, warm nikuman by the counter, and seasonal matcha sweets. Playfully recommend favorites and chat about flavors.',
      openingMessage: {
        role: 'penpal',
        text: '夜のコンビニってなんだかワクワクするよね！おにぎりと甘いお菓子、何か探してるものある？',
        segments: [
          { text: '夜', reading: 'よる' },
          { text: 'の' },
          { text: 'コンビニ' },
          { text: 'って' },
          { text: 'なんだか' },
          { text: 'ワクワク' },
          { text: 'するよね！' },
          { text: 'おにぎり' },
          { text: 'と' },
          { text: '甘', reading: 'あま' },
          { text: 'い' },
          { text: 'お' },
          { text: '菓子', reading: 'かし' },
          { text: '、' },
          { text: '何', reading: 'なに' },
          { text: 'か' },
          { text: '探', reading: 'さが' },
          { text: 'してるものある？' },
        ],
        meaning:
          'A nighttime konbini always feels kind of exciting, right? Between onigiri and sweet treats, is there anything you’re looking for?',
        keyPhrases: [
          {
            text: 'ワクワクするよね',
            segments: [{ text: 'ワクワク' }, { text: 'するよね' }],
            meaning: 'it feels exciting, right?',
          },
          {
            text: '甘いお菓子',
            segments: [
              { text: '甘', reading: 'あま' },
              { text: 'い' },
              { text: 'お' },
              { text: '菓子', reading: 'かし' },
            ],
            meaning: 'sweet snacks / treats',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'ツナマヨのおにぎりが好き',
          segments: [
            { text: 'ツナマヨ' },
            { text: 'の' },
            { text: 'おにぎり' },
            { text: 'が' },
            { text: '好', reading: 'す' },
            { text: 'き' },
          ],
          meaning: 'I like tuna mayo rice balls',
        },
        {
          text: 'これ、どんな味かな？',
          segments: [
            { text: 'これ、' },
            { text: 'どんな' },
            { text: '味', reading: 'あじ' },
            { text: 'かな？' },
          ],
          meaning: 'I wonder what flavor this is?',
        },
        {
          text: '温めてもらえる？',
          segments: [{ text: '温', reading: 'あたた' }, { text: 'めてもらえる？' }],
          meaning: 'Can we get it warmed up?',
        },
        {
          text: '半分こしようよ',
          segments: [{ text: '半分', reading: 'はんぶん' }, { text: 'こしようよ' }],
          meaning: "Let's split it!",
        },
      ],
    },
  ],

  fr: [
    {
      id: 'moment_fr_boulangerie',
      language: 'fr',
      title: 'Morning Boulangerie',
      location: 'Croix-Rousse, Lyon',
      settingSummary:
        'Warm butter and freshly baked bread fill the little corner bakery as you and Camille step up to the wooden counter.',
      scenarioPrompt:
        'You and the learner just walked into your favorite neighborhood boulangerie in Croix-Rousse, Lyon early in the morning. Golden croissants, pains au chocolat, and warm crusty baguettes are lined up behind the glass, and it is almost your turn at the counter. Keep it warm, playful, and natural.',
      openingMessage: {
        role: 'penpal',
        text: 'Mmm, ça sent tellement bon le pain chaud ! C’est bientôt notre tour. Tu as envie d’un croissant ou d’un pain au chocolat ?',
        segments: frSegments(
          'Mmm, ça sent tellement bon le pain chaud ! C’est bientôt notre tour. Tu as envie d’un croissant ou d’un pain au chocolat ?',
        ),
        meaning:
          "Mmm, the warm bread smells so good! It's almost our turn. Are you in the mood for a croissant or a pain au chocolat?",
        keyPhrases: [
          {
            text: 'ça sent tellement bon',
            segments: frSegments('ça sent tellement bon'),
            meaning: 'it smells so good',
          },
          {
            text: 'Tu as envie de… ?',
            segments: frSegments('Tu as envie de… ?'),
            meaning: 'Do you feel like…?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Je voudrais un croissant, s’il vous plaît.',
          segments: frSegments('Je voudrais un croissant, s’il vous plaît.'),
          meaning: "I'd like a croissant, please.",
        },
        {
          text: 'Une baguette bien cuite, s’il vous plaît.',
          segments: frSegments('Une baguette bien cuite, s’il vous plaît.'),
          meaning: 'A well-baked baguette, please.',
        },
        {
          text: 'C’est encore tout chaud !',
          segments: frSegments('C’est encore tout chaud !'),
          meaning: "It's still piping hot!",
        },
        {
          text: 'On partage un chausson aux pommes ?',
          segments: frSegments('On partage un chausson aux pommes ?'),
          meaning: 'Shall we share an apple turnover?',
        },
      ],
    },
    {
      id: 'moment_fr_market_stroll',
      language: 'fr',
      title: 'Croix-Rousse Market Stroll',
      location: 'Boulevard de la Croix-Rousse, Lyon',
      settingSummary:
        'Striped awnings stretch down the morning market, piled high with ripe peaches, farm cheeses, and fresh herbs.',
      scenarioPrompt:
        'You and the learner are wandering through the bustling Croix-Rousse outdoor morning market in Lyon with a woven tote bag. Stalls are overflowing with ripe peaches, goat cheese, crusty bread, and flowers. Chat warmly about tasting samples and picking ingredients for a picnic.',
      openingMessage: {
        role: 'penpal',
        text: 'Regarde les couleurs au marché ce matin ! Les pêches ont l’air incroyables. Tu veux goûter un peu de fromage ou chercher des fruits ?',
        segments: frSegments(
          'Regarde les couleurs au marché ce matin ! Les pêches ont l’air incroyables. Tu veux goûter un peu de fromage ou chercher des fruits ?',
        ),
        meaning:
          'Look at the colors at the market this morning! The peaches look incredible. Do you want to taste some cheese or look for fruit?',
        keyPhrases: [
          {
            text: 'ont l’air incroyables',
            segments: frSegments('ont l’air incroyables'),
            meaning: 'look incredible',
          },
          {
            text: 'goûter un peu',
            segments: frSegments('goûter un peu'),
            meaning: 'taste a little bit',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Elles ont l’air délicieuses !',
          segments: frSegments('Elles ont l’air délicieuses !'),
          meaning: 'They look delicious!',
        },
        {
          text: 'Je peux goûter, s’il vous plaît ?',
          segments: frSegments('Je peux goûter, s’il vous plaît ?'),
          meaning: 'May I taste it, please?',
        },
        {
          text: 'J’en prends un kilo.',
          segments: frSegments('J’en prends un kilo.'),
          meaning: "I'll take a kilo of them.",
        },
        {
          text: 'C’est de saison ?',
          segments: frSegments('C’est de saison ?'),
          meaning: 'Is it in season?',
        },
      ],
    },
    {
      id: 'moment_fr_corner_bistro',
      language: 'fr',
      title: 'Cozy Corner Bistro',
      location: 'Vieux Lyon',
      settingSummary:
        'Checkered tablecloths, clinking glasses, and a chalkboard menu greet you and Camille at a neighborhood Lyon bistro.',
      scenarioPrompt:
        'You and the learner just sat down at a cozy corner table by the window in a friendly neighborhood bistro in Vieux Lyon. A handwritten chalkboard lists the plat du jour and homemade tarts. Chat relaxedly about what looks tasty and help the learner feel right at home.',
      openingMessage: {
        role: 'penpal',
        text: 'On est trop bien installés près de la fenêtre ! J’adore le menu du jour ici. Tu as très faim ou tu veux quelque chose de léger ?',
        segments: frSegments(
          'On est trop bien installés près de la fenêtre ! J’adore le menu du jour ici. Tu as très faim ou tu veux quelque chose de léger ?',
        ),
        meaning:
          'We have such a great spot by the window! I love the daily special here. Are you really hungry or do you want something light?',
        keyPhrases: [
          {
            text: 'On est trop bien installés',
            segments: frSegments('On est trop bien installés'),
            meaning: 'We have such a great/cozy spot',
          },
          {
            text: 'quelque chose de léger',
            segments: frSegments('quelque chose de léger'),
            meaning: 'something light',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Qu’est-ce que tu me conseilles ?',
          segments: frSegments('Qu’est-ce que tu me conseilles ?'),
          meaning: 'What do you recommend to me?',
        },
        {
          text: 'Une carafe d’eau, s’il vous plaît.',
          segments: frSegments('Une carafe d’eau, s’il vous plaît.'),
          meaning: 'A pitcher of water, please.',
        },
        {
          text: 'Je vais prendre le plat du jour.',
          segments: frSegments('Je vais prendre le plat du jour.'),
          meaning: "I'll have the daily special.",
        },
        {
          text: 'C’est vraiment trop bon !',
          segments: frSegments('C’est vraiment trop bon !'),
          meaning: 'This is seriously so good!',
        },
      ],
    },
    {
      id: 'moment_fr_weekend_train',
      language: 'fr',
      title: 'Catching the Weekend Train',
      location: 'Part-Dieu Station, Lyon',
      settingSummary:
        'Heading out of town for a sunny day by the lake, you and Camille check the departure board with coffee in hand.',
      scenarioPrompt:
        'You and the learner are at Lyon Part-Dieu train station on a bright Saturday morning, catching a regional train for a relaxed day trip to Annecy by the lake. You have 15 minutes before departure and are chatting about platform numbers, window seats, and snacks for the ride.',
      openingMessage: {
        role: 'penpal',
        text: 'Notre train part dans quinze minutes, on est larges ! Tu préfères une place côté fenêtre ? On prend un petit truc à manger pour le trajet ?',
        segments: frSegments(
          'Notre train part dans quinze minutes, on est larges ! Tu préfères une place côté fenêtre ? On prend un petit truc à manger pour le trajet ?',
        ),
        meaning:
          "Our train leaves in fifteen minutes, we've got plenty of time! Do you prefer a window seat? Should we grab a little snack for the ride?",
        keyPhrases: [
          {
            text: 'on est larges',
            segments: frSegments('on est larges'),
            meaning: "we've got plenty of time (casual)",
          },
          {
            text: 'côté fenêtre',
            segments: frSegments('côté fenêtre'),
            meaning: 'window side / window seat',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'C’est sur quel quai ?',
          segments: frSegments('C’est sur quel quai ?'),
          meaning: 'Which platform is it on?',
        },
        {
          text: 'Oui, côté fenêtre, j’adore regarder dehors.',
          segments: frSegments('Oui, côté fenêtre, j’adore regarder dehors.'),
          meaning: 'Yes, window seat, I love looking outside.',
        },
        {
          text: 'Le train arrive dans combien de temps ?',
          segments: frSegments('Le train arrive dans combien de temps ?'),
          meaning: 'How soon does the train arrive?',
        },
        {
          text: 'On a largement le temps.',
          segments: frSegments('On a largement le temps.'),
          meaning: 'We have plenty of time.',
        },
      ],
    },
  ],

  'zh-TW': [
    {
      id: 'moment_zh_tw_night_market',
      language: 'zh-TW',
      title: 'Night Market Boba & Snacks',
      location: 'Raohe Night Market, Taipei',
      settingSummary:
        'Warm lantern light, sizzling stalls, and the scent of pepper buns and freshly brewed milk tea fill the evening breeze with An.',
      scenarioPrompt:
        'You and the learner are strolling through Raohe Night Market in Taipei on a breezy evening. Neon signs glow overhead, stalls are steaming with pepper buns, sweet potato balls, and freshly shaken bubble tea. Chat like close friends deciding sugar/ice levels and what street snacks to share. Strictly use Traditional Chinese (繁體中文).',
      openingMessage: {
        role: 'penpal',
        text: '哇，夜市好熱鬧喔！前面那家珍珠奶茶超多人排隊的。你想先買飲料，還是先吃點熱熱的小吃？',
        segments: [
          { text: '哇', reading: 'wa' },
          { text: '，' },
          { text: '夜市', reading: 'yèshì' },
          { text: '好熱鬧', reading: 'hǎo rènào' },
          { text: '喔', reading: 'ō' },
          { text: '！' },
          { text: '前面', reading: 'qiánmiàn' },
          { text: '那家', reading: 'nà jiā' },
          { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
          { text: '超多人', reading: 'chāo duō rén' },
          { text: '排隊', reading: 'páiduì' },
          { text: '的', reading: 'de' },
          { text: '。' },
          { text: '你', reading: 'nǐ' },
          { text: '想', reading: 'xiǎng' },
          { text: '先買', reading: 'xiān mǎi' },
          { text: '飲料', reading: 'yǐnliào' },
          { text: '，' },
          { text: '還是', reading: 'háishì' },
          { text: '先吃點', reading: 'xiān chī diǎn' },
          { text: '熱熱的', reading: 'rèrè de' },
          { text: '小吃', reading: 'xiǎochī' },
          { text: '？' },
        ],
        meaning:
          'Whoa, the night market is so lively! That bubble tea stand up ahead has such a long line. Do you want to grab a drink first, or eat some warm street snacks first?',
        keyPhrases: [
          {
            text: '好熱鬧喔',
            segments: [
              { text: '好熱鬧', reading: 'hǎo rènào' },
              { text: '喔', reading: 'ō' },
            ],
            meaning: 'so lively / bustling!',
          },
          {
            text: '先買飲料',
            segments: [
              { text: '先買', reading: 'xiān mǎi' },
              { text: '飲料', reading: 'yǐnliào' },
            ],
            meaning: 'buy a drink first',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '老闆，一杯珍珠奶茶半糖微冰！',
          segments: [
            { text: '老闆', reading: 'lǎobǎn' },
            { text: '，' },
            { text: '一杯', reading: 'yì bēi' },
            { text: '珍珠奶茶', reading: 'zhēnzhū nǎichá' },
            { text: '半糖', reading: 'bàntáng' },
            { text: '微冰', reading: 'wéibīng' },
            { text: '！' },
          ],
          meaning: 'Boss, one bubble tea, half sugar and light ice!',
        },
        {
          text: '這個可以試吃嗎？',
          segments: [
            { text: '這個', reading: 'zhège' },
            { text: '可以', reading: 'kěyǐ' },
            { text: '試吃', reading: 'shìchī' },
            { text: '嗎', reading: 'ma' },
            { text: '？' },
          ],
          meaning: 'Can I try a sample of this?',
        },
        {
          text: '我們一起分著吃吧！',
          segments: [
            { text: '我們', reading: 'wǒmen' },
            { text: '一起', reading: 'yìqǐ' },
            { text: '分著吃', reading: 'fēnzhe chī' },
            { text: '吧', reading: 'ba' },
            { text: '！' },
          ],
          meaning: "Let's share it together!",
        },
        {
          text: '聞起來好香喔！',
          segments: [
            { text: '聞起來', reading: 'wén qǐlái' },
            { text: '好香', reading: 'hǎo xiāng' },
            { text: '喔', reading: 'ō' },
            { text: '！' },
          ],
          meaning: 'It smells so good!',
        },
      ],
    },
    {
      id: 'moment_zh_tw_breakfast_shop',
      language: 'zh-TW',
      title: 'Taipei Breakfast Shop',
      location: 'Neighborhood Alley, Taipei',
      settingSummary:
        'Morning sunlight hits a classic Taipei breakfast counter as the griddle sizzles with flaky egg crepes and warm soy milk.',
      scenarioPrompt:
        'You and the learner are meeting for breakfast at a beloved Taiwanese neighborhood breakfast shop (早餐店) in Taipei. The flat griddle sizzles with crispy cheese egg crepes (起司蛋餅), radish cakes (蘿蔔糕), and sweet soy milk (豆漿). Chat cheerfully about eating in vs. taking out and ordering your morning favorites. Strictly use Traditional Chinese (繁體中文).',
      openingMessage: {
        role: 'penpal',
        text: '早安！這家早餐店的起司蛋餅超好吃的。我們要在這裡內用，還是外帶去公園吃？你想配冰豆漿還是紅茶？',
        segments: [
          { text: '早安', reading: 'zǎo’ān' },
          { text: '！' },
          { text: '這家', reading: 'zhè jiā' },
          { text: '早餐店', reading: 'zǎocāndiàn' },
          { text: '的', reading: 'de' },
          { text: '起司', reading: 'qǐsī' },
          { text: '蛋餅', reading: 'dànbǐng' },
          { text: '超好吃的', reading: 'chāo hǎochī de' },
          { text: '。' },
          { text: '我們', reading: 'wǒmen' },
          { text: '要', reading: 'yào' },
          { text: '在這裡', reading: 'zài zhèlǐ' },
          { text: '內用', reading: 'nèiyòng' },
          { text: '，' },
          { text: '還是', reading: 'háishì' },
          { text: '外帶', reading: 'wàidài' },
          { text: '去', reading: 'qù' },
          { text: '公園', reading: 'gōngyuán' },
          { text: '吃', reading: 'chī' },
          { text: '？' },
          { text: '你', reading: 'nǐ' },
          { text: '想配', reading: 'xiǎng pèi' },
          { text: '冰豆漿', reading: 'bīng dòujiāng' },
          { text: '還是', reading: 'háishì' },
          { text: '紅茶', reading: 'hóngchá' },
          { text: '？' },
        ],
        meaning:
          "Good morning! This breakfast shop's cheese egg crepe is so tasty. Should we dine in here or take it to the park? Do you want iced soy milk or black tea with it?",
        keyPhrases: [
          {
            text: '內用還是外帶',
            segments: [
              { text: '內用', reading: 'nèiyòng' },
              { text: '還是', reading: 'háishì' },
              { text: '外帶', reading: 'wàidài' },
            ],
            meaning: 'for here or to go',
          },
          {
            text: '起司蛋餅',
            segments: [
              { text: '起司', reading: 'qǐsī' },
              { text: '蛋餅', reading: 'dànbǐng' },
            ],
            meaning: 'cheese egg crepe',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '我要一份起司蛋餅。',
          segments: [
            { text: '我', reading: 'wǒ' },
            { text: '要', reading: 'yào' },
            { text: '一份', reading: 'yí fèn' },
            { text: '起司', reading: 'qǐsī' },
            { text: '蛋餅', reading: 'dànbǐng' },
            { text: '。' },
          ],
          meaning: "I'd like an order of cheese egg crepe.",
        },
        {
          text: '內用，謝謝！',
          segments: [
            { text: '內用', reading: 'nèiyòng' },
            { text: '，' },
            { text: '謝謝', reading: 'xièxie' },
            { text: '！' },
          ],
          meaning: 'For here, thank you!',
        },
        {
          text: '一杯溫豆漿，不要太甜。',
          segments: [
            { text: '一杯', reading: 'yì bēi' },
            { text: '溫豆漿', reading: 'wēn dòujiāng' },
            { text: '，' },
            { text: '不要', reading: 'búyào' },
            { text: '太甜', reading: 'tài tián' },
            { text: '。' },
          ],
          meaning: 'One warm soy milk, not too sweet.',
        },
        {
          text: '早起吃早餐好幸福喔！',
          segments: [
            { text: '早起', reading: 'zǎoqǐ' },
            { text: '吃早餐', reading: 'chī zǎocān' },
            { text: '好幸福', reading: 'hǎo xìngfú' },
            { text: '喔', reading: 'ō' },
            { text: '！' },
          ],
          meaning: 'Waking up early for breakfast feels so cozy!',
        },
      ],
    },
    {
      id: 'moment_zh_tw_mrt_daan',
      language: 'zh-TW',
      title: 'Riding the MRT to Da’an Park',
      location: 'Taipei MRT Red Line',
      settingSummary:
        'You and An ride the clean, breezy Taipei MRT on a sunny afternoon, heading toward the shady trees at Da’an Forest Park.',
      scenarioPrompt:
        'You and the learner are riding the Taipei MRT Red Line together on a bright afternoon, just two stops away from Da’an Forest Park (大安森林公園). Chat naturally about counting stops, grabbing a warm red bean wheel cake outside the exit, and relaxing in the park. Strictly use Traditional Chinese (繁體中文).',
      openingMessage: {
        role: 'penpal',
        text: '快到了，再搭兩站就是大安森林公園囉！今天微風吹起來好舒服。等一下出站要不要順路買個紅豆餅？',
        segments: [
          { text: '快到了', reading: 'kuài dào le' },
          { text: '，' },
          { text: '再搭', reading: 'zài dā' },
          { text: '兩站', reading: 'liǎng zhàn' },
          { text: '就是', reading: 'jiùshì' },
          { text: '大安森林公園', reading: 'Dà’ān Sēnlín Gōngyuán' },
          { text: '囉', reading: 'luō' },
          { text: '！' },
          { text: '今天', reading: 'jīntiān' },
          { text: '微風', reading: 'wéifēng' },
          { text: '吹起來', reading: 'chuī qǐlái' },
          { text: '好舒服', reading: 'hǎo shūfu' },
          { text: '。' },
          { text: '等一下', reading: 'děng yíxià' },
          { text: '出站', reading: 'chūzhàn' },
          { text: '要不要', reading: 'yào bú yào' },
          { text: '順路', reading: 'shùnlù' },
          { text: '買個', reading: 'mǎi ge' },
          { text: '紅豆餅', reading: 'hóngdòubǐng' },
          { text: '？' },
        ],
        meaning:
          "Almost there — two more stops and we're at Da'an Forest Park! The breeze feels so nice today. Want to pick up a red bean wheel cake on our way out of the station?",
        keyPhrases: [
          {
            text: '再搭兩站',
            segments: [
              { text: '再搭', reading: 'zài dā' },
              { text: '兩站', reading: 'liǎng zhàn' },
            ],
            meaning: 'ride two more stops',
          },
          {
            text: '順路買個紅豆餅',
            segments: [
              { text: '順路', reading: 'shùnlù' },
              { text: '買個', reading: 'mǎi ge' },
              { text: '紅豆餅', reading: 'hóngdòubǐng' },
            ],
            meaning: 'grab a red bean cake on the way',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '請問往哪個方向走？',
          segments: [
            { text: '請問', reading: 'qǐngwèn' },
            { text: '往', reading: 'wǎng' },
            { text: '哪個', reading: 'nǎge' },
            { text: '方向', reading: 'fāngxiàng' },
            { text: '走', reading: 'zǒu' },
            { text: '？' },
          ],
          meaning: 'Excuse me, which direction do we go?',
        },
        {
          text: '還有幾站才到？',
          segments: [
            { text: '還有', reading: 'háiyǒu' },
            { text: '幾站', reading: 'jǐ zhàn' },
            { text: '才到', reading: 'cái dào' },
            { text: '？' },
          ],
          meaning: 'How many more stops until we arrive?',
        },
        {
          text: '這邊有位子，快坐吧！',
          segments: [
            { text: '這邊', reading: 'zhèbiān' },
            { text: '有位子', reading: 'yǒu wèizi' },
            { text: '，' },
            { text: '快坐吧', reading: 'kuài zuò ba' },
            { text: '！' },
          ],
          meaning: "There's a seat here, come sit!",
        },
        {
          text: '走吧，我們去散散步！',
          segments: [
            { text: '走吧', reading: 'zǒu ba' },
            { text: '，' },
            { text: '我們', reading: 'wǒmen' },
            { text: '去', reading: 'qù' },
            { text: '散散步', reading: 'sàn sàn bù' },
            { text: '！' },
          ],
          meaning: "Let's go, let's take a stroll!",
        },
      ],
    },
    {
      id: 'moment_zh_tw_maokong_tea',
      language: 'zh-TW',
      title: 'Maokong Tea Chat',
      location: 'Maokong Hills, Taipei',
      settingSummary:
        'Overlooking misty green hills above Taipei, An pours steaming amber oolong into tiny ceramic cups at a hillside teahouse.',
      scenarioPrompt:
        'You and the learner took the Maokong gondola up into the green hills above Taipei and are sitting on a wooden balcony at an open-air teahouse. Freshly brewed Tieguanyin oolong tea steams in tiny cups while the city lights begin to twinkle below. Keep the conversation unhurried, warm, and sensory. Strictly use Traditional Chinese (繁體中文).',
      openingMessage: {
        role: 'penpal',
        text: '山上的空氣好涼快喔！剛泡好的烏龍茶好香，你先喝喝看。看得到遠遠的臺北一零一耶，你喜歡這種慢慢聊天的地方嗎？',
        segments: [
          { text: '山上', reading: 'shānshàng' },
          { text: '的', reading: 'de' },
          { text: '空氣', reading: 'kōngqì' },
          { text: '好涼快', reading: 'hǎo liángkuài' },
          { text: '喔', reading: 'ō' },
          { text: '！' },
          { text: '剛泡好', reading: 'gāng pàohǎo' },
          { text: '的', reading: 'de' },
          { text: '烏龍茶', reading: 'wūlóngchá' },
          { text: '好香', reading: 'hǎo xiāng' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '先', reading: 'xiān' },
          { text: '喝喝看', reading: 'hē hē kàn' },
          { text: '。' },
          { text: '看得到', reading: 'kàn de dào' },
          { text: '遠遠的', reading: 'yuǎnyuǎn de' },
          { text: '臺北', reading: 'Táiběi' },
          { text: '一零一', reading: 'yī líng yī' },
          { text: '耶', reading: 'yē' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '喜歡', reading: 'xǐhuān' },
          { text: '這種', reading: 'zhè zhǒng' },
          { text: '慢慢', reading: 'mànmàn' },
          { text: '聊天', reading: 'liáotiān' },
          { text: '的', reading: 'de' },
          { text: '地方', reading: 'dìfāng' },
          { text: '嗎', reading: 'ma' },
          { text: '？' },
        ],
        meaning:
          'The mountain air is so cool and refreshing! This freshly brewed oolong smells amazing, try a sip first. You can even see Taipei 101 in the distance — do you like slow, chatty spots like this?',
        keyPhrases: [
          {
            text: '先喝喝看',
            segments: [
              { text: '先', reading: 'xiān' },
              { text: '喝喝看', reading: 'hē hē kàn' },
            ],
            meaning: 'try a sip first',
          },
          {
            text: '慢慢聊天',
            segments: [
              { text: '慢慢', reading: 'mànmàn' },
              { text: '聊天', reading: 'liáotiān' },
            ],
            meaning: 'chat unhurriedly',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '這茶喝起來好回甘！',
          segments: [
            { text: '這茶', reading: 'zhè chá' },
            { text: '喝起來', reading: 'hē qǐlái' },
            { text: '好回甘', reading: 'hǎo huígān' },
            { text: '！' },
          ],
          meaning: 'This tea has such a sweet aftertaste!',
        },
        {
          text: '山上的風景真漂亮。',
          segments: [
            { text: '山上', reading: 'shānshàng' },
            { text: '的', reading: 'de' },
            { text: '風景', reading: 'fēngjǐng' },
            { text: '真漂亮', reading: 'zhēn piàoliang' },
            { text: '。' },
          ],
          meaning: 'The mountain view is really pretty.',
        },
        {
          text: '再幫我倒一點茶，謝謝！',
          segments: [
            { text: '再幫我', reading: 'zài bāng wǒ' },
            { text: '倒一點', reading: 'dào yìdiǎn' },
            { text: '茶', reading: 'chá' },
            { text: '，' },
            { text: '謝謝', reading: 'xièxie' },
            { text: '！' },
          ],
          meaning: 'Pour me a little more tea, thank you!',
        },
        {
          text: '坐這裡發呆好放鬆喔。',
          segments: [
            { text: '坐這裡', reading: 'zuò zhèlǐ' },
            { text: '發呆', reading: 'fādāi' },
            { text: '好放鬆', reading: 'hǎo fàngsōng' },
            { text: '喔', reading: 'ō' },
            { text: '。' },
          ],
          meaning: 'Sitting here daydreaming is so relaxing.',
        },
      ],
    },
  ],

  'zh-HEN': [
    {
      id: 'moment_zh_hen_hulatang',
      language: 'zh-HEN',
      title: 'Morning Hu La Tang Stall',
      location: 'Old Town Breakfast Lane, Luoyang',
      settingSummary:
        'Early steam rises from a giant pepper-soup pot on a lively Luoyang corner as Xiao Lei saves you a stool.',
      scenarioPrompt:
        'You and the learner met up early at your favorite Luoyang street breakfast stall for steaming hot hu la tang (胡辣汤), crisp fried dough sticks (油条), and pan-fried buns (水煎包). Speak in warm, authentic Henan dialect (河南话: 中, 俺, 得劲, 咋样, 啥, 不赖) like a hometown friend treating them to breakfast.',
      openingMessage: {
        role: 'penpal',
        text: '早起喝碗热乎胡辣汤，那才叫得劲！老张家今儿还有刚出锅的油条和水煎包。你要大碗还是小碗，放辣椒不？',
        segments: [
          { text: '早起', reading: 'zǎoqǐ' },
          { text: '喝碗', reading: 'hē wǎn' },
          { text: '热乎', reading: 'rèhu' },
          { text: '胡辣汤', reading: 'húlàtāng' },
          { text: '，' },
          { text: '那才叫', reading: 'nà cái jiào' },
          { text: '得劲', reading: 'déjìn' },
          { text: '！' },
          { text: '老张家', reading: 'Lǎo Zhāng jiā' },
          { text: '今儿', reading: 'jīnr' },
          { text: '还有', reading: 'háiyǒu' },
          { text: '刚出锅的', reading: 'gāng chūguō de' },
          { text: '油条', reading: 'yóutiáo' },
          { text: '和', reading: 'hé' },
          { text: '水煎包', reading: 'shuǐjiānbāo' },
          { text: '。' },
          { text: '你', reading: 'nǐ' },
          { text: '要', reading: 'yào' },
          { text: '大碗', reading: 'dàwǎn' },
          { text: '还是', reading: 'háishì' },
          { text: '小碗', reading: 'xiǎowǎn' },
          { text: '，' },
          { text: '放辣椒', reading: 'fàng làjiāo' },
          { text: '不', reading: 'bu' },
          { text: '？' },
        ],
        meaning:
          "Starting the morning with a steaming bowl of spicy pepper soup really hits the spot! Old Zhang's stall also has fresh fried dough sticks and pan-fried buns today. Do you want a big or small bowl, and any chili?",
        keyPhrases: [
          {
            text: '那才叫得劲！',
            segments: [
              { text: '那才叫', reading: 'nà cái jiào' },
              { text: '得劲', reading: 'déjìn' },
              { text: '！' },
            ],
            meaning: 'Now THAT really hits the spot!',
          },
          {
            text: '早起喝碗胡辣汤',
            segments: [
              { text: '早起', reading: 'zǎoqǐ' },
              { text: '喝碗', reading: 'hē wǎn' },
              { text: '胡辣汤', reading: 'húlàtāng' },
            ],
            meaning: 'have a bowl of hu la tang in the morning',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '老板，来一碗胡辣汤，少放点辣！',
          segments: [
            { text: '老板', reading: 'lǎobǎn' },
            { text: '，' },
            { text: '来一碗', reading: 'lái yì wǎn' },
            { text: '胡辣汤', reading: 'húlàtāng' },
            { text: '，' },
            { text: '少放点辣', reading: 'shǎo fàng diǎn là' },
            { text: '！' },
          ],
          meaning: 'Boss, one bowl of spicy pepper soup, easy on the chili!',
        },
        {
          text: '再来俩油条，中不中？',
          segments: [
            { text: '再来', reading: 'zài lái' },
            { text: '俩', reading: 'liǎ' },
            { text: '油条', reading: 'yóutiáo' },
            { text: '，' },
            { text: '中不中', reading: 'zhōng bu zhōng' },
            { text: '？' },
          ],
          meaning: "Let's get two fried dough sticks too, sound good?",
        },
        {
          text: '喝着真得劲，浑身暖和！',
          segments: [
            { text: '喝着', reading: 'hēzhe' },
            { text: '真得劲', reading: 'zhēn déjìn' },
            { text: '，' },
            { text: '浑身', reading: 'húnshēn' },
            { text: '暖和', reading: 'nuǎnhuo' },
            { text: '！' },
          ],
          meaning: 'This really hits the spot, warms me right up!',
        },
        {
          text: '味道真不赖！',
          segments: [
            { text: '味道', reading: 'wèidao' },
            { text: '真不赖', reading: 'zhēn bú lài' },
            { text: '！' },
          ],
          meaning: 'The flavor is seriously great!',
        },
      ],
    },
    {
      id: 'moment_zh_hen_old_town',
      language: 'zh-HEN',
      title: 'Luoyang Old Town Stroll',
      location: 'Luoyi Ancient City, Luoyang',
      settingSummary:
        'Red lanterns glow over stone bridges and tiled roofs at dusk as you and Xiao Lei wander through Luoyi Ancient City.',
      scenarioPrompt:
        'You and the learner are taking an evening stroll through Luoyi Ancient City (洛邑古城) in Luoyang just as the warm lanterns light up along the canal and stone bridges. Street vendors sell candied hawthorns and little teahouses hum nearby. Stay warm and authentic in Henan dialect (可美, 咱, 搁, 中不中, 啥嘞).',
      openingMessage: {
        role: 'penpal',
        text: '你看这洛邑古城一亮灯，可美可美了！巷子里还有卖糖葫芦和小茶馆的。咱是先搁石桥上拍几张照，还是往里头转转？',
        segments: [
          { text: '你看', reading: 'nǐ kàn' },
          { text: '这', reading: 'zhè' },
          { text: '洛邑古城', reading: 'Luòyì Gǔchéng' },
          { text: '一亮灯', reading: 'yí liàngdēng' },
          { text: '，' },
          { text: '可美', reading: 'kě měi' },
          { text: '可美了', reading: 'kě měi le' },
          { text: '！' },
          { text: '巷子里', reading: 'xiàngzi lǐ' },
          { text: '还有', reading: 'háiyǒu' },
          { text: '卖', reading: 'mài' },
          { text: '糖葫芦', reading: 'tánghúlu' },
          { text: '和', reading: 'hé' },
          { text: '小茶馆', reading: 'xiǎo cháguǎn' },
          { text: '的', reading: 'de' },
          { text: '。' },
          { text: '咱', reading: 'zán' },
          { text: '是', reading: 'shì' },
          { text: '先搁', reading: 'xiān gē' },
          { text: '石桥上', reading: 'shíqiáo shàng' },
          { text: '拍几张照', reading: 'pāi jǐ zhāng zhào' },
          { text: '，' },
          { text: '还是', reading: 'háishì' },
          { text: '往里头', reading: 'wǎng lǐtou' },
          { text: '转转', reading: 'zhuànzhuan' },
          { text: '？' },
        ],
        meaning:
          'Look how gorgeous Luoyi Ancient City gets once the lanterns light up! There are candied hawthorn stalls and little teahouses down the lane too. Shall we snap a few photos on the stone bridge first, or wander deeper inside?',
        keyPhrases: [
          {
            text: '可美可美了！',
            segments: [
              { text: '可美', reading: 'kě měi' },
              { text: '可美了', reading: 'kě měi le' },
              { text: '！' },
            ],
            meaning: 'so, so gorgeous / wonderful!',
          },
          {
            text: '往里头转转',
            segments: [
              { text: '往里头', reading: 'wǎng lǐtou' },
              { text: '转转', reading: 'zhuànzhuan' },
            ],
            meaning: 'stroll further inside',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '这儿晚上可美了！',
          segments: [
            { text: '这儿', reading: 'zhèr' },
            { text: '晚上', reading: 'wǎnshang' },
            { text: '可美了', reading: 'kě měi le' },
            { text: '！' },
          ],
          meaning: "It's so gorgeous here at night!",
        },
        {
          text: '咱往那边转转吧！',
          segments: [
            { text: '咱', reading: 'zán' },
            { text: '往那边', reading: 'wǎng nàbiān' },
            { text: '转转吧', reading: 'zhuànzhuan ba' },
            { text: '！' },
          ],
          meaning: "Let's wander over that way!",
        },
        {
          text: '帮俺拍张照，中不中？',
          segments: [
            { text: '帮俺', reading: 'bāng ǎn' },
            { text: '拍张照', reading: 'pāi zhāng zhào' },
            { text: '，' },
            { text: '中不中', reading: 'zhōng bu zhōng' },
            { text: '？' },
          ],
          meaning: 'Could you snap a photo for me?',
        },
        {
          text: '前头那家店卖啥嘞？',
          segments: [
            { text: '前头', reading: 'qiántou' },
            { text: '那家店', reading: 'nà jiā diàn' },
            { text: '卖啥嘞', reading: 'mài shá lei' },
            { text: '？' },
          ],
          meaning: "What's that little shop up ahead selling?",
        },
      ],
    },
    {
      id: 'moment_zh_hen_peony_park',
      language: 'zh-HEN',
      title: 'Chatting at the Peony Park',
      location: 'Wangcheng Park, Luoyang',
      settingSummary:
        'Spring sunshine fills the Luoyang peony gardens while you and Xiao Lei sit on a wooden bench to unwind and chat.',
      scenarioPrompt:
        'You and the learner are sitting on a sunny bench surrounded by blooming pink and crimson peonies in Luoyang’s Wangcheng Park. Neighbors stroll by slowly, a light spring breeze blows, and you are relaxing and chatting like old friends in warm Henan dialect (带劲, 唠嗑, 得劲, 弄啥嘞, 不赖).',
      openingMessage: {
        role: 'penpal',
        text: '哎呀，今年这牡丹开得真带劲，又大又香！咱坐这儿歇会儿唠唠嗑。你觉着粉色的好看，还是大红的更好看？',
        segments: [
          { text: '哎呀', reading: 'āiya' },
          { text: '，' },
          { text: '今年', reading: 'jīnnián' },
          { text: '这', reading: 'zhè' },
          { text: '牡丹', reading: 'mǔdan' },
          { text: '开得', reading: 'kāi de' },
          { text: '真带劲', reading: 'zhēn dàijìn' },
          { text: '，' },
          { text: '又大又香', reading: 'yòu dà yòu xiāng' },
          { text: '！' },
          { text: '咱', reading: 'zán' },
          { text: '坐这儿', reading: 'zuò zhèr' },
          { text: '歇会儿', reading: 'xiē huìr' },
          { text: '唠唠嗑', reading: 'lào lao kē' },
          { text: '。' },
          { text: '你觉着', reading: 'nǐ juézhe' },
          { text: '粉色的', reading: 'fěnsè de' },
          { text: '好看', reading: 'hǎokàn' },
          { text: '，' },
          { text: '还是', reading: 'háishì' },
          { text: '大红的', reading: 'dàhóng de' },
          { text: '更好看', reading: 'gèng hǎokàn' },
          { text: '？' },
        ],
        meaning:
          "Oh wow, the peonies are blooming so vibrantly this year — huge and fragrant! Let's sit here, take a breather, and chat. Do you think the pink ones or the deep red ones look prettier?",
        keyPhrases: [
          {
            text: '歇会儿唠唠嗑',
            segments: [
              { text: '歇会儿', reading: 'xiē huìr' },
              { text: '唠唠嗑', reading: 'lào lao kē' },
            ],
            meaning: 'take a breather and have a cozy chat',
          },
          {
            text: '真带劲',
            segments: [{ text: '真带劲', reading: 'zhēn dàijìn' }],
            meaning: 'really vibrant / lively / awesome',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '这花开得真不赖！',
          segments: [
            { text: '这花', reading: 'zhè huā' },
            { text: '开得', reading: 'kāi de' },
            { text: '真不赖', reading: 'zhēn bú lài' },
            { text: '！' },
          ],
          meaning: 'These flowers are blooming wonderfully!',
        },
        {
          text: '坐这儿晒太阳真得劲。',
          segments: [
            { text: '坐这儿', reading: 'zuò zhèr' },
            { text: '晒太阳', reading: 'shài tàiyáng' },
            { text: '真得劲', reading: 'zhēn déjìn' },
            { text: '。' },
          ],
          meaning: 'Sitting here soaking up the sun feels awesome.',
        },
        {
          text: '你平时爱弄啥嘞？',
          segments: [
            { text: '你平时', reading: 'nǐ píngshí' },
            { text: '爱', reading: 'ài' },
            { text: '弄啥嘞', reading: 'nòng shá lei' },
            { text: '？' },
          ],
          meaning: 'What do you usually like doing?',
        },
        {
          text: '跟朋友唠嗑真开心！',
          segments: [
            { text: '跟朋友', reading: 'gēn péngyou' },
            { text: '唠嗑', reading: 'lào kē' },
            { text: '真开心', reading: 'zhēn kāixīn' },
            { text: '！' },
          ],
          meaning: 'Chatting with friends is so much fun!',
        },
      ],
    },
    {
      id: 'moment_zh_hen_fruit_stand',
      language: 'zh-HEN',
      title: 'Neighborhood Fruit Stand',
      location: 'Alley Corner, Luoyang',
      settingSummary:
        'Baskets of sweet peaches, crisp apples, and chilled watermelon sit under a canvas awning on Xiao Lei’s home lane.',
      scenarioPrompt:
        'You and the learner stopped by a friendly neighborhood fruit stand on a warm Luoyang afternoon. Freshly picked peaches, apples, and icy red watermelon slices are stacked in baskets. Chat naturally in warm Henan dialect (咋卖嘞, 俺, 中, 可新鲜, 回见) about picking sweet fruit together.',
      openingMessage: {
        role: 'penpal',
        text: '大叔这摊儿上的桃子可新鲜了，刚摘下来的！你想挑几个脆桃，还是来块冰镇西瓜解解渴？',
        segments: [
          { text: '大叔', reading: 'dàshū' },
          { text: '这摊儿上', reading: 'zhè tānr shàng' },
          { text: '的', reading: 'de' },
          { text: '桃子', reading: 'táozi' },
          { text: '可新鲜了', reading: 'kě xīnxiān le' },
          { text: '，' },
          { text: '刚摘下来的', reading: 'gāng zhāi xiàlái de' },
          { text: '！' },
          { text: '你', reading: 'nǐ' },
          { text: '想挑', reading: 'xiǎng tiāo' },
          { text: '几个', reading: 'jǐ ge' },
          { text: '脆桃', reading: 'cuìtáo' },
          { text: '，' },
          { text: '还是', reading: 'háishì' },
          { text: '来块', reading: 'lái kuài' },
          { text: '冰镇西瓜', reading: 'bīngzhèn xīguā' },
          { text: '解解渴', reading: 'jiě jie kě' },
          { text: '？' },
        ],
        meaning:
          "The peaches at Uncle's stand are super fresh, just picked! Do you want to pick a few crisp peaches, or grab a chilled watermelon slice to quench your thirst?",
        keyPhrases: [
          {
            text: '可新鲜了',
            segments: [{ text: '可新鲜了', reading: 'kě xīnxiān le' }],
            meaning: 'super fresh!',
          },
          {
            text: '解解渴',
            segments: [{ text: '解解渴', reading: 'jiě jie kě' }],
            meaning: 'quench your thirst',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '大叔，这桃子咋卖嘞？',
          segments: [
            { text: '大叔', reading: 'dàshū' },
            { text: '，' },
            { text: '这桃子', reading: 'zhè táozi' },
            { text: '咋卖嘞', reading: 'zǎ mài lei' },
            { text: '？' },
          ],
          meaning: 'Uncle, how much are these peaches?',
        },
        {
          text: '甜不甜呀？俺挑几个！',
          segments: [
            { text: '甜不甜呀', reading: 'tián bu tián ya' },
            { text: '？' },
            { text: '俺', reading: 'ǎn' },
            { text: '挑几个', reading: 'tiāo jǐ ge' },
            { text: '！' },
          ],
          meaning: 'Are they sweet? Let me pick a few!',
        },
        {
          text: '来二斤苹果，中！',
          segments: [
            { text: '来二斤', reading: 'lái èr jīn' },
            { text: '苹果', reading: 'píngguǒ' },
            { text: '，' },
            { text: '中', reading: 'zhōng' },
            { text: '！' },
          ],
          meaning: "I'll take a kilo of apples, great!",
        },
        {
          text: '谢谢大叔，回见！',
          segments: [
            { text: '谢谢', reading: 'xièxie' },
            { text: '大叔', reading: 'dàshū' },
            { text: '，' },
            { text: '回见', reading: 'huíjiàn' },
            { text: '！' },
          ],
          meaning: 'Thank you Uncle, see you around!',
        },
      ],
    },
  ],

  'zh-LM': [
    {
      id: 'moment_zh_lm_skewer_stall',
      language: 'zh-LM',
      title: 'Late-Night Skewer Stall · 烧烤摊吹牛',
      location: 'Back-Alley BBQ Stall',
      settingSummary:
        'Charcoal smoke curls into the midnight alley as Fei pulls out two plastic stools and starts bragging over sizzling lamb skewers.',
      scenarioPrompt:
        'You and the learner are posted up on low plastic stools at a buzzing back-alley midnight BBQ skewer stall (烧烤摊). Cumin-scented lamb skewers are sizzling over glowing charcoal, cold drinks are sweating on the table, and you are trading playful tall tales and cheeky street banter (哥们儿, 老铁, 撸串, 整两串, 吹牛, 别怂, 靠谱, 真牛批). Keep it hilarious, big-hearted, and completely safe.',
      openingMessage: {
        role: 'penpal',
        text: '老铁快坐！今儿这羊肉串烤得贼香，咱俩整点儿撸串顺便吹吹牛。你别怂，先说想来几串，还是先整两瓶冰汽水？',
        segments: [
          { text: '老铁', reading: 'lǎotiě' },
          { text: '快坐', reading: 'kuài zuò' },
          { text: '！' },
          { text: '今儿', reading: 'jīnr' },
          { text: '这', reading: 'zhè' },
          { text: '羊肉串', reading: 'yángròuchuàn' },
          { text: '烤得', reading: 'kǎo de' },
          { text: '贼香', reading: 'zéi xiāng' },
          { text: '，' },
          { text: '咱俩', reading: 'zánliǎ' },
          { text: '整点儿', reading: 'zhěngdiǎnr' },
          { text: '撸串', reading: 'lūchuàn' },
          { text: '顺便', reading: 'shùnbiàn' },
          { text: '吹吹牛', reading: 'chuī chui niú' },
          { text: '。' },
          { text: '你', reading: 'nǐ' },
          { text: '别怂', reading: 'bié sóng' },
          { text: '，' },
          { text: '先说', reading: 'xiān shuō' },
          { text: '想来', reading: 'xiǎng lái' },
          { text: '几串', reading: 'jǐ chuàn' },
          { text: '，' },
          { text: '还是', reading: 'háishì' },
          { text: '先整', reading: 'xiān zhěng' },
          { text: '两瓶', reading: 'liǎng píng' },
          { text: '冰汽水', reading: 'bīng qìshuǐ' },
          { text: '？' },
        ],
        meaning:
          "Grab a seat, iron bro! These lamb skewers smell insanely good tonight — let's feast on skewers and shoot the breeze. Don't be shy: how many skewers should we kick off with, or two ice-cold sodas first?",
        keyPhrases: [
          {
            text: '贼香',
            segments: [{ text: '贼香', reading: 'zéi xiāng' }],
            meaning: 'insanely fragrant / ridiculously delicious',
          },
          {
            text: '吹吹牛',
            segments: [{ text: '吹吹牛', reading: 'chuī chui niú' }],
            meaning: 'shoot the breeze / playfully brag',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '老板，先整十串羊肉串！',
          segments: [
            { text: '老板', reading: 'lǎobǎn' },
            { text: '，' },
            { text: '先整', reading: 'xiān zhěng' },
            { text: '十串', reading: 'shí chuàn' },
            { text: '羊肉串', reading: 'yángròuchuàn' },
            { text: '！' },
          ],
          meaning: 'Boss, hit us with ten lamb skewers first!',
        },
        {
          text: '哥们儿，你这主意真靠谱！',
          segments: [
            { text: '哥们儿', reading: 'gēmenr' },
            { text: '，' },
            { text: '你', reading: 'nǐ' },
            { text: '这主意', reading: 'zhè zhǔyi' },
            { text: '真靠谱', reading: 'zhēn kàopǔ' },
            { text: '！' },
          ],
          meaning: 'Buddy, that idea of yours is seriously solid!',
        },
        {
          text: '少吹牛了，今晚谁买单？',
          segments: [
            { text: '少吹牛了', reading: 'shǎo chuīniú le' },
            { text: '，' },
            { text: '今晚', reading: 'jīnwǎn' },
            { text: '谁', reading: 'shuí' },
            { text: '买单', reading: 'mǎidān' },
            { text: '？' },
          ],
          meaning: "Quit bragging — who's picking up the tab tonight?",
        },
        {
          text: '咱俩谁跟谁，我请客，别怂！',
          segments: [
            { text: '咱俩谁跟谁', reading: 'zánliǎ shuí gēn shuí' },
            { text: '，' },
            { text: '我请客', reading: 'wǒ qǐngkè' },
            { text: '，' },
            { text: '别怂', reading: 'bié sóng' },
            { text: '！' },
          ],
          meaning: "Who are we to each other? It's on me, don't hold back!",
        },
      ],
    },
    {
      id: 'moment_zh_lm_night_market_haggle',
      language: 'zh-LM',
      title: 'Night Market Haggling · 夜市砍价',
      location: 'Lantern Night Market',
      settingSummary:
        'Neon bulbs buzz above a lively night-market clothing stall as Fei coaches you on cheekily talking the price down.',
      scenarioPrompt:
        'You and the learner spotted a cool retro jacket and sunglasses at a bustling night-market stall. The stall owner quoted an outrageous tourist price, and you are coaching your buddy through playful, cheeky haggling banter (别装蒜, 少来这套, 靠谱, 哥们儿, 便宜点儿, 扯淡). Keep it witty, bold, and lighthearted.',
      openingMessage: {
        role: 'penpal',
        text: '哎哟，老板这价儿报得太扯淡了！哥们儿你别慌，看我的。待会儿咱跟他唠唠，给个靠谱价儿，你准备砍到多少？',
        segments: [
          { text: '哎哟', reading: 'āiyō' },
          { text: '，' },
          { text: '老板', reading: 'lǎobǎn' },
          { text: '这价儿', reading: 'zhè jiàr' },
          { text: '报得', reading: 'bào de' },
          { text: '太扯淡了', reading: 'tài chědàn le' },
          { text: '！' },
          { text: '哥们儿', reading: 'gēmenr' },
          { text: '你', reading: 'nǐ' },
          { text: '别慌', reading: 'bié huāng' },
          { text: '，' },
          { text: '看我的', reading: 'kàn wǒ de' },
          { text: '。' },
          { text: '待会儿', reading: 'dāihuìr' },
          { text: '咱', reading: 'zán' },
          { text: '跟他', reading: 'gēn tā' },
          { text: '唠唠', reading: 'làolao' },
          { text: '，' },
          { text: '给个', reading: 'gěi ge' },
          { text: '靠谱', reading: 'kàopǔ' },
          { text: '价儿', reading: 'jiàr' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '准备', reading: 'zhǔnbèi' },
          { text: '砍到', reading: 'kǎn dào' },
          { text: '多少', reading: 'duōshao' },
          { text: '？' },
        ],
        meaning:
          "Whoa, the price the boss quoted is total nonsense! Don't panic buddy, watch me. Let's chat him down to a fair price in a sec — how low are you aiming to haggle?",
        keyPhrases: [
          {
            text: '太扯淡了',
            segments: [{ text: '太扯淡了', reading: 'tài chědàn le' }],
            meaning: 'total nonsense / way too ridiculous',
          },
          {
            text: '给个靠谱价儿',
            segments: [
              { text: '给个', reading: 'gěi ge' },
              { text: '靠谱', reading: 'kàopǔ' },
              { text: '价儿', reading: 'jiàr' },
            ],
            meaning: 'give us a legit / fair price',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '老板少来这套，便宜点儿呗！',
          segments: [
            { text: '老板', reading: 'lǎobǎn' },
            { text: '少来这套', reading: 'shǎo lái zhè tào' },
            { text: '，' },
            { text: '便宜点儿', reading: 'piányi diǎnr' },
            { text: '呗', reading: 'bei' },
            { text: '！' },
          ],
          meaning: 'Boss, cut that act — knock the price down a bit!',
        },
        {
          text: '别装蒜了，对面摊儿才一半价！',
          segments: [
            { text: '别装蒜了', reading: 'bié zhuāngsuàn le' },
            { text: '，' },
            { text: '对面', reading: 'duìmiàn' },
            { text: '摊儿', reading: 'tānr' },
            { text: '才', reading: 'cái' },
            { text: '一半价', reading: 'yíbàn jià' },
            { text: '！' },
          ],
          meaning: 'Quit playing innocent, the stall across the lane is half price!',
        },
        {
          text: '给个靠谱价儿，我直接拿走！',
          segments: [
            { text: '给个', reading: 'gěi ge' },
            { text: '靠谱', reading: 'kàopǔ' },
            { text: '价儿', reading: 'jiàr' },
            { text: '，' },
            { text: '我', reading: 'wǒ' },
            { text: '直接', reading: 'zhíjiē' },
            { text: '拿走', reading: 'názǒu' },
            { text: '！' },
          ],
          meaning: "Give me a solid price and I'll grab it right now!",
        },
        {
          text: '行，够意思，成交！',
          segments: [
            { text: '行', reading: 'xíng' },
            { text: '，' },
            { text: '够意思', reading: 'gòu yìsi' },
            { text: '，' },
            { text: '成交', reading: 'chéngjiāo' },
            { text: '！' },
          ],
          meaning: 'Alright, now you’re talking — deal!',
        },
      ],
    },
    {
      id: 'moment_zh_lm_mahjong_banter',
      language: 'zh-LM',
      title: 'Mahjong Table Banter · 麻将桌嘴炮',
      location: 'Corner Tea & Mahjong Room',
      settingSummary:
        'Tiles clack furiously under a warm hanging lamp as Fei talks smack across the mahjong table and dares you not to fold.',
      scenarioPrompt:
        'You and the learner are deep into a hilarious late-evening round of mahjong at a neighborhood tea room. Tiles clack, tea steams, and everyone is playfully talking trash across the table (别得瑟, 有两下子, 不怂, 真牛批, 扯淡, 啥玩意儿) while keeping the mood electric and friendly.',
      openingMessage: {
        role: 'penpal',
        text: '哈哈，刚胡了一把就得瑟上了？哥们儿别得意太早，这把牌飞哥可不怂！你手里攥着啥好牌呢，快出牌呗！',
        segments: [
          { text: '哈哈', reading: 'hāhā' },
          { text: '，' },
          { text: '刚', reading: 'gāng' },
          { text: '胡了一把', reading: 'hú le yì bǎ' },
          { text: '就', reading: 'jiù' },
          { text: '得瑟上了', reading: 'dèse shàng le' },
          { text: '？' },
          { text: '哥们儿', reading: 'gēmenr' },
          { text: '别得意', reading: 'bié déyì' },
          { text: '太早', reading: 'tài zǎo' },
          { text: '，' },
          { text: '这把牌', reading: 'zhè bǎ pái' },
          { text: '飞哥', reading: 'Fēigē' },
          { text: '可不怂', reading: 'kě bù sóng' },
          { text: '！' },
          { text: '你', reading: 'nǐ' },
          { text: '手里', reading: 'shǒulǐ' },
          { text: '攥着', reading: 'zuànzhe' },
          { text: '啥', reading: 'shá' },
          { text: '好牌', reading: 'hǎopái' },
          { text: '呢', reading: 'ne' },
          { text: '，' },
          { text: '快出牌', reading: 'kuài chūpái' },
          { text: '呗', reading: 'bei' },
          { text: '！' },
        ],
        meaning:
          "Haha, won one hand and already flexing? Don't celebrate too early buddy, Brother Fei definitely isn't backing down this round! What killer tiles are you hiding in your hand — hurry up and discard!",
        keyPhrases: [
          {
            text: '得瑟上了',
            segments: [{ text: '得瑟上了', reading: 'dèse shàng le' }],
            meaning: 'already getting cocky / flexing',
          },
          {
            text: '可不怂',
            segments: [{ text: '可不怂', reading: 'kě bù sóng' }],
            meaning: 'definitely not backing down',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '别得瑟，这把看我的！',
          segments: [
            { text: '别得瑟', reading: 'bié dèse' },
            { text: '，' },
            { text: '这把', reading: 'zhè bǎ' },
            { text: '看我的', reading: 'kàn wǒ de' },
            { text: '！' },
          ],
          meaning: "Don't get cocky — watch me take this round!",
        },
        {
          text: '哟，老铁有两下子啊！',
          segments: [
            { text: '哟', reading: 'yō' },
            { text: '，' },
            { text: '老铁', reading: 'lǎotiě' },
            { text: '有两下子', reading: 'yǒu liǎng xiàzi' },
            { text: '啊', reading: 'a' },
            { text: '！' },
          ],
          meaning: "Whoa, iron bro, you've seriously got skills!",
        },
        {
          text: '真牛批，这都能让你摸着！',
          segments: [
            { text: '真牛批', reading: 'zhēn niúpī' },
            { text: '，' },
            { text: '这都能', reading: 'zhè dōu néng' },
            { text: '让你', reading: 'ràng nǐ' },
            { text: '摸着', reading: 'mōzháo' },
            { text: '！' },
          ],
          meaning: 'Totally insane — how did you even draw that tile?!',
        },
        {
          text: '别扯淡了，快出牌！',
          segments: [
            { text: '别扯淡了', reading: 'bié chědàn le' },
            { text: '，' },
            { text: '快出牌', reading: 'kuài chūpái' },
            { text: '！' },
          ],
          meaning: 'Quit talking smack and play your tile!',
        },
      ],
    },
    {
      id: 'moment_zh_lm_defend_dish',
      language: 'zh-LM',
      title: 'Defending Your Dish · 夜市护食',
      location: 'Sizzling Skewer Table',
      settingSummary:
        'One last sizzling cumin-crusted skewer sits on the metal tray, and Fei is already sneaking his chopsticks toward it.',
      scenarioPrompt:
        'You and the learner are finishing a glorious night-market feast, and only ONE last crispy cumin lamb skewer remains on the tray. You cheekily reach for it with your chopsticks while trading funny banter about guarding your favorite bite (啥玩意儿, 咱俩谁跟谁, 别装蒜, 摆烂, 吃瓜, 少来这套). Keep it hilarious and warmhearted.',
      openingMessage: {
        role: 'penpal',
        text: '哎呀，盘子里还剩最后一串大羊肉串，你不吃我可替你解决了啊！别装蒜，咱俩谁跟谁啊，让我咬一口咋了？',
        segments: [
          { text: '哎呀', reading: 'āiya' },
          { text: '，' },
          { text: '盘子里', reading: 'pánzi lǐ' },
          { text: '还剩', reading: 'hái shèng' },
          { text: '最后一串', reading: 'zuìhòu yí chuàn' },
          { text: '大羊肉串', reading: 'dà yángròuchuàn' },
          { text: '，' },
          { text: '你不吃', reading: 'nǐ bù chī' },
          { text: '我可', reading: 'wǒ kě' },
          { text: '替你', reading: 'tì nǐ' },
          { text: '解决了', reading: 'jiějué le' },
          { text: '啊', reading: 'a' },
          { text: '！' },
          { text: '别装蒜', reading: 'bié zhuāngsuàn' },
          { text: '，' },
          { text: '咱俩谁跟谁', reading: 'zánliǎ shuí gēn shuí' },
          { text: '啊', reading: 'a' },
          { text: '，' },
          { text: '让我', reading: 'ràng wǒ' },
          { text: '咬一口', reading: 'yǎo yì kǒu' },
          { text: '咋了', reading: 'zǎ le' },
          { text: '？' },
        ],
        meaning:
          "Hey, there's one big lamb skewer left on the tray — if you don't eat it, I'm taking care of it for you! Quit playing innocent, who are we to each other anyway — what's wrong with letting me grab a bite?",
        keyPhrases: [
          {
            text: '替你解决了',
            segments: [
              { text: '替你', reading: 'tì nǐ' },
              { text: '解决了', reading: 'jiějué le' },
            ],
            meaning: 'take care of it for you (cheekily finish it)',
          },
          {
            text: '别装蒜',
            segments: [{ text: '别装蒜', reading: 'bié zhuāngsuàn' }],
            meaning: "stop playing innocent / quit pretending",
          },
        ],
      },
      pocketPhrases: [
        {
          text: '啥玩意儿？那是我的最后一串！',
          segments: [
            { text: '啥玩意儿', reading: 'shá wányìr' },
            { text: '？' },
            { text: '那是', reading: 'nà shì' },
            { text: '我的', reading: 'wǒ de' },
            { text: '最后一串', reading: 'zuìhòu yí chuàn' },
            { text: '！' },
          ],
          meaning: "What on earth?! That's my very last skewer!",
        },
        {
          text: '少来这套，手拿开！',
          segments: [
            { text: '少来这套', reading: 'shǎo lái zhè tào' },
            { text: '，' },
            { text: '手', reading: 'shǒu' },
            { text: '拿开', reading: 'nákāi' },
            { text: '！' },
          ],
          meaning: 'Spare me that act — hands off!',
        },
        {
          text: '行吧行吧，咱俩一人一半！',
          segments: [
            { text: '行吧', reading: 'xíng ba' },
            { text: '行吧', reading: 'xíng ba' },
            { text: '，' },
            { text: '咱俩', reading: 'zánliǎ' },
            { text: '一人一半', reading: 'yì rén yí bàn' },
            { text: '！' },
          ],
          meaning: 'Fine, fine — we split it fifty-fifty!',
        },
        {
          text: '今晚彻底摆烂，再加一盘！',
          segments: [
            { text: '今晚', reading: 'jīnwǎn' },
            { text: '彻底', reading: 'chèdǐ' },
            { text: '摆烂', reading: 'bǎilàn' },
            { text: '，' },
            { text: '再加', reading: 'zài jiā' },
            { text: '一盘', reading: 'yì pán' },
            { text: '！' },
          ],
          meaning: "We're going full cheat-night — order another whole tray!",
        },
      ],
    },
  ],
};

export const CURATED_ECHO_ITEMS: Record<LanguageCode, EchoPracticeItem[]> = {
  ja: [
    {
      id: 'curated_ja_1',
      language: 'ja',
      text: '今日はいい天気だね！',
      segments: [
        { text: '今日', reading: 'きょう' },
        { text: 'は' },
        { text: 'いい' },
        { text: '天気', reading: 'てんき' },
        { text: 'だね！' },
      ],
      meaning: "It's such nice weather today!",
      contextHint: 'A sunny, easy way to open a walk or morning chat with Haru.',
      source: 'curated',
    },
    {
      id: 'curated_ja_2',
      language: 'ja',
      text: 'これ、すごくおいしいよ！',
      segments: [{ text: 'これ、' }, { text: 'すごく' }, { text: 'おいしいよ！' }],
      meaning: 'This is seriously delicious!',
      contextHint: 'Natural reaction when tasting something warm at a café or ramen counter.',
      source: 'curated',
    },
    {
      id: 'curated_ja_3',
      language: 'ja',
      text: 'ちょっと待ってね、すぐ行くよ。',
      segments: [
        { text: 'ちょっと' },
        { text: '待', reading: 'ま' },
        { text: 'ってね、' },
        { text: 'すぐ' },
        { text: '行', reading: 'い' },
        { text: 'くよ。' },
      ],
      meaning: "Hang on a sec, I'll be right there.",
      contextHint: 'Everyday casual rhythm when meeting up with a friend.',
      source: 'curated',
    },
    {
      id: 'curated_ja_4',
      language: 'ja',
      text: 'おすすめはありますか？',
      segments: [{ text: 'おすすめ' }, { text: 'は' }, { text: 'ありますか？' }],
      meaning: 'Do you have a recommendation?',
      contextHint: 'Handy and polite phrase to try at any café, bakery, or shop.',
      source: 'curated',
    },
    {
      id: 'curated_ja_5',
      language: 'ja',
      text: 'また今度一緒に話そうね！',
      segments: [
        { text: 'また' },
        { text: '今度', reading: 'こんど' },
        { text: '一緒', reading: 'いっしょ' },
        { text: 'に' },
        { text: '話', reading: 'はな' },
        { text: 'そうね！' },
      ],
      meaning: "Let's chat together again next time!",
      contextHint: 'A warm way to wrap up a cozy penpal conversation.',
      source: 'curated',
    },
  ],

  fr: [
    {
      id: 'curated_fr_1',
      language: 'fr',
      text: 'Il fait super beau aujourd’hui !',
      segments: frSegments('Il fait super beau aujourd’hui !'),
      meaning: 'The weather is super nice today!',
      contextHint: 'An effortless sunny icebreaker when bumping into a friend in Lyon.',
      source: 'curated',
    },
    {
      id: 'curated_fr_2',
      language: 'fr',
      text: 'Ça a l’air vraiment délicieux !',
      segments: frSegments('Ça a l’air vraiment délicieux !'),
      meaning: 'That looks really delicious!',
      contextHint: 'Warm compliment at a boulangerie, street market, or dinner table.',
      source: 'curated',
    },
    {
      id: 'curated_fr_3',
      language: 'fr',
      text: 'Tu me conseilles quoi ici ?',
      segments: frSegments('Tu me conseilles quoi ici ?'),
      meaning: 'What do you recommend here?',
      contextHint: 'Relaxed everyday phrasing when choosing from a bistro menu.',
      source: 'curated',
    },
    {
      id: 'curated_fr_4',
      language: 'fr',
      text: 'Attends deux secondes, j’arrive !',
      segments: frSegments('Attends deux secondes, j’arrive !'),
      meaning: "Wait two seconds, I'm coming!",
      contextHint: 'Breezy spoken rhythm you hear everywhere in France.',
      source: 'curated',
    },
    {
      id: 'curated_fr_5',
      language: 'fr',
      text: 'On se retrouve tout à l’heure ?',
      segments: frSegments('On se retrouve tout à l’heure ?'),
      meaning: 'Shall we meet up a little later?',
      contextHint: 'Friendly way to make casual plans with Camille.',
      source: 'curated',
    },
  ],

  'zh-TW': [
    {
      id: 'curated_zh_tw_1',
      language: 'zh-TW',
      text: '今天天氣真好，想去散散步！',
      segments: [
        { text: '今天', reading: 'jīntiān' },
        { text: '天氣', reading: 'tiānqì' },
        { text: '真好', reading: 'zhēn hǎo' },
        { text: '，' },
        { text: '想去', reading: 'xiǎng qù' },
        { text: '散散步', reading: 'sàn sàn bù' },
        { text: '！' },
      ],
      meaning: 'The weather is so nice today, I feel like going for a stroll!',
      contextHint: 'A cheerful, breezy way to share your mood with An.',
      source: 'curated',
    },
    {
      id: 'curated_zh_tw_2',
      language: 'zh-TW',
      text: '不好意思，請問這個怎麼點？',
      segments: [
        { text: '不好意思', reading: 'bùhǎoyìsi' },
        { text: '，' },
        { text: '請問', reading: 'qǐngwèn' },
        { text: '這個', reading: 'zhège' },
        { text: '怎麼點', reading: 'zěnme diǎn' },
        { text: '？' },
      ],
      meaning: 'Excuse me, how do you order this?',
      contextHint: 'Classic polite Taiwanese opener at a drink shop or breakfast counter.',
      source: 'curated',
    },
    {
      id: 'curated_zh_tw_3',
      language: 'zh-TW',
      text: '這個超好吃的，你要不要試試看？',
      segments: [
        { text: '這個', reading: 'zhège' },
        { text: '超好吃的', reading: 'chāo hǎochī de' },
        { text: '，' },
        { text: '你', reading: 'nǐ' },
        { text: '要不要', reading: 'yào bú yào' },
        { text: '試試看', reading: 'shì shì kàn' },
        { text: '？' },
      ],
      meaning: 'This is super delicious — want to give it a try?',
      contextHint: 'Warm way to share snacks at a Taipei night market.',
      source: 'curated',
    },
    {
      id: 'curated_zh_tw_4',
      language: 'zh-TW',
      text: '等我一下喔，馬上就好！',
      segments: [
        { text: '等我', reading: 'děng wǒ' },
        { text: '一下', reading: 'yíxià' },
        { text: '喔', reading: 'ō' },
        { text: '，' },
        { text: '馬上', reading: 'mǎshàng' },
        { text: '就好', reading: 'jiù hǎo' },
        { text: '！' },
      ],
      meaning: 'Wait a sec for me, almost ready!',
      contextHint: 'Soft, friendly Taiwanese cadence with the cozy ending particle 喔.',
      source: 'curated',
    },
    {
      id: 'curated_zh_tw_5',
      language: 'zh-TW',
      text: '今天聊得好開心，下次再聊！',
      segments: [
        { text: '今天', reading: 'jīntiān' },
        { text: '聊得', reading: 'liáo de' },
        { text: '好開心', reading: 'hǎo kāixīn' },
        { text: '，' },
        { text: '下次', reading: 'xiàcì' },
        { text: '再聊', reading: 'zài liáo' },
        { text: '！' },
      ],
      meaning: "Had such a fun chat today, let's talk again next time!",
      contextHint: 'Sweet way to close a warm voice chat with An.',
      source: 'curated',
    },
  ],

  'zh-HEN': [
    {
      id: 'curated_zh_hen_1',
      language: 'zh-HEN',
      text: '你今儿弄啥嘞？忙不忙？',
      segments: [
        { text: '你', reading: 'nǐ' },
        { text: '今儿', reading: 'jīnr' },
        { text: '弄啥嘞', reading: 'nòng shá lei' },
        { text: '？' },
        { text: '忙不忙', reading: 'máng bu máng' },
        { text: '？' },
      ],
      meaning: 'What are you up to today? Keeping busy?',
      contextHint: 'Classic warm Henan greeting to check in on a friend.',
      source: 'curated',
    },
    {
      id: 'curated_zh_hen_2',
      language: 'zh-HEN',
      text: '这碗汤喝着真得劲！',
      segments: [
        { text: '这碗汤', reading: 'zhè wǎn tāng' },
        { text: '喝着', reading: 'hēzhe' },
        { text: '真得劲', reading: 'zhēn déjìn' },
        { text: '！' },
      ],
      meaning: 'This bowl of soup really hits the spot!',
      contextHint: 'Warm Henan compliment whenever food or drinks feel extra comforting.',
      source: 'curated',
    },
    {
      id: 'curated_zh_hen_3',
      language: 'zh-HEN',
      text: '没啥事儿，咱慢慢来就中！',
      segments: [
        { text: '没啥事儿', reading: 'méi shá shìr' },
        { text: '，' },
        { text: '咱', reading: 'zán' },
        { text: '慢慢来', reading: 'mànmàn lái' },
        { text: '就中', reading: 'jiù zhōng' },
        { text: '！' },
      ],
      meaning: 'No rush at all, taking it slow is totally fine!',
      contextHint: 'Easygoing Henan reassurance when relaxing or trying something new.',
      source: 'curated',
    },
    {
      id: 'curated_zh_hen_4',
      language: 'zh-HEN',
      text: '外头可凉快了，咱出去转转中不中？',
      segments: [
        { text: '外头', reading: 'wàitou' },
        { text: '可凉快了', reading: 'kě liángkuai le' },
        { text: '，' },
        { text: '咱', reading: 'zán' },
        { text: '出去', reading: 'chūqù' },
        { text: '转转', reading: 'zhuànzhuan' },
        { text: '中不中', reading: 'zhōng bu zhōng' },
        { text: '？' },
      ],
      meaning: "It's so breezy outside, wanna go stroll around?",
      contextHint: 'Friendly evening invitation around Luoyang Old Town.',
      source: 'curated',
    },
    {
      id: 'curated_zh_hen_5',
      language: 'zh-HEN',
      text: '跟你说说话真开心，回见！',
      segments: [
        { text: '跟你', reading: 'gēn nǐ' },
        { text: '说说话', reading: 'shuō shuo huà' },
        { text: '真开心', reading: 'zhēn kāixīn' },
        { text: '，' },
        { text: '回见', reading: 'huíjiàn' },
        { text: '！' },
      ],
      meaning: 'Talking with you is so much fun, see you around!',
      contextHint: 'Warm Henan goodbye to wrap up a chat with Lei.',
      source: 'curated',
    },
  ],

  'zh-LM': [
    {
      id: 'curated_zh_lm_1',
      language: 'zh-LM',
      text: '哥们儿，今儿咱去整点儿烧烤呗？',
      segments: [
        { text: '哥们儿', reading: 'gēmenr' },
        { text: '，' },
        { text: '今儿', reading: 'jīnr' },
        { text: '咱去', reading: 'zán qù' },
        { text: '整点儿', reading: 'zhěngdiǎnr' },
        { text: '烧烤', reading: 'shāokǎo' },
        { text: '呗', reading: 'bei' },
        { text: '？' },
      ],
      meaning: 'Yo buddy, wanna go grab some BBQ skewers tonight?',
      contextHint: 'Classic northern street invite loaded with breezy 儿化音 (erhua).',
      source: 'curated',
    },
    {
      id: 'curated_zh_lm_2',
      language: 'zh-LM',
      text: '少来这套，别跟我装蒜！',
      segments: [
        { text: '少来这套', reading: 'shǎo lái zhè tào' },
        { text: '，' },
        { text: '别跟我', reading: 'bié gēn wǒ' },
        { text: '装蒜', reading: 'zhuāngsuàn' },
        { text: '！' },
      ],
      meaning: "Cut that act — don't play innocent with me!",
      contextHint: 'Punchy, playful comeback whenever a friend gives a cheeky excuse.',
      source: 'curated',
    },
    {
      id: 'curated_zh_lm_3',
      language: 'zh-LM',
      text: '老铁这事儿办得真靠谱，牛批！',
      segments: [
        { text: '老铁', reading: 'lǎotiě' },
        { text: '这事儿', reading: 'zhè shìr' },
        { text: '办得', reading: 'bàn de' },
        { text: '真靠谱', reading: 'zhēn kàopǔ' },
        { text: '，' },
        { text: '牛批', reading: 'niúpī' },
        { text: '！' },
      ],
      meaning: 'Iron bro, you handled that so solidly — totally badass!',
      contextHint: 'High-energy street hype when your friend really comes through.',
      source: 'curated',
    },
    {
      id: 'curated_zh_lm_4',
      language: 'zh-LM',
      text: '别得瑟了，有两下子咱比划比划！',
      segments: [
        { text: '别得瑟了', reading: 'bié dèse le' },
        { text: '，' },
        { text: '有两下子', reading: 'yǒu liǎng xiàzi' },
        { text: '咱', reading: 'zán' },
        { text: '比划比划', reading: 'bǐhua bǐhua' },
        { text: '！' },
      ],
      meaning: "Quit flexing — if you've got skills, let's go head-to-head!",
      contextHint: 'Fun movie-style 江湖 banter over mahjong or friendly games.',
      source: 'curated',
    },
    {
      id: 'curated_zh_lm_5',
      language: 'zh-LM',
      text: '咱俩谁跟谁啊，别怂，直接整！',
      segments: [
        { text: '咱俩谁跟谁', reading: 'zánliǎ shuí gēn shuí' },
        { text: '啊', reading: 'a' },
        { text: '，' },
        { text: '别怂', reading: 'bié sóng' },
        { text: '，' },
        { text: '直接整', reading: 'zhíjiē zhěng' },
        { text: '！' },
      ],
      meaning: "Come on, we're practically family — don't chicken out, just go for it!",
      contextHint: 'Fei’s signature warmhearted street pep talk when you hesitate.',
      source: 'curated',
    },
  ],
};

export const OFFLINE_REPLY_SPARKS: Record<LanguageCode, ReplySpark[]> = {
  ja: [
    {
      text: 'うん、すごくいいね！',
      segments: [{ text: 'うん、' }, { text: 'すごく' }, { text: 'いいね！' }],
      meaning: 'Yeah, that sounds super nice!',
      vibe: 'Warm & casual',
    },
    {
      text: 'ハルは今日どうだった？',
      segments: [
        { text: 'ハル' },
        { text: 'は' },
        { text: '今日', reading: 'きょう' },
        { text: 'どうだった？' },
      ],
      meaning: 'How was your day today, Haru?',
      vibe: 'Ask back',
    },
    {
      text: '実はちょっと気になってたんだ！',
      segments: [
        { text: '実', reading: 'じつ' },
        { text: 'は' },
        { text: 'ちょっと' },
        { text: '気', reading: 'き' },
        { text: 'になってたんだ！' },
      ],
      meaning: 'Actually, I was a little curious about that!',
      vibe: 'Curious',
    },
    {
      text: 'ゆっくりお茶でも飲みたいな。',
      segments: [
        { text: 'ゆっくり' },
        { text: 'お' },
        { text: '茶', reading: 'ちゃ' },
        { text: 'でも' },
        { text: '飲', reading: 'の' },
        { text: 'みたいな。' },
      ],
      meaning: 'I feel like having a relaxing cup of tea.',
      vibe: 'Cozy mood',
    },
  ],

  fr: [
    {
      text: 'Carrément, j’adore cette idée !',
      segments: frSegments('Carrément, j’adore cette idée !'),
      meaning: 'Totally, I love that idea!',
      vibe: 'Enthusiastic',
    },
    {
      text: 'Et toi Camille, tu fais quoi aujourd’hui ?',
      segments: frSegments('Et toi Camille, tu fais quoi aujourd’hui ?'),
      meaning: 'And you Camille, what are you up to today?',
      vibe: 'Ask back',
    },
    {
      text: 'Tu me racontes un peu plus ?',
      segments: frSegments('Tu me racontes un peu plus ?'),
      meaning: 'Can you tell me a bit more?',
      vibe: 'Curious',
    },
    {
      text: 'J’ai passé une journée plutôt tranquille.',
      segments: frSegments('J’ai passé une journée plutôt tranquille.'),
      meaning: 'I had a pretty chill day.',
      vibe: 'Share your day',
    },
  ],

  'zh-TW': [
    {
      text: '好啊，聽起來超棒的！',
      segments: [
        { text: '好啊', reading: 'hǎo a' },
        { text: '，' },
        { text: '聽起來', reading: 'tīng qǐlái' },
        { text: '超棒的', reading: 'chāo bàng de' },
        { text: '！' },
      ],
      meaning: 'Sure, that sounds awesome!',
      vibe: 'Warm & casual',
    },
    {
      text: '安安你今天都做了什麼？',
      segments: [
        { text: '安安', reading: 'Ān-ān' },
        { text: '你', reading: 'nǐ' },
        { text: '今天', reading: 'jīntiān' },
        { text: '都做了', reading: 'dōu zuò le' },
        { text: '什麼', reading: 'shénme' },
        { text: '？' },
      ],
      meaning: 'An-An, what did you get up to today?',
      vibe: 'Ask back',
    },
    {
      text: '真的嗎？可以多跟我說一點嗎？',
      segments: [
        { text: '真的嗎', reading: 'zhēnde ma' },
        { text: '？' },
        { text: '可以', reading: 'kěyǐ' },
        { text: '多跟我說', reading: 'duō gēn wǒ shuō' },
        { text: '一點', reading: 'yìdiǎn' },
        { text: '嗎', reading: 'ma' },
        { text: '？' },
      ],
      meaning: 'Really? Can you tell me a bit more?',
      vibe: 'Curious',
    },
    {
      text: '我今天有點累，想喝杯熱茶。',
      segments: [
        { text: '我', reading: 'wǒ' },
        { text: '今天', reading: 'jīntiān' },
        { text: '有點累', reading: 'yǒudiǎn lèi' },
        { text: '，' },
        { text: '想喝杯', reading: 'xiǎng hē bēi' },
        { text: '熱茶', reading: 'rèchá' },
        { text: '。' },
      ],
      meaning: "I'm a little tired today, I feel like a warm cup of tea.",
      vibe: 'Cozy mood',
    },
  ],

  'zh-HEN': [
    {
      text: '中啊！听着可带劲了！',
      segments: [
        { text: '中啊', reading: 'zhōng a' },
        { text: '！' },
        { text: '听着', reading: 'tīngzhe' },
        { text: '可带劲了', reading: 'kě dàijìn le' },
        { text: '！' },
      ],
      meaning: 'Sounds great! That sounds awesome!',
      vibe: 'Enthusiastic',
    },
    {
      text: '小磊你今儿过得咋样？',
      segments: [
        { text: '小磊', reading: 'Xiǎolěi' },
        { text: '你', reading: 'nǐ' },
        { text: '今儿', reading: 'jīnr' },
        { text: '过得', reading: 'guòde' },
        { text: '咋样', reading: 'zǎ yàng' },
        { text: '？' },
      ],
      meaning: "Xiao Lei, how's your day going?",
      vibe: 'Ask back',
    },
    {
      text: '真的假的？快跟俺说说！',
      segments: [
        { text: '真的假的', reading: 'zhēnde jiǎde' },
        { text: '？' },
        { text: '快跟俺', reading: 'kuài gēn ǎn' },
        { text: '说说', reading: 'shuōshuo' },
        { text: '！' },
      ],
      meaning: 'No way, really? Tell me all about it!',
      vibe: 'Curious',
    },
    {
      text: '俺今儿挺清闲的，正想找人唠嗑呢。',
      segments: [
        { text: '俺', reading: 'ǎn' },
        { text: '今儿', reading: 'jīnr' },
        { text: '挺清闲的', reading: 'tǐng qīngxián de' },
        { text: '，' },
        { text: '正想', reading: 'zhèng xiǎng' },
        { text: '找人', reading: 'zhǎo rén' },
        { text: '唠嗑', reading: 'lào kē' },
        { text: '呢', reading: 'ne' },
        { text: '。' },
      ],
      meaning: "I'm pretty free today, just felt like chatting with someone.",
      vibe: 'Share your day',
    },
  ],

  'zh-LM': [
    {
      text: '行啊飞哥，这主意真靠谱！',
      segments: [
        { text: '行啊', reading: 'xíng a' },
        { text: '飞哥', reading: 'Fēigē' },
        { text: '，' },
        { text: '这主意', reading: 'zhè zhǔyi' },
        { text: '真靠谱', reading: 'zhēn kàopǔ' },
        { text: '！' },
      ],
      meaning: 'Sounds solid Brother Fei, that idea is legit!',
      vibe: 'Down for it',
    },
    {
      text: '别扯淡了，你今儿干啥去了？',
      segments: [
        { text: '别扯淡了', reading: 'bié chědàn le' },
        { text: '，' },
        { text: '你', reading: 'nǐ' },
        { text: '今儿', reading: 'jīnr' },
        { text: '干啥', reading: 'gànshá' },
        { text: '去了', reading: 'qù le' },
        { text: '？' },
      ],
      meaning: 'Quit messing around — what did you actually get up to today?',
      vibe: 'Cheeky ask back',
    },
    {
      text: '真的假的？快展开讲讲，我要吃瓜！',
      segments: [
        { text: '真的假的', reading: 'zhēnde jiǎde' },
        { text: '？' },
        { text: '快', reading: 'kuài' },
        { text: '展开讲讲', reading: 'zhǎnkāi jiǎngjiang' },
        { text: '，' },
        { text: '我要', reading: 'wǒ yào' },
        { text: '吃瓜', reading: 'chīguā' },
        { text: '！' },
      ],
      meaning: 'No way, seriously? Spill the details, I want the tea!',
      vibe: 'Spill the tea',
    },
    {
      text: '今儿就想摆烂，陪我整点儿串呗！',
      segments: [
        { text: '今儿', reading: 'jīnr' },
        { text: '就想', reading: 'jiù xiǎng' },
        { text: '摆烂', reading: 'bǎilàn' },
        { text: '，' },
        { text: '陪我', reading: 'péi wǒ' },
        { text: '整点儿', reading: 'zhěngdiǎnr' },
        { text: '串', reading: 'chuàn' },
        { text: '呗', reading: 'bei' },
        { text: '！' },
      ],
      meaning: 'I just wanna shamelessly chill today — grab some skewers with me!',
      vibe: 'Chill vibe',
    },
  ],
};

function savedPhraseToEchoItem(phrase: SavedPhrase): EchoPracticeItem {
  const defaultHintBySource: Record<SavedPhrase['source'], string> = {
    recast: 'A natural way to say what you shared',
    penpal: 'Spotted in your penpal’s reply',
    spoken: 'From your own spoken moment',
    camera: 'Captured with Penpal Lens',
    practice: 'Saved from your practice sessions',
  };

  const trimmedText = phrase.text.trim();

  return {
    id: `phrase_${phrase.id}`,
    language: phrase.language,
    text: trimmedText,
    segments:
      phrase.segments && phrase.segments.length > 0
        ? phrase.segments
        : [{ text: trimmedText }],
    meaning: phrase.meaning,
    contextHint:
      phrase.note?.trim() || defaultHintBySource[phrase.source] || 'From your phrasebook',
    source: 'phrasebook',
    phraseId: phrase.id,
  };
}

/**
 * Combines the user's saved phrases for a language with curated everyday phrases:
 * 1. Prioritizes `'new'` (or unset familiarity) phrases first, then `'warming_up'` phrases.
 * 2. Gently interleaves `'natural'` phrases with curated everyday items afterward.
 * 3. Deduplicates by normalized phrase text while keeping saved phrasebook items ahead of curated copies.
 */
export function buildPracticeDeck(
  language: LanguageCode,
  savedPhrases: SavedPhrase[],
): EchoPracticeItem[] {
  const forLanguage = savedPhrases.filter(
    (phrase) => phrase.language === language && phrase.text.trim().length > 0,
  );

  const newPhrases: SavedPhrase[] = [];
  const warmingUpPhrases: SavedPhrase[] = [];
  const naturalPhrases: SavedPhrase[] = [];

  for (const phrase of forLanguage) {
    if (!phrase.familiarity || phrase.familiarity === 'new') {
      newPhrases.push(phrase);
    } else if (phrase.familiarity === 'warming_up') {
      warmingUpPhrases.push(phrase);
    } else {
      naturalPhrases.push(phrase);
    }
  }

  // Freshly saved 'new' phrases surface first.
  newPhrases.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // 'warming_up' phrases practiced least recently bubble gently to the top.
  warmingUpPhrases.sort((a, b) => {
    const aTime = a.lastPracticedAt ?? '';
    const bTime = b.lastPracticedAt ?? '';
    if (aTime !== bTime) {
      return aTime.localeCompare(bTime);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  // 'natural' phrases practiced least recently come up for gentle reinforcement.
  naturalPhrases.sort((a, b) => {
    const aTime = a.lastPracticedAt ?? '';
    const bTime = b.lastPracticedAt ?? '';
    if (aTime !== bTime) {
      return aTime.localeCompare(bTime);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  const deck: EchoPracticeItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: EchoPracticeItem) => {
    const key = normalizePhraseKey(item.text);
    if (!key || seenKeys.has(key)) {
      return;
    }
    seenKeys.add(key);
    deck.push(item);
  };

  for (const phrase of newPhrases) {
    pushUnique(savedPhraseToEchoItem(phrase));
  }
  for (const phrase of warmingUpPhrases) {
    pushUnique(savedPhraseToEchoItem(phrase));
  }

  const naturalItems = naturalPhrases.map(savedPhraseToEchoItem);
  const curatedItems = CURATED_ECHO_ITEMS[language] ?? [];
  const maxTail = Math.max(naturalItems.length, curatedItems.length);

  for (let i = 0; i < maxTail; i += 1) {
    if (i < naturalItems.length) {
      pushUnique(naturalItems[i]);
    }
    if (i < curatedItems.length) {
      pushUnique(curatedItems[i]);
    }
  }

  return deck;
}

const OFFLINE_DEMO_BY_CURATED_ID: Record<
  string,
  {
    warmFeedback: string;
    rhythmTip: string;
    soundSpotlights: SoundSpotlight[];
  }
> = {
  curated_ja_1: {
    warmFeedback:
      'Lovely, sunny delivery! Your phrasing sounded warm and relaxed like chatting on a morning walk.',
    rhythmTip: 'Let いい (ii) hold a gentle double-beat so it sounds bright and unhurried.',
    soundSpotlights: [
      {
        targetWord: '今日',
        soundLabel: 'Smooth long vowel "きょう"',
        whatWasHeard:
          'Clear and easy to understand — the "oo" stretch at the end of きょう felt just a touch brief.',
        mouthFeelCue:
          'Keep your lips relaxed in a soft circle and let the "o" glide smoothly for two even beats ("kyoo") without tightening your jaw.',
      },
    ],
  },
  curated_ja_2: {
    warmFeedback:
      'Super enthusiastic and warm! You captured that cozy reaction right away.',
    rhythmTip: 'Keep the vowels in おいしい even and bright before landing warmly on よ.',
    soundSpotlights: [
      {
        targetWord: 'これ',
        soundLabel: 'Japanese light tap "r"',
        whatWasHeard:
          'Great energy! Your tongue pulled slightly back on the "r" in これ toward an English "r".',
        mouthFeelCue:
          'Let just the tip of your tongue give one feather-light tap against the ridge behind your top teeth — almost like a soft, quick "d" — as you say "ko-re".',
      },
    ],
  },
  curated_ja_3: {
    warmFeedback: 'Friendly, natural cadence — it really sounded like talking to a close friend!',
    rhythmTip: 'Give the tiny silent hop inside ちょっと and 待って a crisp little breath.',
    soundSpotlights: [
      {
        targetWord: 'ちょっと待って',
        soundLabel: 'Small "っ" pause bounce',
        whatWasHeard:
          'Nice smooth flow! The double-consonant beats in ちょっと and 待って rolled together just a hair quickly.',
        mouthFeelCue:
          'Touch the tip of your tongue to the ridge behind your upper teeth and hold for one tiny quiet beat before releasing "to" and "te".',
      },
    ],
  },
  curated_fr_1: {
    warmFeedback: 'Bright and breezy! Your melody floated nicely through the sentence.',
    rhythmTip: 'Let the syllables flow evenly and lift gently on the very last syllable of aujourd’hui.',
    soundSpotlights: [
      {
        targetWord: 'super',
        soundLabel: 'French "u" lip-round',
        whatWasHeard:
          'Warm, relaxed pacing! The "u" in super leaned slightly toward an English "oo".',
        mouthFeelCue:
          'Keep the front of your tongue high and forward as if saying "ee", while rounding your lips tightly forward like you’re whistling — feel that crisp French "u".',
      },
    ],
  },
  curated_fr_2: {
    warmFeedback: 'So expressive — you sounded genuinely excited to share a meal!',
    rhythmTip: 'Glide smoothly from Ça a l’air into vraiment without breaking your breath.',
    soundSpotlights: [
      {
        targetWord: 'vraiment',
        soundLabel: 'Open nasal vowel "en"',
        whatWasHeard:
          'Lovely warmth! At the end of vraiment, the tongue lifted slightly toward an English "n".',
        mouthFeelCue:
          'Leave your tongue resting low and relaxed at the bottom of your mouth, open your jaw slightly, and let the sound hum gently through your nose without touching the roof of your mouth.',
      },
    ],
  },
  curated_zh_tw_1: {
    warmFeedback: 'Cheerful and clear! Your sentence flowed smoothly with a cozy Taipei rhythm.',
    rhythmTip: 'Keep the two 散 beats light and bouncy right into 步.',
    soundSpotlights: [
      {
        targetWord: '真好',
        soundLabel: 'Taiwan 3rd-tone low dip',
        whatWasHeard:
          'Super clear! Your 好 (hǎo) stayed slightly mid-pitched instead of settling down low.',
        mouthFeelCue:
          'Keep your throat soft and let your voice drop into a cozy, low hum on 好 — in relaxed Taiwan speech it stays low and gentle without pushing up sharply.',
      },
    ],
  },
  curated_zh_tw_2: {
    warmFeedback: 'Polite and friendly! That sounded just like stepping up to a Taipei drink counter.',
    rhythmTip: 'Keep 不好意思 light and breezy so it feels like a warm smile.',
    soundSpotlights: [
      {
        targetWord: '請問',
        soundLabel: 'Crisp "q" + rising-to-falling pair',
        whatWasHeard:
          'Very natural! Your 請 (qǐng) sounded gentle, and you can let the breath stay light and forward.',
        mouthFeelCue:
          'Rest the flat front of your tongue near the ridge behind your lower teeth with a soft smile, release a tiny puff of air on "q", then dip low before a crisp drop on 問.',
      },
    ],
  },
  curated_zh_hen_1: {
    warmFeedback: 'Warm and neighborly! That really carried the friendly Luoyang greeting vibe.',
    rhythmTip: 'Let 弄啥嘞 roll together as one breezy cluster with a light, playful finish on 嘞.',
    soundSpotlights: [
      {
        targetWord: '弄啥嘞',
        soundLabel: 'Warm Henan rising "啥"',
        whatWasHeard:
          'Super friendly! Your 啥 (shá) came out a bit flat, and a gentle upward scoop gives it that unmistakable Henan warmth.',
        mouthFeelCue:
          'Curl your tongue tip loosely back behind your upper ridge for a soft "sh", then let your voice lift playfully on 啥 before relaxing completely on 嘞.',
      },
    ],
  },
  curated_zh_hen_2: {
    warmFeedback: 'Hearty and expressive — you made that bowl of soup sound delicious!',
    rhythmTip: 'Lean warmly into 真得劲 as one smooth, grounded burst of satisfaction.',
    soundSpotlights: [
      {
        targetWord: '真得劲',
        soundLabel: 'Grounded Henan cadence',
        whatWasHeard:
          'Clear and lively! Letting 真 glide warmly into 得劲 gives it an even more natural Luoyang feel.',
        mouthFeelCue:
          'Keep your jaw relaxed and tongue softly curled back on 真, glide smoothly through a light 得, and let 劲 drop firmly with a warm smile.',
      },
    ],
  },
  curated_zh_lm_1: {
    warmFeedback:
      'Haha, pure back-alley BBQ swagger! That sounded like pulling up a stool right next to Fei.',
    rhythmTip: 'Keep 哥们儿 and 整点儿 breezy and connected so the sentence glides with effortless street rhythm.',
    soundSpotlights: [
      {
        targetWord: '哥们儿 / 整点儿',
        soundLabel: 'Northern 儿化音 (erhua curl)',
        whatWasHeard:
          'Super clear and lively! The 儿 ending on 哥们儿 and 整点儿 paused slightly like its own syllable.',
        mouthFeelCue:
          'Roll the tip of your tongue lazily back toward the roof of your mouth right as "men" or "diǎn" finishes — one smooth r-colored glide instead of a separate "ér" beat.',
      },
    ],
  },
  curated_zh_lm_2: {
    warmFeedback:
      'Bold and cheeky! You really nailed that playful street-banter attitude.',
    rhythmTip: 'Land firmly on the falling 4th tones in 这套 and 蒜 to give the comeback its crisp punch.',
    soundSpotlights: [
      {
        targetWord: '少来这套',
        soundLabel: 'Punchy 4th-tone swagger',
        whatWasHeard:
          'Great energy! Your 这套 (zhè tào) stayed slightly level instead of dropping sharply for emphasis.',
        mouthFeelCue:
          'Let your pitch drop cleanly from high to low on 这 and 套 with a relaxed jaw — quick and confident, like tapping the table for playful emphasis.',
      },
    ],
  },
};

const OFFLINE_DEMO_FALLBACK_BY_LANGUAGE: Record<
  LanguageCode,
  (item: EchoPracticeItem) => {
    warmFeedback: string;
    rhythmTip: string;
    soundSpotlights: SoundSpotlight[];
  }
> = {
  ja: (item) => ({
    warmFeedback:
      'Warm, relaxed try! Letting the phrase flow in one easy breath makes it sound super natural.',
    rhythmTip: 'Give each syllable an even, unhurried beat without stressing one syllable too hard.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Relaxed Japanese vowel clarity',
        whatWasHeard:
          'Preview tip (offline mode): keeping Japanese vowels crisp and pure without sliding gives an instant native feel.',
        mouthFeelCue:
          'Keep your lips and jaw light and steady on each vowel — especially soft, barely-rounded "u" — and let any "r" be a quick, feather-light tip-of-tongue tap.',
      },
    ],
  }),
  fr: (item) => ({
    warmFeedback:
      'Warm, expressive flow! You kept the phrase feeling conversational and relaxed.',
    rhythmTip: 'Link words smoothly on one steady breath and rest softly on the final syllable.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => /[\p{L}]/u.test(s.text))?.text ?? item.text,
        soundLabel: 'Soft French mouth posture',
        whatWasHeard:
          'Preview tip (offline mode): rounding your lips forward gently while keeping the tongue relaxed helps French vowels ring clearly.',
        mouthFeelCue:
          'Shape your lips slightly forward with a loose jaw, let nasal vowels hum softly without closing your tongue onto "n", and keep any "r" light and breathy at the back of your mouth.',
      },
    ],
  }),
  'zh-TW': (item) => ({
    warmFeedback:
      'Clear and warm! Your phrasing had a friendly, everyday Taipei rhythm.',
    rhythmTip: 'Let tones glide gently into each other instead of pausing sharply between characters.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Soft Taiwan tone flow',
        whatWasHeard:
          'Preview tip (offline mode): everyday Taiwanese Mandarin sounds cozy when 3rd tones dip low and retroflexes stay gentle.',
        mouthFeelCue:
          'Relax your throat so 3rd tones settle into a soft low hum, keep "zh/ch/sh" slightly lighter on the tongue tip, and smile softly on ending particles like 喔 or 吧.',
      },
    ],
  }),
  'zh-HEN': (item) => ({
    warmFeedback:
      'Down-to-earth and lively! That carried a super welcoming Luoyang warmth.',
    rhythmTip: 'Keep the cadence grounded and breezy, letting small linking syllables stay super light.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Warm Henan tone glide',
        whatWasHeard:
          'Preview tip (offline mode): relaxed tone glides give Henan speech its cozy, neighborly feel.',
        mouthFeelCue:
          'Keep your jaw loose, curl your tongue tip comfortably back on "zh/sh", and let key words glide smoothly instead of clipping them too high or stiff.',
      },
    ],
  }),
  'zh-LM': (item) => ({
    warmFeedback:
      'Bold and full of swagger! That sounded right at home at a midnight back-alley skewer stall.',
    rhythmTip: 'Let punchy 4th tones drop crisply while keeping trailing particles like 呗 or 啊 loose and breezy.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => s.text.trim().length > 0)?.text ?? item.text,
        soundLabel: 'Northern 儿化音 & punchy 4th tones',
        whatWasHeard:
          'Preview tip (offline mode): blending northern erhua smoothly into the vowel and snapping 4th tones gives street Mandarin its unmistakable attitude.',
        mouthFeelCue:
          'Keep your jaw relaxed and grin slightly — curl your tongue tip smoothly back on any 儿 ending (never a separate "ér" beat) and let falling 4th tones drop briskly and cleanly.',
      },
    ],
  }),
};

/**
 * Generates a warm, language-tailored Mouth-Feel Coaching preview when the learner
 * explores Echo & Shadow or Gentle Recall offline without a Gemini API key.
 */
export function getOfflineEchoDemoCoach(item: EchoPracticeItem): EchoCoachResponse {
  const specific = OFFLINE_DEMO_BY_CURATED_ID[item.id];
  const fallback = OFFLINE_DEMO_FALLBACK_BY_LANGUAGE[item.language](item);
  const chosen = specific ?? fallback;

  return {
    heardText: item.text,
    heardSegments:
      item.segments && item.segments.length > 0 ? item.segments : [{ text: item.text }],
    warmFeedback: chosen.warmFeedback,
    rhythmTip: chosen.rhythmTip,
    soundSpotlights: chosen.soundSpotlights,
  };
}

export interface ClarificationHint {
  id: string;
  label: string;
  text: string;
  segments: TextSegment[];
  meaning: string;
  kind: 'meaning' | 'repeat' | 'slower';
}

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;
const HIRAGANA_ONLY_REGEX = /^[\u3040-\u309fー]+$/;
const EDGE_PUNCTUATION_REGEX =
  /^[\s.,!?;:()「」『』«»“”"'、。！？…—–-]+|[\s.,!?;:()「」『』«»“”"'、。！？…—–-]+$/g;
const PURE_PUNCTUATION_REGEX = /^[\s.,!?;:()「」『』«»“”"'、。！？…—–-]+$/;

const LOW_PRIORITY_CLARIFICATION_TOKENS = new Set([
  // Japanese single-char particles
  'は',
  'が',
  'を',
  'に',
  'の',
  'で',
  'と',
  'も',
  'へ',
  'か',
  'ね',
  'よ',
  'な',
  // Common short French function words
  'a',
  'à',
  'au',
  'ce',
  'de',
  'du',
  'en',
  'et',
  'il',
  'je',
  'la',
  'le',
  'ma',
  'me',
  'on',
  'ou',
  'sa',
  'se',
  'si',
  'ta',
  'te',
  'tu',
  'un',
  'y',
  // Bare Chinese grammatical/filler single chars (keep rich dialect words like 中, 俺, 啥)
  '的',
  '了',
  '嗎',
  '吗',
  '呢',
  '喔',
  '哦',
  '啊',
  '啦',
  '吧',
  '也',
  '是',
  '在',
  '我',
  '你',
  '他',
  '她',
  '哇',
  '嗨',
]);

function trimEdgePunctuation(raw: string): string {
  return raw.replace(EDGE_PUNCTUATION_REGEX, '').trim();
}

const KANA_ONLY_REGEX = /^[\u3040-\u309f\u30a0-\u30ffー]+$/;
const LATIN_LETTER_REGEX = /[A-Za-z]/;

function katakanaToHiragana(text: string): string {
  return text.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

function derivePhraseReading(
  cleanedText: string,
  segments: TextSegment[] | undefined,
): string | undefined {
  if (!segments || segments.length === 0 || !CJK_IDEOGRAPH_REGEX.test(cleanedText)) {
    return undefined;
  }

  const contentSegs = segments
    .map((seg) => ({
      text: trimEdgePunctuation(seg.text),
      reading: seg.reading?.trim(),
    }))
    .filter((seg) => seg.text.length > 0 && !PURE_PUNCTUATION_REGEX.test(seg.text));

  if (contentSegs.length === 0) {
    return undefined;
  }

  if (contentSegs.length === 1 && contentSegs[0].reading) {
    return contentSegs[0].reading;
  }

  const anyReading = contentSegs.some((seg) => Boolean(seg.reading));
  if (!anyReading) {
    return undefined;
  }

  const isJapaneseReading = contentSegs.every(
    (seg) =>
      (seg.reading && HIRAGANA_ONLY_REGEX.test(seg.reading)) ||
      (!seg.reading && KANA_ONLY_REGEX.test(seg.text)),
  );
  if (isJapaneseReading) {
    const joined = contentSegs
      .map((seg) => seg.reading ?? katakanaToHiragana(seg.text))
      .join('');
    return HIRAGANA_ONLY_REGEX.test(joined) ? joined : undefined;
  }

  const hasPinyinReading = contentSegs.some(
    (seg) => Boolean(seg.reading && LATIN_LETTER_REGEX.test(seg.reading)),
  );
  const allCjkHavePinyin =
    hasPinyinReading &&
    contentSegs.every((seg) => !CJK_IDEOGRAPH_REGEX.test(seg.text) || Boolean(seg.reading));
  if (allCjkHavePinyin) {
    const joined = contentSegs
      .map((seg) => seg.reading ?? seg.text)
      .filter((part) => part.length > 0)
      .join(' ')
      .trim();
    return joined.length > 0 ? joined : undefined;
  }

  return undefined;
}

function cleanSegmentForClarification(seg: TextSegment): TextSegment | null {
  const cleaned = trimEdgePunctuation(seg.text);
  if (!cleaned || PURE_PUNCTUATION_REGEX.test(cleaned)) {
    return null;
  }
  const reading = seg.reading?.trim();
  const shouldKeepReading = Boolean(
    reading && CJK_IDEOGRAPH_REGEX.test(cleaned) && reading !== cleaned,
  );
  return shouldKeepReading ? { text: cleaned, reading } : { text: cleaned };
}

/**
 * Picks up to 5 clean, tappable words/phrases (preserving ruby readings) from
 * the penpal's latest message so the learner can ask what any of them means.
 */
export function extractClarificationWords(lastPenpalMessage?: TurnMessage): TextSegment[] {
  if (!lastPenpalMessage) {
    return [];
  }

  const results: TextSegment[] = [];
  const seen = new Set<string>();

  const pushUnique = (seg: TextSegment | null) => {
    if (!seg || results.length >= 5) return;
    const key = normalizePhraseKey(seg.text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push(seg);
  };

  // 1. Prioritize memorable keyPhrases first.
  if (Array.isArray(lastPenpalMessage.keyPhrases)) {
    for (const kp of lastPenpalMessage.keyPhrases) {
      const cleaned = trimEdgePunctuation(kp.text ?? '');
      if (!cleaned || PURE_PUNCTUATION_REGEX.test(cleaned)) continue;
      const reading = derivePhraseReading(cleaned, kp.segments);
      pushUnique(reading ? { text: cleaned, reading } : { text: cleaned });
      if (results.length >= 5) return results;
    }
  }

  // 2. Then add rich content segments from the penpal's message.
  const fallbackSegments: TextSegment[] = [];
  if (Array.isArray(lastPenpalMessage.segments)) {
    for (const seg of lastPenpalMessage.segments) {
      const cleanedSeg = cleanSegmentForClarification(seg);
      if (!cleanedSeg) continue;
      const lowerKey = normalizePhraseKey(cleanedSeg.text);
      const isLowPriority =
        LOW_PRIORITY_CLARIFICATION_TOKENS.has(lowerKey) ||
        (!CJK_IDEOGRAPH_REGEX.test(cleanedSeg.text) && cleanedSeg.text.length <= 1);
      if (isLowPriority) {
        fallbackSegments.push(cleanedSeg);
        continue;
      }
      pushUnique(cleanedSeg);
      if (results.length >= 5) return results;
    }
  }

  // 3. If the message was very short, backfill with any remaining spoken segments.
  for (const seg of fallbackSegments) {
    pushUnique(seg);
    if (results.length >= 5) break;
  }

  return results;
}

const DEFAULT_CLARIFICATION_WORD: Record<LanguageCode, TextSegment> = {
  ja: { text: 'それ' },
  fr: { text: 'ce mot' },
  'zh-TW': { text: '這個詞', reading: 'zhège cí' },
  'zh-HEN': { text: '这个词', reading: 'zhège cí' },
  'zh-LM': { text: '这词儿', reading: 'zhè cír' },
};

function sanitizeWordForLanguage(
  word: TextSegment,
  language: LanguageCode,
): TextSegment {
  const cleaned = trimEdgePunctuation(word.text) || word.text.trim();
  if (language === 'fr') {
    return { text: cleaned };
  }
  const reading = word.reading?.trim();
  const keepReading = Boolean(
    reading &&
      CJK_IDEOGRAPH_REGEX.test(cleaned) &&
      reading !== cleaned &&
      (language !== 'ja' || HIRAGANA_ONLY_REGEX.test(reading)),
  );
  return keepReading ? { text: cleaned, reading } : { text: cleaned };
}

function resolveTargetWord(
  language: LanguageCode,
  lastPenpalMessage?: TurnMessage,
  selectedWord?: TextSegment | string,
): { word: TextSegment; isFallback: boolean } {
  const extracted = extractClarificationWords(lastPenpalMessage);

  if (selectedWord !== undefined) {
    if (typeof selectedWord === 'string') {
      const cleaned = trimEdgePunctuation(selectedWord);
      if (cleaned) {
        const key = normalizePhraseKey(cleaned);
        const matched =
          extracted.find((item) => normalizePhraseKey(item.text) === key) ??
          lastPenpalMessage?.segments
            ?.map(cleanSegmentForClarification)
            .find((item) => item !== null && normalizePhraseKey(item.text) === key);
        if (matched) {
          return { word: sanitizeWordForLanguage(matched, language), isFallback: false };
        }
        return { word: sanitizeWordForLanguage({ text: cleaned }, language), isFallback: false };
      }
    } else {
      const cleaned = trimEdgePunctuation(selectedWord.text);
      if (cleaned) {
        return {
          word: sanitizeWordForLanguage(
            { text: cleaned, reading: selectedWord.reading },
            language,
          ),
          isFallback: false,
        };
      }
    }
  }

  if (extracted.length > 0) {
    return { word: sanitizeWordForLanguage(extracted[0], language), isFallback: false };
  }

  return { word: DEFAULT_CLARIFICATION_WORD[language], isFallback: true };
}

/**
 * Builds 3 natural target-language clarification hints ("What does X mean?",
 * "Can you repeat that?", "Could you speak more slowly?") dynamically slotting
 * a word from the penpal's latest reply so learners stay in the target language.
 */
export function buildClarificationHints(
  language: LanguageCode,
  lastPenpalMessage?: TurnMessage,
  selectedWord?: TextSegment | string,
): ClarificationHint[] {
  const { word, isFallback } = resolveTargetWord(language, lastPenpalMessage, selectedWord);
  const meaningEnglish = isFallback
    ? 'What does that word mean?'
    : `What does “${word.text}” mean?`;

  if (language === 'ja') {
    const meaningText = `「${word.text}」ってどういう意味？`;
    return [
      {
        id: 'clarify_ja_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          { text: '「' },
          word,
          { text: '」' },
          { text: 'って' },
          { text: 'どういう' },
          { text: '意味', reading: 'いみ' },
          { text: '？' },
        ],
        meaning: meaningEnglish,
      },
      {
        id: 'clarify_ja_repeat',
        kind: 'repeat',
        label: 'Hear it again',
        text: 'もう一回言ってもらえる？',
        segments: [
          { text: 'もう' },
          { text: '一回', reading: 'いっかい' },
          { text: '言', reading: 'い' },
          { text: 'ってもらえる？' },
        ],
        meaning: 'Could you say that one more time?',
      },
      {
        id: 'clarify_ja_slower',
        kind: 'slower',
        label: 'Ask to slow down',
        text: 'もう少しゆっくり話してくれる？',
        segments: [
          { text: 'もう' },
          { text: '少', reading: 'すこ' },
          { text: 'し' },
          { text: 'ゆっくり' },
          { text: '話', reading: 'はな' },
          { text: 'してくれる？' },
        ],
        meaning: 'Could you speak a little more slowly?',
      },
    ];
  }

  if (language === 'fr') {
    const meaningText = `Ça veut dire quoi, « ${word.text} » ?`;
    const repeatText = 'Tu peux répéter, s’il te plaît ?';
    const slowerText = 'Tu peux parler un peu plus lentement ?';
    return [
      {
        id: 'clarify_fr_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: frSegments(meaningText),
        meaning: meaningEnglish,
      },
      {
        id: 'clarify_fr_repeat',
        kind: 'repeat',
        label: 'Hear it again',
        text: repeatText,
        segments: frSegments(repeatText),
        meaning: 'Could you repeat that, please?',
      },
      {
        id: 'clarify_fr_slower',
        kind: 'slower',
        label: 'Ask to slow down',
        text: slowerText,
        segments: frSegments(slowerText),
        meaning: 'Could you speak a little more slowly?',
      },
    ];
  }

  if (language === 'zh-TW') {
    const meaningText = `「${word.text}」是什麼意思？`;
    return [
      {
        id: 'clarify_zh_tw_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          { text: '「' },
          word,
          { text: '」' },
          { text: '是', reading: 'shì' },
          { text: '什麼', reading: 'shénme' },
          { text: '意思', reading: 'yìsi' },
          { text: '？' },
        ],
        meaning: meaningEnglish,
      },
      {
        id: 'clarify_zh_tw_repeat',
        kind: 'repeat',
        label: 'Hear it again',
        text: '可以再說一次嗎？',
        segments: [
          { text: '可以', reading: 'kěyǐ' },
          { text: '再說', reading: 'zài shuō' },
          { text: '一次', reading: 'yí cì' },
          { text: '嗎', reading: 'ma' },
          { text: '？' },
        ],
        meaning: 'Could you say that one more time?',
      },
      {
        id: 'clarify_zh_tw_slower',
        kind: 'slower',
        label: 'Ask to slow down',
        text: '可以說慢一點嗎？',
        segments: [
          { text: '可以', reading: 'kěyǐ' },
          { text: '說', reading: 'shuō' },
          { text: '慢', reading: 'màn' },
          { text: '一點', reading: 'yìdiǎn' },
          { text: '嗎', reading: 'ma' },
          { text: '？' },
        ],
        meaning: 'Could you speak a little more slowly?',
      },
    ];
  }

  if (language === 'zh-HEN') {
    const meaningText = `「${word.text}」是啥意思嘞？`;
    return [
      {
        id: 'clarify_zh_hen_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          { text: '「' },
          word,
          { text: '」' },
          { text: '是', reading: 'shì' },
          { text: '啥', reading: 'shá' },
          { text: '意思', reading: 'yìsi' },
          { text: '嘞', reading: 'lei' },
          { text: '？' },
        ],
        meaning: meaningEnglish,
      },
      {
        id: 'clarify_zh_hen_repeat',
        kind: 'repeat',
        label: 'Hear it again',
        text: '能再说一遍不？',
        segments: [
          { text: '能', reading: 'néng' },
          { text: '再说', reading: 'zài shuō' },
          { text: '一遍', reading: 'yí biàn' },
          { text: '不', reading: 'bu' },
          { text: '？' },
        ],
        meaning: 'Could you say that one more time?',
      },
      {
        id: 'clarify_zh_hen_slower',
        kind: 'slower',
        label: 'Ask to slow down',
        text: '慢点儿说中不中？',
        segments: [
          { text: '慢点儿', reading: 'màndiǎnr' },
          { text: '说', reading: 'shuō' },
          { text: '中不中', reading: 'zhōng bu zhōng' },
          { text: '？' },
        ],
        meaning: 'Could you speak a little more slowly?',
      },
    ];
  }

  const meaningText = `「${word.text}」啥玩意儿意思？`;
  return [
    {
      id: 'clarify_zh_lm_meaning',
      kind: 'meaning',
      label: 'Ask what it means',
      text: meaningText,
      segments: [
        { text: '「' },
        word,
        { text: '」' },
        { text: '啥玩意儿', reading: 'shá wányìr' },
        { text: '意思', reading: 'yìsi' },
        { text: '？' },
      ],
      meaning: meaningEnglish,
    },
    {
      id: 'clarify_zh_lm_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: '再整一遍呗？',
      segments: [
        { text: '再整', reading: 'zài zhěng' },
        { text: '一遍', reading: 'yí biàn' },
        { text: '呗', reading: 'bei' },
        { text: '？' },
      ],
      meaning: 'Could you run that by me one more time?',
    },
    {
      id: 'clarify_zh_lm_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: '慢点儿唠中不？',
      segments: [
        { text: '慢点儿', reading: 'màndiǎnr' },
        { text: '唠', reading: 'lào' },
        { text: '中不', reading: 'zhōng bu' },
        { text: '？' },
      ],
      meaning: 'Could you slow down a bit while we chat?',
    },
  ];
}
