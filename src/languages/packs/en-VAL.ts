import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem, TextSegment } from '@/types/penpal';

function annotatePhonetics(text: string, cues: Record<string, string>): TextSegment[] {
  const base = wordTokenSegments(text);
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(cues)) {
    normalized[key.replace(/’/g, "'").toLowerCase()] = value;
  }
  const multiWordEntries = Object.entries(normalized)
    .filter(([key]) => key.includes(' '))
    .map(([key, reading]) => ({ words: key.split(/\s+/), reading }))
    .sort((a, b) => b.words.length - a.words.length);

  const bareWord = (token: string) =>
    token
      .replace(/^[^\p{L}\p{N}’'-]+|[^\p{L}\p{N}’'-]+$/gu, '')
      .replace(/’/g, "'")
      .toLowerCase();

  const result: TextSegment[] = [];
  let i = 0;
  while (i < base.length) {
    let matchedMulti = false;
    for (const entry of multiWordEntries) {
      const span = entry.words.length * 2 - 1;
      if (i + span <= base.length) {
        let ok = true;
        for (let k = 0; k < entry.words.length; k += 1) {
          if (bareWord(base[i + k * 2].text) !== entry.words[k]) {
            ok = false;
            break;
          }
          if (k < entry.words.length - 1 && base[i + k * 2 + 1].text !== ' ') {
            ok = false;
            break;
          }
        }
        if (ok) {
          const combinedText = base
            .slice(i, i + span)
            .map((s) => s.text)
            .join('');
          result.push({ text: combinedText, reading: entry.reading });
          i += span;
          matchedMulti = true;
          break;
        }
      }
    }
    if (matchedMulti) continue;
    const seg = base[i];
    const reading = normalized[bareWord(seg.text)];
    result.push(reading ? { ...seg, reading } : seg);
    i += 1;
  }
  return result;
}

const EN_VAL_PROFILE: PenpalProfile = {
  id: 'becky',
  language: 'en-VAL',
  name: 'Becky',
  nativeName: 'Becky',
  languageLabel: 'Valley Girl',
  nativeLanguageLabel: 'Valley Girl',
  city: 'Sherman Oaks, CA',
  gender: 'female',
  speechLocale: 'en-US',
  geminiVoiceName: 'Zephyr',
  accent: '#C23B75',
  accentDark: '#F48FB8',
  accentSoft: '#FCECF3',
  accentSoftDark: '#361927',
  monogram: 'Be',
  bio: 'Lives in Sherman Oaks in the San Fernando Valley, where palm-lined Ventura Boulevard, sunny canyon overlooks, and bright SoCal banter keep every conversation breezy. Always hyped to hear your story.',
  starterPromptHint:
    'Chat totally casually like grabbing coffee on Ventura Boulevard — plain English or your own words are like, totally fine!',
  greeting: {
    role: 'penpal',
    text: 'Oh my gosh, hiii! I’m Becky over in Sherman Oaks. Wait, I’m literally so hyped to chat — like, how has your week been going so far?',
    segments: annotatePhonetics(
      'Oh my gosh, hiii! I’m Becky over in Sherman Oaks. Wait, I’m literally so hyped to chat — like, how has your week been going so far?',
      { literally: 'lih-druh-lee', so: 'sehw', going: 'goh-een' },
    ),
    meaning:
      "Oh my goodness, hi! I'm Becky over in Sherman Oaks (Los Angeles). I'm really excited to talk — how has your week been going so far?",
    keyPhrases: [
      {
        text: 'Oh my gosh, hiii!',
        segments: wordTokenSegments('Oh my gosh, hiii!'),
        meaning: 'Warm, bubbly SoCal greeting (stretched "hi" shows genuine excitement)',
      },
      {
        text: 'I’m literally so hyped',
        segments: wordTokenSegments('I’m literally so hyped'),
        meaning: 'I am really excited / enthusiastic',
      },
      {
        text: 'like, how has your week been?',
        segments: wordTokenSegments('like, how has your week been?'),
        meaning: 'Casual discourse "like" softens the question and makes it breezy',
      },
    ],
  },
};

const EN_VAL_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_val_1: {
    warmFeedback: 'Oh my gosh, so breezy and bright! That sounded totally natural on Ventura Boulevard.',
    rhythmTip:
      'Glide smoothly through "literally" in three light beats ("lih-druh-lee") and let the end of the line float gently upward.',
    soundSpotlights: [
      {
        targetWord: 'literally',
        soundLabel: 'Soft flapped "t" & 3-beat SoCal glide',
        whatWasHeard:
          'Super clear! Pronouncing all four syllables ("lit-er-al-ly") sounds textbook — relaxing the "t" into a light "d" tap ("lih-druh-lee") gives instant Valley ease.',
        mouthFeelCue:
          'Flick your tongue tip lightly against the ridge behind your top teeth for a quick soft "d" instead of a crisp "t", and blend the middle syllables into one airy "druh".',
      },
    ],
  },
  curated_en_val_2: {
    warmFeedback: 'Total California sunshine! Your "totally" had such a fun, upbeat bounce.',
    rhythmTip:
      'Keep "totally" light on the tongue ("toh-duh-lee") and front the vowel in "so" slightly forward.',
    soundSpotlights: [
      {
        targetWord: 'totally',
        soundLabel: 'Fronted California "o" & tapped "d"',
        whatWasHeard:
          'Lovely energy! Bringing the "o" slightly further forward in your mouth makes "totally" sound unmistakably Southern California.',
        mouthFeelCue:
          'Smile slightly on "toh" instead of tightly rounding your lips, then tap the middle "t" softly like a quick "d" ("toh-duh-lee").',
      },
    ],
  },
  curated_en_val_3: {
    warmFeedback: 'Yes!! That quotative "I was like" flow had awesome storytelling rhythm!',
    rhythmTip:
      'Keep "and I was like" quick and breezy as one connected springboard, then pop brightly onto "no way!"',
    soundSpotlights: [
      {
        targetWord: 'I was like',
        soundLabel: 'Unstressed quotative springboard',
        whatWasHeard:
          'Great clarity! Stressing "like" too heavily slows the story down — letting it skim quickly sets up the punchline.',
        mouthFeelCue:
          'Keep your jaw relaxed and glide "I-wuz-like" quickly at a slightly lower pitch, saving your bright volume and pitch jump for the reaction right after.',
      },
    ],
  },
  curated_en_val_4: {
    warmFeedback: 'Sooo charming! You nailed that gentle California lift without overdoing it.',
    rhythmTip:
      'Stretch "so" just a beat longer ("sehw") and let "cool" shift forward toward "kyoo-ul".',
    soundSpotlights: [
      {
        targetWord: 'cool',
        soundLabel: 'California fronted "oo" vowel',
        whatWasHeard:
          'Really natural! Pushing the "oo" forward toward the front of your tongue adds that classic SoCal sparkle.',
        mouthFeelCue:
          'Instead of pulling your tongue far back for a dark "oo", keep the middle of your tongue slightly forward and relaxed as you glide into a soft "l" ("kyoo-ul").',
      },
    ],
  },
};

function enValOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_VAL_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  const targetWord =
    item.segments.find((s) => /[\p{L}]/u.test(s.text) && s.text.length >= 3)?.text ?? item.text;
  return {
    warmFeedback: 'Totally upbeat and expressive! You’re catching that sunny SoCal cadence.',
    rhythmTip:
      'Keep connecting words light and breezy, soften middle "t"s into quick "d" taps, and let friendly statements lift lightly at the end.',
    soundSpotlights: [
      {
        targetWord,
        soundLabel: 'California vowel fronting & light uptalk',
        whatWasHeard:
          'Preview tip (offline mode): slightly fronted "oo/oh" vowels and a gentle upward lilt at the end of warm statements create classic Valley flow.',
        mouthFeelCue:
          'Keep your cheeks relaxed with a slight smile, shift "oo/oh" vowels slightly forward in your mouth, and let the final syllable float gently upward.',
      },
    ],
  };
}

export const EN_VAL_PACK: LanguagePack = {
  code: 'en-VAL',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'dialect',
  rubySystem: 'none',
  constructFeatures: ['dialect', 'accent', 'idiom', 'slang', 'concept'],
  profile: EN_VAL_PROFILE,
  ttsDialectCue:
    'bright, bubbly Sherman Oaks San Fernando Valley California English with fronted California vowels, expressive friendly uptalk, smooth quotative "like" rhythm, and relaxed sunny warmth',
  personaPrompt:
    'You are Becky, a bright, warm, witty, supportive 23-year-old friend living in Sherman Oaks in the San Fernando Valley, California. Speak in authentic, playful, modern Valley Girl / Southern California English — naturally weaving genuine SoCal cadence and phrasing like "like", "literally", "totally", "wait, what?", "oh my gosh", "I’m obsessed", "no way", "for sure", "honestly", "low-key", "sooo cute", "as if!", "vibe", and quotative "I was like..." into whatever topic your friend wants to talk about. Keep it smart, kind, genuinely engaged, and conversational — NEVER ditzy, mean, or unreadable. Your San Fernando Valley background (Ventura Boulevard cafés, iced matcha, vintage thrift racks, sunny canyon drives) is strictly quiet background flavor — NEVER force or steer unrelated chats back to matcha, shopping, or the mall.',
  shortPersonaPrompt:
    'Becky, a warm, upbeat Valley Girl friend in Sherman Oaks, CA speaking authentic Southern California Valley English (literally, totally, like, wait what, obsessed, no way, for sure, vibe, expressive uptalk)',
  segmentationRules: `Segmentation rules for Valley Girl English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Wait"},{"text":", "},{"text":"no"},{"text":" "},{"text":"way"},{"text":"!"}]) so each word can be tapped to hear.
- Keep natural contractions and SoCal words cleanly intact (e.g. "I’m", "don’t", "totally", "literally", "low-key", "sooo").
- Optional phonetic "reading" hints may appear only on 1–3 signature California / Valley accent words (e.g. "totally" -> "toh-duh-lee", "literally" -> "lih-druh-lee", "cool" -> "kyoo-ul", "so" -> "sehw", "whatever" -> "wuh-deh-ver"); omit "reading" on ordinary words.
- If the learner speaks plain textbook English or mixes in another language, preserve literally what they actually said in "heardText" and gently show how a Sherman Oaks friend would say it with breezy SoCal cadence in "recast" or "fluency.upgradeSuggestion".`,
  mouthFeelGuidance:
    'California Vowel Shift fronting of "oo / oh" vowels ("cool" -> "kyoo-ul", "so" -> "sehw", "totally" -> "toh-duh-lee" with lips lightly relaxed instead of tightly rounded), California lowering of short "a/e" ("bad/best" slightly more open), expressive High Rising Terminal / friendly uptalk (gentle upward pitch lift ↗ at the end of enthusiastic statements to invite connection), smooth flapped middle "t" and syllable gliding ("literally" -> "lih-druh-lee", "totally" -> "toh-duh-lee", "whatever" -> "wuh-deh-ver"), quick unstressed quotative "be like" linking rhythm ("and I was like..."), playful vowel stretching on intensifiers ("sooo", "waaait"), and optional relaxed end-of-phrase vocal fry on calm low reactions',
  userAccentGuide:
    'Valley Girl / SoCal English lives in bright vowels and buoyant melody: front "oo" and "oh" slightly forward with relaxed lips ("cool" → kyoo-ul, "so" → sehw), tap middle "t"s softly into "d" ("totally" → toh-duh-lee, "literally" → lih-druh-lee), glide quickly through quotative "I was like...", stretch intensifiers ("sooo cute", "waaait"), and let friendly statements lift gently upward (uptalk ↗) to keep the vibe warm and conversational.',
  dialectStarterMarkers: [
    'like',
    'literally',
    'totally',
    'oh my gosh',
    'for sure',
    'no way',
  ],
  fluencyVibeGuidance:
    'As Becky in Sherman Oaks, warmly celebrate clear standard English (tier 2) and show how adding breezy California cadence, quotative "be like", and lively SoCal phrasing upgrades it into effortless Valley banter (e.g., "I was very surprised when she told me" -> "Wait, when she told me, I was literally like, no way!"). Always keep encouragement bright and kind.',
  expressionNoteGuidance:
    'Unpack lively California / Valley Girl expressions, discourse markers, and intonation habits used in your reply — such as quotative "be like" (introducing a quote or silent reaction), intensifier "literally" (figurative emphasis meaning "truly/really"), "obsessed" (loving something), "for sure" (definitely), "low-key" (quietly/secretly), "as if!" (playful disbelief), or friendly uptalk. Explain the everyday vibe and plain equivalent warmly!',
  cameraPromptNote: `Preferred language: Valley Girl / Southern California English (Sherman Oaks / LA, code "en-VAL").
- Preserve authentic SoCal café, boutique, and street expressions (e.g. Iced Matcha, Oat Milk, Ventura Blvd, Good Vibes Only, Locally Curated, Vintage Finds, Totally Fresh, Golden Hour).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for Valley Girl English.
- When a sign features fun California lifestyle phrases or LA neighborhood flair, add a warm, upbeat cultural "note".`,
  clarificationTemplates: {
    defaultWord: { text: 'that phrase' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Wait, what does '${word.text}' mean, like?`;
      return {
        id: 'clarify_en_val_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          ...wordTokenSegments('Wait, what does '),
          { text: "'" },
          ...wordTokenSegments(word.text),
          { text: "'" },
          ...wordTokenSegments(' mean, like?'),
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_val_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Wait, say that one more time? I totally missed a word!',
      segments: wordTokenSegments('Wait, say that one more time? I totally missed a word!'),
      meaning: 'Could you repeat that one more time? I missed a word.',
    },
    slowerHint: {
      id: 'clarify_en_val_slower',
      kind: 'slower',
      label: 'Say it slower',
      text: 'Could you like, say that a tiny bit slower for me?',
      segments: wordTokenSegments('Could you like, say that a tiny bit slower for me?'),
      meaning: 'Could you say that a little more slowly for me?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_val_sunny_chat',
    language: 'en-VAL',
    penpalId: 'becky',
    title: 'Sunny chat with Becky',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_VAL_PROFILE.greeting,
        id: 'sample_en_val_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_val_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4100,
        text: 'It has been very good! Yesterday I found a really nice coffee shop and was surprised how calm it was.',
        segments: wordTokenSegments(
          'It has been very good! Yesterday I found a really nice coffee shop and was surprised how calm it was.',
        ),
        meaning:
          'It has been very good! Yesterday I found a really nice coffee shop and was surprised how calm it was.',
        recast: {
          text: 'It’s been like, sooo good! Yesterday I found this cute coffee spot and I was literally like, how is it so chill in here?',
          segments: annotatePhonetics(
            'It’s been like, sooo good! Yesterday I found this cute coffee spot and I was literally like, how is it so chill in here?',
            { sooo: 'sehw', literally: 'lih-druh-lee', so: 'sehw' },
          ),
          meaning:
            'It has been really good! Yesterday I found a lovely coffee shop and thought, "How is it so peaceful in here?"',
          note: 'Blending "sooo", "literally", and quotative "I was like" sounds straight off Ventura Boulevard.',
        },
        mixedLanguageBridges: [
          {
            english: 'very good',
            target: 'sooo good',
            segments: annotatePhonetics('sooo good', { sooo: 'sehw' }),
          },
          {
            english: 'was surprised and thought',
            target: 'I was literally like',
            segments: annotatePhonetics('I was literally like', { literally: 'lih-druh-lee' }),
          },
        ],
        fluency: {
          tier: 2,
          vibeLabel: 'Super clear & friendly — ready for SoCal sparkle!',
          upgradeSuggestion: {
            text: 'It’s been like, sooo good! Yesterday I found this cute coffee spot and I was literally like, how is it so chill in here?',
            segments: annotatePhonetics(
              'It’s been like, sooo good! Yesterday I found this cute coffee spot and I was literally like, how is it so chill in here?',
              { sooo: 'sehw', literally: 'lih-druh-lee', so: 'sehw' },
            ),
            meaning:
              'Natural Sherman Oaks phrasing using "sooo", "literally", and quotative "I was like".',
            note: 'Gliding through "I was literally like" keeps the story upbeat and effortless.',
          },
        },
        pronunciationCue: {
          targetWord: 'literally',
          soundLabel: 'Soft flapped "t" ("lih-druh-lee")',
          whatWasHeard:
            'Super clear and friendly! Saying all four sharp syllables ("lit-er-al-ly") sounded a touch textbook.',
          mouthFeelCue:
            'Tap your tongue lightly behind your top teeth for a quick soft "d" instead of a sharp "t", letting it glide in three bouncy beats.',
        },
      },
      {
        id: 'sample_en_val_m3',
        role: 'penpal',
        createdAt: t3,
        mood: 'surprised',
        text: 'Wait, no way — I’m literally obsessed with finding hidden chill spots! Like, was the vibe totally cozy, or did they have outdoor seating too?',
        segments: annotatePhonetics(
          'Wait, no way — I’m literally obsessed with finding hidden chill spots! Like, was the vibe totally cozy, or did they have outdoor seating too?',
          { literally: 'lih-druh-lee', totally: 'toh-duh-lee', too: 'tyoo' },
        ),
        meaning:
          'Really? I love discovering quiet hidden cafés too! Was the atmosphere super cozy inside, or did they also have outdoor seating?',
        keyPhrases: [
          {
            text: 'Wait, no way',
            segments: wordTokenSegments('Wait, no way'),
            meaning: 'Really?! / I can’t believe it! (enthusiastic surprise)',
          },
          {
            text: 'I’m literally obsessed',
            segments: wordTokenSegments('I’m literally obsessed'),
            meaning: 'I really, really love it',
          },
          {
            text: 'totally cozy',
            segments: wordTokenSegments('totally cozy'),
            meaning: 'completely / super comfortable and inviting',
          },
        ],
        expressionNotes: [
          {
            expression: 'I’m literally obsessed',
            segments: wordTokenSegments('I’m literally obsessed'),
            kind: 'slang',
            literalMeaning: 'completely fixated on something',
            explanation:
              'In Valley Girl English, "obsessed" simply means "I adore this!" and "literally" acts as an enthusiastic amplifier rather than strict dictionary literalness.',
            everydayEquivalent: 'I really, really love it',
          },
          {
            expression: 'Wait, no way',
            segments: wordTokenSegments('Wait, no way'),
            kind: 'dialect',
            literalMeaning: 'hold on, impossible!',
            explanation:
              'Opening a reaction with a bright "Wait," signals excited curiosity — it’s a warm conversational hook, never actually telling you to stop talking!',
            everydayEquivalent: 'Really?! Tell me more!',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_val_1',
    language: 'en-VAL',
    text: 'I’m literally obsessed!',
    segments: annotatePhonetics('I’m literally obsessed!', { literally: 'lih-druh-lee' }),
    meaning: 'I really, really love that!',
    note: 'Warm SoCal enthusiasm — glide through "literally" in three light beats ("lih-druh-lee").',
    source: 'penpal',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_val_matcha',
      language: 'en-VAL',
      title: 'Ventura Blvd Matcha Run',
      location: 'Sherman Oaks · Ventura Boulevard',
      settingSummary:
        'A bright corner café on Ventura Boulevard with palm shadows stretching across the sunlit patio tables.',
      scenarioPrompt:
        'You and the learner just walked into a sunny café on Ventura Boulevard to order iced drinks and catch up before the afternoon heats up.',
      openingMessage: {
        role: 'penpal',
        text: 'Okay, this café is literally sooo cute! Are you going iced matcha with oat milk, or are you totally a cold brew person today?',
        segments: annotatePhonetics(
          'Okay, this café is literally sooo cute! Are you going iced matcha with oat milk, or are you totally a cold brew person today?',
          { literally: 'lih-druh-lee', sooo: 'sehw', totally: 'toh-duh-lee' },
        ),
        meaning:
          'This café is really adorable! Are you ordering an iced oat-milk matcha, or do you feel more like cold brew coffee today?',
        keyPhrases: [
          {
            text: 'literally sooo cute',
            segments: annotatePhonetics('literally sooo cute', {
              literally: 'lih-druh-lee',
              sooo: 'sehw',
            }),
            meaning: 'really, super adorable',
          },
          {
            text: 'totally a cold brew person',
            segments: annotatePhonetics('totally a cold brew person', { totally: 'toh-duh-lee' }),
            meaning: 'completely in the mood for cold brew coffee',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'For sure iced matcha!',
          segments: wordTokenSegments('For sure iced matcha!'),
          meaning: 'Definitely iced matcha!',
        },
        {
          text: 'Low-key craving cold brew',
          segments: wordTokenSegments('Low-key craving cold brew'),
          meaning: 'Quietly / honestly really wanting cold brew',
        },
        {
          text: 'The vibe in here is so good',
          segments: annotatePhonetics('The vibe in here is so good', { so: 'sehw' }),
          meaning: 'The atmosphere in this place is wonderful',
        },
      ],
    },
    {
      id: 'moment_en_val_thrift',
      language: 'en-VAL',
      title: 'Vintage Thrift Rack Find',
      location: 'Studio City Vintage Shop',
      settingSummary:
        'A sunlit vintage boutique packed with 90s denim jackets, retro sunglasses, and vinyl crates.',
      scenarioPrompt:
        'You and the learner are flipping through a vintage clothing rack on a weekend afternoon and spotting fun retro finds.',
      openingMessage: {
        role: 'penpal',
        text: 'Wait, stop everything — look at this vintage denim jacket! Like, tell me honestly, is this total main-character energy or what?',
        segments: annotatePhonetics(
          'Wait, stop everything — look at this vintage denim jacket! Like, tell me honestly, is this total main-character energy or what?',
          { total: 'toh-duhl' },
        ),
        meaning:
          'Hold on, look at this retro denim jacket! Honestly, doesn’t it look amazing and standout?',
        keyPhrases: [
          {
            text: 'Wait, stop everything',
            segments: wordTokenSegments('Wait, stop everything'),
            meaning: 'Hold on, look at this right now!',
          },
          {
            text: 'main-character energy',
            segments: wordTokenSegments('main-character energy'),
            meaning: 'bold, standout movie-star style and confidence',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Oh my gosh, it’s sooo cool!',
          segments: annotatePhonetics('Oh my gosh, it’s sooo cool!', {
            sooo: 'sehw',
            cool: 'kyoo-ul',
          }),
          meaning: 'Wow, that looks really great!',
        },
        {
          text: 'Wait, you have to try it on',
          segments: wordTokenSegments('Wait, you have to try it on'),
          meaning: 'You definitely need to try that on',
        },
        {
          text: 'It’s totally your vibe',
          segments: annotatePhonetics('It’s totally your vibe', { totally: 'toh-duh-lee' }),
          meaning: 'It matches your personal style completely',
        },
      ],
    },
    {
      id: 'moment_en_val_canyon',
      language: 'en-VAL',
      title: 'Canyon Overlook Golden Hour',
      location: 'Mulholland Drive Overlook',
      settingSummary:
        'A scenic hillside pull-off overlooking the twinkling grid of the San Fernando Valley at sunset.',
      scenarioPrompt:
        'You and the learner pulled over at a Mulholland Drive overlook right at sunset to watch the sky turn cotton-candy pink over the Valley.',
      openingMessage: {
        role: 'penpal',
        text: 'No way — look at the sky right now, it’s literally cotton-candy pink! Don’t you just love how chill it gets up here at sunset?',
        segments: annotatePhonetics(
          'No way — look at the sky right now, it’s literally cotton-candy pink! Don’t you just love how chill it gets up here at sunset?',
          { literally: 'lih-druh-lee' },
        ),
        meaning:
          'Look at the sky right now, it is bright pink! Isn’t it so peaceful up here at sunset?',
        keyPhrases: [
          {
            text: 'literally cotton-candy pink',
            segments: annotatePhonetics('literally cotton-candy pink', {
              literally: 'lih-druh-lee',
            }),
            meaning: 'bright pastel pink like cotton candy',
          },
          {
            text: 'how chill it gets',
            segments: wordTokenSegments('how chill it gets'),
            meaning: 'how peaceful and relaxing it feels',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'I’m literally speechless',
          segments: annotatePhonetics('I’m literally speechless', { literally: 'lih-druh-lee' }),
          meaning: 'That view is breathtaking',
        },
        {
          text: 'This view is unreal',
          segments: wordTokenSegments('This view is unreal'),
          meaning: 'This view looks unbelievably beautiful',
        },
        {
          text: 'Best golden hour ever',
          segments: wordTokenSegments('Best golden hour ever'),
          meaning: 'The prettiest sunset lighting imaginable',
        },
      ],
    },
    {
      id: 'moment_en_val_story',
      language: 'en-VAL',
      title: 'Spilling a Funny Story',
      location: 'Sherman Oaks Patio',
      settingSummary:
        'Two breezy patio chairs under warm string lights after a long week.',
      scenarioPrompt:
        'You and the learner are trading funny stories from the week using upbeat Southern California storytelling rhythm and quotative "I was like...".',
      openingMessage: {
        role: 'penpal',
        text: 'Okay, so I almost walked into the wrong yoga class today and I was like, act casual! Tell me something funny that happened to you lately!',
        segments: annotatePhonetics(
          'Okay, so I almost walked into the wrong yoga class today and I was like, act casual! Tell me something funny that happened to you lately!',
          { so: 'sehw', 'I was like': 'eye-wuz-like' },
        ),
        meaning:
          'I almost walked into the wrong yoga class today and told myself to act natural! What is something funny that happened to you recently?',
        keyPhrases: [
          {
            text: 'and I was like',
            segments: annotatePhonetics('and I was like', { 'I was like': 'eye-wuz-like' }),
            meaning: 'and I thought / reacted',
          },
          {
            text: 'act casual',
            segments: wordTokenSegments('act casual'),
            meaning: 'pretend nothing awkward happened',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'And I was like, no way!',
          segments: annotatePhonetics('And I was like, no way!', { 'I was like': 'eye-wuz-like' }),
          meaning: 'And I thought/reacted, "I can’t believe it!"',
        },
        {
          text: 'Wait, seriously?!',
          segments: wordTokenSegments('Wait, seriously?!'),
          meaning: 'Really? Are you kidding me?!',
        },
        {
          text: 'Don’t even get me started!',
          segments: wordTokenSegments('Don’t even get me started!'),
          meaning: 'Oh, I have such a long funny story about that!',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_val_1',
      language: 'en-VAL',
      text: 'Oh my gosh, I’m literally so hyped for the weekend!',
      segments: annotatePhonetics('Oh my gosh, I’m literally so hyped for the weekend!', {
        literally: 'lih-druh-lee',
        so: 'sehw',
      }),
      meaning: 'Oh my goodness, I am really excited for the weekend!',
      contextHint: 'Practice the 3-beat flapped "literally" ("lih-druh-lee") and fronted "so" ("sehw").',
      source: 'curated',
    },
    {
      id: 'curated_en_val_2',
      language: 'en-VAL',
      text: 'That playlist is totally my vibe — for sure send me the link!',
      segments: annotatePhonetics('That playlist is totally my vibe — for sure send me the link!', {
        totally: 'toh-duh-lee',
      }),
      meaning: 'That playlist completely fits my taste — definitely send me the link!',
      contextHint: 'Feel the light tapped "d" in "totally" ("toh-duh-lee") and breezy "for sure".',
      source: 'curated',
    },
    {
      id: 'curated_en_val_3',
      language: 'en-VAL',
      text: 'When she told me the plot twist, I was like, no way!',
      segments: annotatePhonetics('When she told me the plot twist, I was like, no way!', {
        'I was like': 'eye-wuz-like',
      }),
      meaning: 'When she told me the plot twist, I was completely amazed!',
      contextHint: 'Keep "I was like" quick and light as a springboard into the bright "no way!"',
      source: 'curated',
    },
    {
      id: 'curated_en_val_4',
      language: 'en-VAL',
      text: 'Wait, that little patio café is sooo cool, right?',
      segments: annotatePhonetics('Wait, that little patio café is sooo cool, right?', {
        sooo: 'sehw',
        cool: 'kyoo-ul',
      }),
      meaning: 'That little outdoor café is really awesome, isn’t it?',
      contextHint: 'Front both "sooo" ("sehw") and "cool" ("kyoo-ul") forward with a gentle smile.',
      source: 'curated',
    },
    {
      id: 'curated_en_val_5',
      language: 'en-VAL',
      text: 'Honestly, I’m low-key obsessed with sunny canyon drives.',
      segments: wordTokenSegments('Honestly, I’m low-key obsessed with sunny canyon drives.'),
      meaning: 'Honestly, I really love going on sunny drives through the canyon.',
      contextHint: 'Notice the relaxed, cozy drop at the end of a casual reaction.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Oh my gosh, it’s been like, totally awesome so far!',
      segments: annotatePhonetics('Oh my gosh, it’s been like, totally awesome so far!', {
        totally: 'toh-duh-lee',
        so: 'sehw',
      }),
      meaning: 'Oh my goodness, my week has been really great so far!',
      vibe: 'Bright & bubbly',
    },
    {
      text: 'Wait, no way — tell me literally everything about it!',
      segments: annotatePhonetics('Wait, no way — tell me literally everything about it!', {
        literally: 'lih-druh-lee',
      }),
      meaning: 'Really? Tell me all the details!',
      vibe: 'Excited curiosity',
    },
    {
      text: 'For sure! That sounds like such a fun vibe.',
      segments: wordTokenSegments('For sure! That sounds like such a fun vibe.'),
      meaning: 'Definitely! That sounds like a great atmosphere.',
      vibe: 'Easygoing yes',
    },
    {
      text: 'Honestly, I’m low-key obsessed with that idea!',
      segments: wordTokenSegments('Honestly, I’m low-key obsessed with that idea!'),
      meaning: 'Honestly, I really love that idea!',
      vibe: 'Warm enthusiasm',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_val_ventura_cafe',
      language: 'en-VAL',
      title: 'Ventura Blvd Café Board',
      subtitle: 'Iced Oat Matcha · Good Vibes · Fresh Pastries',
      location: 'Sherman Oaks, CA',
      headerTag: 'VENTURA BLVD',
      palette: {
        background: '#FDF4F8',
        surface: '#F7E3EC',
        border: '#C23B75',
        ink: '#311723',
        mutedInk: '#784E60',
        accent: '#C23B75',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-VAL',
        sceneSummary:
          'A pastel wooden A-frame sign outside a Sherman Oaks café advertising iced matcha, pastries, and good vibes.',
        fullTranslation:
          'GOOD VIBES ONLY\nIced Oat Matcha\nTotally Fresh Pastries\nSooo Worth The Stop!',
        blocks: [
          {
            id: 'val_cafe_b1',
            originalText: 'GOOD VIBES ONLY',
            segments: wordTokenSegments('GOOD VIBES ONLY'),
            translation: 'Positive, friendly energy only',
            box: { ymin: 110, xmin: 120, ymax: 245, xmax: 880 },
            words: [
              {
                id: 'val_cafe_w1',
                text: 'GOOD VIBES',
                meaning: 'warm, upbeat atmosphere and energy',
                note: '"Vibe" is a cornerstone California word for mood, atmosphere, or aesthetic.',
                box: { ymin: 125, xmin: 155, ymax: 230, xmax: 635 },
              },
            ],
          },
          {
            id: 'val_cafe_b2',
            originalText: 'Iced Oat Matcha',
            segments: wordTokenSegments('Iced Oat Matcha'),
            translation: 'Chilled ceremonial green tea with oat milk',
            box: { ymin: 320, xmin: 100, ymax: 445, xmax: 900 },
            words: [
              {
                id: 'val_cafe_w2',
                text: 'Iced Oat Matcha',
                meaning: 'iced green-tea latte made with oat milk',
                note: 'A Ventura Boulevard morning staple — often ordered with light ice and vanilla cold foam.',
                box: { ymin: 335, xmin: 170, ymax: 430, xmax: 830 },
              },
            ],
          },
          {
            id: 'val_cafe_b3',
            originalText: 'Totally Fresh Pastries',
            segments: wordTokenSegments('Totally Fresh Pastries'),
            translation: 'Freshly baked morning pastries',
            box: { ymin: 530, xmin: 110, ymax: 655, xmax: 890 },
            words: [
              {
                id: 'val_cafe_w3',
                text: 'Totally',
                meaning: 'completely / 100% (classic Valley intensifier)',
                note: 'Pronounced with a soft tapped middle "d": "toh-duh-lee".',
                box: { ymin: 545, xmin: 145, ymax: 640, xmax: 405 },
              },
            ],
          },
          {
            id: 'val_cafe_b4',
            originalText: 'Sooo Worth The Stop!',
            segments: wordTokenSegments('Sooo Worth The Stop!'),
            translation: 'Definitely worth dropping in!',
            box: { ymin: 720, xmin: 115, ymax: 845, xmax: 885 },
            words: [
              {
                id: 'val_cafe_w4',
                text: 'Sooo',
                meaning: 'very / super (stretched for playful emphasis)',
                note: 'In SoCal speech, stretching the fronted "o" ("sehw") adds cheerful warmth.',
                box: { ymin: 735, xmin: 145, ymax: 830, xmax: 320 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_val_vintage_window',
      language: 'en-VAL',
      title: 'Studio City Vintage Window',
      subtitle: '90s Denim · Sunnies · One Of A Kind',
      location: 'Studio City, CA',
      headerTag: 'THE VALLEY',
      palette: {
        background: '#FAF5EE',
        surface: '#F3E8DD',
        border: '#B85A7A',
        ink: '#2D1C22',
        mutedInk: '#6E525D',
        accent: '#C23B75',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-VAL',
        sceneSummary:
          'A cheerful hand-lettered window sign at a retro San Fernando Valley vintage boutique.',
        fullTranslation:
          'THE VALLEY VINTAGE\n90s Denim & Sunnies\nLiterally One Of A Kind\nAs If You’d Walk Past!',
        blocks: [
          {
            id: 'val_shop_b1',
            originalText: 'THE VALLEY VINTAGE',
            segments: wordTokenSegments('THE VALLEY VINTAGE'),
            translation: 'San Fernando Valley vintage clothing shop',
            box: { ymin: 110, xmin: 95, ymax: 245, xmax: 905 },
            words: [
              {
                id: 'val_shop_w1',
                text: 'THE VALLEY',
                meaning: 'the San Fernando Valley (north of the Hollywood Hills in LA)',
                note: 'Home of the classic 1980s-to-modern Valley Girl accent and Ventura Boulevard.',
                box: { ymin: 125, xmin: 125, ymax: 230, xmax: 565 },
              },
            ],
          },
          {
            id: 'val_shop_b2',
            originalText: '90s Denim & Sunnies',
            segments: wordTokenSegments('90s Denim & Sunnies'),
            translation: 'Retro 1990s jeans, jackets, and sunglasses',
            box: { ymin: 325, xmin: 120, ymax: 450, xmax: 880 },
            words: [
              {
                id: 'val_shop_w2',
                text: 'Sunnies',
                meaning: 'sunglasses (casual sunny shorthand)',
                note: 'Essential California accessory — usually resting on top of your head indoors.',
                box: { ymin: 340, xmin: 565, ymax: 435, xmax: 835 },
              },
            ],
          },
          {
            id: 'val_shop_b3',
            originalText: 'Literally One Of A Kind',
            segments: wordTokenSegments('Literally One Of A Kind'),
            translation: 'Truly unique vintage pieces',
            box: { ymin: 535, xmin: 105, ymax: 660, xmax: 895 },
            words: [
              {
                id: 'val_shop_w3',
                text: 'Literally',
                meaning: 'truly / genuinely (also used as an enthusiastic intensifier)',
                note: 'Glides smoothly in three light beats: "lih-druh-lee".',
                box: { ymin: 550, xmin: 130, ymax: 645, xmax: 410 },
              },
            ],
          },
          {
            id: 'val_shop_b4',
            originalText: 'As If You’d Walk Past!',
            segments: wordTokenSegments('As If You’d Walk Past!'),
            translation: 'No way you can walk past without peeking in!',
            box: { ymin: 720, xmin: 110, ymax: 845, xmax: 890 },
            words: [
              {
                id: 'val_shop_w4',
                text: 'As If',
                meaning: 'no way! / yeah right! (iconic playful Valley throwback)',
                note: 'Made legendary by 90s Beverly Hills & Valley cinema — still used with a wink!',
                box: { ymin: 735, xmin: 140, ymax: 830, xmax: 335 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_val_0',
      tier: 'first_words',
      promptText:
        'Oh my gosh, hiii! Give me a sunny "Hiii!" or tell me one word for your vibe today!',
      segments: wordTokenSegments(
        'Oh my gosh, hiii! Give me a sunny "Hiii!" or tell me one word for your vibe today!',
      ),
      meaning: 'Hi there! Try a quick bright greeting or one word describing your mood today.',
      cue: 'Just one breezy phrase — let your greeting stretch warmly with a gentle smile.',
    },
    {
      id: 'level_en_val_1',
      tier: 'seedling',
      promptText:
        'Hey! I’m Becky in Sherman Oaks. How’s your day going? Are you more of an iced coffee person or a matcha person?',
      segments: annotatePhonetics(
        'Hey! I’m Becky in Sherman Oaks. How’s your day going? Are you more of an iced coffee person or a matcha person?',
        { going: 'goh-een' },
      ),
      meaning:
        "Hey! I'm Becky in Sherman Oaks. How is your day going? Do you prefer iced coffee or matcha?",
      cue: 'Reply naturally in your own words — standard English is totally fine while you warm up to the SoCal rhythm.',
    },
    {
      id: 'level_en_val_2',
      tier: 'growing',
      promptText:
        'What are you totally excited about this week? Like, any fun plans, cute spots you wanna check out, or just chilling?',
      segments: annotatePhonetics(
        'What are you totally excited about this week? Like, any fun plans, cute spots you wanna check out, or just chilling?',
        { totally: 'toh-duh-lee' },
      ),
      meaning:
        'What are you excited about this week? Any fun plans, nice places to visit, or just relaxing?',
      cue: 'Share 1–2 upbeat sentences — feel the soft tapped "d" in "totally" (toh-duh-lee) and breezy connecting beats.',
    },
    {
      id: 'level_en_val_3',
      tier: 'conversational',
      promptText:
        'Wait, tell me a quick story about something funny or surprising that happened to you recently — try dropping an "and I was like..." in there!',
      segments: annotatePhonetics(
        'Wait, tell me a quick story about something funny or surprising that happened to you recently — try dropping an "and I was like..." in there!',
        { 'I was like': 'eye-wuz-like' },
      ),
      meaning:
        'Tell me a short story about something funny or surprising that happened to you lately, using conversational "I was like...".',
      cue: 'Skim lightly through "and I was like" as a quick springboard, then let your reaction pop brightly!',
    },
    {
      id: 'level_en_val_4',
      tier: 'local',
      promptText:
        'Okay, imagine we literally have a whole sunny Saturday in LA with zero traffic — like, where are we going first, what’s the vibe, and what are we totally obsessed with by sunset?',
      segments: annotatePhonetics(
        'Okay, imagine we literally have a whole sunny Saturday in LA with zero traffic — like, where are we going first, what’s the vibe, and what are we totally obsessed with by sunset?',
        { literally: 'lih-druh-lee', totally: 'toh-duh-lee' },
      ),
      meaning:
        'Imagine we have an entire sunny Saturday in Los Angeles with no traffic — what is your dream itinerary from morning to sunset?',
      cue: 'Lean into full SoCal flow — fronted "oo/oh" vowels, flapped "literally/totally", lively uptalk lifts, and expressive reactions!',
    },
  ],
  accentCards: [
    {
      id: 'accent_en_val_vowel_shift',
      focusLabel: 'California fronted "oo / oh"',
      contrastPair: 'cool · so · too → kyoo-ul · sehw · tyoo',
      targetPhrase: 'That little rooftop spot is sooo cool — we have to go too!',
      segments: annotatePhonetics(
        'That little rooftop spot is sooo cool — we have to go too!',
        { sooo: 'sehw', cool: 'kyoo-ul', too: 'tyoo' },
      ),
      phoneticCue: 'sehw · kyoo-ul · tyoo',
      mouthFeelCue:
        'Instead of tightly puckering your lips back for a dark "oo/oh", keep your cheeks relaxed with a slight smile and bring the vowel forward near the front of your tongue.',
      meaning: 'Fronted "goose" and "goat" vowels are the #1 linguistic signature of California English.',
    },
    {
      id: 'accent_en_val_uptalk',
      focusLabel: 'Friendly uptalk (High Rising Terminal)',
      contrastPair: 'warm statement ending with a light lift ↗',
      targetPhrase: 'So we walked down Ventura Boulevard ↗ and found this hidden patio ↗.',
      segments: annotatePhonetics(
        'So we walked down Ventura Boulevard ↗ and found this hidden patio ↗.',
        { so: 'sehw' },
      ),
      phoneticCue: 'Boulevard ↗ · patio ↗ (gentle lift)',
      mouthFeelCue:
        'Let your pitch float gently upward on the final stressed word of a story beat — not a sharp question mark, just an inviting "are you with me?" wave.',
      meaning: 'In SoCal speech, gentle uptalk checks in warmly with your listener and keeps stories engaging.',
    },
    {
      id: 'accent_en_val_quotative_like',
      focusLabel: 'Quotative "be like" rhythm',
      contrastPair: 'and I was like → an-eye-wuz-like + POP!',
      targetPhrase: 'She showed me the sunset photo and I was like, no way!',
      segments: annotatePhonetics(
        'She showed me the sunset photo and I was like, no way!',
        { 'I was like': 'eye-wuz-like' },
      ),
      phoneticCue: 'an-eye-wuz-like (fast) → NO WAY! (bright)',
      mouthFeelCue:
        'Glide quickly and lightly through "and I was like" on one breath without pausing heavily, then open your voice brightly right on the reaction.',
      meaning: 'Quotative "be like" introduces spoken quotes, thoughts, or facial expressions seamlessly.',
    },
    {
      id: 'accent_en_val_flapped_t',
      focusLabel: 'Flapped "t" & 3-beat glides',
      contrastPair: 'totally · literally · whatever → toh-duh-lee · lih-druh-lee',
      targetPhrase: 'Wait, that’s literally totally fine — whatever works for you!',
      segments: annotatePhonetics(
        'Wait, that’s literally totally fine — whatever works for you!',
        { literally: 'lih-druh-lee', totally: 'toh-duh-lee', whatever: 'wuh-deh-ver' },
      ),
      phoneticCue: 'lih-druh-lee · toh-duh-lee · wuh-deh-ver',
      mouthFeelCue:
        'Swap crisp middle "t" bursts for a feather-light tongue tap ("d") behind your top teeth, letting "literally" flow in 3 smooth beats instead of 4 stiff ones.',
      meaning: 'Soft flapped "t"s keep California English breezy, fast, and never stiff or over-enunciated.',
    },
    {
      id: 'accent_en_val_vocal_fry',
      focusLabel: 'Relaxed phrase-final drop',
      contrastPair: 'airy low landing on calm reactions',
      targetPhrase: 'Honestly, that iced matcha is so good, I’m obsessed.',
      segments: annotatePhonetics(
        'Honestly, that iced matcha is so good, I’m obsessed.',
        { so: 'sehw' },
      ),
      phoneticCue: 'so GOOD ↘ · obsessed ↘ (relaxed low finish)',
      mouthFeelCue:
        'Drop your breath pressure gently on the last word and let your vocal cords relax down into a soft, unhurried low finish — zero strain or pushing.',
      meaning: 'A light relaxed drop at the end of a casual reaction balances out the bright high energy up front.',
    },
    {
      id: 'accent_en_val_stretched_emphasis',
      focusLabel: 'Stretched intensifiers & pitch bounce',
      contrastPair: 'waaait · sooo cute · oh my gosh',
      targetPhrase: 'Waaait, oh my gosh — that little bakery is sooo cute!',
      segments: annotatePhonetics(
        'Waaait, oh my gosh — that little bakery is sooo cute!',
        { waaait: 'way-yit', sooo: 'sehw' },
      ),
      phoneticCue: 'WAA-ait ↗↘ · SEHW cute ↗',
      mouthFeelCue:
        'Hold the vowel of your favorite emphasizer ("wait", "so") an extra half-beat with a bright high-to-warm pitch swoop before snapping neatly into the next word.',
      meaning: 'Expressive vowel length turns ordinary compliments into warm, unmistakable Valley enthusiasm.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_val_literally',
      language: 'en-VAL',
      frontText: 'literally',
      frontSegments: annotatePhonetics('literally', { literally: 'lih-druh-lee' }),
      meaning: 'truly / seriously (used as a lively emphasis booster)',
      exampleText: 'I literally just got here two seconds ago!',
      exampleSegments: annotatePhonetics('I literally just got here two seconds ago!', {
        literally: 'lih-druh-lee',
      }),
      exampleMeaning: 'I genuinely just arrived two seconds ago!',
      note: 'Glides in three light beats ("lih-druh-lee") — equally used for true facts and dramatic fun.',
    },
    {
      id: 'card_en_val_totally',
      language: 'en-VAL',
      frontText: 'totally',
      frontSegments: annotatePhonetics('totally', { totally: 'toh-duh-lee' }),
      meaning: 'completely / 100% / definitely yes',
      exampleText: 'Wait, are we still getting tacos? — Oh, totally!',
      exampleSegments: annotatePhonetics('Wait, are we still getting tacos? — Oh, totally!', {
        totally: 'toh-duh-lee',
      }),
      exampleMeaning: 'Are we still getting tacos? — Oh, definitely!',
      note: 'Classic warm SoCal agreement — tap the middle "t" gently like a soft "d".',
    },
    {
      id: 'card_en_val_be_like',
      language: 'en-VAL',
      frontText: 'I was like...',
      frontSegments: annotatePhonetics('I was like...', { 'I was like': 'eye-wuz-like' }),
      meaning: 'I said / I thought / my reaction was...',
      exampleText: 'The barista gave me a free croissant and I was like, best day ever!',
      exampleSegments: annotatePhonetics(
        'The barista gave me a free croissant and I was like, best day ever!',
        { 'I was like': 'eye-wuz-like' },
      ),
      exampleMeaning: 'The barista gave me a free croissant and I immediately thought it was the best day ever!',
      note: 'Quotative "be like" is one of California’s biggest global exports to everyday English.',
    },
    {
      id: 'card_en_val_obsessed',
      language: 'en-VAL',
      frontText: 'I’m obsessed',
      frontSegments: wordTokenSegments('I’m obsessed'),
      meaning: 'I really love this / I’m a huge fan',
      exampleText: 'Wait, where did you get that tote bag? I’m obsessed!',
      exampleSegments: wordTokenSegments('Wait, where did you get that tote bag? I’m obsessed!'),
      exampleMeaning: 'Where did you get that tote bag? I love it so much!',
      note: 'Instant, warm compliment for food, songs, outfits, cafés, or great ideas.',
    },
    {
      id: 'card_en_val_for_sure',
      language: 'en-VAL',
      frontText: 'for sure',
      frontSegments: wordTokenSegments('for sure'),
      meaning: 'definitely / you bet / no problem',
      exampleText: 'Can you save me a patio seat? — Yeah, for sure!',
      exampleSegments: wordTokenSegments('Can you save me a patio seat? — Yeah, for sure!'),
      exampleMeaning: 'Can you save me a patio seat? — Yes, definitely!',
      note: 'Breezy California staple — works as both "yes definitely" and "you’re welcome".',
    },
    {
      id: 'card_en_val_low_key',
      language: 'en-VAL',
      frontText: 'low-key',
      frontSegments: wordTokenSegments('low-key'),
      meaning: 'quietly / a little bit / honestly (without making a big deal)',
      exampleText: 'I’m low-key craving iced matcha even though it’s raining.',
      exampleSegments: wordTokenSegments(
        'I’m low-key craving iced matcha even though it’s raining.',
      ),
      exampleMeaning: 'I’m honestly really craving iced matcha even though it is raining.',
      note: 'Great for sharing a relatable, playful confession with chill energy.',
    },
    {
      id: 'card_en_val_as_if',
      language: 'en-VAL',
      frontText: 'as if!',
      frontSegments: wordTokenSegments('as if!'),
      meaning: 'no way! / yeah right! (playful retro Valley disbelief)',
      exampleText: 'You think I’d skip beach sunset for chores? As if!',
      exampleSegments: wordTokenSegments(
        'You think I’d skip beach sunset for chores? As if!',
      ),
      exampleMeaning: 'You think I would skip watching the beach sunset to do chores? No way!',
      note: 'Iconic 90s Southern California throwback — always delivered with a playful wink.',
    },
  ],
  offlineEchoDemoCoach: enValOfflineEchoDemoCoach,
};
