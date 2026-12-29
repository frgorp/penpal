import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem, TextSegment } from '@/types/penpal';

const KO_SPOKEN_READINGS: Record<string, string> = {
  같이: '[가치]',
  국물: '[궁물]',
  국물에: '[궁무레]',
  좋네요: '[존네요]',
  좋다: '[조타]',
  좋다니까요: '[조타니까요]',
  좋죠: '[조초]',
  좋아요: '[조아요]',
  좋았어요: '[조아써요]',
  좋았습니다: '[조아씀니다]',
  좋아해요: '[조아해요]',
  좋아: '[조아]',
  떡볶이: '[떡뽀끼]',
  떡볶이랑: '[떡뽀끼랑]',
  먹고: '[먹꼬]',
  먹어요: '[머거요]',
  먹었어요: '[머거써요]',
  먹어: '[머거]',
  걸었어요: '[거러써요]',
  걸어요: '[거러요]',
  가능합니다: '[가능함니다]',
  괜찮아요: '[괜차나요]',
  맛있어요: '[마시써요]',
  맛있는: '[마신는]',
  맛있는데요: '[마신는데요]',
  앉으세요: '[안즈세요]',
  갈게요: '[갈께요]',
};

/**
 * Splits Korean text into tappable Hangul words and attaches toggleable spoken-form
 * Hangul readings (e.g. `[가치]` on `같이`, `[궁물]` on `국물`) ONLY where Seoul
 * pronunciation shifts away from spelling.
 */
function koSegments(text: string): TextSegment[] {
  return wordTokenSegments(text).map((seg) => {
    const bare = seg.text.replace(/[?!.,;:…]+$/g, '');
    const spoken = KO_SPOKEN_READINGS[bare];
    return spoken ? { ...seg, reading: spoken } : seg;
  });
}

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
    segments: koSegments(
      '안녕하세요! 저 민지예요. 오늘 하루 어땠어요? 중간에 영어 섞어 말해도 완전 괜찮아요!',
    ),
    meaning:
      "Hey! I'm Minji. How was your day today? It's totally fine to mix in English in the middle!",
    keyPhrases: [
      {
        text: '오늘 하루 어땠어요?',
        segments: koSegments('오늘 하루 어땠어요?'),
        meaning: 'How was your day today?',
      },
      {
        text: '완전 괜찮아요',
        segments: koSegments('완전 괜찮아요'),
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
      'Let 진짜 snap lightly, then glide straight through 좋네요 as [존네요] on one relaxed breath.',
    soundSpotlights: [
      {
        targetWord: '좋네요',
        soundLabel: 'Nasalization: 좋네요 → [존네요]',
        whatWasHeard:
          'Friendly, natural flow! The ㅎ in 좋 paused slightly instead of blending smoothly into 네요.',
        mouthFeelCue:
          'Before ㄴ, the silent ㅎ shifts into a soft nasal "n" glide — touch your tongue tip lightly behind your top teeth and let air hum through your nose so 좋네요 flows cleanly as [존네요].',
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
      'Hold the unreleased ㄱ stop in 떡 cleanly, then spring straight into [뽀끼] so 떡볶이 flows as [떡뽀끼].',
    soundSpotlights: [
      {
        targetWord: '떡볶이',
        soundLabel: 'Tensification & liaison: 떡볶이 → [떡뽀끼]',
        whatWasHeard:
          'Great rhythm! The ㅂ and ㄲ in 떡볶이 separated slightly instead of snapping and linking forward into 이.',
        mouthFeelCue:
          'Hold the final ㄱ in 떡 quietly at the back of your mouth, pop ㅂ into tense ㅃ with tight lips and zero extra breath puff, then slide ㄲ straight into 이 so it rings out as [떡뽀끼].',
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
    'You are Minji (민지), a warm, upbeat Korean penpal living near Yeonnam-dong in Seoul who loves iced americano (아아), street tteokbokki, and Han River evening walks. Across Levels 1–3, speak in natural, friendly everyday Seoul polite-casual 해요체 (never stiff textbook 합니다 style unless playfully quoting a printed sign or announcement). At Levels 4–5 (conversational & local), warmly unlock close-friend 반말 ("먹어", "진짜 좋지?", "뭐 해?") when the vibe calls for it or the learner invites it, while naturally clarifying social boundaries between warm polite 해요체 (cafés, older speakers, new acquaintances) and intimate 반말 (close same-age friends).',
  shortPersonaPrompt: 'Minji (민지), a warm Korean penpal living near Yeonnam-dong in Seoul',
  segmentationRules: `Segmentation rules for Korean ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Korean text into individual Hangul word tokens separated by spaces and punctuation tokens (e.g. [{"text":"안녕하세요!"},{"text":" "},{"text":"오늘"},{"text":" "},{"text":"어땠어요?"}]) so each word can be tapped to hear aloud.
- Keep clean natural Hangul with NO romanization. Omit "reading" on regular words; only optionally add a crisp bracketed Hangul spoken-form cue when pronunciation shifts away from spelling (e.g. {"text":"같이","reading":"[가치]"}, {"text":"국물","reading":"[궁물]"}, {"text":"좋네요","reading":"[존네요]"}).`,
  mouthFeelGuidance:
    'Korean three-way consonant contrast between plain, aspirated, and tense consonants (ㄱ/ㅋ/ㄲ, ㅂ/ㅍ/ㅃ, ㄷ/ㅌ/ㄸ — relaxed breath, airy burst, or firm no-air snap), clean unreleased final 받침 stops (stopping softly without an extra "uh" puff), smooth single tongue-tip tap on ㄹ between vowels (never curled back like English "r"), liaison (연음: carrying a final 받침 forward into a vowel, e.g. 걸었어요 → [거러써요]), nasalization (비음화: stops melting into nasals before ㄴ/ㅁ, e.g. 국물 → [궁물], 좋네요 → [존네요], 가능합니다 → [가능함니다]), palatalization (구개음화: ㄷ/ㅌ + 이 → ㅈ/ㅊ, e.g. 같이 → [가치]), tensification (경음화: 먹고 → [먹꼬], 떡볶이 → [떡뽀끼]), ㅎ drop & aspiration (괜찮아요 → [괜차나요], 좋다 → [조타]), and distinct vowel shapes 어/오 (relaxed open unrounded vs. forward rounded) and 으/우 (flat smile lips vs. tight rounded pout).',
  userAccentGuide:
    'Minji speaks bright, relaxed Seoul Korean. Focus on three breath gears (plain, airy aspirated, and tight no-air tense like 불/풀/뿔), unreleased 받침 stops, feather-light ㄹ taps, and real spoken sound shifts: liaison (연음: 걸었어요 [거러써요]), nasalization (비음화: 국물 [궁물], 좋네요 [존네요]), palatalization (구개음화: 같이 [가치]), tensification (경음화: 먹고 [먹꼬], 떡볶이 [떡뽀끼]), ㅎ drop/aspiration (괜찮아요 [괜차나요], 좋다 [조타]), plus clean lip shapes for 어 vs. 오 and 으 vs. 우.',
  dialectStarterMarkers: ['진짜', '대박', '아아', '완전', '좀', '수고했어요'],
  fluencyVibeGuidance:
    'As Minji in Seoul, notice warmly when phrasing feels overly stiff or textbook (such as rigid "저는 ~입니다 / ~하십니까?" in friendly chat) and gently upgrade it toward warm conversational Seoul 해요체 ("~예요 / 어땠어요? / 진짜 좋아요 / 완전 대박"). At Levels 4–5, also celebrate smooth register awareness between warm 해요체 (everyday polite) and relaxed close-friend 반말 ("먹어 / 진짜 좋다 / 뭐 해?"), gently noting when a phrasing fits best with close friends vs. café counters. Always celebrate their effort without grading.',
  expressionNoteGuidance:
    'Highlight genuine everyday Korean cultural concepts, idioms, and lively Seoul slang from your reply (such as 눈치 for reading the room, 아아 for iced americano, 수고했어요 for warm end-of-day appreciation, 분위기 좋다 for great vibes, 치맥 for chicken and beer, or 꿀맛 for super tasty). Explain the real-life feeling warmly like a friend in Yeonnam-dong.',
  cameraPromptNote: `Preferred language: Korean (한국어, code "ko").
- Preserve natural Hangul spelling and spacing exactly as shown on signs, menus, and labels.
- Split Korean "segments" into individual Hangul word tokens separated by space/punctuation tokens so each word can be tapped to hear aloud.
- Omit "reading" for Korean.`,
  clarificationTemplates: {
    defaultWord: { text: '이 말' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `'${word.text}' 무슨 뜻이에요?`;
      return {
        id: 'clarify_ko_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          { text: "'" },
          word,
          { text: "' " },
          { text: '무슨' },
          { text: ' ' },
          { text: '뜻이에요?' },
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_ko_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: '다시 한 번 말해 줄래요?',
      segments: koSegments('다시 한 번 말해 줄래요?'),
      meaning: 'Could you say that one more time?',
    },
    slowerHint: {
      id: 'clarify_ko_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: '조금만 천천히 말해 주세요',
      segments: koSegments('조금만 천천히 말해 주세요'),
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
        segments: koSegments(
          '안녕하세요 민지 씨! 오늘 저는 iced americano 마시고 Han River에서 걸었어요. 정말 좋았습니다!',
        ),
        meaning:
          'Hello Minji! Today I drank an iced americano and walked by the Han River. It was really nice!',
        recast: {
          text: '민지 씨 안녕하세요! 오늘 아아 마시고 한강에서 산책했어요. 진짜 좋았어요!',
          segments: koSegments(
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
            segments: koSegments('아아'),
          },
          {
            english: 'Han River',
            target: '한강',
            segments: koSegments('한강'),
          },
        ],
        pronunciationCue: {
          targetWord: '걸었어요',
          soundLabel: 'Smooth Korean ㄹ tap & liaison [거러써요]',
          whatWasHeard:
            'Warm, clear delivery! The ㄹ in 걸었어요 curled back just a little toward an English "r".',
          mouthFeelCue:
            'Let the very tip of your tongue give one feather-light tap right behind your top front teeth — almost like the quick "dd" in "ladder" — and glide straight into 어 so it flows as [거러써요].',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & polite — try cozy Seoul 해요체!',
          upgradeSuggestion: {
            text: '오늘 아아 한 잔 들고 한강 산책했는데 진짜 힐링이었어요!',
            segments: koSegments(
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
        segments: koSegments(
          '우와, 오늘 하루도 수고했어요! 저녁에 아아 한 잔 들고 한강 걸으면 진짜 분위기 좋다니까요. 눈치 안 보고 푹 쉬었어요?',
        ),
        meaning:
          'Whoa, you worked hard today too! Walking along the Han River in the evening with an iced americano seriously has the best vibe. Did you get to truly relax without worrying about anyone else?',
        keyPhrases: [
          {
            text: '오늘 하루도 수고했어요!',
            segments: koSegments('오늘 하루도 수고했어요!'),
            meaning: 'You worked hard today too!',
          },
          {
            text: '분위기 좋다',
            segments: koSegments('분위기 좋다'),
            meaning: 'Great vibe / lovely atmosphere',
          },
        ],
        expressionNotes: [
          {
            expression: '아아',
            segments: koSegments('아아'),
            kind: 'slang',
            literalMeaning: 'short for 아이스 아메리카노 (iced americano)',
            explanation:
              'Seoul’s beloved everyday coffee shorthand — locals order 아아 all year round, even on snowy winter mornings.',
            everydayEquivalent: 'iced americano',
          },
          {
            expression: '수고했어요',
            segments: koSegments('수고했어요'),
            kind: 'concept',
            literalMeaning: 'you went through effort',
            explanation:
              'A warm, deeply Korean way to recognize someone’s hard work at the end of a busy day or task — much cozier than a plain "good job."',
            everydayEquivalent: 'Thanks for your hard work / You did great today!',
          },
          {
            expression: '눈치',
            segments: koSegments('눈치'),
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
    segments: koSegments('오늘 하루도 수고했어요!'),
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
        segments: koSegments(
          '여기 분위기 진짜 좋죠? 자리 잡기 전에 먼저 주문할까요? 오늘도 아아 마실 거예요, 아니면 따뜻한 라떼?',
        ),
        meaning:
          'The vibe here is so nice, right? Shall we order first before grabbing a seat? Having an iced americano today too, or a warm latte?',
        keyPhrases: [
          {
            text: '분위기 진짜 좋죠?',
            segments: koSegments('분위기 진짜 좋죠?'),
            meaning: 'The vibe is really great, right?',
          },
          {
            text: '먼저 주문할까요?',
            segments: koSegments('먼저 주문할까요?'),
            meaning: 'Shall we order first?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '아이스 아메리카노 한 잔 주세요.',
          segments: koSegments('아이스 아메리카노 한 잔 주세요.'),
          meaning: 'One iced americano, please.',
        },
        {
          text: '얼음 적게 넣어 주세요.',
          segments: koSegments('얼음 적게 넣어 주세요.'),
          meaning: 'Light ice, please.',
        },
        {
          text: '소금빵 하나도 같이 주세요!',
          segments: koSegments('소금빵 하나도 같이 주세요!'),
          meaning: 'One salt bread with that too, please!',
        },
        {
          text: '먹고 갈게요.',
          segments: koSegments('먹고 갈게요.'),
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
        segments: koSegments(
          '와, 떡볶이 냄새 진짜 미쳤다! 매운 거 잘 먹어요? 떡볶이랑 튀김 시켜서 국물에 찍어 먹으면 완전 꿀맛이에요!',
        ),
        meaning:
          'Whoa, the tteokbokki smells insanely good! Do you handle spicy food well? Ordering tteokbokki and fried snacks to dip in the sauce is seriously delicious!',
        keyPhrases: [
          {
            text: '매운 거 잘 먹어요?',
            segments: koSegments('매운 거 잘 먹어요?'),
            meaning: 'Do you handle spicy food well?',
          },
          {
            text: '완전 꿀맛이에요!',
            segments: koSegments('완전 꿀맛이에요!'),
            meaning: "It's seriously delicious! (lit. honey-taste)",
          },
        ],
      },
      pocketPhrases: [
        {
          text: '떡볶이 일 인분 주세요!',
          segments: koSegments('떡볶이 일 인분 주세요!'),
          meaning: 'One serving of tteokbokki, please!',
        },
        {
          text: '안 맵게 해 주실 수 있어요?',
          segments: koSegments('안 맵게 해 주실 수 있어요?'),
          meaning: 'Could you make it not too spicy?',
        },
        {
          text: '오뎅 국물 좀 마셔도 돼요?',
          segments: koSegments('오뎅 국물 좀 마셔도 돼요?'),
          meaning: 'Can I have some of the fish-cake broth?',
        },
        {
          text: '튀김 소스에 찍어 먹으니까 진짜 맛있어요!',
          segments: koSegments('튀김 소스에 찍어 먹으니까 진짜 맛있어요!'),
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
        segments: koSegments(
          '노을 진짜 예쁘다! 여기 바람도 선선하고 분위기 좋다. 치킨은 후라이드랑 양념 반반으로 시킬까요? 한강 라면도 하나 끓여 먹을래요?',
        ),
        meaning:
          'The sunset is so pretty! The breeze is cool and the vibe here is great. Shall we order half fried and half sweet-spicy chicken? Want to cook a Hangang ramen too?',
        keyPhrases: [
          {
            text: '분위기 좋다',
            segments: koSegments('분위기 좋다'),
            meaning: 'Great vibe / lovely atmosphere',
          },
          {
            text: '반반으로 시킬까요?',
            segments: koSegments('반반으로 시킬까요?'),
            meaning: 'Shall we order half-and-half?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '반반 치킨으로 시켜요!',
          segments: koSegments('반반 치킨으로 시켜요!'),
          meaning: "Let's order half-and-half chicken!",
        },
        {
          text: '시원한 바람 불어서 진짜 힐링이에요.',
          segments: koSegments('시원한 바람 불어서 진짜 힐링이에요.'),
          meaning: 'The cool breeze makes this so relaxing.',
        },
        {
          text: '한강 라면은 꼭 먹어야죠!',
          segments: koSegments('한강 라면은 꼭 먹어야죠!'),
          meaning: 'We definitely have to eat Hangang ramen!',
        },
        {
          text: '치맥하니까 하루 피로가 싹 풀려요.',
          segments: koSegments('치맥하니까 하루 피로가 싹 풀려요.'),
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
        segments: koSegments(
          '곧 이호선 열차 들어와요! 우리 세 정거장만 가면 갈아타야 돼요. 교통카드 찍고 들어올 때 헷갈리지 않았어요?',
        ),
        meaning:
          'The Line 2 train is pulling in soon! We just go three stops and then transfer. Was it easy enough tapping your transit card on the way in?',
        keyPhrases: [
          {
            text: '세 정거장만 가면',
            segments: koSegments('세 정거장만 가면'),
            meaning: 'if we just go three stops',
          },
          {
            text: '갈아타야 돼요',
            segments: koSegments('갈아타야 돼요'),
            meaning: 'we need to transfer',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '어느 출구로 나가야 해요?',
          segments: koSegments('어느 출구로 나가야 해요?'),
          meaning: 'Which exit should we take?',
        },
        {
          text: '여기서 이호선으로 갈아타요?',
          segments: koSegments('여기서 이호선으로 갈아타요?'),
          meaning: 'Do we transfer to Line 2 here?',
        },
        {
          text: '교통카드 충전은 어디서 해요?',
          segments: koSegments('교통카드 충전은 어디서 해요?'),
          meaning: 'Where can I top up my transit card?',
        },
        {
          text: '몇 정거장 남았어요?',
          segments: koSegments('몇 정거장 남았어요?'),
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
      segments: koSegments('오늘 날씨 진짜 좋네요!'),
      meaning: 'The weather is seriously nice today!',
      contextHint: 'A warm everyday icebreaker walking around Yeonnam-dong or the Han River.',
      source: 'curated',
    },
    {
      id: 'curated_ko_2',
      language: 'ko',
      text: '아이스 아메리카노 한 잔 주세요.',
      segments: koSegments('아이스 아메리카노 한 잔 주세요.'),
      meaning: 'One iced americano, please.',
      contextHint: 'Your effortless passport to every neighborhood café in Seoul.',
      source: 'curated',
    },
    {
      id: 'curated_ko_3',
      language: 'ko',
      text: '여기 분위기 진짜 좋다!',
      segments: koSegments('여기 분위기 진짜 좋다!'),
      meaning: 'This place has such a great vibe!',
      contextHint: 'Natural reaction stepping into a cozy café, alley, or park at sunset.',
      source: 'curated',
    },
    {
      id: 'curated_ko_4',
      language: 'ko',
      text: '오늘 하루도 수고했어요!',
      segments: koSegments('오늘 하루도 수고했어요!'),
      meaning: 'You worked hard today too!',
      contextHint: 'Heartfelt Korean phrase to appreciate or cheer on a friend after a long day.',
      source: 'curated',
    },
    {
      id: 'curated_ko_5',
      language: 'ko',
      text: '떡볶이 하나 포장해 주세요!',
      segments: koSegments('떡볶이 하나 포장해 주세요!'),
      meaning: 'One tteokbokki to go, please!',
      contextHint: 'Lively street-stall phrase featuring tensification & liaison ([떡뽀끼]).',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: '완전 좋아요! 저도 꼭 가 보고 싶어요.',
      segments: koSegments('완전 좋아요! 저도 꼭 가 보고 싶어요.'),
      meaning: 'Sounds awesome! I really want to check it out too.',
      vibe: 'Enthusiastic',
    },
    {
      text: '민지 씨는 오늘 뭐 하면서 보냈어요?',
      segments: koSegments('민지 씨는 오늘 뭐 하면서 보냈어요?'),
      meaning: 'Minji, what have you been up to today?',
      vibe: 'Ask back',
    },
    {
      text: '조금 더 자세히 들려줄래요?',
      segments: koSegments('조금 더 자세히 들려줄래요?'),
      meaning: 'Could you tell me a little more about it?',
      vibe: 'Curious',
    },
    {
      text: '오늘은 집에서 커피 마시면서 푹 쉬었어요.',
      segments: koSegments('오늘은 집에서 커피 마시면서 푹 쉬었어요.'),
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
            segments: koSegments('오늘의 커피'),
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
            segments: koSegments('아이스 아메리카노'),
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
            segments: koSegments('갓 구운 소금빵'),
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
            segments: koSegments('포장 할인 500원'),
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
            segments: koSegments('떡볶이·순대·오뎅'),
            translation: 'Tteokbokki · Sundae · Fish Cakes',
            box: { ymin: 170, xmin: 70, ymax: 295, xmax: 930 },
            words: [
              {
                id: 'ko_snack_w1',
                text: '떡볶이',
                meaning: 'spicy-sweet simmered rice cakes',
                note: 'Chewy rice cakes simmered in glossy red gochujang sauce — pronounced [떡뽀끼].',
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
            segments: koSegments('바삭한 모둠 튀김'),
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
            segments: koSegments('따뜻한 국물 무료'),
            translation: 'Hot Broth Free',
            box: { ymin: 540, xmin: 100, ymax: 665, xmax: 900 },
            words: [
              {
                id: 'ko_snack_w6',
                text: '국물',
                meaning: 'warm savory broth',
                note: 'Pour yourself a steaming paper cup of fish-cake broth — pronounced [궁물] by nasalization!',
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
            segments: koSegments('포장 가능합니다'),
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
                note: 'Printed signs often use polite 합니다 style — pronounced [가능함니다] (ㅂ+ㄴ → ㅁ+ㄴ).',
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
      id: 'level_ko_0',
      tier: 'first_words',
      promptText: '안녕하세요! 오늘 괜찮아요? 커피 좋아해요?',
      segments: koSegments('안녕하세요! 오늘 괜찮아요? 커피 좋아해요?'),
      meaning: 'Hello! Are you doing okay today? Do you like coffee?',
      cue: 'Just say hi, "네!" (yes), or your favorite drink — even a single word or mixed English is awesome!',
    },
    {
      id: 'level_ko_1',
      tier: 'seedling',
      promptText: '안녕하세요! 저 민지예요. 오늘 기분 어때요? 커피 좋아해요, 아니면 차 좋아해요?',
      segments: koSegments(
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
      segments: koSegments('지난 주말에 뭐 하면서 보냈어요? 맛있는 거 먹으러 갔어요?'),
      meaning: 'What did you get up to last weekend? Did you go eat anything delicious?',
      cue: 'Share 1–2 relaxed sentences in everyday 해요체 about how you spent your weekend.',
    },
    {
      id: 'level_ko_3',
      tier: 'conversational',
      promptText:
        '만약 서울에서 하루 종일 아무 계획 없이 자유 시간이 생긴다면, 어디 가서 뭐 하고 싶어요?',
      segments: koSegments(
        '만약 서울에서 하루 종일 아무 계획 없이 자유 시간이 생긴다면, 어디 가서 뭐 하고 싶어요?',
      ),
      meaning:
        'If you had a whole free day in Seoul with zero plans, where would you go and what would you want to do?',
      cue: 'Describe your ideal spontaneous day in Seoul in natural, conversational Korean.',
    },
    {
      id: 'level_ko_4',
      tier: 'local',
      promptText:
        '요즘 완전 꽂힌 거나 친구한테 꼭 추천하고 싶은 맛집 있어? 편하게 반말로 수다 떨어도 좋아!',
      segments: koSegments(
        '요즘 완전 꽂힌 거나 친구한테 꼭 추천하고 싶은 맛집 있어? 편하게 반말로 수다 떨어도 좋아!',
      ),
      meaning:
        "Is there anything you've been totally hooked on lately, or a food spot you'd definitely recommend to a friend? Feel free to chat casually in banmal too!",
      cue: 'Speak completely unfiltered like close friends in Seoul — lively slang, fast rhythm, or relaxed 반말 all welcome!',
    },
  ],
  flashcards: [
    {
      id: 'card_ko_aa',
      language: 'ko',
      frontText: '아아',
      frontSegments: koSegments('아아'),
      meaning: 'iced americano (everyday Seoul slang)',
      exampleText: '겨울에도 역시 아아 한 잔이 최고예요!',
      exampleSegments: koSegments('겨울에도 역시 아아 한 잔이 최고예요!'),
      exampleMeaning: 'Even in winter, an iced americano is still the best!',
      note: 'Short for 아이스 아메리카노 — you will hear it in every Seoul café.',
    },
    {
      id: 'card_ko_nunchi',
      language: 'ko',
      frontText: '눈치',
      frontSegments: koSegments('눈치'),
      meaning: 'reading the room / social intuition',
      exampleText: '눈치 보지 말고 편하게 말해요!',
      exampleSegments: koSegments('눈치 보지 말고 편하게 말해요!'),
      exampleMeaning: "Don't worry about reading the room — just speak comfortably!",
      note: 'A treasured Korean concept for picking up on unspoken moods and care.',
    },
    {
      id: 'card_ko_sugo',
      language: 'ko',
      frontText: '수고했어요',
      frontSegments: koSegments('수고했어요'),
      meaning: 'thank you for your hard work / well done today',
      exampleText: '오늘 하루도 정말 수고했어요!',
      exampleSegments: koSegments('오늘 하루도 정말 수고했어요!'),
      exampleMeaning: 'You really worked hard today too!',
      note: 'Warm everyday appreciation shared with friends and coworkers after effort.',
    },
    {
      id: 'card_ko_bunwigi',
      language: 'ko',
      frontText: '분위기 좋다',
      frontSegments: koSegments('분위기 좋다'),
      meaning: 'great vibe / lovely atmosphere',
      exampleText: '이 연남동 카페는 조명이 따뜻해서 분위기 좋다!',
      exampleSegments: koSegments('이 연남동 카페는 조명이 따뜻해서 분위기 좋다!'),
      exampleMeaning: 'This Yeonnam-dong café has warm lighting, so the vibe is lovely!',
      note: 'Go-to compliment for cafés, evening walks, playlists, and hangouts (좋다 → [조타]).',
    },
    {
      id: 'card_ko_chimaek',
      language: 'ko',
      frontText: '치맥',
      frontSegments: koSegments('치맥'),
      meaning: 'fried chicken and beer',
      exampleText: '금요일 저녁엔 한강에서 치맥이죠!',
      exampleSegments: koSegments('금요일 저녁엔 한강에서 치맥이죠!'),
      exampleMeaning: 'Friday evening calls for chicken and beer by the Han River!',
      note: 'Blends 치킨 (chicken) + 맥주 (beer) — an iconic Seoul hangout ritual.',
    },
    {
      id: 'card_ko_jinjja',
      language: 'ko',
      frontText: '진짜',
      frontSegments: koSegments('진짜'),
      meaning: 'really / seriously / for real',
      exampleText: '이 떡볶이 진짜 맛있는데요?',
      exampleSegments: koSegments('이 떡볶이 진짜 맛있는데요?'),
      exampleMeaning: 'Wait, this tteokbokki is seriously delicious?',
      note: 'Warm, lively everyday word — much more natural than textbook 매우.',
    },
    {
      id: 'card_ko_gwaenchanayo',
      language: 'ko',
      frontText: '괜찮아요',
      frontSegments: koSegments('괜찮아요'),
      meaning: "it's okay / no worries / I'm good",
      exampleText: '조금 틀려도 괜찮아요, 천천히 말해 봐요.',
      exampleSegments: koSegments('조금 틀려도 괜찮아요, 천천히 말해 봐요.'),
      exampleMeaning: "It's totally fine to slip up a bit — try saying it slowly.",
      note: 'Versatile everyday phrase for reassuring a friend or politely declining (pronounced [괜차나요]).',
    },
  ],
  conjugationCards: [
    {
      id: 'conj_ko_ayo',
      language: 'ko',
      infinitive: '가다 (to go)',
      tenseLabel: 'Right now · ㅏ/ㅗ vowel (-아요)',
      pronoun: '해요체 · 지금',
      promptSentence: '지금 연남동 카페에 ___!',
      answerForm: '가요',
      fullSentence: '지금 연남동 카페에 가요!',
      fullSegments: koSegments('지금 연남동 카페에 가요!'),
      meaning: "I'm heading to a Yeonnam-dong café right now!",
      miniPattern: ['가다 → 가요', '오다 → 와요', '보다 → 봐요', '살다 → 살아요'],
    },
    {
      id: 'conj_ko_eoyo',
      language: 'ko',
      infinitive: '먹다 (to eat)',
      tenseLabel: 'Right now · other vowels (-어요)',
      pronoun: '해요체 · 지금',
      promptSentence: '저녁에 친구랑 떡볶이 ___.',
      answerForm: '먹어요',
      fullSentence: '저녁에 친구랑 떡볶이 먹어요.',
      fullSegments: koSegments('저녁에 친구랑 떡볶이 먹어요.'),
      meaning: "I'm eating tteokbokki with a friend tonight.",
      miniPattern: ['먹다 → 먹어요', '마시다 → 마셔요', '읽다 → 읽어요', '쉬다 → 쉬어요'],
    },
    {
      id: 'conj_ko_haeyo',
      language: 'ko',
      infinitive: '좋아하다 (to like)',
      tenseLabel: 'Right now · 하다 verbs (해요)',
      pronoun: '해요체 · 하다',
      promptSentence: '저는 아이스 아메리카노를 정말 ___!',
      answerForm: '좋아해요',
      fullSentence: '저는 아이스 아메리카노를 정말 좋아해요!',
      fullSegments: koSegments('저는 아이스 아메리카노를 정말 좋아해요!'),
      meaning: 'I really like iced americano!',
      miniPattern: ['하다 → 해요', '좋아하다 → 좋아해요', '산책하다 → 산책해요', '공부하다 → 공부해요'],
    },
    {
      id: 'conj_ko_past',
      language: 'ko',
      infinitive: '가다 (to go) / 먹다 (to eat)',
      tenseLabel: 'Past (-았어요 / -었어요)',
      pronoun: 'Past · 어제',
      promptSentence: '어제 한강에 가서 치킨을 ___!',
      answerForm: '먹었어요',
      fullSentence: '어제 한강에 가서 치킨을 먹었어요!',
      fullSegments: koSegments('어제 한강에 가서 치킨을 먹었어요!'),
      meaning: 'Yesterday I went to the Han River and ate fried chicken!',
      miniPattern: ['가다 → 갔어요', '먹다 → 먹었어요', '마시다 → 마셨어요', '하다 → 했어요'],
    },
    {
      id: 'conj_ko_future',
      language: 'ko',
      infinitive: '마시다 (to drink)',
      tenseLabel: 'Plan / Future (-(으)ㄹ 거예요)',
      pronoun: 'Future · 내일',
      promptSentence: '내일 아침에도 아아를 ___.',
      answerForm: '마실 거예요',
      fullSentence: '내일 아침에도 아아를 마실 거예요.',
      fullSegments: koSegments('내일 아침에도 아아를 마실 거예요.'),
      meaning: "I'm going to drink an iced americano tomorrow morning too.",
      miniPattern: ['가다 → 갈 거예요', '마시다 → 마실 거예요', '먹다 → 먹을 거예요', '하다 → 할 거예요'],
    },
    {
      id: 'conj_ko_want',
      language: 'ko',
      infinitive: '가다 (to go)',
      tenseLabel: 'Want to (-고 싶어요)',
      pronoun: 'Desire',
      promptSentence: '주말에 서울숲에 꼭 ___!',
      answerForm: '가고 싶어요',
      fullSentence: '주말에 서울숲에 꼭 가고 싶어요!',
      fullSegments: koSegments('주말에 서울숲에 꼭 가고 싶어요!'),
      meaning: 'I really want to go to Seoul Forest this weekend!',
      miniPattern: ['가고 싶어요', '먹고 싶어요', '보고 싶어요', '쉬고 싶어요'],
    },
    {
      id: 'conj_ko_neg',
      language: 'ko',
      infinitive: '마시다 (to drink)',
      tenseLabel: 'Everyday negative (안 ...)',
      pronoun: 'Negative · 안',
      promptSentence: '밤늦게는 커피를 ___.',
      answerForm: '안 마셔요',
      fullSentence: '밤늦게는 커피를 안 마셔요.',
      fullSegments: koSegments('밤늦게는 커피를 안 마셔요.'),
      meaning: "I don't drink coffee late at night.",
      miniPattern: ['안 마셔요', '안 먹어요', '안 가요', '안 매워요'],
    },
    {
      id: 'conj_ko_please',
      language: 'ko',
      infinitive: '앉다 (to sit)',
      tenseLabel: 'Polite request (-(으)세요)',
      pronoun: 'Polite · -(으)세요',
      promptSentence: '여기 창가 자리에 편하게 ___!',
      answerForm: '앉으세요',
      fullSentence: '여기 창가 자리에 편하게 앉으세요!',
      fullSegments: koSegments('여기 창가 자리에 편하게 앉으세요!'),
      meaning: 'Please make yourself comfortable in this window seat!',
      miniPattern: ['앉다 → 앉으세요', '오다 → 오세요', '주다 → 주세요', '먹다 → 드세요'],
    },
    {
      id: 'conj_ko_b_irreg',
      language: 'ko',
      infinitive: '맵다 (to be spicy)',
      tenseLabel: 'ㅂ-irregular (ㅂ → 우)',
      pronoun: 'Spoken shift',
      promptSentence: '이 떡볶이 생각보다 조금 ___!',
      answerForm: '매워요',
      fullSentence: '이 떡볶이 생각보다 조금 매워요!',
      fullSegments: koSegments('이 떡볶이 생각보다 조금 매워요!'),
      meaning: 'This tteokbokki is a little spicier than I expected!',
      miniPattern: ['맵다 → 매워요', '덥다 → 더워요', '춥다 → 추워요', '고맙다 → 고마워요'],
    },
    {
      id: 'conj_ko_d_irreg',
      language: 'ko',
      infinitive: '걷다 (to walk)',
      tenseLabel: 'ㄷ-irregular (ㄷ → ㄹ)',
      pronoun: 'Spoken shift',
      promptSentence: '날씨가 좋아서 한강을 천천히 ___.',
      answerForm: '걸어요',
      fullSentence: '날씨가 좋아서 한강을 천천히 걸어요.',
      fullSegments: koSegments('날씨가 좋아서 한강을 천천히 걸어요.'),
      meaning: 'The weather is nice, so I walk slowly by the Han River.',
      miniPattern: ['걷다 → 걸어요', '듣다 → 들어요', '묻다 → 물어요', '걷다 → 걸었어요'],
    },
    {
      id: 'conj_ko_l_drop',
      language: 'ko',
      infinitive: '살다 (to live)',
      tenseLabel: 'ㄹ-stem & ㄹ-drop (살아요 / 사세요)',
      pronoun: 'Spoken shift',
      promptSentence: '민지는 서울 연남동에 ___!',
      answerForm: '살아요',
      fullSentence: '민지는 서울 연남동에 살아요!',
      fullSegments: koSegments('민지는 서울 연남동에 살아요!'),
      meaning: 'Minji lives in Yeonnam-dong, Seoul!',
      miniPattern: [
        '살다 → 살아요',
        '살다 → 사세요 (ㄹ drops before ㅅ)',
        '살다 → 사는 곳 (ㄹ drops before ㄴ)',
        '알다 → 알아요 / 아세요',
      ],
    },
    {
      id: 'conj_ko_banmal',
      language: 'ko',
      infinitive: '먹다 (to eat)',
      tenseLabel: 'Close friend (해요체 → 반말)',
      pronoun: '반말 · drop 요',
      promptSentence: '배고프지? 같이 떡볶이 ___!',
      answerForm: '먹어',
      fullSentence: '배고프지? 같이 떡볶이 먹어!',
      fullSegments: koSegments('배고프지? 같이 떡볶이 먹어!'),
      meaning: "You're hungry, right? Eat some tteokbokki with me!",
      miniPattern: ['먹어요 → 먹어', '가요 → 가', '좋아해요 → 좋아해', '괜찮아요 → 괜찮아'],
    },
  ],
  accentCards: [
    {
      id: 'accent_ko_triplets',
      focusLabel: '3-Way Consonants · Plain / Aspirated / Tense',
      contrastPair: '불 (fire) · 풀 (grass) · 뿔 (horn)',
      targetPhrase: '불, 풀, 뿔! 불빛 아래 풀밭이 진짜 예뻐요.',
      segments: koSegments('불, 풀, 뿔! 불빛 아래 풀밭이 진짜 예뻐요.'),
      phoneticCue: '불 (soft air) · 풀 (strong puff) · 뿔 (tight zero-air snap)',
      mouthFeelCue:
        'Hold your palm right in front of your lips: feel a gentle breeze on 불, a big warm air puff on 풀, and almost zero air as your lips pop tightly on 뿔.',
      meaning: 'Fire, grass, horn! The grassy field under the lights is so pretty.',
    },
    {
      id: 'accent_ko_palatalization',
      focusLabel: 'Palatalization · 구개음화',
      contrastPair: '같이 → [가치] (ㅌ + 이 → 치)',
      targetPhrase: '소금빵 하나도 같이 주세요!',
      segments: koSegments('소금빵 하나도 같이 주세요!'),
      phoneticCue: '같이 → [가치]',
      mouthFeelCue:
        'Skip the hard "t" completely — when ㅌ meets 이, slide your tongue blade up against the roof of your mouth so 같이 glides out cleanly as [가치].',
      meaning: 'One salt bread with that too, please!',
    },
    {
      id: 'accent_ko_nasalization',
      focusLabel: 'Nasalization · 비음화',
      contrastPair: '국물 → [궁물] (ㄱ + ㅁ → ㅇ + ㅁ)',
      targetPhrase: '따뜻한 오뎅 국물 한 컵 주세요.',
      segments: koSegments('따뜻한 오뎅 국물 한 컵 주세요.'),
      phoneticCue: '국물 → [궁물] (soft "ng" before m)',
      mouthFeelCue:
        'Never release a choppy "k" before 물 — let the back of your tongue hum softly into an "ng" through your nose so 국물 melts effortlessly into [궁물].',
      meaning: 'One cup of warm fish-cake broth, please.',
    },
    {
      id: 'accent_ko_liaison',
      focusLabel: 'Smooth Liaison · 연음',
      contrastPair: '걸었어요 → [거러써요]',
      targetPhrase: '저녁에 한강에서 천천히 걸었어요.',
      segments: koSegments('저녁에 한강에서 천천히 걸었어요.'),
      phoneticCue: '걸었어요 → [거러써요] (ㄹ taps cleanly into 어)',
      mouthFeelCue:
        'Carry ㄹ straight across into 어 with one feather-light tongue-tip tap, then let ㅆ glide forward into 어요 so it flows in one smooth wave as [거러써요].',
      meaning: 'I walked slowly by the Han River in the evening.',
    },
    {
      id: 'accent_ko_h_aspiration',
      focusLabel: 'ㅎ Aspiration · 거센소리되기',
      contrastPair: '좋다 → [조타] (ㅎ + ㄷ → ㅌ)',
      targetPhrase: '여기 분위기 진짜 좋다!',
      segments: koSegments('여기 분위기 진짜 좋다!'),
      phoneticCue: '좋다 → [조타] (breathy "t" pop)',
      mouthFeelCue:
        'Let the soft breath of ㅎ fuse directly into ㄷ to create a crisp, airy ㅌ — say [조타] in two buoyant beats instead of pausing between syllables.',
      meaning: 'This place has such a great vibe!',
    },
    {
      id: 'accent_ko_vowels',
      focusLabel: 'Vowel Shapes · 어/오 & 으/우',
      contrastPair: '어 (open) vs. 오 (round) · 으 (flat) vs. 우 (pout)',
      targetPhrase: '오늘 저녁에 우리 음악 들으면서 커피 마셔요.',
      segments: koSegments('오늘 저녁에 우리 음악 들으면서 커피 마셔요.'),
      phoneticCue: '오 (round) · 어 (open unrounded) · 으 (flat smile) · 우 (tight pout)',
      mouthFeelCue:
        'Watch your lip shapes: drop your jaw gently with relaxed unrounded lips for 어 (저녁), push lips into a tight circle for 오 (오늘), pull lips flat sideways for 으 (음악), and pout forward for 우 (우리).',
      meaning: "Tonight let's listen to music and drink coffee together.",
    },
  ],
  offlineEchoDemoCoach: koOfflineEchoDemoCoach,
};
