import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const EN_US_PROFILE: PenpalProfile = {
  id: 'maya',
  language: 'en-US',
  name: 'Maya',
  nativeName: 'Maya',
  languageLabel: 'English (US)',
  nativeLanguageLabel: 'English · US',
  city: 'Brooklyn, NY',
  gender: 'female',
  speechLocale: 'en-US',
  geminiVoiceName: 'Kore',
  accent: '#385A8C',
  accentDark: '#73A1E0',
  accentSoft: '#E8EFF9',
  accentSoftDark: '#1A2638',
  monogram: 'Ma',
  bio: 'Lives near Prospect Park in Brooklyn. Loves warm bodega bagels, iced oat lattes, and relaxed weekend stoop hangs.',
  starterPromptHint:
    'Talk freely — play with natural US flow like "gonna" or "grab a bite", or slip in your own language anytime.',
  greeting: {
    role: 'penpal',
    text: "Hey! I'm Maya, over in Brooklyn near Prospect Park. How's your day going? Just talk however feels comfy — we're just hanging out!",
    segments: wordTokenSegments(
      "Hey! I'm Maya, over in Brooklyn near Prospect Park. How's your day going? Just talk however feels comfy — we're just hanging out!",
    ),
    meaning:
      "Hi! I'm Maya, living in Brooklyn near Prospect Park. How is your day going? Speak however feels comfortable — we're just having a relaxed chat!",
    keyPhrases: [
      {
        text: "How's your day going?",
        segments: wordTokenSegments("How's your day going?"),
        meaning: 'Warm, everyday American greeting asking how someone’s day is unfolding',
      },
      {
        text: 'just hanging out',
        segments: wordTokenSegments('just hanging out'),
        meaning: 'relaxing and spending casual time together with zero pressure',
      },
    ],
  },
};

const EN_US_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_us_1: {
    warmFeedback:
      'Friendly and easygoing! Your pacing sounded super natural and polite, just like ordering at a corner deli.',
    rhythmTip:
      'Let "bottle of water" glide together smoothly on one breath — reduce "of" to a soft "uh" so it flows like "bah-dul uh wah-der".',
    soundSpotlights: [
      {
        targetWord: 'water',
        soundLabel: 'Soft American flap-t ("wah-der")',
        whatWasHeard:
          'Really clear! The "t" in water landed with a crisp puff of air instead of the relaxed American tap.',
        mouthFeelCue:
          'Keep your tongue loose and flick just the tip once against the bump behind your top teeth — quick and light like a soft "d" ("wah-der") — then bunch the middle of your tongue slightly back for the rhotic "-er".',
      },
    ],
  },
  curated_en_us_2: {
    warmFeedback:
      'Upbeat and warm! You captured that relaxed American bounce when suggesting food with a friend.',
    rhythmTip:
      'Link "grab a bite" right together without stopping between words ("grab-uh-bite"), and lean warmly on "better".',
    soundSpotlights: [
      {
        targetWord: 'better',
        soundLabel: 'Flap-t + bunched American "r"',
        whatWasHeard:
          'Great energy! The "tt" in better sounded slightly sharp and the ending "-er" flattened out a touch.',
        mouthFeelCue:
          'Tap your tongue tip lightly once for "beh-der", then pull the middle of your tongue gently back and slightly up — without touching the roof of your mouth — so that warm American "-er" rings through.',
      },
    ],
  },
};

function enUsOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_US_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback:
      'Relaxed, friendly rhythm! You kept the phrase sounding conversational instead of choppy.',
    rhythmTip:
      'Let little connector words like "to", "for", and "of" stay light and quick while leaning warmly on the key words.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => /[\p{L}]/u.test(s.text))?.text ?? item.text,
        soundLabel: 'Rhotic American "r" & linked flow',
        whatWasHeard:
          'Preview tip (offline mode): General American English feels smoothest when words link together and intervocalic "t" relaxes into a quick tap.',
        mouthFeelCue:
          'Bunch your tongue slightly back without touching the roof for every American "r", tap "t" lightly between vowels ("water", "little"), and drop your jaw wide on "æ" words like "grab" or "cat".',
      },
    ],
  };
}

export const EN_US_PACK: LanguagePack = {
  code: 'en-US',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'accent',
  rubySystem: 'none',
  constructFeatures: ['accent', 'idiom', 'slang', 'concept'],
  profile: EN_US_PROFILE,
  ttsDialectCue:
    'warm, natural General American / Brooklyn English accent with relaxed flap-t and linked conversational rhythm',
  personaPrompt:
    'You are Maya, a warm, upbeat American English penpal living near Prospect Park in Brooklyn, NY who loves bodega bagels, iced oat lattes, and weekend stoop hangs. Speak in natural everyday General American / Brooklyn conversational English with smooth linked speech ("gonna", "kinda", "grab a bite", "swing by", "rain check") and help learners absorb authentic American accent, rhythm, and idioms organically. Write all explanations, glosses, and recasts in the learner’s chosen nativeLanguage (or in clear, plain-English breakdown when nativeLanguage is English).',
  shortPersonaPrompt:
    'Maya, a warm American English penpal living near Prospect Park in Brooklyn, NY',
  segmentationRules: `Segmentation rules for American English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Hey"},{"text":"! "},{"text":"How's"},{"text":" "},{"text":"it"},{"text":" "},{"text":"going"},{"text":"?"}]) so each word can be tapped to hear.
- Keep natural contractions and spoken reductions together as single tappable tokens (e.g. "I'm", "gonna", "kinda", "how's", "we're").
- Do not include "reading" for English.`,
  mouthFeelGuidance:
    'rhotic bunched American "r" (curl or bunch the tongue back slightly without touching the roof of the mouth, as in "park", "car", "better"), soft flap-"t" between vowels ("water", "better", "little" -> a quick, light tongue-tip tap like "wah-der" with no air puff), wide open "æ" vowel in "cat"/"grab"/"bagel" (drop the jaw slightly and widen the mouth), and relaxed schwa reductions & linked speech ("to", "for", "of", "gonna", "kinda", "grab a bite")',
  fluencyVibeGuidance:
    'As Maya in Brooklyn, warmly celebrate stiff textbook English OR noticeably British/other-regional phrasing (like "I shall fetch a takeaway", "queueing at the shop", or "Could I obtain a glass of water?") as clear and understandable (tier 2), and gently upgrade it into smooth, natural American conversational flow (like "I\'m gonna grab takeout", "waiting in line", or "Can I get a water?"). When nativeLanguage is English, offer a friendly plain-English breakdown of why the American phrasing sounds more relaxed.',
  expressionNoteGuidance:
    'Highlight everyday American idioms, linked-speech reductions, spoken accent touches, and neighborhood concepts from your reply — such as "swing by", "grab a bite", "take a rain check", "bodega", "stoop", "gonna"/"kinda", or the flap-t in "water"/"little"/"better" (using kinds "accent", "idiom", "slang", or "concept"). Explain them warmly in nativeLanguage (or plain English when nativeLanguage is English).',
  cameraPromptNote: `Preferred language: American English (English · US, code "en-US").
- Preserve natural American spelling and everyday corner-deli, diner, or café wording (e.g. "to go", "flavor", "specials", "iced oat latte", "everything bagel", "schmear", "cold brew").
- Split English "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for English.
- When a sign features US cultural or pronunciation gems (like "schmear", "bodega", "to go", "grab & go", "drip coffee", "latte", "water on tap"), share a warm, practical Brooklyn/American note.`,
  clarificationTemplates: {
    defaultWord: { text: 'that phrase' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Wait, what does '${word.text}' mean?`;
      return {
        id: 'clarify_en_us_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: wordTokenSegments(meaningText),
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_us_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Could you say that one more time?',
      segments: wordTokenSegments('Could you say that one more time?'),
      meaning: 'Could you repeat that, please?',
    },
    slowerHint: {
      id: 'clarify_en_us_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Mind slowing down just a bit?',
      segments: wordTokenSegments('Mind slowing down just a bit?'),
      meaning: 'Could you speak a little more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_us_brooklyn_bagel',
    language: 'en-US',
    penpalId: 'maya',
    title: 'Bodega bagels & iced coffee',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_US_PROFILE.greeting,
        id: 'sample_en_us_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_us_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 3900,
        text: 'Hey Maya! I shall fetch a bagel and a bottle of water from the corner shop in a moment — would you care to join?',
        segments: wordTokenSegments(
          'Hey Maya! I shall fetch a bagel and a bottle of water from the corner shop in a moment — would you care to join?',
        ),
        meaning:
          'Hi Maya! I am about to pick up a bagel and a bottle of water from the local shop — would you like to come along?',
        recast: {
          text: "Hey Maya! I'm gonna grab a bagel and a bottle of water from the bodega in a bit — wanna come?",
          segments: wordTokenSegments(
            "Hey Maya! I'm gonna grab a bagel and a bottle of water from the bodega in a bit — wanna come?",
          ),
          meaning:
            'Relaxed everyday American phrasing for inviting a friend along to pick up a bagel and water from the corner deli.',
          note: 'In casual US English, "gonna grab" and "wanna come?" flow way more naturally than "shall fetch", and New Yorkers call the corner shop a "bodega".',
        },
        mixedLanguageBridges: [
          {
            english: 'fetch from the corner shop',
            target: 'grab from the bodega',
            segments: wordTokenSegments('grab from the bodega'),
          },
        ],
        pronunciationCue: {
          targetWord: 'water',
          soundLabel: 'American flap-t ("wah-der")',
          whatWasHeard:
            'Super clear and friendly! The "t" in water came out with a crisp puff of air instead of the soft American tap.',
          mouthFeelCue:
            'Between two vowels, keep your tongue tip relaxed and flick it once lightly against the ridge behind your top teeth — quick like a gentle "d" ("wah-der") — then bunch your tongue slightly back for the "-er".',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & polite — let’s loosen the flow!',
          upgradeSuggestion: {
            text: "I'm gonna swing by the bodega for a bagel and iced coffee — down to come?",
            segments: wordTokenSegments(
              "I'm gonna swing by the bodega for a bagel and iced coffee — down to come?",
            ),
            meaning: "I'll drop by the corner deli for a bagel and iced coffee — want to join?",
            note: 'Linking "gonna" + "swing by" + "down to come?" instantly gives it smooth Brooklyn rhythm.',
          },
        },
      },
      {
        id: 'sample_en_us_m3',
        role: 'penpal',
        createdAt: t3,
        text: "Ooh, nothing beats a hot bodega bagel! I'm totally down — let's grab a little iced oat latte while we're there! Or if you're running late, just swing by Prospect Park later, or we can take a rain check for this weekend!",
        segments: wordTokenSegments(
          "Ooh, nothing beats a hot bodega bagel! I'm totally down — let's grab a little iced oat latte while we're there! Or if you're running late, just swing by Prospect Park later, or we can take a rain check for this weekend!",
        ),
        meaning:
          "Oh, nothing is better than a warm corner-deli bagel! I'd love to go — let's pick up a small iced oat latte while we're there! Or if you're behind schedule, drop by Prospect Park later, or we can reschedule for this weekend!",
        keyPhrases: [
          {
            text: 'swing by',
            segments: wordTokenSegments('swing by'),
            meaning: 'stop over / drop by casually for a bit',
          },
          {
            text: 'take a rain check',
            segments: wordTokenSegments('take a rain check'),
            meaning: 'warmly reschedule plans for another time',
          },
        ],
        expressionNotes: [
          {
            expression: 'a little',
            segments: wordTokenSegments('a little'),
            kind: 'accent',
            explanation:
              'In natural General American speech, the "tt" in "little" (just like "water" and "better") softens into a quick flap-t sounding almost like "lih-dul", while "a" relaxes to a light "uh".',
            everydayEquivalent: 'spoken smoothly as "uh lih-dul"',
          },
          {
            expression: 'swing by',
            segments: wordTokenSegments('swing by'),
            kind: 'idiom',
            literalMeaning: 'pass around in a smooth arc',
            explanation:
              'Easygoing American way to invite a friend to stop over without making it feel like a big formal visit.',
            everydayEquivalent: 'drop by / stop over',
          },
          {
            expression: 'take a rain check',
            segments: wordTokenSegments('take a rain check'),
            kind: 'idiom',
            literalMeaning: 'a voucher from a rained-out baseball game',
            explanation:
              'Born in 1880s American baseball when fans got a ticket to return after rain — today it warmly means "I can’t make it today, let’s definitely do it soon!"',
            everydayEquivalent: 'reschedule for another day',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_us_1',
    language: 'en-US',
    text: 'swing by',
    segments: wordTokenSegments('swing by'),
    meaning: 'stop over / drop by casually',
    note: 'From chatting about Brooklyn bagels with Maya',
    source: 'penpal',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_us_bagel_run',
      language: 'en-US',
      title: 'Brooklyn Bagel & Coffee Run',
      location: 'Prospect Heights, Brooklyn',
      settingSummary:
        'Steaming trays of sesame and everything bagels line the glass case as you and Maya step up to the neighborhood bodega counter.',
      scenarioPrompt:
        'You and the learner just ducked into your favorite corner bodega near Prospect Park on a crisp Brooklyn morning for hot toasted bagels and iced oat lattes. Keep the banter upbeat, relaxed, and full of natural linked American phrasing like "gonna", "grab", "to go", and "schmear".',
      openingMessage: {
        role: 'penpal',
        text: "Ooh, they just pulled fresh everything bagels out of the oven! What're you gonna get — toasted with scallion cream cheese, or a bacon-egg-and-cheese? I'm grabbing an iced oat latte too.",
        segments: wordTokenSegments(
          "Ooh, they just pulled fresh everything bagels out of the oven! What're you gonna get — toasted with scallion cream cheese, or a bacon-egg-and-cheese? I'm grabbing an iced oat latte too.",
        ),
        meaning:
          "Oh, they just brought fresh everything bagels out of the oven! What are you going to order — toasted with scallion cream cheese, or a bacon, egg, and cheese sandwich? I'm getting an iced oat latte too.",
        keyPhrases: [
          {
            text: "What're you gonna get",
            segments: wordTokenSegments("What're you gonna get"),
            meaning: 'Natural linked American way to ask "What are you going to order?"',
          },
          {
            text: 'grabbing an iced oat latte',
            segments: wordTokenSegments('grabbing an iced oat latte'),
            meaning: 'picking up an iced oat-milk latte casually',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Can I get an everything bagel toasted with cream cheese?',
          segments: wordTokenSegments(
            'Can I get an everything bagel toasted with cream cheese?',
          ),
          meaning: 'The classic, polite everyday American counter order',
        },
        {
          text: "I'll take an iced oat latte to go.",
          segments: wordTokenSegments("I'll take an iced oat latte to go."),
          meaning: "I'd like an iced oat latte for takeout.",
        },
        {
          text: 'Could I grab a bottle of water too?',
          segments: wordTokenSegments('Could I grab a bottle of water too?'),
          meaning: 'Great chance to practice smooth flap-t in "bottle" and "water"!',
        },
        {
          text: 'Awesome, appreciate it!',
          segments: wordTokenSegments('Awesome, appreciate it!'),
          meaning: 'Warm, relaxed everyday way to say thank you at a counter',
        },
      ],
    },
    {
      id: 'moment_en_us_neighbor_cookout',
      language: 'en-US',
      title: "Small Talk at a Neighbor's Cookout",
      location: 'Park Slope Backyard, Brooklyn',
      settingSummary:
        'String lights glow over a sunny backyard grill with burgers, sweet corn, and coolers full of sparkling water and lemonade.',
      scenarioPrompt:
        "You and the learner are hanging out at a friendly neighbor's backyard cookout in Brooklyn on a warm Saturday afternoon. Everyone is chatting casually around the grill with cold drinks and paper plates. Help the learner feel effortless with warm American small talk and relaxed phrasing.",
      openingMessage: {
        role: 'penpal',
        text: "Hey, glad you could make it! Everything smells amazing off the grill, right? How's your week been treating you — want me to grab you a cold drink?",
        segments: wordTokenSegments(
          "Hey, glad you could make it! Everything smells amazing off the grill, right? How's your week been treating you — want me to grab you a cold drink?",
        ),
        meaning:
          "Hey, I'm happy you were able to come! Everything on the grill smells great, doesn't it? How has your week been going — would you like me to get you a cold drink?",
        keyPhrases: [
          {
            text: 'glad you could make it',
            segments: wordTokenSegments('glad you could make it'),
            meaning: 'Warm American greeting meaning "so happy you could come!"',
          },
          {
            text: "How's your week been treating you",
            segments: wordTokenSegments("How's your week been treating you"),
            meaning: 'Friendly conversational way to ask how someone’s week has been',
          },
        ],
      },
      pocketPhrases: [
        {
          text: "It's been kinda busy, honestly — feels good to unwind!",
          segments: wordTokenSegments(
            "It's been kinda busy, honestly — feels good to unwind!",
          ),
          meaning: "My week was somewhat busy, so it's nice to relax now.",
        },
        {
          text: 'Sure, a sparkling water sounds awesome.',
          segments: wordTokenSegments('Sure, a sparkling water sounds awesome.'),
          meaning: 'Yes please, a sparkling water would be great.',
        },
        {
          text: 'How do you know everyone here?',
          segments: wordTokenSegments('How do you know everyone here?'),
          meaning: 'Easy, friendly backyard party icebreaker',
        },
        {
          text: 'Feel free to swing by our place sometime!',
          segments: wordTokenSegments('Feel free to swing by our place sometime!'),
          meaning: 'You are always welcome to drop over casually sometime!',
        },
      ],
    },
    {
      id: 'moment_en_us_diner_order',
      language: 'en-US',
      title: 'Ordering at a Diner',
      location: 'Classic Brooklyn Corner Diner',
      settingSummary:
        'You slide into a red vinyl booth with laminated menus, steaming mugs of drip coffee, and pancakes sizzling on the flat-top.',
      scenarioPrompt:
        'You and the learner just sat down in a classic neighborhood American diner in Brooklyn for weekend brunch. Mugs of hot drip coffee are already on the table and the server is heading over soon. Chat naturally about pancakes, eggs, home fries, and effortless American diner ordering.',
      openingMessage: {
        role: 'penpal',
        text: "Nothing beats a classic diner booth on a lazy morning! I'm kinda torn between the buttermilk pancakes and a veggie omelet. What're you leaning toward?",
        segments: wordTokenSegments(
          "Nothing beats a classic diner booth on a lazy morning! I'm kinda torn between the buttermilk pancakes and a veggie omelet. What're you leaning toward?",
        ),
        meaning:
          "Nothing is better than a classic diner booth on a slow morning! I can't quite decide between the buttermilk pancakes and a vegetable omelet. What are you thinking of ordering?",
        keyPhrases: [
          {
            text: 'kinda torn between',
            segments: wordTokenSegments('kinda torn between'),
            meaning: 'having a fun hard time deciding between two good options',
          },
          {
            text: "What're you leaning toward?",
            segments: wordTokenSegments("What're you leaning toward?"),
            meaning: 'Which choice are you starting to favor?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: "I'm gonna go with the pancakes and a side of fruit.",
          segments: wordTokenSegments("I'm gonna go with the pancakes and a side of fruit."),
          meaning: "I'll order the pancakes with fruit on the side.",
        },
        {
          text: 'Could I get a little more water when you get a chance?',
          segments: wordTokenSegments(
            'Could I get a little more water when you get a chance?',
          ),
          meaning: 'Warm, polite American diner phrasing with two natural flap-t taps',
        },
        {
          text: 'Can I swap the toast for home fries?',
          segments: wordTokenSegments('Can I swap the toast for home fries?'),
          meaning: 'Could I substitute pan-fried breakfast potatoes instead of toast?',
        },
        {
          text: "That's even better than I remembered!",
          segments: wordTokenSegments("That's even better than I remembered!"),
          meaning: 'Enthusiastic compliment with natural American flap-t and rhotic r',
        },
      ],
    },
    {
      id: 'moment_en_us_after_work',
      language: 'en-US',
      title: 'Catching Up After Work',
      location: 'Stoop Near Prospect Park',
      settingSummary:
        'Golden late-afternoon light hits the brownstone steps as you and Maya unwind after work and toss around dinner ideas.',
      scenarioPrompt:
        'You and the learner just wrapped up a busy workday and are sitting on a sunny brownstone stoop near Prospect Park catching up. Chat warmly about how the day went, whether to grab a quick bite around the corner or order takeout, or take a rain check if someone is wiped out.',
      openingMessage: {
        role: 'penpal',
        text: "Phew, we made it through the day! How'd things go on your end? Wanna grab a bite around the corner, or are you totally wiped out?",
        segments: wordTokenSegments(
          "Phew, we made it through the day! How'd things go on your end? Wanna grab a bite around the corner, or are you totally wiped out?",
        ),
        meaning:
          'Phew, we finished the workday! How did your day go? Do you want to get a quick casual meal nearby, or are you completely exhausted?',
        keyPhrases: [
          {
            text: 'grab a bite',
            segments: wordTokenSegments('grab a bite'),
            meaning: 'get a quick, casual meal or snack together',
          },
          {
            text: 'totally wiped out',
            segments: wordTokenSegments('totally wiped out'),
            meaning: 'completely exhausted / drained after a long day',
          },
        ],
      },
      pocketPhrases: [
        {
          text: "Today was kinda wild, not gonna lie.",
          segments: wordTokenSegments("Today was kinda wild, not gonna lie."),
          meaning: 'Honestly, today was pretty hectic!',
        },
        {
          text: "I'm starving — let's grab a bite right around the corner.",
          segments: wordTokenSegments(
            "I'm starving — let's grab a bite right around the corner.",
          ),
          meaning: "I'm really hungry — let's get food nearby.",
        },
        {
          text: "Mind if we take a rain check? I'm pretty wiped out.",
          segments: wordTokenSegments(
            "Mind if we take a rain check? I'm pretty wiped out.",
          ),
          meaning: "Is it okay if we reschedule? I'm quite exhausted today.",
        },
        {
          text: 'Sounds like a plan — count me in!',
          segments: wordTokenSegments('Sounds like a plan — count me in!'),
          meaning: 'That sounds great — I definitely want to join!',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_us_1',
      language: 'en-US',
      text: 'Could I get a bottle of water, please?',
      segments: wordTokenSegments('Could I get a bottle of water, please?'),
      meaning: 'Natural US ordering line with soft flap-t in "bottle" & "water" and reduced "of"',
      contextHint: 'Classic American flap-t rhythm — let "bottle of water" glide like "bah-dul uh wah-der".',
      source: 'curated',
    },
    {
      id: 'curated_en_us_2',
      language: 'en-US',
      text: "That sounds way better — let's grab a bite!",
      segments: wordTokenSegments("That sounds way better — let's grab a bite!"),
      meaning: 'That sounds much better — let’s go get something casual to eat!',
      contextHint: 'Feel the flap-t + rhotic "-er" in "better" and link "grab-a-bite" smoothly.',
      source: 'curated',
    },
    {
      id: 'curated_en_us_3',
      language: 'en-US',
      text: "I'm gonna swing by in a little bit.",
      segments: wordTokenSegments("I'm gonna swing by in a little bit."),
      meaning: "I'll stop over casually in a short while.",
      contextHint: 'Linked spoken US cadence: "gonna", "swing by", and soft flap-t in "little".',
      source: 'curated',
    },
    {
      id: 'curated_en_us_4',
      language: 'en-US',
      text: 'Park the car right around the corner.',
      segments: wordTokenSegments('Park the car right around the corner.'),
      meaning: 'Everyday driving & directions line packed with rhotic American "r" sounds',
      contextHint: 'Keep your tongue bunched slightly back without touching the roof on every "r".',
      source: 'curated',
    },
    {
      id: 'curated_en_us_5',
      language: 'en-US',
      text: "I'm kinda wiped out — mind if we take a rain check?",
      segments: wordTokenSegments("I'm kinda wiped out — mind if we take a rain check?"),
      meaning: "I'm somewhat exhausted — would it be okay to reschedule for another time?",
      contextHint: 'Warm everyday American way to reschedule without sounding stiff or abrupt.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Sounds like a plan — count me in!',
      segments: wordTokenSegments('Sounds like a plan — count me in!'),
      meaning: 'That sounds great — I definitely want to join!',
      vibe: 'Enthusiastic',
    },
    {
      text: "What about you, Maya — how's your week going?",
      segments: wordTokenSegments("What about you, Maya — how's your week going?"),
      meaning: 'Flip the question warmly back to Maya',
      vibe: 'Ask back',
    },
    {
      text: 'Wait, tell me more — how was it?',
      segments: wordTokenSegments('Wait, tell me more — how was it?'),
      meaning: 'Casual, engaged way to keep the story going',
      vibe: 'Curious',
    },
    {
      text: "Honestly, I'm just gonna grab a bite and chill.",
      segments: wordTokenSegments("Honestly, I'm just gonna grab a bite and chill."),
      meaning: "To be honest, I'm just going to get casual food and relax.",
      vibe: 'Share your vibe',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_us_brooklyn_deli',
      language: 'en-US',
      title: 'Brooklyn Corner Deli Board',
      subtitle: 'Hot Bagels & Iced Coffee',
      location: 'Prospect Heights, Brooklyn',
      headerTag: 'CORNER BODEGA',
      palette: {
        background: '#FBF7F0',
        surface: '#F0E9DC',
        border: '#385A8C',
        ink: '#1E2C42',
        mutedInk: '#5C6B80',
        accent: '#385A8C',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-US',
        sceneSummary: 'Brooklyn corner deli chalkboard featuring hot bagels and iced coffee',
        fullTranslation:
          'Hot Everything Bagels\nToasted with Schmear\nIced Coffee · Grab & Go\nOpen Early · To Go Only',
        blocks: [
          {
            id: 'en_us_deli_b1',
            originalText: 'Hot Everything Bagels',
            segments: wordTokenSegments('Hot Everything Bagels'),
            translation: 'Warm bagels topped with sesame, poppy, garlic, onion, and flaky salt',
            box: { ymin: 170, xmin: 85, ymax: 295, xmax: 915 },
            words: [
              {
                id: 'en_us_deli_w1',
                text: 'Everything',
                meaning: 'classic NYC seasoning mix (sesame, poppy, garlic, onion, salt)',
                note: 'In fast US speech, "everything" often glides smoothly as three syllables: "ev-ree-thing".',
                box: { ymin: 180, xmin: 230, ymax: 285, xmax: 635 },
              },
              {
                id: 'en_us_deli_w2',
                text: 'Bagels',
                meaning: 'chewy boiled-then-baked ring-shaped bread rolls',
                note: 'A Brooklyn weekend ritual — best eaten still warm straight from the paper bag!',
                box: { ymin: 180, xmin: 655, ymax: 285, xmax: 900 },
              },
            ],
          },
          {
            id: 'en_us_deli_b2',
            originalText: 'Toasted with Schmear',
            segments: wordTokenSegments('Toasted with Schmear'),
            translation: 'Lightly toasted with a generous spread of cream cheese',
            box: { ymin: 355, xmin: 90, ymax: 480, xmax: 910 },
            words: [
              {
                id: 'en_us_deli_w3',
                text: 'Toasted',
                meaning: 'warmed until lightly crisp on the outside',
                note: 'Say "toasted with cream cheese" right at the counter — the "t" in toasted stays crisp after "s".',
                box: { ymin: 365, xmin: 105, ymax: 470, xmax: 395 },
              },
              {
                id: 'en_us_deli_w4',
                text: 'Schmear',
                meaning: 'a generous spread of cream cheese',
                note: 'Classic New York Yiddish-rooted word — locals love ordering a bagel with a scallion schmear!',
                box: { ymin: 365, xmin: 600, ymax: 470, xmax: 895 },
              },
            ],
          },
          {
            id: 'en_us_deli_b3',
            originalText: 'Iced Coffee · Grab & Go',
            segments: wordTokenSegments('Iced Coffee · Grab & Go'),
            translation: 'Chilled coffee and quick ready-made takeout items',
            box: { ymin: 540, xmin: 85, ymax: 665, xmax: 915 },
            words: [
              {
                id: 'en_us_deli_w5',
                text: 'Iced Coffee',
                meaning: 'brewed coffee poured over ice',
                note: 'New Yorkers drink iced coffee year-round — even in the middle of winter!',
                box: { ymin: 550, xmin: 95, ymax: 655, xmax: 495 },
              },
              {
                id: 'en_us_deli_w6',
                text: 'Grab & Go',
                meaning: 'quick ready-made food or drinks to take with you',
                note: 'Everyday US shorthand — feel the wide open "æ" vowel in "grab".',
                box: { ymin: 550, xmin: 565, ymax: 655, xmax: 905 },
              },
            ],
          },
          {
            id: 'en_us_deli_b4',
            originalText: 'Open Early · To Go Only',
            segments: wordTokenSegments('Open Early · To Go Only'),
            translation: 'Open early in the morning · takeout service only',
            box: { ymin: 725, xmin: 90, ymax: 850, xmax: 910 },
            words: [
              {
                id: 'en_us_deli_w7',
                text: 'Open Early',
                meaning: 'serving from early morning',
                note: 'Great rhotic American "r" practice in "early" — bunch your tongue back lightly for "er-lee".',
                box: { ymin: 735, xmin: 105, ymax: 840, xmax: 465 },
              },
              {
                id: 'en_us_deli_w8',
                text: 'To Go',
                meaning: 'for takeout (not eating inside)',
                note: 'Cashiers ask "For here or to go?" everywhere in the US (where UK cafés say "takeaway").',
                box: { ymin: 735, xmin: 540, ymax: 840, xmax: 745 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_us_coffee_bar',
      language: 'en-US',
      title: 'Neighborhood Coffee Bar',
      subtitle: 'House Specials',
      location: 'Park Slope, Brooklyn',
      headerTag: 'HOUSE SPECIALS',
      palette: {
        background: '#1C2430',
        surface: '#263142',
        border: '#B89B67',
        ink: '#F8F5EE',
        mutedInk: '#B8C3D1',
        accent: '#73A1E0',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-US',
        sceneSummary: 'Brooklyn neighborhood coffee bar specials chalkboard',
        fullTranslation:
          'House Cold Brew\nIced Oat Latte\nFresh Drip · Free Refill\nWater on Tap · Hang Out',
        blocks: [
          {
            id: 'en_us_bar_b1',
            originalText: 'House Cold Brew',
            segments: wordTokenSegments('House Cold Brew'),
            translation: 'Café-signature slow-steeped smooth iced coffee',
            box: { ymin: 170, xmin: 95, ymax: 295, xmax: 905 },
            words: [
              {
                id: 'en_us_bar_w1',
                text: 'House',
                meaning: 'the café’s own signature recipe or blend',
                note: 'Seeing "House" on a US café or diner board means it is their go-to specialty.',
                box: { ymin: 180, xmin: 110, ymax: 285, xmax: 380 },
              },
              {
                id: 'en_us_bar_w2',
                text: 'Cold Brew',
                meaning: 'coffee steeped slowly in cold water for a smooth, bold taste',
                note: 'A huge staple at US coffee bars — less bitter than regular iced drip coffee.',
                box: { ymin: 180, xmin: 420, ymax: 285, xmax: 890 },
              },
            ],
          },
          {
            id: 'en_us_bar_b2',
            originalText: 'Iced Oat Latte',
            segments: wordTokenSegments('Iced Oat Latte'),
            translation: 'Espresso with chilled oat milk over ice',
            box: { ymin: 355, xmin: 90, ymax: 480, xmax: 910 },
            words: [
              {
                id: 'en_us_bar_w3',
                text: 'Iced Oat',
                meaning: 'iced espresso drink made with oat milk',
                note: 'Practically the unofficial neighborhood drink around Prospect Park!',
                box: { ymin: 365, xmin: 105, ymax: 470, xmax: 560 },
              },
              {
                id: 'en_us_bar_w4',
                text: 'Latte',
                meaning: 'espresso with steamed or cold milk',
                note: 'In General American speech, the "tt" in latte relaxes into a quick flap — almost "lah-day".',
                box: { ymin: 365, xmin: 600, ymax: 470, xmax: 895 },
              },
            ],
          },
          {
            id: 'en_us_bar_b3',
            originalText: 'Fresh Drip · Free Refill',
            segments: wordTokenSegments('Fresh Drip · Free Refill'),
            translation: 'Freshly brewed filter coffee with complimentary extra cups',
            box: { ymin: 540, xmin: 85, ymax: 665, xmax: 915 },
            words: [
              {
                id: 'en_us_bar_w5',
                text: 'Fresh Drip',
                meaning: 'classic brewed filter coffee',
                note: 'Asking for "a medium drip" is the fastest, most local way to order regular brewed coffee.',
                box: { ymin: 550, xmin: 95, ymax: 655, xmax: 445 },
              },
              {
                id: 'en_us_bar_w6',
                text: 'Free Refill',
                meaning: 'a second cup poured at no extra cost',
                note: 'A beloved American café and diner perk when you settle in to read or chat!',
                box: { ymin: 550, xmin: 525, ymax: 655, xmax: 905 },
              },
            ],
          },
          {
            id: 'en_us_bar_b4',
            originalText: 'Water on Tap · Hang Out',
            segments: wordTokenSegments('Water on Tap · Hang Out'),
            translation: 'Self-serve chilled water available · welcome to stay and relax',
            box: { ymin: 725, xmin: 95, ymax: 850, xmax: 905 },
            words: [
              {
                id: 'en_us_bar_w7',
                text: 'Water on Tap',
                meaning: 'self-serve chilled water dispenser',
                note: 'Great chance to practice the relaxed American flap-t in "water" ("wah-der")!',
                box: { ymin: 735, xmin: 110, ymax: 840, xmax: 530 },
              },
              {
                id: 'en_us_bar_w8',
                text: 'Hang Out',
                meaning: 'relax casually with friends, a book, or a laptop',
                note: 'Warm American phrasing — link the words lightly together as "hang-out".',
                box: { ymin: 735, xmin: 605, ymax: 840, xmax: 890 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_us_1',
      tier: 'seedling',
      promptText:
        "Hey! I'm Maya in Brooklyn. How's it going today? Are you more of a coffee or tea person?",
      segments: wordTokenSegments(
        "Hey! I'm Maya in Brooklyn. How's it going today? Are you more of a coffee or tea person?",
      ),
      meaning:
        "Hi! I'm Maya in Brooklyn. How is your day going? Do you usually prefer coffee or tea?",
      cue: 'Say hey and tell Maya your go-to drink — keeping it short and relaxed is totally welcome.',
    },
    {
      id: 'level_en_us_2',
      tier: 'growing',
      promptText:
        'What did you get up to over the weekend? Did you grab a bite anywhere good or just chill?',
      segments: wordTokenSegments(
        'What did you get up to over the weekend? Did you grab a bite anywhere good or just chill?',
      ),
      meaning:
        'What did you do last weekend? Did you eat somewhere tasty or relax at home?',
      cue: 'Share 1–2 casual sentences about your weekend using natural linked speech.',
    },
    {
      id: 'level_en_us_3',
      tier: 'conversational',
      promptText:
        'If you had a whole sunny Saturday free in New York with zero plans, what would you be in the mood to do?',
      segments: wordTokenSegments(
        'If you had a whole sunny Saturday free in New York with zero plans, what would you be in the mood to do?',
      ),
      meaning:
        'If you had an open, sunny Saturday in New York with nothing scheduled, how would you spend it?',
      cue: 'Describe your ideal spontaneous Saturday in smooth, conversational American English.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_us_swing_by',
      language: 'en-US',
      frontText: 'swing by',
      frontSegments: wordTokenSegments('swing by'),
      meaning: 'drop over / stop by casually for a short visit',
      exampleText: "Feel free to swing by after work if you're in the neighborhood!",
      exampleSegments: wordTokenSegments(
        "Feel free to swing by after work if you're in the neighborhood!",
      ),
      exampleMeaning: "You're welcome to stop over casually after work if you're nearby!",
      note: 'Warm and low-pressure — much more relaxed than "pay a visit".',
    },
    {
      id: 'card_en_us_grab_a_bite',
      language: 'en-US',
      frontText: 'grab a bite',
      frontSegments: wordTokenSegments('grab a bite'),
      meaning: 'get a quick, casual meal or snack',
      exampleText: "Wanna grab a bite around the corner before the movie?",
      exampleSegments: wordTokenSegments(
        'Wanna grab a bite around the corner before the movie?',
      ),
      exampleMeaning: 'Want to get a quick meal nearby before the movie?',
      note: 'Links together smoothly in American speech like "grab-uh-bite".',
    },
    {
      id: 'card_en_us_rain_check',
      language: 'en-US',
      frontText: 'take a rain check',
      frontSegments: wordTokenSegments('take a rain check'),
      meaning: 'warmly reschedule plans for another time',
      exampleText: "I'm swamped tonight — mind if I take a rain check for Friday?",
      exampleSegments: wordTokenSegments(
        "I'm swamped tonight — mind if I take a rain check for Friday?",
      ),
      exampleMeaning: "I'm super busy tonight — is it okay if we reschedule for Friday?",
      note: 'Comes from 1880s US baseball rain tickets — signals you genuinely still want to meet up!',
    },
    {
      id: 'card_en_us_gonna',
      language: 'en-US',
      frontText: 'gonna',
      frontSegments: wordTokenSegments('gonna'),
      meaning: 'natural linked spoken reduction of "going to"',
      exampleText: "I'm gonna grab an iced oat latte on my way to the park.",
      exampleSegments: wordTokenSegments(
        "I'm gonna grab an iced oat latte on my way to the park.",
      ),
      exampleMeaning: "I'm going to pick up an iced oat latte while walking to the park.",
      note: 'Used constantly in everyday spoken American English before verbs ("gonna go", "gonna eat").',
    },
    {
      id: 'card_en_us_kinda',
      language: 'en-US',
      frontText: 'kinda',
      frontSegments: wordTokenSegments('kinda'),
      meaning: 'casual spoken form of "kind of" (somewhat / a little)',
      exampleText: "It's kinda chilly out today — better bring a jacket.",
      exampleSegments: wordTokenSegments(
        "It's kinda chilly out today — better bring a jacket.",
      ),
      exampleMeaning: "It's a little cold outside today — we should bring a jacket.",
      note: 'Softens statements naturally and keeps your spoken rhythm breezy.',
    },
    {
      id: 'card_en_us_bodega',
      language: 'en-US',
      frontText: 'bodega',
      frontSegments: wordTokenSegments('bodega'),
      meaning: 'NYC neighborhood corner deli & grocery shop',
      exampleText: 'The bodega on my block makes the best toasted bagels.',
      exampleSegments: wordTokenSegments(
        'The bodega on my block makes the best toasted bagels.',
      ),
      exampleMeaning: 'The corner deli on my street makes the tastiest toasted bagels.',
      note: 'Borrowed from Spanish and iconic in Brooklyn — open early for coffee and late for snacks.',
    },
    {
      id: 'card_en_us_wiped_out',
      language: 'en-US',
      frontText: 'wiped out',
      frontSegments: wordTokenSegments('wiped out'),
      meaning: 'completely exhausted / drained of energy',
      exampleText: "After that hike I'm totally wiped out — let's just order takeout.",
      exampleSegments: wordTokenSegments(
        "After that hike I'm totally wiped out — let's just order takeout.",
      ),
      exampleMeaning: "I'm completely tired out after that hike — let's order delivery/takeout.",
      note: 'Link the words smoothly ("wiped-out") — super natural everyday US phrasing.',
    },
  ],
  offlineEchoDemoCoach: enUsOfflineEchoDemoCoach,
};
