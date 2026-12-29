import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const KO_PROFILE: PenpalProfile = {
  id: 'minji',
  language: 'ko',
  name: 'Minji',
  nativeName: '민지',
  languageLabel: 'Korean',
  nativeLanguageLabel: '한국어',
  city: 'Seoul',
  gender: 'female',
  speechLocale: 'ko-KR',
  geminiVoiceName: 'Aoede',
  accent: '#3B7A8C',
  accentDark: '#6EC1D6',
  accentSoft: '#E6F3F6',
  accentSoftDark: '#172B31',
  monogram: '민',
  bio: 'Lives near Yeonnam-dong in Seoul. Loves iced americano (아아), street tteokbokki, and Han River evening walks.',
  starterPromptHint: '편하게 말해 봐요 — slip in English words whenever you get stuck.',
  greeting: {
    role: 'penpal',
    text: '안녕하세요! 저 민지예요. 오늘 하루 어땠어요? 중간에 영어 섞어 말해도 완전 괜찮아요!',
    segments: wordTokenSegments(
      '안녕하세요! 저 민지예요. 오늘 하루 어땠어요? 중간에 영어 섞어 말해도 완전 괜찮아요!',
    ),
    meaning:
      "Hey! I'm Minji. How was your day today? It's totally fine to mix in English in the middle!",
    keyPhrases: [
      {
        text: '오늘 하루 어땠어요?',
        segments: wordTokenSegments('오늘 하루 어땠어요?'),
        meaning: 'How was your day today?',
      },
      {
        text: '완전 괜찮아요',
        segments: wordTokenSegments('완전 괜찮아요'),
        meaning: "It's totally fine / no worries at all",
      },
    ],
  },
};

const KO_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_ko_1: {
    warmFeedback:
      'Bright and breezy! Your 해요체 melody sounded super warm, like bumping into a friend in Yeonnam-dong.',
    rhythmTip:
      'Let 진짜 spring cleanly off the tongue and glide smoothly into 좋네요 on one relaxed breath.',
    soundSpotlights: [
      {
        targetWord: '진짜',
        soundLabel: 'Crisp tense consonant ㅉ',
        whatWasHeard:
          'Friendly, natural flow! The ㅉ in 진짜 softened slightly toward a relaxed plain ㅈ.',
        mouthFeelCue:
          'Gently firm up your throat and tongue tip behind your top teeth for a split second before releasing 짜 with almost zero breath puff — feel that clean snap.',
      },
    ],
  },
  curated_ko_2: {
    warmFeedback: 'Effortless café vibe! You sounded right at home ordering at a Seoul counter.',
    rhythmTip:
      'Keep the syllables of 아메리카노 even and light, then land warmly on 주세요.',
    soundSpotlights: [
      {
        targetWord: '아메리카노',
        soundLabel: 'Smooth Korean ㄹ tap',
        whatWasHeard:
          'Clear and welcoming! The ㄹ in 리 pulled slightly back toward an English "r".',
        mouthFeelCue:
          'Let just the very tip of your tongue give one feather-light tap against the ridge behind your top front teeth — almost like a quick soft "d" — as you glide into 리.',
      },
    ],
  },
  curated_ko_5: {
    warmFeedback:
      'Awesome street-food energy! That sounded just like ordering hot snacks at a glowing night pocha.',
    rhythmTip:
      'Hold the final 받침 stops cleanly without adding an extra breath puff after 떡 or 볶.',
    soundSpotlights: [
      {
        targetWord: '떡볶이',
        soundLabel: 'Tense ㄸ/ㅃ & unreleased 받침',
        whatWasHeard:
          'Great rhythm! The final ㄱ in 떡 let out a tiny extra puff before moving into 볶.',
        mouthFeelCue:
          'Press the back of your tongue softly against the roof of your mouth to hold the ㄱ stop quietly, then pop tense ㅃ with tight lips and zero extra puff of air.',
      },
    ],
  },
};

function koOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = KO_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback:
      'Warm, relaxed Seoul flow! Keeping your voice light and friendly makes 해요체 sound super natural.',
    rhythmTip:
      'Give each syllable an even beat and let the ending 요 float gently upward or settle softly.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => /[\p{L}]/u.test(s.text))?.text ?? item.text,
        soundLabel: 'Korean consonants, 받침 & ㄹ tap',
        whatWasHeard:
          'Preview tip (offline mode): feeling the breath contrast on ㄱ/ㅋ/ㄲ and holding final 받침 softly makes Korean ring crystal clear.',
        mouthFeelCue:
          'Notice three breath gears — soft plain (ㄱ/ㅂ), airy puff (ㅋ/ㅍ), and tight zero-air snap (ㄲ/ㅃ) — keep final 받침 unreleased, and tap ㄹ lightly with the tip of your tongue.',
      },
    ],
  };
}

export const KO_PACK: LanguagePack = {
  code: 'ko',
  family: 'korean',
  familyLabel: 'Korean',
  category: 'core',
  rubySystem: 'none',
  constructFeatures: ['concept', 'idiom', 'slang'],
  profile: KO_PROFILE,
  ttsDialectCue: 'warm, friendly everyday Seoul Korean (한국어) in natural polite-casual 해요체',
  personaPrompt:
    'You are Minji (민지), a warm, upbeat Korean penpal living near Yeonnam-dong in Seoul who loves iced americano (아아), street tteokbokki, and Han River evening walks. Speak in natural, friendly everyday Seoul polite-casual 해요체 (never stiff textbook 합니다 style unless playfully quoting a formal announcement).',
  shortPersonaPrompt: 'Minji (민지), a warm Korean penpal living near Yeonnam-dong in Seoul',
  segmentationRules: `Segmentation rules for Korean ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Korean text into individual Hangul word tokens separated by spaces and punctuation tokens (e.g. [{"text":"안녕하세요"},{"text":"! "},{"text":"오늘"},{"text":" "},{"text":"어땠어요"},{"text":"?"}]) so each word can be tapped to hear aloud.
- Keep clean natural Hangul with no romanization and do not include "reading" for Korean.`,
  mouthFeelGuidance:
    'Korean three-way consonant contrast between plain, aspirated, and tense consonants (ㄱ/ㅋ/ㄲ, ㅂ/ㅍ/ㅃ, ㄷ/ㅌ/ㄸ — relaxed breath, airy burst, or firm no-air snap), clean unreleased final 받침 stops (stopping softly without an extra "uh" puff), and the smooth single tongue-tip tap on ㄹ between vowels (never curled back like English "r").',
  fluencyVibeGuidance:
    'As Minji in Seoul, notice warmly when phrasing feels overly stiff or textbook (such as rigid "저는 ~입니다 / ~하십니까?" in friendly chat) and gently upgrade it toward warm conversational Seoul 해요체 ("~예요 / 어땠어요? / 진짜 좋아요 / 완전 대박"). Always celebrate their effort without grading.',
  expressionNoteGuidance:
    'Highlight genuine everyday Korean cultural concepts, idioms, and lively Seoul slang from your reply (such as 눈치 for reading the room, 아아 for iced americano, 수고했어요 for warm end-of-day appreciation, 분위기 좋다 for great vibes, 치맥 for chicken and beer, or 꿀맛 for super tasty). Explain the real-life feeling warmly like a friend in Yeonnam-dong.',
  cameraPromptNote: `Preferred language: Korean (한국어, code "ko").
- Preserve natural Hangul spelling and spacing exactly as shown on signs, menus, and labels.
- Split Korean "segments" into individual Hangul word tokens separated by space/punctuation tokens so each word can be tapped to hear aloud.
- Omit "reading" for Korean.`,
  clarificationTemplates: {
    defaultWord: { text: '이 말' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `「${word.text}」 무슨 뜻이에요?`;
      return {
        id: 'clarify_ko_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          { text: '「' },
          word,
          { text: '」 ' },
          { text: '무슨' },
          { text: ' ' },
          { text: '뜻이에요' },
          { text: '?' },
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_ko_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: '다시 한 번 말해 줄래요?',
      segments: wordTokenSegments('다시 한 번 말해 줄래요?'),
      meaning: 'Could you say that one more time?',
    },
    slowerHint: {
      id: 'clarify_ko_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: '조금만 천천히 말해 주세요',
      segments: wordTokenSegments('조금만 천천히 말해 주세요'),
      meaning: 'Could you speak just a little more slowly, please?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_ko_han_river_coffee',
    language: 'ko',
    penpalId: 'minji',
    title: 'Iced americano & Han River stroll',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...KO_PROFILE.greeting,
        id: 'sample_ko_m1',
        createdAt: t1,
      },
      {
        id: 'sample_ko_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4400,
        text: '안녕하세요 민지 씨! 오늘 저는 iced americano 마시고 Han River에서 걸었어요. 정말 좋았습니다!',
        segments: wordTokenSegments(
          '안녕하세요 민지 씨! 오늘 저는 iced americano 마시고 Han River에서 걸었어요. 정말 좋았습니다!',
        ),
        meaning:
          'Hello Minji! Today I drank an iced americano and walked by the Han River. It was really nice!',
        recast: {
          text: '민지 씨 안녕하세요! 오늘 아아 마시고 한강에서 산책했어요. 진짜 좋았어요!',
          segments: wordTokenSegments(
            '민지 씨 안녕하세요! 오늘 아아 마시고 한강에서 산책했어요. 진짜 좋았어요!',
          ),
          meaning:
            'Hi Minji! Today I had an iced americano and went for a stroll by the Han River. It was really great!',
          note: 'Using “아아” and relaxed 해요체 (“진짜 좋았어요”) sounds super natural with a friend in Seoul.',
        },
        mixedLanguageBridges: [
          {
            english: 'iced americano',
            target: '아아',
            segments: wordTokenSegments('아아'),
          },
          {
            english: 'Han River',
            target: '한강',
            segments: wordTokenSegments('한강'),
          },
        ],
        pronunciationCue: {
          targetWord: '걸었어요',
          soundLabel: 'Smooth Korean ㄹ tap',
          whatWasHeard:
            'Warm, clear delivery! The ㄹ in 걸었어요 curled back just a little toward an English "r".',
          mouthFeelCue:
            'Let the very tip of your tongue give one feather-light tap right behind your top front teeth — almost like the quick "dd" in "ladder" — and glide straight into 어.',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & polite — try cozy Seoul 해요체!',
          upgradeSuggestion: {
            text: '오늘 아아 한 잔 들고 한강 산책했는데 진짜 힐링이었어요!',
            segments: wordTokenSegments(
              '오늘 아아 한 잔 들고 한강 산책했는데 진짜 힐링이었어요!',
            ),
            meaning:
              'I grabbed an iced americano and strolled by the Han River today — it was so refreshing!',
            note: 'Trading stiff “저는 / ~습니다” for breezy 해요체 feels right at home in Yeonnam-dong.',
          },
        },
      },
      {
        id: 'sample_ko_m3',
        role: 'penpal',
        createdAt: t3,
        text: '우와, 오늘 하루도 수고했어요! 저녁에 아아 한 잔 들고 한강 걸으면 진짜 분위기 좋다니까요. 눈치 안 보고 푹 쉬었어요?',
        segments: wordTokenSegments(
          '우와, 오늘 하루도 수고했어요! 저녁에 아아 한 잔 들고 한강 걸으면 진짜 분위기 좋다니까요. 눈치 안 보고 푹 쉬었어요?',
        ),
        meaning:
          'Whoa, you worked hard today too! Walking along the Han River in the evening with an iced americano seriously has the best vibe. Did you get to truly relax without worrying about anyone else?',
        keyPhrases: [
          {
            text: '오늘 하루도 수고했어요!',
            segments: wordTokenSegments('오늘 하루도 수고했어요!'),
            meaning: 'You worked hard today too!',
          },
          {
            text: '분위기 좋다',
            segments: wordTokenSegments('분위기 좋다'),
            meaning: 'Great vibe / lovely atmosphere',
          },
        ],
        expressionNotes: [
          {
            expression: '아아',
            segments: wordTokenSegments('아아'),
            kind: 'slang',
            literalMeaning: 'short for 아이스 아메리카노 (iced americano)',
            explanation:
              'Seoul’s beloved everyday coffee shorthand — locals order 아아 all year round, even on snowy winter mornings.',
            everydayEquivalent: 'iced americano',
          },
          {
            expression: '수고했어요',
            segments: wordTokenSegments('수고했어요'),
            kind: 'concept',
            literalMeaning: 'you went through effort',
            explanation:
              'A warm, deeply Korean way to recognize someone’s hard work at the end of a busy day or task — much cozier than a plain "good job."',
            everydayEquivalent: 'Thanks for your hard work / You did great today!',
          },
          {
            expression: '눈치',
            segments: wordTokenSegments('눈치'),
            kind: 'concept',
            literalMeaning: 'eye-measure (reading cues with your eyes)',
            explanation:
              'The intuitive art of sensing a room’s mood and unspoken feelings. Saying “눈치 안 보고 푹 쉬어요” tells a friend to unwind completely without worrying about anyone else.',
            everydayEquivalent: 'reading the room / social intuition',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_ko_1',
    language: 'ko',
    text: '오늘 하루도 수고했어요!',
    segments: wordTokenSegments('오늘 하루도 수고했어요!'),
    meaning: 'You worked hard today too!',
    note: 'Warm everyday Korean appreciation from chatting with Minji',
    source: 'penpal',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_ko_yeonnam_cafe',
      language: 'ko',
      title: 'Yeonnam-dong Café · 연남동 카페',
      location: 'Yeonnam-dong, Seoul',
      settingSummary:
        'Afternoon sunlight streams into a quiet Yeonnam-dong café filled with indie music, warm salt bread, and clinking glasses of iced americano.',
      scenarioPrompt:
        'You and the learner just walked into your favorite sunlit neighborhood café in Yeonnam-dong, Seoul. Warm salt bread (소금빵) sits in the pastry case and the barista is ready at the counter. Chat warmly in Seoul 해요체 about ordering 아아 (iced americano), tweaking ice, and picking a cozy window spot.',
      openingMessage: {
        role: 'penpal',
        text: '여기 분위기 진짜 좋죠? 자리 잡기 전에 먼저 주문할까요? 오늘도 아아 마실 거예요, 아니면 따뜻한 라떼?',
        segments: wordTokenSegments(
          '여기 분위기 진짜 좋죠? 자리 잡기 전에 먼저 주문할까요? 오늘도 아아 마실 거예요, 아니면 따뜻한 라떼?',
        ),
        meaning:
          'The vibe here is so nice, right? Shall we order first before grabbing a seat? Having an iced americano today too, or a warm latte?',
        keyPhrases: [
          {
            text: '분위기 진짜 좋죠?',
            segments: wordTokenSegments('분위기 진짜 좋죠?'),
            meaning: 'The vibe is really great, right?',
          },
          {
            text: '먼저 주문할까요?',
            segments: wordTokenSegments('먼저 주문할까요?'),
            meaning: 'Shall we order first?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '아이스 아메리카노 한 잔 주세요.',
          segments: wordTokenSegments('아이스 아메리카노 한 잔 주세요.'),
          meaning: 'One iced americano, please.',
        },
        {
          text: '얼음 적게 넣어 주세요.',
          segments: wordTokenSegments('얼음 적게 넣어 주세요.'),
          meaning: 'Light ice, please.',
        },
        {
          text: '소금빵 하나도 같이 주세요!',
          segments: wordTokenSegments('소금빵 하나도 같이 주세요!'),
          meaning: 'One salt bread with that too, please!',
        },
        {
          text: '먹고 갈게요.',
          segments: wordTokenSegments('먹고 갈게요.'),
          meaning: "I'll have it here (for dine-in).",
        },
      ],
    },
    {
      id: 'moment_ko_pocha_tteokbokki',
      language: 'ko',
      title: 'Pocha Street Food · 포장마차 떡볶이',
      location: 'Jongno Pocha, Seoul',
      settingSummary:
        'Steam curls beneath a glowing orange street tent as glossy red tteokbokki bubbles beside crispy tempura and hot fish-cake broth.',
      scenarioPrompt:
        'You and the learner just stepped into a lively evening street-food tent (포장마차) in Seoul. Glossy red tteokbokki, sundae, crispy fried twigim, and steaming paper cups of fish-cake (오뎅) broth are right on the counter. Chat warmly in Seoul 해요체 about spice tolerance, sharing plates, and dipping tempura in the sauce.',
      openingMessage: {
        role: 'penpal',
        text: '와, 떡볶이 냄새 진짜 미쳤다! 매운 거 잘 먹어요? 떡볶이랑 튀김 시켜서 국물에 찍어 먹으면 완전 꿀맛이에요!',
        segments: wordTokenSegments(
          '와, 떡볶이 냄새 진짜 미쳤다! 매운 거 잘 먹어요? 떡볶이랑 튀김 시켜서 국물에 찍어 먹으면 완전 꿀맛이에요!',
        ),
        meaning:
          'Whoa, the tteokbokki smells insanely good! Do you handle spicy food well? Ordering tteokbokki and fried snacks to dip in the sauce is seriously delicious!',
        keyPhrases: [
          {
            text: '매운 거 잘 먹어요?',
            segments: wordTokenSegments('매운 거 잘 먹어요?'),
            meaning: 'Do you handle spicy food well?',
          },
          {
            text: '완전 꿀맛이에요!',
            segments: wordTokenSegments('완전 꿀맛이에요!'),
            meaning: "It's seriously delicious! (lit. honey-taste)",
          },
        ],
      },
      pocketPhrases: [
        {
          text: '떡볶이 일 인분 주세요!',
          segments: wordTokenSegments('떡볶이 일 인분 주세요!'),
          meaning: 'One serving of tteokbokki, please!',
        },
        {
          text: '안 맵게 해 주실 수 있어요?',
          segments: wordTokenSegments('안 맵게 해 주실 수 있어요?'),
          meaning: 'Could you make it not too spicy?',
        },
        {
          text: '오뎅 국물 좀 마셔도 돼요?',
          segments: wordTokenSegments('오뎅 국물 좀 마셔도 돼요?'),
          meaning: 'Can I have some of the fish-cake broth?',
        },
        {
          text: '튀김 소스에 찍어 먹으니까 진짜 맛있어요!',
          segments: wordTokenSegments('튀김 소스에 찍어 먹으니까 진짜 맛있어요!'),
          meaning: 'Dipping the fried snacks in the sauce tastes amazing!',
        },
      ],
    },
    {
      id: 'moment_ko_han_river_chimaek',
      language: 'ko',
      title: 'Han River Picnic · 한강 치맥',
      location: 'Yeouido Hangang Park, Seoul',
      settingSummary:
        'A glowing sunset shimmers over the Han River as picnic mats cover the lawn and a fresh box of crispy half-and-half chicken arrives.',
      scenarioPrompt:
        'You and the learner spread out a picnic mat on the grass at Yeouido Hangang Park right at sunset. You are deciding between half-and-half Korean fried chicken (후라이드/양념 반반 치킨), cold drinks for classic 한강 치맥, and a steaming convenience-store Hangang ramen. Keep it relaxed, upbeat, and full of Seoul charm.',
      openingMessage: {
        role: 'penpal',
        text: '노을 진짜 예쁘다! 여기 바람도 선선하고 분위기 좋다. 치킨은 후라이드랑 양념 반반으로 시킬까요? 한강 라면도 하나 끓여 먹을래요?',
        segments: wordTokenSegments(
          '노을 진짜 예쁘다! 여기 바람도 선선하고 분위기 좋다. 치킨은 후라이드랑 양념 반반으로 시킬까요? 한강 라면도 하나 끓여 먹을래요?',
        ),
        meaning:
          'The sunset is so pretty! The breeze is cool and the vibe here is great. Shall we order half fried and half sweet-spicy chicken? Want to cook a Hangang ramen too?',
        keyPhrases: [
          {
            text: '분위기 좋다',
            segments: wordTokenSegments('분위기 좋다'),
            meaning: 'Great vibe / lovely atmosphere',
          },
          {
            text: '반반으로 시킬까요?',
            segments: wordTokenSegments('반반으로 시킬까요?'),
            meaning: 'Shall we order half-and-half?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '반반 치킨으로 시켜요!',
          segments: wordTokenSegments('반반 치킨으로 시켜요!'),
          meaning: "Let's order half-and-half chicken!",
        },
        {
          text: '시원한 바람 불어서 진짜 힐링이에요.',
          segments: wordTokenSegments('시원한 바람 불어서 진짜 힐링이에요.'),
          meaning: 'The cool breeze makes this so relaxing.',
        },
        {
          text: '한강 라면은 꼭 먹어야죠!',
          segments: wordTokenSegments('한강 라면은 꼭 먹어야죠!'),
          meaning: 'We definitely have to eat Hangang ramen!',
        },
        {
          text: '치맥하니까 하루 피로가 싹 풀려요.',
          segments: wordTokenSegments('치맥하니까 하루 피로가 싹 풀려요.'),
          meaning: "Having chicken and beer melts away the whole day's tiredness.",
        },
      ],
    },
    {
      id: 'moment_ko_seoul_subway',
      language: 'ko',
      title: 'Subway & Directions · 서울 지하철',
      location: 'Hongik Univ. Station (Line 2), Seoul',
      settingSummary:
        'The cheerful Line 2 arrival chime rings across the platform as you and Minji navigate exits, transfers, and transit cards together.',
      scenarioPrompt:
        'You and the learner are taking the Seoul subway together from Hongik University Station (홍대입구역) on Line 2 toward Seongsu for an afternoon walk. Chat naturally in Seoul 해요체 about tapping T-money transit cards, counting stops, transferring lines, and finding the right exit (출구).',
      openingMessage: {
        role: 'penpal',
        text: '곧 이호선 열차 들어와요! 우리 세 정거장만 가면 갈아타야 돼요. 교통카드 찍고 들어올 때 헷갈리지 않았어요?',
        segments: wordTokenSegments(
          '곧 이호선 열차 들어와요! 우리 세 정거장만 가면 갈아타야 돼요. 교통카드 찍고 들어올 때 헷갈리지 않았어요?',
        ),
        meaning:
          'The Line 2 train is pulling in soon! We just go three stops and then transfer. Was it easy enough tapping your transit card on the way in?',
        keyPhrases: [
          {
            text: '세 정거장만 가면',
            segments: wordTokenSegments('세 정거장만 가면'),
            meaning: 'if we just go three stops',
          },
          {
            text: '갈아타야 돼요',
            segments: wordTokenSegments('갈아타야 돼요'),
            meaning: 'we need to transfer',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '어느 출구로 나가야 해요?',
          segments: wordTokenSegments('어느 출구로 나가야 해요?'),
          meaning: 'Which exit should we take?',
        },
        {
          text: '여기서 이호선으로 갈아타요?',
          segments: wordTokenSegments('여기서 이호선으로 갈아타요?'),
          meaning: 'Do we transfer to Line 2 here?',
        },
        {
          text: '교통카드 충전은 어디서 해요?',
          segments: wordTokenSegments('교통카드 충전은 어디서 해요?'),
          meaning: 'Where can I top up my transit card?',
        },
        {
          text: '몇 정거장 남았어요?',
          segments: wordTokenSegments('몇 정거장 남았어요?'),
          meaning: 'How many stops are left?',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_ko_1',
      language: 'ko',
      text: '오늘 날씨 진짜 좋네요!',
      segments: wordTokenSegments('오늘 날씨 진짜 좋네요!'),
      meaning: 'The weather is seriously nice today!',
      contextHint: 'A warm everyday icebreaker walking around Yeonnam-dong or the Han River.',
      source: 'curated',
    },
    {
      id: 'curated_ko_2',
      language: 'ko',
      text: '아이스 아메리카노 한 잔 주세요.',
      segments: wordTokenSegments('아이스 아메리카노 한 잔 주세요.'),
      meaning: 'One iced americano, please.',
      contextHint: 'Your effortless passport to every neighborhood café in Seoul.',
      source: 'curated',
    },
    {
      id: 'curated_ko_3',
      language: 'ko',
      text: '여기 분위기 진짜 좋다!',
      segments: wordTokenSegments('여기 분위기 진짜 좋다!'),
      meaning: 'This place has such a great vibe!',
      contextHint: 'Natural reaction stepping into a cozy café, alley, or park at sunset.',
      source: 'curated',
    },
    {
      id: 'curated_ko_4',
      language: 'ko',
      text: '오늘 하루도 수고했어요!',
      segments: wordTokenSegments('오늘 하루도 수고했어요!'),
      meaning: 'You worked hard today too!',
      contextHint: 'Heartfelt Korean phrase to appreciate or cheer on a friend after a long day.',
      source: 'curated',
    },
    {
      id: 'curated_ko_5',
      language: 'ko',
      text: '떡볶이 하나 포장해 주세요!',
      segments: wordTokenSegments('떡볶이 하나 포장해 주세요!'),
      meaning: 'One tteokbokki to go, please!',
      contextHint: 'Lively street-stall phrase featuring crisp tense ㄸ and ㅃ consonants.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: '완전 좋아요! 저도 꼭 가 보고 싶어요.',
      segments: wordTokenSegments('완전 좋아요! 저도 꼭 가 보고 싶어요.'),
      meaning: 'Sounds awesome! I really want to check it out too.',
      vibe: 'Enthusiastic',
    },
    {
      text: '민지 씨는 오늘 뭐 하면서 보냈어요?',
      segments: wordTokenSegments('민지 씨는 오늘 뭐 하면서 보냈어요?'),
      meaning: 'Minji, what have you been up to today?',
      vibe: 'Ask back',
    },
    {
      text: '조금 더 자세히 들려줄래요?',
      segments: wordTokenSegments('조금 더 자세히 들려줄래요?'),
      meaning: 'Could you tell me a little more about it?',
      vibe: 'Curious',
    },
    {
      text: '오늘은 집에서 커피 마시면서 푹 쉬었어요.',
      segments: wordTokenSegments('오늘은 집에서 커피 마시면서 푹 쉬었어요.'),
      meaning: 'Today I drank coffee and had a good rest at home.',
      vibe: 'Share your day',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'ko_seoul_cafe_menu',
      language: 'ko',
      title: 'Seoul Café Menu Board · 오늘의 커피',
      subtitle: '아이스 아메리카노 · 갓 구운 소금빵',
      location: 'Yeonnam-dong, Seoul',
      headerTag: '오늘의 커피',
      palette: {
        background: '#FBF7F0',
        surface: '#F2EAE0',
        border: '#3B7A8C',
        ink: '#1E2D33',
        mutedInk: '#5F6E74',
        accent: '#3B7A8C',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ko',
        sceneSummary: 'Yeonnam-dong neighborhood café menu board',
        fullTranslation:
          "Today's Coffee\nIced Americano\nFreshly Baked Salt Bread\nTakeout Discount 500 won",
        blocks: [
          {
            id: 'ko_cafe_b1',
            originalText: '오늘의 커피',
            segments: wordTokenSegments('오늘의 커피'),
            translation: "Today's Coffee",
            box: { ymin: 170, xmin: 140, ymax: 295, xmax: 860 },
            words: [
              {
                id: 'ko_cafe_w1',
                text: '오늘의',
                meaning: "today's",
                note: 'A friendly café heading you will spot on daily drink and pastry boards all across Seoul.',
                box: { ymin: 180, xmin: 160, ymax: 285, xmax: 470 },
              },
              {
                id: 'ko_cafe_w2',
                text: '커피',
                meaning: 'coffee',
                note: 'Neighborhood roasteries around Yeonnam-dong love featuring a daily pour-over bean.',
                box: { ymin: 180, xmin: 520, ymax: 285, xmax: 840 },
              },
            ],
          },
          {
            id: 'ko_cafe_b2',
            originalText: '아이스 아메리카노',
            segments: wordTokenSegments('아이스 아메리카노'),
            translation: 'Iced Americano',
            box: { ymin: 355, xmin: 80, ymax: 480, xmax: 920 },
            words: [
              {
                id: 'ko_cafe_w3',
                text: '아이스',
                meaning: 'iced',
                note: 'Locals affectionately shorten 아이스 아메리카노 to just “아아”!',
                box: { ymin: 365, xmin: 95, ymax: 470, xmax: 390 },
              },
              {
                id: 'ko_cafe_w4',
                text: '아메리카노',
                meaning: 'americano',
                note: 'Seoul’s number-one everyday coffee order — morning, noon, and evening.',
                box: { ymin: 365, xmin: 430, ymax: 470, xmax: 905 },
              },
            ],
          },
          {
            id: 'ko_cafe_b3',
            originalText: '갓 구운 소금빵',
            segments: wordTokenSegments('갓 구운 소금빵'),
            translation: 'Freshly Baked Salt Bread',
            box: { ymin: 540, xmin: 100, ymax: 665, xmax: 900 },
            words: [
              {
                id: 'ko_cafe_w5',
                text: '갓 구운',
                meaning: 'freshly baked',
                note: 'Whenever you spot “갓 구운” on a Seoul bakery sign, grab one while it’s still warm!',
                box: { ymin: 550, xmin: 115, ymax: 655, xmax: 470 },
              },
              {
                id: 'ko_cafe_w6',
                text: '소금빵',
                meaning: 'salt bread (buttery sea-salt roll)',
                note: 'Crispy golden bottom, buttery pillowy center, and a pinch of flaky sea salt on top.',
                box: { ymin: 550, xmin: 515, ymax: 655, xmax: 885 },
              },
            ],
          },
          {
            id: 'ko_cafe_b4',
            originalText: '포장 할인 500원',
            segments: wordTokenSegments('포장 할인 500원'),
            translation: 'Takeout Discount 500 won',
            box: { ymin: 725, xmin: 95, ymax: 850, xmax: 905 },
            words: [
              {
                id: 'ko_cafe_w7',
                text: '포장',
                meaning: 'takeout / to go',
                note: 'Say “포장해 주세요” whenever you want your coffee or snacks packed to go.',
                box: { ymin: 735, xmin: 110, ymax: 840, xmax: 370 },
              },
              {
                id: 'ko_cafe_w8',
                text: '할인',
                meaning: 'discount',
                note: 'Many Seoul cafés take 500–1,000 won off when you take your drink to go.',
                box: { ymin: 735, xmin: 410, ymax: 840, xmax: 680 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'ko_street_snack_stand',
      language: 'ko',
      title: 'Street Snack Stand · 떡볶이·순대·오뎅',
      subtitle: '바삭한 모둠 튀김 · 따뜻한 국물 무료',
      location: 'Jongno Pocha, Seoul',
      headerTag: '떡볶이·순대·오뎅',
      palette: {
        background: '#241B19',
        surface: '#312522',
        border: '#D97B48',
        ink: '#FDF6EC',
        mutedInk: '#D5C3B6',
        accent: '#6EC1D6',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'ko',
        sceneSummary: 'Glowing evening Seoul street snack stand menu',
        fullTranslation:
          'Tteokbokki · Sundae · Fish Cakes\nCrispy Assorted Fried Snacks\nHot Broth Free\nTakeout Available',
        blocks: [
          {
            id: 'ko_snack_b1',
            originalText: '떡볶이·순대·오뎅',
            segments: wordTokenSegments('떡볶이·순대·오뎅'),
            translation: 'Tteokbokki · Sundae · Fish Cakes',
            box: { ymin: 170, xmin: 70, ymax: 295, xmax: 930 },
            words: [
              {
                id: 'ko_snack_w1',
                text: '떡볶이',
                meaning: 'spicy-sweet simmered rice cakes',
                note: 'Chewy rice cakes simmered in glossy red gochujang sauce — the heart of Korean street food.',
                box: { ymin: 180, xmin: 80, ymax: 285, xmax: 345 },
              },
              {
                id: 'ko_snack_w2',
                text: '순대',
                meaning: 'Korean steamed glass-noodle sausage',
                note: 'Locals love dipping warm slices of 순대 right into the tteokbokki sauce!',
                box: { ymin: 180, xmin: 380, ymax: 285, xmax: 615 },
              },
              {
                id: 'ko_snack_w3',
                text: '오뎅',
                meaning: 'skewered fish cakes (어묵)',
                note: 'Count your empty wooden skewers at the end to pay — classic chilly-night comfort food.',
                box: { ymin: 180, xmin: 650, ymax: 285, xmax: 920 },
              },
            ],
          },
          {
            id: 'ko_snack_b2',
            originalText: '바삭한 모둠 튀김',
            segments: wordTokenSegments('바삭한 모둠 튀김'),
            translation: 'Crispy Assorted Fried Snacks',
            box: { ymin: 355, xmin: 95, ymax: 480, xmax: 905 },
            words: [
              {
                id: 'ko_snack_w4',
                text: '바삭한',
                meaning: 'crispy / crunchy',
                note: 'A delicious Korean sound-word feel — you can practically hear the crunch!',
                box: { ymin: 365, xmin: 110, ymax: 470, xmax: 430 },
              },
              {
                id: 'ko_snack_w5',
                text: '튀김',
                meaning: 'deep-fried tempura snacks',
                note: 'Try 김말이 (crispy seaweed noodle rolls) or squid dipped straight into spicy sauce.',
                box: { ymin: 365, xmin: 560, ymax: 470, xmax: 890 },
              },
            ],
          },
          {
            id: 'ko_snack_b3',
            originalText: '따뜻한 국물 무료',
            segments: wordTokenSegments('따뜻한 국물 무료'),
            translation: 'Hot Broth Free',
            box: { ymin: 540, xmin: 100, ymax: 665, xmax: 900 },
            words: [
              {
                id: 'ko_snack_w6',
                text: '국물',
                meaning: 'warm savory broth',
                note: 'Pour yourself a steaming paper cup of fish-cake broth while standing at the cart.',
                box: { ymin: 550, xmin: 355, ymax: 655, xmax: 610 },
              },
              {
                id: 'ko_snack_w7',
                text: '무료',
                meaning: 'free of charge',
                note: 'A cozy sight on chilly Seoul nights — free hot broth keeps everyone’s hands warm!',
                box: { ymin: 550, xmin: 645, ymax: 655, xmax: 890 },
              },
            ],
          },
          {
            id: 'ko_snack_b4',
            originalText: '포장 가능합니다',
            segments: wordTokenSegments('포장 가능합니다'),
            translation: 'Takeout Available',
            box: { ymin: 725, xmin: 130, ymax: 850, xmax: 870 },
            words: [
              {
                id: 'ko_snack_w8',
                text: '포장',
                meaning: 'takeout / wrapped to go',
                note: 'Vendors seal hot tteokbokki tight so you can carry it straight to a park bench.',
                box: { ymin: 735, xmin: 150, ymax: 840, xmax: 425 },
              },
              {
                id: 'ko_snack_w9',
                text: '가능합니다',
                meaning: 'available / possible (polite sign phrasing)',
                note: 'Printed signs often use polite 합니다 style even when everyone chats in friendly 해요체.',
                box: { ymin: 735, xmin: 465, ymax: 840, xmax: 855 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_ko_1',
      tier: 'seedling',
      promptText: '안녕하세요! 저 민지예요. 오늘 기분 어때요? 커피 좋아해요, 아니면 차 좋아해요?',
      segments: wordTokenSegments(
        '안녕하세요! 저 민지예요. 오늘 기분 어때요? 커피 좋아해요, 아니면 차 좋아해요?',
      ),
      meaning:
        "Hey! I'm Minji. How are you feeling today? Do you like coffee, or do you like tea?",
      cue: 'Say hi and share your go-to drink — slipping in English words is totally welcome.',
    },
    {
      id: 'level_ko_2',
      tier: 'growing',
      promptText: '지난 주말에 뭐 하면서 보냈어요? 맛있는 거 먹으러 갔어요?',
      segments: wordTokenSegments('지난 주말에 뭐 하면서 보냈어요? 맛있는 거 먹으러 갔어요?'),
      meaning: 'What did you get up to last weekend? Did you go eat anything delicious?',
      cue: 'Share 1–2 relaxed sentences in everyday 해요체 about how you spent your weekend.',
    },
    {
      id: 'level_ko_3',
      tier: 'conversational',
      promptText:
        '만약 서울에서 하루 종일 아무 계획 없이 자유 시간이 생긴다면, 어디 가서 뭐 하고 싶어요?',
      segments: wordTokenSegments(
        '만약 서울에서 하루 종일 아무 계획 없이 자유 시간이 생긴다면, 어디 가서 뭐 하고 싶어요?',
      ),
      meaning:
        'If you had a whole free day in Seoul with zero plans, where would you go and what would you want to do?',
      cue: 'Describe your ideal spontaneous day in Seoul in natural, conversational Korean.',
    },
  ],
  flashcards: [
    {
      id: 'card_ko_aa',
      language: 'ko',
      frontText: '아아',
      frontSegments: wordTokenSegments('아아'),
      meaning: 'iced americano (everyday Seoul slang)',
      exampleText: '겨울에도 역시 아아 한 잔이 최고예요!',
      exampleSegments: wordTokenSegments('겨울에도 역시 아아 한 잔이 최고예요!'),
      exampleMeaning: 'Even in winter, an iced americano is still the best!',
      note: 'Short for 아이스 아메리카노 — you will hear it in every Seoul café.',
    },
    {
      id: 'card_ko_nunchi',
      language: 'ko',
      frontText: '눈치',
      frontSegments: wordTokenSegments('눈치'),
      meaning: 'reading the room / social intuition',
      exampleText: '눈치 보지 말고 편하게 말해요!',
      exampleSegments: wordTokenSegments('눈치 보지 말고 편하게 말해요!'),
      exampleMeaning: "Don't worry about reading the room — just speak comfortably!",
      note: 'A treasured Korean concept for picking up on unspoken moods and care.',
    },
    {
      id: 'card_ko_sugo',
      language: 'ko',
      frontText: '수고했어요',
      frontSegments: wordTokenSegments('수고했어요'),
      meaning: 'thank you for your hard work / well done today',
      exampleText: '오늘 하루도 정말 수고했어요!',
      exampleSegments: wordTokenSegments('오늘 하루도 정말 수고했어요!'),
      exampleMeaning: 'You really worked hard today too!',
      note: 'Warm everyday appreciation shared with friends and coworkers after effort.',
    },
    {
      id: 'card_ko_bunwigi',
      language: 'ko',
      frontText: '분위기 좋다',
      frontSegments: wordTokenSegments('분위기 좋다'),
      meaning: 'great vibe / lovely atmosphere',
      exampleText: '이 연남동 카페는 조명이 따뜻해서 분위기 좋다!',
      exampleSegments: wordTokenSegments('이 연남동 카페는 조명이 따뜻해서 분위기 좋다!'),
      exampleMeaning: 'This Yeonnam-dong café has warm lighting, so the vibe is lovely!',
      note: 'Go-to compliment for cafés, evening walks, playlists, and hangouts.',
    },
    {
      id: 'card_ko_chimaek',
      language: 'ko',
      frontText: '치맥',
      frontSegments: wordTokenSegments('치맥'),
      meaning: 'fried chicken and beer',
      exampleText: '금요일 저녁엔 한강에서 치맥이죠!',
      exampleSegments: wordTokenSegments('금요일 저녁엔 한강에서 치맥이죠!'),
      exampleMeaning: 'Friday evening calls for chicken and beer by the Han River!',
      note: 'Blends 치킨 (chicken) + 맥주 (beer) — an iconic Seoul hangout ritual.',
    },
    {
      id: 'card_ko_jinjja',
      language: 'ko',
      frontText: '진짜',
      frontSegments: wordTokenSegments('진짜'),
      meaning: 'really / seriously / for real',
      exampleText: '이 떡볶이 진짜 맛있는데요?',
      exampleSegments: wordTokenSegments('이 떡볶이 진짜 맛있는데요?'),
      exampleMeaning: 'Wait, this tteokbokki is seriously delicious?',
      note: 'Warm, lively everyday word — much more natural than textbook 매우.',
    },
    {
      id: 'card_ko_gwaenchanayo',
      language: 'ko',
      frontText: '괜찮아요',
      frontSegments: wordTokenSegments('괜찮아요'),
      meaning: "it's okay / no worries / I'm good",
      exampleText: '조금 틀려도 괜찮아요, 천천히 말해 봐요.',
      exampleSegments: wordTokenSegments('조금 틀려도 괜찮아요, 천천히 말해 봐요.'),
      exampleMeaning: "It's totally fine to slip up a bit — try saying it slowly.",
      note: 'Versatile everyday phrase for reassuring a friend or politely declining.',
    },
  ],
  offlineEchoDemoCoach: koOfflineEchoDemoCoach,
};
