import type { CameraTranslationResult, LanguageCode } from '@/types/penpal';

export interface CameraSampleSignPalette {
  background: string;
  surface: string;
  border: string;
  ink: string;
  mutedInk: string;
  accent: string;
}

export interface CameraSampleSign {
  id: string;
  language: LanguageCode;
  title: string;
  subtitle: string;
  location: string;
  headerTag: string;
  palette: CameraSampleSignPalette;
  aspectRatio: number;
  result: CameraTranslationResult;
}

function buildResultWithFlatWords(
  base: Omit<CameraTranslationResult, 'words'>,
): CameraTranslationResult {
  const seen = new Set<string>();
  const flatWords = [];
  for (const block of base.blocks) {
    for (const word of block.words) {
      const key = word.text.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        flatWords.push(word);
      }
    }
  }
  return {
    ...base,
    words: flatWords,
  };
}

export const CAMERA_SAMPLE_SIGNS: Record<LanguageCode, CameraSampleSign[]> = {
  ja: [
    {
      id: 'ja_kyoto_cafe_chalkboard',
      language: 'ja',
      title: 'Kyoto Café Chalkboard',
      subtitle: '本日のコーヒー · 抹茶ラテ · クロワッサン',
      location: 'Kamo River, Kyoto',
      headerTag: 'KYOTO CAFÉ',
      palette: {
        background: '#262B28',
        surface: '#303733',
        border: '#B89B72',
        ink: '#F7F3EA',
        mutedInk: '#C8C1B4',
        accent: '#E07A55',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'ja',
        sceneSummary: 'Kyoto café chalkboard menu',
        fullTranslation:
          "Today's coffee\nMatcha latte\nFreshly baked croissant\nDine-in · Takeout",
        blocks: [
          {
            id: 'ja_cafe_b1',
            originalText: '本日のコーヒー',
            segments: [
              { text: '本日', reading: 'ほんじつ' },
              { text: 'の' },
              { text: 'コーヒー' },
            ],
            translation: "Today's coffee",
            box: { ymin: 170, xmin: 95, ymax: 295, xmax: 905 },
            words: [
              {
                id: 'ja_cafe_w1',
                text: '本日',
                reading: 'ほんじつ',
                meaning: 'today (polite café & shop wording)',
                note: 'You will spot 本日 on café boards everywhere — it is the warm, polite cousin of 今日 (きょう).',
                box: { ymin: 180, xmin: 110, ymax: 285, xmax: 375 },
              },
              {
                id: 'ja_cafe_w2',
                text: 'コーヒー',
                meaning: 'coffee',
                note: 'Cozy Kyoto coffee stands love hand-dripped beans for their daily pour.',
                box: { ymin: 180, xmin: 445, ymax: 285, xmax: 890 },
              },
            ],
          },
          {
            id: 'ja_cafe_b2',
            originalText: '抹茶ラテ',
            segments: [{ text: '抹茶', reading: 'まっちゃ' }, { text: 'ラテ' }],
            translation: 'Matcha latte',
            box: { ymin: 355, xmin: 95, ymax: 480, xmax: 905 },
            words: [
              {
                id: 'ja_cafe_w3',
                text: '抹茶',
                reading: 'まっちゃ',
                meaning: 'matcha green tea',
                note: 'Kyoto cafés often whisk rich Uji matcha right to order.',
                box: { ymin: 365, xmin: 170, ymax: 470, xmax: 500 },
              },
              {
                id: 'ja_cafe_w4',
                text: 'ラテ',
                meaning: 'latte',
                note: 'Easy to enjoy hot (ホット) or iced (アイス) depending on the season.',
                box: { ymin: 365, xmin: 520, ymax: 470, xmax: 830 },
              },
            ],
          },
          {
            id: 'ja_cafe_b3',
            originalText: '焼きたてクロワッサン',
            segments: [
              { text: '焼', reading: 'や' },
              { text: 'きたて' },
              { text: 'クロワッサン' },
            ],
            translation: 'Freshly baked croissant',
            box: { ymin: 540, xmin: 95, ymax: 665, xmax: 905 },
            words: [
              {
                id: 'ja_cafe_w5',
                text: '焼きたて',
                reading: 'やきたて',
                meaning: 'freshly baked (still warm)',
                note: 'Spotting 焼きたて outside a bakery means bread just came out of the oven!',
                box: { ymin: 550, xmin: 105, ymax: 655, xmax: 430 },
              },
              {
                id: 'ja_cafe_w6',
                text: 'クロワッサン',
                meaning: 'croissant',
                note: 'Kyoto actually has one of the highest bakery densities in all of Japan.',
                box: { ymin: 550, xmin: 445, ymax: 655, xmax: 895 },
              },
            ],
          },
          {
            id: 'ja_cafe_b4',
            originalText: '店内・お持ち帰り',
            segments: [
              { text: '店内', reading: 'てんない' },
              { text: '・' },
              { text: 'お' },
              { text: '持', reading: 'も' },
              { text: 'ち' },
              { text: '帰', reading: 'かえ' },
              { text: 'り' },
            ],
            translation: 'Dine-in · Takeout',
            box: { ymin: 725, xmin: 95, ymax: 850, xmax: 905 },
            words: [
              {
                id: 'ja_cafe_w7',
                text: '店内',
                reading: 'てんない',
                meaning: 'dine-in / inside the café',
                note: 'Just say 店内 (てんない) if you want to sit by the window with your drink.',
                box: { ymin: 735, xmin: 120, ymax: 840, xmax: 385 },
              },
              {
                id: 'ja_cafe_w8',
                text: 'お持ち帰り',
                reading: 'おもちかえり',
                meaning: 'takeout / to go',
                note: 'Super useful everyday phrase for taking pastries or coffee along on a river walk.',
                box: { ymin: 735, xmin: 435, ymax: 840, xmax: 880 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'ja_kyoto_ramen_board',
      language: 'ja',
      title: 'Neighborhood Ramen Sign',
      subtitle: '京都らーめん · 替玉できます · 営業中',
      location: 'Pontocho Alley, Kyoto',
      headerTag: 'RAMEN COUNTER',
      palette: {
        background: '#F4E9D6',
        surface: '#EAD8BC',
        border: '#A47B52',
        ink: '#241E1A',
        mutedInk: '#6B5C4E',
        accent: '#C85A32',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'ja',
        sceneSummary: 'Wooden ramen shop board in a Kyoto side street',
        fullTranslation:
          'Kyoto ramen\nSeasoned egg · Braised pork\nExtra noodles available\nNow open',
        blocks: [
          {
            id: 'ja_ramen_b1',
            originalText: '京都らーめん',
            segments: [{ text: '京都', reading: 'きょうと' }, { text: 'らーめん' }],
            translation: 'Kyoto ramen',
            box: { ymin: 170, xmin: 100, ymax: 295, xmax: 900 },
            words: [
              {
                id: 'ja_ramen_w1',
                text: '京都',
                reading: 'きょうと',
                meaning: 'Kyoto',
                note: 'Kyoto-style ramen is famous for rich savory broth topped with heaps of crisp green onions.',
                box: { ymin: 180, xmin: 140, ymax: 285, xmax: 430 },
              },
              {
                id: 'ja_ramen_w2',
                text: 'らーめん',
                meaning: 'ramen noodles',
                note: 'Written in soft hiragana on traditional wooden signs to feel warm and welcoming.',
                box: { ymin: 180, xmin: 455, ymax: 285, xmax: 860 },
              },
            ],
          },
          {
            id: 'ja_ramen_b2',
            originalText: '味玉・チャーシュー',
            segments: [
              { text: '味玉', reading: 'あじたま' },
              { text: '・' },
              { text: 'チャーシュー' },
            ],
            translation: 'Seasoned egg · Braised pork',
            box: { ymin: 355, xmin: 100, ymax: 480, xmax: 900 },
            words: [
              {
                id: 'ja_ramen_w3',
                text: '味玉',
                reading: 'あじたま',
                meaning: 'marinated soft-boiled egg',
                note: 'Short for 味付け玉子 — a jammy, savory ramen favorite!',
                box: { ymin: 365, xmin: 120, ymax: 470, xmax: 375 },
              },
              {
                id: 'ja_ramen_w4',
                text: 'チャーシュー',
                meaning: 'tender braised pork slices',
                note: 'Melts right into the hot broth.',
                box: { ymin: 365, xmin: 425, ymax: 470, xmax: 880 },
              },
            ],
          },
          {
            id: 'ja_ramen_b3',
            originalText: '替玉できます',
            segments: [{ text: '替玉', reading: 'かえだま' }, { text: 'できます' }],
            translation: 'Extra noodles available',
            box: { ymin: 540, xmin: 100, ymax: 665, xmax: 900 },
            words: [
              {
                id: 'ja_ramen_w5',
                text: '替玉',
                reading: 'かえだま',
                meaning: 'second helping of noodles',
                note: 'Save some broth and ask for 替玉 when you want another fresh scoop of noodles.',
                box: { ymin: 550, xmin: 150, ymax: 655, xmax: 465 },
              },
              {
                id: 'ja_ramen_w6',
                text: 'できます',
                meaning: 'can do / available',
                note: 'Friendly shop shorthand meaning "yes, we offer this!"',
                box: { ymin: 550, xmin: 485, ymax: 655, xmax: 850 },
              },
            ],
          },
          {
            id: 'ja_ramen_b4',
            originalText: '営業中',
            segments: [{ text: '営業中', reading: 'えいぎょうちゅう' }],
            translation: 'Now open',
            box: { ymin: 725, xmin: 220, ymax: 850, xmax: 780 },
            words: [
              {
                id: 'ja_ramen_w7',
                text: '営業中',
                reading: 'えいぎょうちゅう',
                meaning: 'open for business',
                note: 'When this wooden plaque hangs outside, slide the door open and head right in!',
                box: { ymin: 735, xmin: 245, ymax: 840, xmax: 755 },
              },
            ],
          },
        ],
      }),
    },
  ],

  fr: [
    {
      id: 'fr_lyon_boulangerie',
      language: 'fr',
      title: 'Lyon Boulangerie Sign',
      subtitle: 'Pain au levain · Croissants au beurre',
      location: 'Croix-Rousse, Lyon',
      headerTag: 'BOULANGERIE',
      palette: {
        background: '#FAF5EB',
        surface: '#F1E8D8',
        border: '#2E6185',
        ink: '#1E3142',
        mutedInk: '#5E6D7A',
        accent: '#2E6185',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'fr',
        sceneSummary: 'Lyon boulangerie storefront board',
        fullTranslation:
          'Artisan Bakery\nSourdough bread\nButter croissants\nOpen every morning',
        blocks: [
          {
            id: 'fr_boul_b1',
            originalText: 'Boulangerie Artisanale',
            segments: [
              { text: 'Boulangerie' },
              { text: ' ' },
              { text: 'Artisanale' },
            ],
            translation: 'Artisan Bakery',
            box: { ymin: 170, xmin: 85, ymax: 295, xmax: 915 },
            words: [
              {
                id: 'fr_boul_w1',
                text: 'Boulangerie',
                meaning: 'bakery',
                note: 'In France, only shops that knead and bake their bread right on site can call themselves a boulangerie.',
                box: { ymin: 180, xmin: 95, ymax: 285, xmax: 515 },
              },
              {
                id: 'fr_boul_w2',
                text: 'Artisanale',
                meaning: 'artisan / handcrafted',
                note: 'A warm promise that everything is baked in small batches by hand.',
                box: { ymin: 180, xmin: 535, ymax: 285, xmax: 905 },
              },
            ],
          },
          {
            id: 'fr_boul_b2',
            originalText: 'Pain au levain',
            segments: [
              { text: 'Pain' },
              { text: ' ' },
              { text: 'au' },
              { text: ' ' },
              { text: 'levain' },
            ],
            translation: 'Sourdough bread',
            box: { ymin: 355, xmin: 120, ymax: 480, xmax: 880 },
            words: [
              {
                id: 'fr_boul_w3',
                text: 'Pain',
                meaning: 'bread',
                note: 'The cozy centerpiece of everyday meals in Lyon — crispy crust outside, soft inside.',
                box: { ymin: 365, xmin: 140, ymax: 470, xmax: 375 },
              },
              {
                id: 'fr_boul_w4',
                text: 'au levain',
                meaning: 'sourdough / naturally leavened',
                note: 'Slow-fermented with a wild starter so it keeps its rich flavor for days.',
                box: { ymin: 365, xmin: 400, ymax: 470, xmax: 860 },
              },
            ],
          },
          {
            id: 'fr_boul_b3',
            originalText: 'Croissants au beurre',
            segments: [
              { text: 'Croissants' },
              { text: ' ' },
              { text: 'au' },
              { text: ' ' },
              { text: 'beurre' },
            ],
            translation: 'Butter croissants',
            box: { ymin: 540, xmin: 95, ymax: 665, xmax: 905 },
            words: [
              {
                id: 'fr_boul_w5',
                text: 'Croissants',
                meaning: 'croissants',
                note: 'Best picked up still warm in the morning — ask for "un croissant, s’il vous plaît !"',
                box: { ymin: 550, xmin: 105, ymax: 655, xmax: 505 },
              },
              {
                id: 'fr_boul_w6',
                text: 'au beurre',
                meaning: 'made with real butter',
                note: 'Look for "au beurre" on bakery tags for that golden, flaky aroma.',
                box: { ymin: 550, xmin: 525, ymax: 655, xmax: 895 },
              },
            ],
          },
          {
            id: 'fr_boul_b4',
            originalText: 'Ouvert tous les matins',
            segments: [
              { text: 'Ouvert' },
              { text: ' ' },
              { text: 'tous' },
              { text: ' ' },
              { text: 'les' },
              { text: ' ' },
              { text: 'matins' },
            ],
            translation: 'Open every morning',
            box: { ymin: 725, xmin: 90, ymax: 850, xmax: 910 },
            words: [
              {
                id: 'fr_boul_w7',
                text: 'Ouvert',
                meaning: 'open',
                note: 'The cheerful door sign you hope to see on a sunny morning stroll.',
                box: { ymin: 735, xmin: 100, ymax: 840, xmax: 365 },
              },
              {
                id: 'fr_boul_w8',
                text: 'tous les matins',
                meaning: 'every morning',
                note: 'A relaxed everyday expression — literally "all the mornings".',
                box: { ymin: 735, xmin: 385, ymax: 840, xmax: 900 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'fr_lyon_cafe_slate',
      language: 'fr',
      title: 'Corner Café Slate',
      subtitle: 'Tartine beurre confiture · Chocolat chaud',
      location: 'Vieux Lyon',
      headerTag: 'BISTRO SLATE',
      palette: {
        background: '#1E2A36',
        surface: '#263544',
        border: '#C4A46C',
        ink: '#F8F4EC',
        mutedInk: '#B8C4CF',
        accent: '#6BA3C9',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'fr',
        sceneSummary: 'Cozy neighborhood café sidewalk chalkboard in Lyon',
        fullTranslation:
          'Morning Café\nToast with butter and jam\nHouse-made hot chocolate\nSunny terrace',
        blocks: [
          {
            id: 'fr_cafe_b1',
            originalText: 'Café du Matin',
            segments: [
              { text: 'Café' },
              { text: ' ' },
              { text: 'du' },
              { text: ' ' },
              { text: 'Matin' },
            ],
            translation: 'Morning Café',
            box: { ymin: 170, xmin: 140, ymax: 295, xmax: 860 },
            words: [
              {
                id: 'fr_cafe_w1',
                text: 'Café',
                meaning: 'coffee / café',
                note: 'Ordering "un café" in France usually brings a rich little espresso.',
                box: { ymin: 180, xmin: 160, ymax: 285, xmax: 410 },
              },
              {
                id: 'fr_cafe_w2',
                text: 'Matin',
                meaning: 'morning',
                note: 'Quiet mornings on the cobblestones of Lyon feel magical.',
                box: { ymin: 180, xmin: 540, ymax: 285, xmax: 840 },
              },
            ],
          },
          {
            id: 'fr_cafe_b2',
            originalText: 'Tartine beurre confiture',
            segments: [
              { text: 'Tartine' },
              { text: ' ' },
              { text: 'beurre' },
              { text: ' ' },
              { text: 'confiture' },
            ],
            translation: 'Toast with butter and jam',
            box: { ymin: 355, xmin: 85, ymax: 480, xmax: 915 },
            words: [
              {
                id: 'fr_cafe_w3',
                text: 'Tartine',
                meaning: 'open-faced slice of crusty toast',
                note: 'Usually a split baguette slice ready to dip into your morning coffee.',
                box: { ymin: 365, xmin: 95, ymax: 470, xmax: 360 },
              },
              {
                id: 'fr_cafe_w4',
                text: 'confiture',
                meaning: 'fruit jam',
                note: 'Apricot or raspberry jam is classic at corner cafés.',
                box: { ymin: 365, xmin: 605, ymax: 470, xmax: 905 },
              },
            ],
          },
          {
            id: 'fr_cafe_b3',
            originalText: 'Chocolat chaud maison',
            segments: [
              { text: 'Chocolat' },
              { text: ' ' },
              { text: 'chaud' },
              { text: ' ' },
              { text: 'maison' },
            ],
            translation: 'House-made hot chocolate',
            box: { ymin: 540, xmin: 90, ymax: 665, xmax: 910 },
            words: [
              {
                id: 'fr_cafe_w5',
                text: 'Chocolat chaud',
                meaning: 'hot chocolate',
                note: 'French café hot chocolate is velvety thick — made with real melted chocolate.',
                box: { ymin: 550, xmin: 100, ymax: 655, xmax: 635 },
              },
              {
                id: 'fr_cafe_w6',
                text: 'maison',
                meaning: 'house-made / homemade',
                note: 'Seeing "maison" on a menu is always a lovely green light!',
                box: { ymin: 550, xmin: 655, ymax: 655, xmax: 900 },
              },
            ],
          },
          {
            id: 'fr_cafe_b4',
            originalText: 'Terrasse au soleil',
            segments: [
              { text: 'Terrasse' },
              { text: ' ' },
              { text: 'au' },
              { text: ' ' },
              { text: 'soleil' },
            ],
            translation: 'Sunny outdoor terrace',
            box: { ymin: 725, xmin: 110, ymax: 850, xmax: 890 },
            words: [
              {
                id: 'fr_cafe_w7',
                text: 'Terrasse',
                meaning: 'outdoor café seating',
                note: 'People-watching from a sunny terrasse is practically a French pastime.',
                box: { ymin: 735, xmin: 125, ymax: 840, xmax: 485 },
              },
              {
                id: 'fr_cafe_w8',
                text: 'soleil',
                meaning: 'sun / sunshine',
                note: 'Warm word you will hear all spring and summer.',
                box: { ymin: 735, xmin: 615, ymax: 840, xmax: 875 },
              },
            ],
          },
        ],
      }),
    },
  ],

  'zh-TW': [
    {
      id: 'zh_tw_night_market_drinks',
      language: 'zh-TW',
      title: 'Taipei Night Market Stand',
      subtitle: '古早味紅茶 · 珍珠奶茶 · 現做胡椒餅',
      location: 'Raohe Night Market, Taipei',
      headerTag: '台北夜市',
      palette: {
        background: '#FDF7EC',
        surface: '#F4EBD9',
        border: '#2F7A68',
        ink: '#212A27',
        mutedInk: '#5E6C67',
        accent: '#2F7A68',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'zh-TW',
        sceneSummary: 'Taipei night market drink & snack sign',
        fullTranslation:
          'Old-fashioned black tea\nBubble milk tea\nHalf sugar, light ice\nFreshly baked pepper buns',
        blocks: [
          {
            id: 'zh_tw_nm_b1',
            originalText: '古早味紅茶',
            segments: [
              { text: '古早味', reading: 'gǔzǎowèi' },
              { text: '紅茶', reading: 'hóngchá' },
            ],
            translation: 'Old-fashioned black tea',
            box: { ymin: 170, xmin: 110, ymax: 295, xmax: 890 },
            words: [
              {
                id: 'zh_tw_nm_w1',
                text: '古早味',
                reading: 'gǔzǎowèi',
                meaning: 'old-fashioned / nostalgic hometown flavor',
                note: 'A beloved Taiwanese expression for cozy, traditional flavors you grow up loving.',
                box: { ymin: 180, xmin: 125, ymax: 285, xmax: 565 },
              },
              {
                id: 'zh_tw_nm_w2',
                text: '紅茶',
                reading: 'hóngchá',
                meaning: 'black tea',
                note: 'Literally "red tea" for its warm amber glow — fragrant and lightly sweet.',
                box: { ymin: 180, xmin: 585, ymax: 285, xmax: 875 },
              },
            ],
          },
          {
            id: 'zh_tw_nm_b2',
            originalText: '珍珠奶茶',
            segments: [
              { text: '珍珠', reading: 'zhēnzhū' },
              { text: '奶茶', reading: 'nǎichá' },
            ],
            translation: 'Bubble milk tea',
            box: { ymin: 355, xmin: 140, ymax: 480, xmax: 860 },
            words: [
              {
                id: 'zh_tw_nm_w3',
                text: '珍珠',
                reading: 'zhēnzhū',
                meaning: 'tapioca pearls / boba',
                note: 'Means "pearls" — chewy brown-sugar pearls at the bottom of your cup.',
                box: { ymin: 365, xmin: 160, ymax: 470, xmax: 490 },
              },
              {
                id: 'zh_tw_nm_w4',
                text: '奶茶',
                reading: 'nǎichá',
                meaning: 'milk tea',
                note: 'Taiwan is the home of bubble tea — every night market has a favorite stand!',
                box: { ymin: 365, xmin: 510, ymax: 470, xmax: 840 },
              },
            ],
          },
          {
            id: 'zh_tw_nm_b3',
            originalText: '半糖微冰',
            segments: [
              { text: '半糖', reading: 'bàntáng' },
              { text: '微冰', reading: 'wéibīng' },
            ],
            translation: 'Half sugar, light ice',
            box: { ymin: 540, xmin: 140, ymax: 665, xmax: 860 },
            words: [
              {
                id: 'zh_tw_nm_w5',
                text: '半糖',
                reading: 'bàntáng',
                meaning: 'half sugar',
                note: 'Say 半糖 (half sugar) or 微糖 (light sugar) to customize your tea like a Taipei local.',
                box: { ymin: 550, xmin: 160, ymax: 655, xmax: 490 },
              },
              {
                id: 'zh_tw_nm_w6',
                text: '微冰',
                reading: 'wéibīng',
                meaning: 'light ice',
                note: 'Just enough ice to stay refreshing without diluting the tea flavor.',
                box: { ymin: 550, xmin: 510, ymax: 655, xmax: 840 },
              },
            ],
          },
          {
            id: 'zh_tw_nm_b4',
            originalText: '現做胡椒餅',
            segments: [
              { text: '現做', reading: 'xiànzuò' },
              { text: '胡椒餅', reading: 'hújiāobǐng' },
            ],
            translation: 'Freshly baked pepper bun',
            box: { ymin: 725, xmin: 110, ymax: 850, xmax: 890 },
            words: [
              {
                id: 'zh_tw_nm_w7',
                text: '現做',
                reading: 'xiànzuò',
                meaning: 'freshly made on the spot',
                note: 'Spotting 現做 at a night market stall means hot, fresh food right from the oven!',
                box: { ymin: 735, xmin: 125, ymax: 840, xmax: 425 },
              },
              {
                id: 'zh_tw_nm_w8',
                text: '胡椒餅',
                reading: 'hújiāobǐng',
                meaning: 'black pepper bun',
                note: 'Crispy sesame crust baked inside a hot clay tandoor-style oven — juicy and fragrant!',
                box: { ymin: 735, xmin: 445, ymax: 840, xmax: 875 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'zh_tw_taipei_breakfast',
      language: 'zh-TW',
      title: 'Taipei Breakfast Shop',
      subtitle: '蛋餅・蘿蔔糕 · 冰豆漿・熱米漿',
      location: 'Da’an District, Taipei',
      headerTag: '傳統早餐',
      palette: {
        background: '#FFF9F0',
        surface: '#F6ECDC',
        border: '#B85D3B',
        ink: '#26211D',
        mutedInk: '#6E635B',
        accent: '#2F7A68',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'zh-TW',
        sceneSummary: 'Taipei neighborhood breakfast shop menu board',
        fullTranslation:
          'Egg crepe · Turnip cake\nIced soy milk · Hot rice-peanut milk\nFor dine-in, please pay first\nFreshly made',
        blocks: [
          {
            id: 'zh_tw_bf_b1',
            originalText: '蛋餅・蘿蔔糕',
            segments: [
              { text: '蛋餅', reading: 'dànbǐng' },
              { text: '・' },
              { text: '蘿蔔糕', reading: 'luóbogāo' },
            ],
            translation: 'Egg crepe · Turnip cake',
            box: { ymin: 170, xmin: 100, ymax: 295, xmax: 900 },
            words: [
              {
                id: 'zh_tw_bf_w1',
                text: '蛋餅',
                reading: 'dànbǐng',
                meaning: 'Taiwanese savory egg crepe',
                note: 'Soft, chewy, lightly crispy on the griddle — a quintessential Taipei morning treat.',
                box: { ymin: 180, xmin: 120, ymax: 285, xmax: 405 },
              },
              {
                id: 'zh_tw_bf_w2',
                text: '蘿蔔糕',
                reading: 'luóbogāo',
                meaning: 'pan-fried radish cake',
                note: 'Golden crispy edges with a drizzle of sweet garlic soy glaze.',
                box: { ymin: 180, xmin: 465, ymax: 285, xmax: 880 },
              },
            ],
          },
          {
            id: 'zh_tw_bf_b2',
            originalText: '冰豆漿・熱米漿',
            segments: [
              { text: '冰豆漿', reading: 'bīng dòujiāng' },
              { text: '・' },
              { text: '熱米漿', reading: 'rè mǐjiāng' },
            ],
            translation: 'Iced soy milk · Hot peanut-rice milk',
            box: { ymin: 355, xmin: 95, ymax: 480, xmax: 905 },
            words: [
              {
                id: 'zh_tw_bf_w3',
                text: '冰豆漿',
                reading: 'bīng dòujiāng',
                meaning: 'iced soy milk',
                note: 'Freshly brewed each dawn at traditional breakfast shops across Taiwan.',
                box: { ymin: 365, xmin: 105, ymax: 470, xmax: 465 },
              },
              {
                id: 'zh_tw_bf_w4',
                text: '熱米漿',
                reading: 'rè mǐjiāng',
                meaning: 'hot roasted-peanut rice milk',
                note: 'Rich, nutty, and comforting — try asking for 混漿 (half soy, half rice milk)!',
                box: { ymin: 365, xmin: 530, ymax: 470, xmax: 895 },
              },
            ],
          },
          {
            id: 'zh_tw_bf_b3',
            originalText: '內用請先結帳',
            segments: [
              { text: '內用', reading: 'nèiyòng' },
              { text: '請先', reading: 'qǐng xiān' },
              { text: '結帳', reading: 'jiézhàng' },
            ],
            translation: 'For dine-in, please pay first',
            box: { ymin: 540, xmin: 100, ymax: 665, xmax: 900 },
            words: [
              {
                id: 'zh_tw_bf_w5',
                text: '內用',
                reading: 'nèiyòng',
                meaning: 'dine-in (eating here)',
                note: 'You will hear "內用還是外帶？" (for here or to go?) at almost every eatery in Taiwan.',
                box: { ymin: 550, xmin: 120, ymax: 655, xmax: 390 },
              },
              {
                id: 'zh_tw_bf_w6',
                text: '結帳',
                reading: 'jiézhàng',
                meaning: 'pay the bill / check out',
                note: 'Super handy when you are ready to settle up at the counter.',
                box: { ymin: 550, xmin: 615, ymax: 655, xmax: 880 },
              },
            ],
          },
          {
            id: 'zh_tw_bf_b4',
            originalText: '新鮮現做',
            segments: [
              { text: '新鮮', reading: 'xīnxiān' },
              { text: '現做', reading: 'xiànzuò' },
            ],
            translation: 'Freshly made',
            box: { ymin: 725, xmin: 150, ymax: 850, xmax: 850 },
            words: [
              {
                id: 'zh_tw_bf_w7',
                text: '新鮮',
                reading: 'xīnxiān',
                meaning: 'fresh',
                note: 'Used for crisp fruit, freshly brewed tea, and hot morning food.',
                box: { ymin: 735, xmin: 170, ymax: 840, xmax: 490 },
              },
              {
                id: 'zh_tw_bf_w8',
                text: '現做',
                reading: 'xiànzuò',
                meaning: 'made fresh to order',
                note: 'Means the auntie or uncle behind the griddle makes it right when you ask.',
                box: { ymin: 735, xmin: 510, ymax: 840, xmax: 830 },
              },
            ],
          },
        ],
      }),
    },
  ],

  'zh-HEN': [
    {
      id: 'zh_hen_luoyang_breakfast',
      language: 'zh-HEN',
      title: 'Luoyang Breakfast Stall',
      subtitle: '老洛阳胡辣汤 · 热乎得劲 · 加醋更中',
      location: 'Old Town, Luoyang',
      headerTag: '洛阳早点',
      palette: {
        background: '#FBF3EC',
        surface: '#F2E4D9',
        border: '#8C4266',
        ink: '#2A1D22',
        mutedInk: '#6D5860',
        accent: '#8C4266',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'zh-HEN',
        sceneSummary: 'Luoyang morning breakfast stall menu',
        fullTranslation:
          'Old Luoyang spicy pepper soup\nFried dough sticks · Pan-fried buns\nPiping hot and hits the spot\nEven better with a splash of vinegar',
        blocks: [
          {
            id: 'zh_hen_bf_b1',
            originalText: '老洛阳胡辣汤',
            segments: [
              { text: '老洛阳', reading: 'Lǎo Luòyáng' },
              { text: '胡辣汤', reading: 'húlàtāng' },
            ],
            translation: 'Old Luoyang spicy pepper soup',
            box: { ymin: 170, xmin: 95, ymax: 295, xmax: 905 },
            words: [
              {
                id: 'zh_hen_bf_w1',
                text: '老洛阳',
                reading: 'Lǎo Luòyáng',
                meaning: 'Old Luoyang (classic hometown style)',
                note: 'Adding 老 in front of a place name signals beloved, time-tested local flavor.',
                box: { ymin: 180, xmin: 110, ymax: 285, xmax: 495 },
              },
              {
                id: 'zh_hen_bf_w2',
                text: '胡辣汤',
                reading: 'húlàtāng',
                meaning: 'Henan spicy pepper soup',
                note: 'Henan’s iconic morning wake-up bowl — thick, peppery, warm, and full of tender beef and herbs.',
                box: { ymin: 180, xmin: 515, ymax: 285, xmax: 890 },
              },
            ],
          },
          {
            id: 'zh_hen_bf_b2',
            originalText: '油条・水煎包',
            segments: [
              { text: '油条', reading: 'yóutiáo' },
              { text: '・' },
              { text: '水煎包', reading: 'shuǐjiānbāo' },
            ],
            translation: 'Fried dough sticks · Pan-fried buns',
            box: { ymin: 355, xmin: 100, ymax: 480, xmax: 900 },
            words: [
              {
                id: 'zh_hen_bf_w3',
                text: '油条',
                reading: 'yóutiáo',
                meaning: 'crispy fried dough sticks',
                note: 'Locals tear pieces right into their bowl of 胡辣汤 to soak up the spicy broth!',
                box: { ymin: 365, xmin: 120, ymax: 470, xmax: 400 },
              },
              {
                id: 'zh_hen_bf_w4',
                text: '水煎包',
                reading: 'shuǐjiānbāo',
                meaning: 'crispy-bottom pan-fried buns',
                note: 'Golden crunchy underneath and steamy inside — the ultimate Henan breakfast pairing.',
                box: { ymin: 365, xmin: 465, ymax: 470, xmax: 880 },
              },
            ],
          },
          {
            id: 'zh_hen_bf_b3',
            originalText: '热乎得劲',
            segments: [
              { text: '热乎', reading: 'rèhu' },
              { text: '得劲', reading: 'déjìn' },
            ],
            translation: 'Piping hot and hits the spot',
            box: { ymin: 540, xmin: 150, ymax: 665, xmax: 850 },
            words: [
              {
                id: 'zh_hen_bf_w5',
                text: '热乎',
                reading: 'rèhu',
                meaning: 'steaming warm / cozy hot',
                note: 'Feels much friendlier and cozier than plain "hot" — perfect for a chilly morning.',
                box: { ymin: 550, xmin: 170, ymax: 655, xmax: 490 },
              },
              {
                id: 'zh_hen_bf_w6',
                text: '得劲',
                reading: 'déjìn',
                meaning: 'hits the spot / feels awesome',
                note: 'A signature Henan favorite! Say 真得劲 (zhēn déjìn) whenever food or a breeze feels amazing.',
                box: { ymin: 550, xmin: 510, ymax: 655, xmax: 830 },
              },
            ],
          },
          {
            id: 'zh_hen_bf_b4',
            originalText: '加醋更中',
            segments: [
              { text: '加醋', reading: 'jiā cù' },
              { text: '更', reading: 'gèng' },
              { text: '中', reading: 'zhōng' },
            ],
            translation: 'Even better with vinegar',
            box: { ymin: 725, xmin: 150, ymax: 850, xmax: 850 },
            words: [
              {
                id: 'zh_hen_bf_w7',
                text: '加醋',
                reading: 'jiā cù',
                meaning: 'add vinegar',
                note: 'A little splash of aged vinegar brings out the warm pepper aroma in 胡辣汤.',
                box: { ymin: 735, xmin: 170, ymax: 840, xmax: 495 },
              },
              {
                id: 'zh_hen_bf_w8',
                text: '中',
                reading: 'zhōng',
                meaning: 'great / awesome / totally works',
                note: 'Henan’s most famous warm all-purpose word — use 中 to say "sounds great!" or "delicious!"',
                box: { ymin: 735, xmin: 640, ymax: 840, xmax: 830 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'zh_hen_luoyang_soup_house',
      language: 'zh-HEN',
      title: 'Old Town Beef Soup Board',
      subtitle: '老城牛肉汤 · 配饼丝 · 俺家管饱',
      location: 'Lijing Gate, Luoyang',
      headerTag: '老城汤馆',
      palette: {
        background: '#2C1F25',
        surface: '#382830',
        border: '#C59A6D',
        ink: '#F8EFE8',
        mutedInk: '#CBB8C0',
        accent: '#D67EA6',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'zh-HEN',
        sceneSummary: 'Luoyang old town beef soup house wooden sign',
        fullTranslation:
          'Old Town beef soup\nEven more fragrant with shredded flatbread\nSit anywhere, make yourself at home\nPlenty to fill you up at our place — awesome!',
        blocks: [
          {
            id: 'zh_hen_sh_b1',
            originalText: '老城牛肉汤',
            segments: [
              { text: '老城', reading: 'Lǎochéng' },
              { text: '牛肉汤', reading: 'niúròutāng' },
            ],
            translation: 'Old Town beef soup',
            box: { ymin: 170, xmin: 110, ymax: 295, xmax: 890 },
            words: [
              {
                id: 'zh_hen_sh_w1',
                text: '老城',
                reading: 'Lǎochéng',
                meaning: 'Old Town (historic Luoyang quarter)',
                note: 'Luoyang locals start the day by "drinking soup" (喝汤) in Old Town lanes.',
                box: { ymin: 180, xmin: 130, ymax: 285, xmax: 430 },
              },
              {
                id: 'zh_hen_sh_w2',
                text: '牛肉汤',
                reading: 'niúròutāng',
                meaning: 'simmered beef soup',
                note: 'Simmered overnight until rich and milky — free soup refills are a proud Luoyang tradition!',
                box: { ymin: 180, xmin: 450, ymax: 285, xmax: 870 },
              },
            ],
          },
          {
            id: 'zh_hen_sh_b2',
            originalText: '配饼丝更香',
            segments: [
              { text: '配', reading: 'pèi' },
              { text: '饼丝', reading: 'bǐngsī' },
              { text: '更香', reading: 'gèng xiāng' },
            ],
            translation: 'Even more fragrant with shredded flatbread',
            box: { ymin: 355, xmin: 110, ymax: 480, xmax: 890 },
            words: [
              {
                id: 'zh_hen_sh_w3',
                text: '饼丝',
                reading: 'bǐngsī',
                meaning: 'shredded flatbread strips',
                note: 'Drop a handful into your hot beef soup so every bite is hearty and chewy.',
                box: { ymin: 365, xmin: 270, ymax: 470, xmax: 575 },
              },
              {
                id: 'zh_hen_sh_w4',
                text: '更香',
                reading: 'gèng xiāng',
                meaning: 'even more fragrant / tastier',
                note: '香 is the go-to praise for food that smells and tastes irresistibly good.',
                box: { ymin: 365, xmin: 595, ymax: 470, xmax: 870 },
              },
            ],
          },
          {
            id: 'zh_hen_sh_b3',
            originalText: '随便坐，别见外',
            segments: [
              { text: '随便坐', reading: 'suíbiàn zuò' },
              { text: '，' },
              { text: '别见外', reading: 'bié jiànwài' },
            ],
            translation: 'Sit anywhere, make yourself at home',
            box: { ymin: 540, xmin: 95, ymax: 665, xmax: 905 },
            words: [
              {
                id: 'zh_hen_sh_w5',
                text: '随便坐',
                reading: 'suíbiàn zuò',
                meaning: 'sit wherever you like',
                note: 'Friendly neighborhood hospitality — pull up a stool at any table!',
                box: { ymin: 550, xmin: 110, ymax: 655, xmax: 465 },
              },
              {
                id: 'zh_hen_sh_w6',
                text: '别见外',
                reading: 'bié jiànwài',
                meaning: "don't be a stranger / make yourself at home",
                note: 'A warm Henan way to tell guests to relax like family.',
                box: { ymin: 550, xmin: 530, ymax: 655, xmax: 890 },
              },
            ],
          },
          {
            id: 'zh_hen_sh_b4',
            originalText: '俺家管饱，真中！',
            segments: [
              { text: '俺家', reading: 'ǎn jiā' },
              { text: '管饱', reading: 'guǎnbǎo' },
              { text: '，' },
              { text: '真中', reading: 'zhēn zhōng' },
              { text: '！' },
            ],
            translation: 'Plenty to fill you up at our place — awesome!',
            box: { ymin: 725, xmin: 95, ymax: 850, xmax: 905 },
            words: [
              {
                id: 'zh_hen_sh_w7',
                text: '俺家',
                reading: 'ǎn jiā',
                meaning: 'our place / my family’s shop',
                note: '俺 (ǎn) is the warm, down-to-earth Henan word for "I" or "our".',
                box: { ymin: 735, xmin: 105, ymax: 840, xmax: 325 },
              },
              {
                id: 'zh_hen_sh_w8',
                text: '管饱',
                reading: 'guǎnbǎo',
                meaning: 'guaranteed to fill you up',
                note: 'Generous portions so nobody ever leaves hungry!',
                box: { ymin: 735, xmin: 340, ymax: 840, xmax: 560 },
              },
              {
                id: 'zh_hen_sh_w9',
                text: '真中',
                reading: 'zhēn zhōng',
                meaning: 'really great / awesome',
                note: 'Classic enthusiastic Henan stamp of approval.',
                box: { ymin: 735, xmin: 635, ymax: 840, xmax: 865 },
              },
            ],
          },
        ],
      }),
    },
  ],

  'zh-LM': [
    {
      id: 'zh_lm_midnight_bbq_menu',
      language: 'zh-LM',
      title: 'Late-Night BBQ Stall Menu',
      subtitle: '深夜烧烤摊 · 铁哥们儿必点 · 别怂整两串',
      location: 'Back-Alley BBQ Stall',
      headerTag: '深夜烧烤摊',
      palette: {
        background: '#1E1B2B',
        surface: '#29253B',
        border: '#A799D1',
        ink: '#F8F5FF',
        mutedInk: '#C4BDDD',
        accent: '#9A8CE0',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'zh-LM',
        sceneSummary: 'Late-night back-alley BBQ skewer stall menu board',
        fullTranslation:
          "Late-night BBQ skewer stall\nMust-order skewers for ride-or-die buddies\nKiller lamb skewers · Grilled cold noodles\nDon't chicken out — grab two more skewers before you leave!",
        blocks: [
          {
            id: 'zh_lm_bbq_b1',
            originalText: '深夜烧烤摊',
            segments: [
              { text: '深夜', reading: 'shēnyè' },
              { text: '烧烤摊', reading: 'shāokǎotān' },
            ],
            translation: 'Late-night BBQ skewer stall',
            box: { ymin: 170, xmin: 105, ymax: 295, xmax: 895 },
            words: [
              {
                id: 'zh_lm_bbq_w1',
                text: '深夜',
                reading: 'shēnyè',
                meaning: 'late at night / midnight hours',
                note: 'Peak 江湖 bonding hour — when the neon lights flicker on and the charcoal smoke drifts down the alley.',
                box: { ymin: 180, xmin: 120, ymax: 285, xmax: 430 },
              },
              {
                id: 'zh_lm_bbq_w2',
                text: '烧烤摊',
                reading: 'shāokǎotān',
                meaning: 'street BBQ skewer stall',
                note: 'Fei’s unofficial headquarters: folding stools, cumin smoke, cold drinks, and endless tall tales.',
                box: { ymin: 180, xmin: 465, ymax: 285, xmax: 880 },
              },
            ],
          },
          {
            id: 'zh_lm_bbq_b2',
            originalText: '铁哥们儿必点撸串',
            segments: [
              { text: '铁哥们儿', reading: 'tiě gēmenr' },
              { text: '必点', reading: 'bì diǎn' },
              { text: '撸串', reading: 'lūchuàn' },
            ],
            translation: 'Must-order skewers for ride-or-die buddies',
            box: { ymin: 355, xmin: 85, ymax: 480, xmax: 915 },
            words: [
              {
                id: 'zh_lm_bbq_w3',
                text: '铁哥们儿',
                reading: 'tiě gēmenr',
                meaning: 'ride-or-die buddy / iron bro',
                note: '铁 means iron — calling someone 铁哥们儿 or 老铁 means they have your back no matter what.',
                box: { ymin: 365, xmin: 95, ymax: 470, xmax: 470 },
              },
              {
                id: 'zh_lm_bbq_w4',
                text: '撸串',
                reading: 'lūchuàn',
                meaning: 'feasting on BBQ skewers',
                note: 'Literally sliding sizzling meat right off the metal skewer — the ultimate late-night hangout verb!',
                box: { ymin: 365, xmin: 645, ymax: 470, xmax: 905 },
              },
            ],
          },
          {
            id: 'zh_lm_bbq_b3',
            originalText: '绝味羊肉串・烤冷面',
            segments: [
              { text: '绝味', reading: 'juéwèi' },
              { text: '羊肉串', reading: 'yángròuchuàn' },
              { text: '・' },
              { text: '烤冷面', reading: 'kǎo lěngmiàn' },
            ],
            translation: 'Killer lamb skewers · Grilled cold noodles',
            box: { ymin: 540, xmin: 85, ymax: 665, xmax: 915 },
            words: [
              {
                id: 'zh_lm_bbq_w5',
                text: '羊肉串',
                reading: 'yángròuchuàn',
                meaning: 'cumin-spiced lamb skewers',
                note: 'Charcoal-seared with cumin and chili flakes — nobody orders fewer than ten at a time.',
                box: { ymin: 550, xmin: 235, ymax: 655, xmax: 535 },
              },
              {
                id: 'zh_lm_bbq_w6',
                text: '烤冷面',
                reading: 'kǎo lěngmiàn',
                meaning: 'street grilled cold noodles',
                note: 'A tangy, chewy northern street-food icon griddled with egg, scallions, and chili glaze.',
                box: { ymin: 550, xmin: 600, ymax: 655, xmax: 905 },
              },
            ],
          },
          {
            id: 'zh_lm_bbq_b4',
            originalText: '别怂，整两串再走！',
            segments: [
              { text: '别怂', reading: 'bié sóng' },
              { text: '，' },
              { text: '整两串', reading: 'zhěng liǎng chuàn' },
              { text: '再走', reading: 'zài zǒu' },
              { text: '！' },
            ],
            translation: "Don't chicken out — grab two more skewers before you leave!",
            box: { ymin: 725, xmin: 85, ymax: 850, xmax: 915 },
            words: [
              {
                id: 'zh_lm_bbq_w7',
                text: '别怂',
                reading: 'bié sóng',
                meaning: "don't chicken out / don't back down",
                note: 'Playful street dare between friends — means "go for it, don’t be shy!"',
                box: { ymin: 735, xmin: 95, ymax: 840, xmax: 300 },
              },
              {
                id: 'zh_lm_bbq_w8',
                text: '整两串',
                reading: 'zhěng liǎng chuàn',
                meaning: 'order / grab a couple skewers',
                note: '整 (zhěng) is the Swiss-army street verb up north — use it for ordering, doing, or grabbing anything!',
                box: { ymin: 735, xmin: 365, ymax: 840, xmax: 680 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'zh_lm_cheeky_alley_poster',
      language: 'zh-LM',
      title: 'Cheeky Alley Poster',
      subtitle: '别卷了先撸串 · 摆烂有理 · 吃瓜吹牛',
      location: 'Lantern Back Alley',
      headerTag: '别卷了先撸串',
      palette: {
        background: '#F5EFE6',
        surface: '#EAE0D2',
        border: '#4E4A6E',
        ink: '#211E2F',
        mutedInk: '#5F5A75',
        accent: '#4E4A6E',
      },
      aspectRatio: 0.75,
      result: buildResultWithFlatWords({
        detectedLanguage: 'zh-LM',
        sceneSummary: 'Cheeky street-slang wall poster in a back-alley skewer joint',
        fullTranslation:
          "Stop grinding so hard — eat skewers first!\nSlacking off once in a while is totally legit too\nCut that out — don't play innocent\nSpilling tea and talking big — totally legendary!",
        blocks: [
          {
            id: 'zh_lm_post_b1',
            originalText: '别卷了，先撸串！',
            segments: [
              { text: '别卷了', reading: 'bié juǎn le' },
              { text: '，' },
              { text: '先', reading: 'xiān' },
              { text: '撸串', reading: 'lūchuàn' },
              { text: '！' },
            ],
            translation: 'Stop grinding so hard — eat skewers first!',
            box: { ymin: 170, xmin: 95, ymax: 295, xmax: 905 },
            words: [
              {
                id: 'zh_lm_post_w1',
                text: '别卷了',
                reading: 'bié juǎn le',
                meaning: 'stop over-hustling / chill on the rat race',
                note: '卷 (from 内卷) is modern slang for burning yourself out competing — 别卷了 tells friends to unwind!',
                box: { ymin: 180, xmin: 110, ymax: 285, xmax: 430 },
              },
              {
                id: 'zh_lm_post_w2',
                text: '先撸串',
                reading: 'xiān lūchuàn',
                meaning: 'grab skewers first',
                note: 'Back-alley philosophy #1: whatever stressed you out today can wait until after charcoal BBQ.',
                box: { ymin: 180, xmin: 505, ymax: 285, xmax: 865 },
              },
            ],
          },
          {
            id: 'zh_lm_post_b2',
            originalText: '偶尔摆烂也靠谱',
            segments: [
              { text: '偶尔', reading: 'ǒu’ěr' },
              { text: '摆烂', reading: 'bǎilàn' },
              { text: '也', reading: 'yě' },
              { text: '靠谱', reading: 'kàopǔ' },
            ],
            translation: 'Slacking off once in a while is totally legit too',
            box: { ymin: 355, xmin: 95, ymax: 480, xmax: 905 },
            words: [
              {
                id: 'zh_lm_post_w3',
                text: '摆烂',
                reading: 'bǎilàn',
                meaning: 'shamelessly chill / drop the pressure',
                note: 'Hilarious modern street slang for ditching perfectionism and unapologetically kicking back for the night.',
                box: { ymin: 365, xmin: 285, ymax: 470, xmax: 540 },
              },
              {
                id: 'zh_lm_post_w4',
                text: '靠谱',
                reading: 'kàopǔ',
                meaning: 'solid / reliable / totally legit',
                note: 'High praise on the street — means a buddy, plan, or skewer stall really delivers.',
                box: { ymin: 365, xmin: 645, ymax: 470, xmax: 890 },
              },
            ],
          },
          {
            id: 'zh_lm_post_b3',
            originalText: '少来这套，别装蒜',
            segments: [
              { text: '少来这套', reading: 'shǎo lái zhè tào' },
              { text: '，' },
              { text: '别装蒜', reading: 'bié zhuāngsuàn' },
            ],
            translation: "Cut that out — don't play innocent",
            box: { ymin: 540, xmin: 85, ymax: 665, xmax: 915 },
            words: [
              {
                id: 'zh_lm_post_w5',
                text: '少来这套',
                reading: 'shǎo lái zhè tào',
                meaning: 'cut it out / spare me that act',
                note: 'Classic cheeky comeback when a buddy tries a lame excuse or fake modesty.',
                box: { ymin: 550, xmin: 95, ymax: 655, xmax: 485 },
              },
              {
                id: 'zh_lm_post_w6',
                text: '别装蒜',
                reading: 'bié zhuāngsuàn',
                meaning: "stop playing dumb / quit pretending",
                note: 'Literally "don’t pretend to be garlic" — playful street teasing when someone acts innocent!',
                box: { ymin: 550, xmin: 555, ymax: 655, xmax: 905 },
              },
            ],
          },
          {
            id: 'zh_lm_post_b4',
            originalText: '吃瓜吹牛，真牛批！',
            segments: [
              { text: '吃瓜', reading: 'chīguā' },
              { text: '吹牛', reading: 'chuīniú' },
              { text: '，' },
              { text: '真牛批', reading: 'zhēn niúpī' },
              { text: '！' },
            ],
            translation: 'Spilling tea and talking big — totally legendary!',
            box: { ymin: 725, xmin: 85, ymax: 850, xmax: 915 },
            words: [
              {
                id: 'zh_lm_post_w7',
                text: '吃瓜',
                reading: 'chīguā',
                meaning: 'watching drama / spilling the tea',
                note: 'Literally "eating melon seeds" while soaking up juicy neighborhood stories from the sidelines.',
                box: { ymin: 735, xmin: 95, ymax: 840, xmax: 300 },
              },
              {
                id: 'zh_lm_post_w8',
                text: '吹牛',
                reading: 'chuīniú',
                meaning: 'bragging / shooting the breeze',
                note: 'Literally "blowing up a cow" — playful tall tales with buddies over late-night drinks.',
                box: { ymin: 735, xmin: 315, ymax: 840, xmax: 515 },
              },
              {
                id: 'zh_lm_post_w9',
                text: '真牛批',
                reading: 'zhēn niúpī',
                meaning: 'totally badass / next-level awesome',
                note: 'Cheeky street-slang hype when someone pulls off something seriously impressive.',
                box: { ymin: 735, xmin: 590, ymax: 840, xmax: 875 },
              },
            ],
          },
        ],
      }),
    },
  ],
};
