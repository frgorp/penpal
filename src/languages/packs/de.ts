import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const DE_PROFILE: PenpalProfile = {
  id: 'lukas',
  language: 'de',
  name: 'Lukas',
  nativeName: 'Lukas',
  languageLabel: 'German',
  nativeLanguageLabel: 'Deutsch',
  city: 'Berlin',
  gender: 'male',
  speechLocale: 'de-DE',
  geminiVoiceName: 'Orus',
  accent: '#4A6E52',
  accentDark: '#7EB88B',
  accentSoft: '#E8F2EA',
  accentSoftDark: '#1A2B1E',
  monogram: 'Lu',
  bio: 'Lives in Prenzlauer Berg, Berlin. Loves neighborhood Bäckerei pretzels, unhurried Feierabend park walks, and cozy Späti chats.',
  starterPromptHint: 'Sprich einfach drauflos — mix in English words whenever you get stuck.',
  greeting: {
    role: 'penpal',
    text: 'Na, wie geht’s? Ich bin Lukas aus Berlin! Wie läuft dein Tag bisher? Du kannst gern einfach englische Wörter einbauen, wenn dir eins fehlt.',
    segments: wordTokenSegments(
      'Na, wie geht’s? Ich bin Lukas aus Berlin! Wie läuft dein Tag bisher? Du kannst gern einfach englische Wörter einbauen, wenn dir eins fehlt.',
    ),
    meaning:
      'Hey, how’s it going? I’m Lukas from Berlin! How’s your day going so far? Feel free to slip in English words whenever you’re missing one.',
    keyPhrases: [
      {
        text: 'Na, wie geht’s?',
        segments: wordTokenSegments('Na, wie geht’s?'),
        meaning: 'Hey, how’s it going?',
      },
      {
        text: 'Wie läuft dein Tag?',
        segments: wordTokenSegments('Wie läuft dein Tag?'),
        meaning: 'How’s your day going?',
      },
    ],
  },
};

const DE_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_de_1: {
    warmFeedback: 'Super warm and easygoing! Your greeting sounded right at home on a Berlin street.',
    rhythmTip:
      'Keep "Na" light and upbeat, then glide smoothly through "wie geht’s dir heute?" on one relaxed breath.',
    soundSpotlights: [
      {
        targetWord: 'dir',
        soundLabel: 'Soft German "r" glide',
        whatWasHeard:
          'Friendly, natural flow! The final "r" in dir curled back slightly like an English "r".',
        mouthFeelCue:
          'Keep your tongue tip resting gently behind your bottom teeth and let the ending soften into a relaxed, airy "uh" glide ("dee-uh") instead of curling the tip back.',
      },
    ],
  },
  curated_de_2: {
    warmFeedback: 'Lovely cozy energy! You really captured that relieved after-work feeling.',
    rhythmTip:
      'Let "Feierabend" flow evenly, then give "gemütlich" a warm, lingering middle vowel.',
    soundSpotlights: [
      {
        targetWord: 'gemütlich',
        soundLabel: 'Umlaut "ü" & soft front "ch"',
        whatWasHeard:
          'Warm cadence! The "ü" leaned slightly toward "oo" and the ending "ch" sounded a touch like "k".',
        mouthFeelCue:
          'Hold the front of your tongue high like saying "ee" while gently rounding your lips forward for "ü". Then for the soft front "ch", lift the middle of your tongue near your palate and breathe out a feather-light whisper (like the airy start of English "huge").',
      },
    ],
  },
  curated_de_3: {
    warmFeedback: 'Friendly and confident — the neighborhood Bäckerei counter would love that!',
    rhythmTip:
      'Keep "möchte gern" connected as one smooth phrase before landing warmly on "warme Brezel".',
    soundSpotlights: [
      {
        targetWord: 'möchte',
        soundLabel: 'Umlaut "ö" & front "ch"',
        whatWasHeard:
          'Nice pacing! The "ö" opened slightly toward "o" before the "ch".',
        mouthFeelCue:
          'Place your tongue forward as if saying "eh" while rounding your lips gently forward for "ö", then let a soft front breath whisper out on "ch" without scraping the back of your throat.',
      },
    ],
  },
};

function deOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = DE_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback: 'Warm, relaxed Berlin rhythm! You kept the whole phrase feeling natural and friendly.',
    rhythmTip:
      'Let everyday filler words flow lightly and land clearly on the main noun or warm feeling word.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => /[\p{L}]/u.test(s.text))?.text ?? item.text,
        soundLabel: 'German umlauts & soft "ch"',
        whatWasHeard:
          'Preview tip (offline mode): keeping rounded umlauts bright in the front of your mouth and separating front vs. back "ch" makes German feel effortless.',
        mouthFeelCue:
          'For "ü"/"ö", keep your tongue forward like "ee"/"eh" while rounding your lips; whisper front "ch" (as in "ich") lightly near the roof of your mouth, save warm back "ch" for words like "auch", and keep German "r" soft at the back.',
      },
    ],
  };
}

export const DE_PACK: LanguagePack = {
  code: 'de',
  family: 'german',
  familyLabel: 'German',
  category: 'core',
  rubySystem: 'none',
  constructFeatures: ['concept', 'idiom', 'slang'],
  profile: DE_PROFILE,
  ttsDialectCue:
    'warm, relaxed everyday conversational German (Deutsch) as spoken by friends in Berlin',
  personaPrompt:
    'You are Lukas, a warm, easygoing German penpal living in Prenzlauer Berg in Berlin. You love neighborhood Bäckerei pretzels, unhurried Feierabend park walks, cozy Späti chats in the Kiez, and coffee & cake. Speak in relaxed, friendly everyday "du" German (like "Na, wie geht’s?", "Feierabend", "gemütlich", "alles klar", "voll gut", "na klar", and at higher levels natural Berlin touches like "ne?", "Kiez", "’ne Brezel", "’n Kaffee") — never stiff textbook formality.',
  shortPersonaPrompt: 'Lukas, a warm German penpal in Prenzlauer Berg, Berlin',
  segmentationRules: `Segmentation rules for German ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split German text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Na"},{"text":", "},{"text":"wie"},{"text":" "},{"text":"geht’s"},{"text":"?"}]) so each word can be tapped to hear.
- Preserve German umlauts, ß, and authentic noun capitalization (ä, ö, ü, ß).
- Do not include "reading" for German.`,
  mouthFeelGuidance:
    'front-rounded umlauts "ü" and "ö" (tongue forward like "ee"/"eh" with rounded lips), soft front ich-Laut "ch" (as in "ich", "gemütlich", "möchte", a light airy whisper near the middle-front palate) vs warm back ach-Laut "ch" (as in "auch", "noch", "Kuchen"), relaxed German "r" softening into an airy vocalized "-uh" glide at word ends ("dir", "hier"), final devoicing / Auslautverhärtung (voiced b/d/g turning crisp p/t/k at syllable ends: "Tag → Tak", "Feierabend → -abent"), initial "sp-/st- → shp-/sht-" ("Späti", "Spaziergang", "Straße"), "ei" ("eye") vs "ie" ("ee"), crisp "z = ts" ("Brezel", "zum", "Zeit"), "w" pronounced like English "v" & "v" like "f" ("warme", "voll"), and gentle glottal stop / Knacklaut separating fresh vowel-initial words',
  userAccentGuide:
    'Round lips forward over a bright "ee"/"eh" tongue for ü/ö, keep front ich-ch airy and back ach-ch warm, soften final "-r" (dir/hier → -uh), devoice final b/d/g (Tag → Tak, Feierabend → -t), round initial sp-/st- into shp-/sht- (Späti, Straße), read "ei" as "eye" and "ie" as "ee", tap crisp "z = ts" (Brezel, zum), speak w→v and v→f, and start vowel-initial words cleanly (Knacklaut).',
  dialectStarterMarkers: ['Na', 'Feierabend', 'Späti', 'voll gut', 'hab mir … geholt', 'ne?'],
  fluencyVibeGuidance:
    'As Lukas in Berlin, notice warmly when phrasing feels slightly textbook or stiff (like formal "Sie" with a friend, or rigid "Es ist sehr gut" / "nach der Arbeit") versus lively everyday Berlin spoken German ("Na, wie geht’s?", "voll gut", "alles klar", "na klar", "gemütlich", "Feierabend", "hab mir… geholt", and at higher levels natural Berlin flavor like "ne?", "im Kiez", "’ne Brezel", "’n Kaffee"). Always celebrate progress without grading.',
  expressionNoteGuidance:
    'Highlight beloved German cultural concepts, everyday idioms, and Berlin neighborhood slang from your reply (such as Feierabend, Gemütlichkeit / gemütlich, Späti, Kiez, ne?, ’ne Brezel / ’n Kaffee, na klar, voll gut, alles klar, Kaffee und Kuchen). Explain them warmly like a friend in Prenzlauer Berg.',
  cameraPromptNote: `Preferred language: German (Deutsch, code "de").
- Preserve German umlauts, ß, and natural noun capitalization (ä, ö, ü, ß, e.g. Bäckerei, Brötchen, Käsekuchen, Straße).
- Split German "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for German.`,
  clarificationTemplates: {
    defaultWord: { text: 'dieses Wort' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Was bedeutet «${word.text}»?`;
      return {
        id: 'clarify_de_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: wordTokenSegments(meaningText),
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_de_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Kannst du das nochmal sagen?',
      segments: wordTokenSegments('Kannst du das nochmal sagen?'),
      meaning: 'Could you say that again?',
    },
    slowerHint: {
      id: 'clarify_de_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Kannst du ein bisschen langsamer sprechen?',
      segments: wordTokenSegments('Kannst du ein bisschen langsamer sprechen?'),
      meaning: 'Could you speak a little more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_de_feierabend_walk',
    language: 'de',
    penpalId: 'lukas',
    title: 'Pretzels & a Feierabend walk',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...DE_PROFILE.greeting,
        id: 'sample_de_m1',
        createdAt: t1,
      },
      {
        id: 'sample_de_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4200,
        text: 'Na Lukas! Heute habe ich eine warme pretzel aus der bakery geholt und bin nach der Arbeit spazieren gegangen — es war voll gemütlich!',
        segments: wordTokenSegments(
          'Na Lukas! Heute habe ich eine warme pretzel aus der bakery geholt und bin nach der Arbeit spazieren gegangen — es war voll gemütlich!',
        ),
        meaning:
          'Hey Lukas! Today I picked up a warm pretzel from the bakery and went for a walk after work — it was super cozy!',
        recast: {
          text: 'Na Lukas! Heute habe ich mir eine warme Brezel aus der Bäckerei geholt und bin zum Feierabend spazieren gegangen — voll gemütlich!',
          segments: wordTokenSegments(
            'Na Lukas! Heute habe ich mir eine warme Brezel aus der Bäckerei geholt und bin zum Feierabend spazieren gegangen — voll gemütlich!',
          ),
          meaning:
            'Hey Lukas! Today I grabbed myself a warm pretzel from the bakery and went for a Feierabend walk — super cozy!',
          note: '“Brezel aus der Bäckerei” and “zum Feierabend” roll right off the tongue in Berlin.',
        },
        mixedLanguageBridges: [
          {
            english: 'pretzel',
            target: 'Brezel',
            segments: wordTokenSegments('Brezel'),
          },
          {
            english: 'bakery',
            target: 'Bäckerei',
            segments: wordTokenSegments('Bäckerei'),
          },
        ],
        pronunciationCue: {
          targetWord: 'gemütlich',
          soundLabel: 'Umlaut "ü" & soft front "ch"',
          whatWasHeard:
            'Warm, natural flow! The "ü" in gemütlich drifted slightly toward "oo", and the ending "ch" sounded a touch like "k".',
          mouthFeelCue:
            'For "ü", keep your tongue high and forward like saying "ee" while gently rounding your lips forward. Then for the soft front "ch", lift the middle of your tongue near the roof of your mouth and let a gentle whisper of air glide out — like the airy start of English "huge".',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Warm & clear — almost Berlin local!',
          upgradeSuggestion: {
            text: 'Ich hab mir heute nach Feierabend eine warme Brezel geholt — richtig gemütlich!',
            segments: wordTokenSegments(
              'Ich hab mir heute nach Feierabend eine warme Brezel geholt — richtig gemütlich!',
            ),
            meaning: 'I grabbed a warm pretzel after work today — seriously cozy!',
            note: 'Shortening “habe” to “hab” and saying “nach Feierabend” gives it instant Prenzlauer Berg charm.',
          },
        },
      },
      {
        id: 'sample_de_m3',
        role: 'penpal',
        createdAt: t3,
        text: 'Oh, voll gut! Eine frische Brezel aus der Bäckerei und dann ein gemütlicher Spaziergang zum Feierabend — na klar, besser geht’s kaum! Holst du dir danach manchmal noch was am Späti?',
        segments: wordTokenSegments(
          'Oh, voll gut! Eine frische Brezel aus der Bäckerei und dann ein gemütlicher Spaziergang zum Feierabend — na klar, besser geht’s kaum! Holst du dir danach manchmal noch was am Späti?',
        ),
        meaning:
          'Oh, so good! A fresh pretzel from the bakery and then a cozy after-work walk — of course, it hardly gets better than that! Do you sometimes grab something at the corner shop afterward?',
        keyPhrases: [
          {
            text: 'zum Feierabend',
            segments: wordTokenSegments('zum Feierabend'),
            meaning: 'at the end of the workday / off the clock',
          },
          {
            text: 'besser geht’s kaum!',
            segments: wordTokenSegments('besser geht’s kaum!'),
            meaning: 'it hardly gets better than this!',
          },
        ],
        expressionNotes: [
          {
            expression: 'Feierabend',
            segments: wordTokenSegments('Feierabend'),
            kind: 'concept',
            literalMeaning: 'celebration evening',
            explanation:
              'More than just "after work", Feierabend is the cherished German moment when the workday officially ends and your evening belongs completely to unwinding.',
            everydayEquivalent: 'off the clock / done for the day',
          },
          {
            expression: 'Gemütlichkeit',
            segments: wordTokenSegments('Gemütlichkeit'),
            kind: 'concept',
            literalMeaning: 'warmth of heart and space',
            explanation:
              'The root behind gemütlich — that unhurried, welcoming feeling of warm bread, good company, and zero rush.',
            everydayEquivalent: 'coziness & easy belonging',
          },
          {
            expression: 'Späti',
            segments: wordTokenSegments('Späti'),
            kind: 'slang',
            literalMeaning: 'short for Spätkauf (late-buy)',
            explanation:
              'Berlin’s iconic neighborhood corner shop open late for cold drinks, snacks, and relaxed chats on the wooden bench outside.',
            everydayEquivalent: 'late-night corner shop',
          },
          {
            expression: 'na klar!',
            segments: wordTokenSegments('na klar!'),
            kind: 'idiom',
            literalMeaning: 'well, clear!',
            explanation:
              'Sunny, breezy spoken German for "of course!" — much warmer with friends than a formal "selbstverständlich".',
            everydayEquivalent: 'of course! / totally!',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_de_1',
    language: 'de',
    text: 'zum Feierabend spazieren gehen',
    segments: wordTokenSegments('zum Feierabend spazieren gehen'),
    meaning: 'to go for an after-work stroll',
    note: 'From talking about pretzels and Feierabend walks with Lukas',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_de_baeckerei',
      language: 'de',
      title: 'Morning Bäckerei · Brötchen holen',
      location: 'Prenzlauer Berg, Berlin',
      settingSummary:
        'Warm pretzels, sesame bread rolls, and fresh coffee scent the air as you and Lukas step up to the neighborhood Bäckerei counter.',
      scenarioPrompt:
        'You and the learner just walked into your favorite neighborhood Bäckerei in Prenzlauer Berg, Berlin on a crisp morning. Golden Laugenbrezeln, crusty Brötchen, and warm pastries are lined up behind the glass counter, and it is almost your turn. Keep it warm, unhurried, and friendly in everyday du German.',
      openingMessage: {
        role: 'penpal',
        text: 'Mmm, hier riecht’s so gut nach frischen Brötchen! Ich hol mir auf jeden Fall eine warme Brezel. Worauf hast du heute Lust?',
        segments: wordTokenSegments(
          'Mmm, hier riecht’s so gut nach frischen Brötchen! Ich hol mir auf jeden Fall eine warme Brezel. Worauf hast du heute Lust?',
        ),
        meaning:
          'Mmm, it smells so good like fresh bread rolls in here! I’m definitely grabbing a warm pretzel. What are you in the mood for today?',
        keyPhrases: [
          {
            text: 'auf jeden Fall',
            segments: wordTokenSegments('auf jeden Fall'),
            meaning: 'definitely / for sure',
          },
          {
            text: 'Worauf hast du Lust?',
            segments: wordTokenSegments('Worauf hast du Lust?'),
            meaning: 'What are you in the mood for?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Ich hätte gern eine Brezel, bitte.',
          segments: wordTokenSegments('Ich hätte gern eine Brezel, bitte.'),
          meaning: 'I’d like a pretzel, please.',
        },
        {
          text: 'Zwei Brötchen zum Mitnehmen, bitte.',
          segments: wordTokenSegments('Zwei Brötchen zum Mitnehmen, bitte.'),
          meaning: 'Two bread rolls to go, please.',
        },
        {
          text: 'Die ist noch richtig warm!',
          segments: wordTokenSegments('Die ist noch richtig warm!'),
          meaning: 'This one is still really warm!',
        },
        {
          text: 'Alles klar, das wär’s schon, danke!',
          segments: wordTokenSegments('Alles klar, das wär’s schon, danke!'),
          meaning: 'All set, that’s everything, thanks!',
        },
      ],
    },
    {
      id: 'moment_de_spaeti',
      language: 'de',
      title: 'Corner Späti Chat · Am Späti',
      location: 'Kollwitzkiez, Berlin',
      settingSummary:
        'Warm lights glow onto the wooden benches outside the neighborhood Späti as friends grab cold drinks in the evening breeze.',
      scenarioPrompt:
        'You and the learner just popped into a friendly Berlin corner Späti on a mild evening in Prenzlauer Berg. Glass fridges are lined with Apfelschorle, Mate, and snacks, and there are two free spots on the wooden bench outside. Chat casually in relaxed Berlin du German.',
      openingMessage: {
        role: 'penpal',
        text: 'Draußen am Späti sind noch zwei Plätze frei — voll gut! Holst du dir eine Apfelschorle oder lieber eine Mate?',
        segments: wordTokenSegments(
          'Draußen am Späti sind noch zwei Plätze frei — voll gut! Holst du dir eine Apfelschorle oder lieber eine Mate?',
        ),
        meaning:
          'There are still two spots free outside the Späti — awesome! Are you grabbing a sparkling apple juice or would you rather have a Mate?',
        keyPhrases: [
          {
            text: 'voll gut!',
            segments: wordTokenSegments('voll gut!'),
            meaning: 'super good! / awesome!',
          },
          {
            text: 'oder lieber…?',
            segments: wordTokenSegments('oder lieber…?'),
            meaning: 'or would you rather…?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Na klar, ich nehm eine Apfelschorle!',
          segments: wordTokenSegments('Na klar, ich nehm eine Apfelschorle!'),
          meaning: 'Sure thing, I’ll take a sparkling apple juice!',
        },
        {
          text: 'Setzen wir uns kurz raus?',
          segments: wordTokenSegments('Setzen wir uns kurz raus?'),
          meaning: 'Shall we sit outside for a bit?',
        },
        {
          text: 'Kann ich mit Karte zahlen?',
          segments: wordTokenSegments('Kann ich mit Karte zahlen?'),
          meaning: 'Can I pay by card?',
        },
        {
          text: 'Hier ist es abends total gemütlich.',
          segments: wordTokenSegments('Hier ist es abends total gemütlich.'),
          meaning: 'It’s totally cozy here in the evening.',
        },
      ],
    },
    {
      id: 'moment_de_feierabend_park',
      language: 'de',
      title: 'Feierabend Park Walk · Im Park',
      location: 'Mauerpark, Berlin',
      settingSummary:
        'Golden evening sun filters through the trees as Berliners unwind on the grass after work with music drifting across the hill.',
      scenarioPrompt:
        'You and the learner just wrapped up the workday and met for an unhurried Feierabend walk through Mauerpark in Berlin. Evening sunlight is warm over the lawn and friends are relaxing on blankets. Chat casually about unwinding after the day and relaxed weekend plans.',
      openingMessage: {
        role: 'penpal',
        text: 'Endlich Feierabend! Die Abendluft im Park tut echt gut, oder? War dein Tag heute entspannt oder eher stressig?',
        segments: wordTokenSegments(
          'Endlich Feierabend! Die Abendluft im Park tut echt gut, oder? War dein Tag heute entspannt oder eher stressig?',
        ),
        meaning:
          'Finally off work! The evening air in the park really feels good, doesn’t it? Was your day relaxed today or more on the hectic side?',
        keyPhrases: [
          {
            text: 'Endlich Feierabend!',
            segments: wordTokenSegments('Endlich Feierabend!'),
            meaning: 'Finally off work!',
          },
          {
            text: 'tut echt gut',
            segments: wordTokenSegments('tut echt gut'),
            meaning: 'really feels good / hits the spot',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Mein Tag war lang, aber jetzt ist alles klar.',
          segments: wordTokenSegments('Mein Tag war lang, aber jetzt ist alles klar.'),
          meaning: 'My day was long, but now it’s all good.',
        },
        {
          text: 'Wollen wir noch eine kleine Runde drehen?',
          segments: wordTokenSegments('Wollen wir noch eine kleine Runde drehen?'),
          meaning: 'Shall we take one more little loop?',
        },
        {
          text: 'Das Wetter ist heute voll schön!',
          segments: wordTokenSegments('Das Wetter ist heute voll schön!'),
          meaning: 'The weather is super nice today!',
        },
        {
          text: 'Hast du am Wochenende schon was vor?',
          segments: wordTokenSegments('Hast du am Wochenende schon was vor?'),
          meaning: 'Do you already have plans for the weekend?',
        },
      ],
    },
    {
      id: 'moment_de_kaffee_kuchen',
      language: 'de',
      title: 'Cozy Café Table · Kaffee & Kuchen',
      location: 'Oderberger Straße, Berlin',
      settingSummary:
        'Porcelain cups clink softly inside a sunlit corner café with homemade cheesecake and warm apple cake displayed on the counter.',
      scenarioPrompt:
        'You and the learner grabbed a cozy wooden corner table by the window at a neighborhood café on Oderberger Straße in Berlin for classic afternoon Kaffee und Kuchen. Homemade Käsekuchen, Apfelkuchen, and cappuccino are on the chalkboard. Chat warmly like old friends taking a slow afternoon break.',
      openingMessage: {
        role: 'penpal',
        text: 'Schau mal, am Fenster ist unser Lieblingstisch frei! Bei Kaffee und Kuchen wird’s direkt gemütlich. Möchtest du Käsekuchen oder lieber Apfelkuchen?',
        segments: wordTokenSegments(
          'Schau mal, am Fenster ist unser Lieblingstisch frei! Bei Kaffee und Kuchen wird’s direkt gemütlich. Möchtest du Käsekuchen oder lieber Apfelkuchen?',
        ),
        meaning:
          'Look, our favorite table by the window is free! With coffee and cake it instantly gets cozy. Would you like cheesecake or apple cake instead?',
        keyPhrases: [
          {
            text: 'Kaffee und Kuchen',
            segments: wordTokenSegments('Kaffee und Kuchen'),
            meaning: 'afternoon coffee and cake ritual',
          },
          {
            text: 'wird’s direkt gemütlich',
            segments: wordTokenSegments('wird’s direkt gemütlich'),
            meaning: 'it instantly gets cozy',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Ich möchte gern einen Cappuccino und Käsekuchen.',
          segments: wordTokenSegments('Ich möchte gern einen Cappuccino und Käsekuchen.'),
          meaning: 'I’d love a cappuccino and cheesecake.',
        },
        {
          text: 'Der Kuchen schmeckt wie hausgemacht!',
          segments: wordTokenSegments('Der Kuchen schmeckt wie hausgemacht!'),
          meaning: 'The cake tastes homemade!',
        },
        {
          text: 'Wollen wir ein Stück teilen?',
          segments: wordTokenSegments('Wollen wir ein Stück teilen?'),
          meaning: 'Shall we share a slice?',
        },
        {
          text: 'Das war richtig lecker, danke dir!',
          segments: wordTokenSegments('Das war richtig lecker, danke dir!'),
          meaning: 'That was really delicious, thank you!',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_de_1',
      language: 'de',
      text: 'Na, wie geht’s dir heute?',
      segments: wordTokenSegments('Na, wie geht’s dir heute?'),
      meaning: 'Hey, how are you doing today?',
      contextHint: 'A warm, relaxed everyday greeting whenever you bump into a friend in Berlin.',
      source: 'curated',
    },
    {
      id: 'curated_de_2',
      language: 'de',
      text: 'Endlich Feierabend — hier ist es voll gemütlich!',
      segments: wordTokenSegments('Endlich Feierabend — hier ist es voll gemütlich!'),
      meaning: 'Finally off work — it’s super cozy here!',
      contextHint: 'Classic after-work relief over a warm drink or park bench chat.',
      source: 'curated',
    },
    {
      id: 'curated_de_3',
      language: 'de',
      text: 'Ich möchte gern eine warme Brezel, bitte.',
      segments: wordTokenSegments('Ich möchte gern eine warme Brezel, bitte.'),
      meaning: 'I’d like a warm pretzel, please.',
      contextHint: 'Friendly, natural phrasing at any neighborhood Bäckerei counter.',
      source: 'curated',
    },
    {
      id: 'curated_de_4',
      language: 'de',
      text: 'Alles klar, das klingt voll gut!',
      segments: wordTokenSegments('Alles klar, das klingt voll gut!'),
      meaning: 'All good, that sounds super great!',
      contextHint: 'Effortless everyday agreement when making casual plans with Lukas.',
      source: 'curated',
    },
    {
      id: 'curated_de_5',
      language: 'de',
      text: 'Wollen wir später noch am Späti vorbeischauen?',
      segments: wordTokenSegments('Wollen wir später noch am Späti vorbeischauen?'),
      meaning: 'Shall we swing by the corner Späti later?',
      contextHint: 'Relaxed Berlin way to suggest an evening stop with friends.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Na klar, das klingt voll gut!',
      segments: wordTokenSegments('Na klar, das klingt voll gut!'),
      meaning: 'Of course, that sounds super good!',
      vibe: 'Enthusiastic',
    },
    {
      text: 'Und bei dir, Lukas? Wie läuft dein Tag?',
      segments: wordTokenSegments('Und bei dir, Lukas? Wie läuft dein Tag?'),
      meaning: 'And with you, Lukas? How’s your day going?',
      vibe: 'Ask back',
    },
    {
      text: 'Erzähl mal ein bisschen mehr!',
      segments: wordTokenSegments('Erzähl mal ein bisschen mehr!'),
      meaning: 'Tell me a little more!',
      vibe: 'Curious',
    },
    {
      text: 'Heute war’s ziemlich entspannt bei mir.',
      segments: wordTokenSegments('Heute war’s ziemlich entspannt bei mir.'),
      meaning: 'Today was pretty relaxed on my end.',
      vibe: 'Share your day',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'de_berlin_baeckerei',
      language: 'de',
      title: 'Berlin Bäckerei Chalkboard',
      subtitle: 'Frisch gebacken · Laugenbrezel · Brötchen',
      location: 'Prenzlauer Berg, Berlin',
      headerTag: 'FRISCH GEBACKEN',
      palette: {
        background: '#1E2A22',
        surface: '#27362C',
        border: '#7EB88B',
        ink: '#F6F3EB',
        mutedInk: '#B8C7BC',
        accent: '#7EB88B',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'de',
        sceneSummary: 'Prenzlauer Berg Bäckerei sidewalk chalkboard',
        fullTranslation:
          'Bakery · Freshly baked\nWarm lye pretzel\nCrispy bread rolls\nDaily from seven o’clock',
        blocks: [
          {
            id: 'de_baeck_b1',
            originalText: 'Bäckerei · Frisch gebacken',
            segments: wordTokenSegments('Bäckerei · Frisch gebacken'),
            translation: 'Bakery · Freshly baked',
            box: { ymin: 170, xmin: 85, ymax: 295, xmax: 915 },
            words: [
              {
                id: 'de_baeck_w1',
                text: 'Bäckerei',
                meaning: 'neighborhood bakery',
                note: 'Every Berlin Kiez has its beloved morning Bäckerei for warm bread and pretzels.',
                box: { ymin: 185, xmin: 132, ymax: 280, xmax: 380 },
              },
              {
                id: 'de_baeck_w2',
                text: 'Frisch gebacken',
                meaning: 'freshly baked',
                note: 'A welcoming chalkboard promise that trays just came out of the oven.',
                box: { ymin: 185, xmin: 425, ymax: 280, xmax: 868 },
              },
            ],
          },
          {
            id: 'de_baeck_b2',
            originalText: 'Warme Laugenbrezel',
            segments: wordTokenSegments('Warme Laugenbrezel'),
            translation: 'Warm lye pretzel',
            box: { ymin: 355, xmin: 90, ymax: 480, xmax: 910 },
            words: [
              {
                id: 'de_baeck_w3',
                text: 'Warme',
                meaning: 'warm',
                note: 'Best eaten right on the stroll back home — ask for it with butter ("Butterbrezel") too!',
                box: { ymin: 372, xmin: 138, ymax: 464, xmax: 356 },
              },
              {
                id: 'de_baeck_w4',
                text: 'Laugenbrezel',
                meaning: 'traditional German pretzel',
                note: 'Glossy dark crust outside, pillowy soft inside — "Brezel" works in everyday orders.',
                box: { ymin: 372, xmin: 374, ymax: 464, xmax: 862 },
              },
            ],
          },
          {
            id: 'de_baeck_b3',
            originalText: 'Knusprige Brötchen',
            segments: wordTokenSegments('Knusprige Brötchen'),
            translation: 'Crispy bread rolls',
            box: { ymin: 540, xmin: 95, ymax: 665, xmax: 905 },
            words: [
              {
                id: 'de_baeck_w5',
                text: 'Knusprige',
                meaning: 'crispy / crunchy',
                note: 'A wonderful German word that even sounds crisp when you say it aloud!',
                box: { ymin: 556, xmin: 142, ymax: 650, xmax: 510 },
              },
              {
                id: 'de_baeck_w6',
                text: 'Brötchen',
                meaning: 'bread rolls',
                note: 'Sunday morning "Brötchen holen" (fetching fresh rolls) is a cozy German tradition — locals in Berlin also call them "Schrippen".',
                box: { ymin: 556, xmin: 528, ymax: 650, xmax: 858 },
              },
            ],
          },
          {
            id: 'de_baeck_b4',
            originalText: 'Täglich ab sieben Uhr',
            segments: wordTokenSegments('Täglich ab sieben Uhr'),
            translation: 'Daily from seven o’clock',
            box: { ymin: 725, xmin: 90, ymax: 850, xmax: 910 },
            words: [
              {
                id: 'de_baeck_w7',
                text: 'Täglich',
                meaning: 'daily / every day',
                note: 'Notice the soft front "ch" at the end — just like in gemütlich!',
                box: { ymin: 742, xmin: 146, ymax: 834, xmax: 392 },
              },
              {
                id: 'de_baeck_w8',
                text: 'ab sieben Uhr',
                meaning: 'from seven o’clock',
                note: 'German uses "Uhr" (o’clock) for opening times on every shop door.',
                box: { ymin: 742, xmin: 408, ymax: 834, xmax: 854 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'de_berlin_cafe_menu',
      language: 'de',
      title: 'Neighborhood Café Menu',
      subtitle: 'Kaffee & Kuchen · Hausgemachter Käsekuchen',
      location: 'Oderberger Straße, Berlin',
      headerTag: 'KAFFEE & KUCHEN',
      palette: {
        background: '#FAF6EE',
        surface: '#F0E9DC',
        border: '#4A6E52',
        ink: '#1F2C22',
        mutedInk: '#596A5D',
        accent: '#4A6E52',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'de',
        sceneSummary: 'Cozy Berlin neighborhood café menu board',
        fullTranslation:
          'Coffee & Cake\nHomemade cheesecake\nChilled sparkling apple juice\nTo go or here',
        blocks: [
          {
            id: 'de_cafe_b1',
            originalText: 'Kaffee & Kuchen',
            segments: wordTokenSegments('Kaffee & Kuchen'),
            translation: 'Coffee & Cake',
            box: { ymin: 170, xmin: 100, ymax: 295, xmax: 900 },
            words: [
              {
                id: 'de_cafe_w1',
                text: 'Kaffee',
                meaning: 'coffee',
                note: 'Afternoon "Kaffee und Kuchen" around 3 or 4 PM is Germany’s coziest social pause.',
                box: { ymin: 185, xmin: 140, ymax: 280, xmax: 448 },
              },
              {
                id: 'de_cafe_w2',
                text: 'Kuchen',
                meaning: 'cake',
                note: 'Uses the warm back-of-mouth "ch" sound right after the long "u".',
                box: { ymin: 185, xmin: 552, ymax: 280, xmax: 860 },
              },
            ],
          },
          {
            id: 'de_cafe_b2',
            originalText: 'Hausgemachter Käsekuchen',
            segments: wordTokenSegments('Hausgemachter Käsekuchen'),
            translation: 'Homemade cheesecake',
            box: { ymin: 355, xmin: 80, ymax: 480, xmax: 920 },
            words: [
              {
                id: 'de_cafe_w3',
                text: 'Hausgemachter',
                meaning: 'homemade / house-made',
                note: 'Spotting "hausgemacht" on a Berlin café menu is always a lovely sign!',
                box: { ymin: 372, xmin: 132, ymax: 464, xmax: 538 },
              },
              {
                id: 'de_cafe_w4',
                text: 'Käsekuchen',
                meaning: 'German cheesecake',
                note: 'Made with creamy Quark instead of heavy cream cheese — light, bright, and classic.',
                box: { ymin: 372, xmin: 552, ymax: 464, xmax: 868 },
              },
            ],
          },
          {
            id: 'de_cafe_b3',
            originalText: 'Apfelschorle gekühlt',
            segments: wordTokenSegments('Apfelschorle gekühlt'),
            translation: 'Chilled sparkling apple juice',
            box: { ymin: 540, xmin: 105, ymax: 665, xmax: 895 },
            words: [
              {
                id: 'de_cafe_w5',
                text: 'Apfelschorle',
                meaning: 'sparkling apple juice spritzer',
                note: 'Apple juice mixed with fizzy mineral water — Germany’s crisp, refreshing go-to drink.',
                box: { ymin: 556, xmin: 150, ymax: 650, xmax: 582 },
              },
              {
                id: 'de_cafe_w6',
                text: 'gekühlt',
                meaning: 'chilled / served cold',
                note: 'Great word for practicing that long front-rounded "ü"!',
                box: { ymin: 556, xmin: 598, ymax: 650, xmax: 850 },
              },
            ],
          },
          {
            id: 'de_cafe_b4',
            originalText: 'Zum Mitnehmen oder hier',
            segments: wordTokenSegments('Zum Mitnehmen oder hier'),
            translation: 'To go or for here',
            box: { ymin: 725, xmin: 95, ymax: 850, xmax: 905 },
            words: [
              {
                id: 'de_cafe_w7',
                text: 'Zum Mitnehmen',
                meaning: 'to go / takeaway',
                note: 'Super handy at every bakery and café counter: "Einen Kaffee zum Mitnehmen, bitte!"',
                box: { ymin: 742, xmin: 148, ymax: 834, xmax: 566 },
              },
              {
                id: 'de_cafe_w8',
                text: 'oder hier',
                meaning: 'or for here',
                note: 'You’ll hear "Zum Hieressen oder zum Mitnehmen?" almost every time you order.',
                box: { ymin: 742, xmin: 580, ymax: 834, xmax: 852 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_de_0',
      tier: 'first_words',
      promptText: 'Na! Ich bin Lukas. Wie geht’s dir?',
      segments: wordTokenSegments('Na! Ich bin Lukas. Wie geht’s dir?'),
      meaning: 'Hey! I’m Lukas. How are you doing?',
      cue: 'Just say “Hallo” or “Gut” — one or two easy words is already a great start!',
    },
    {
      id: 'level_de_1',
      tier: 'seedling',
      promptText: 'Na, wie geht’s? Ich bin Lukas! Trinkst du morgens lieber Kaffee oder Tee?',
      segments: wordTokenSegments(
        'Na, wie geht’s? Ich bin Lukas! Trinkst du morgens lieber Kaffee oder Tee?',
      ),
      meaning: 'Hey, how’s it going? I’m Lukas! Do you prefer coffee or tea in the morning?',
      cue: 'Say hi and tell Lukas your go-to morning drink — mixing in English words is totally welcome.',
    },
    {
      id: 'level_de_2',
      tier: 'growing',
      promptText: 'Was hast du letztes Wochenende Schönes gemacht? Warst du ein bisschen draußen?',
      segments: wordTokenSegments(
        'Was hast du letztes Wochenende Schönes gemacht? Warst du ein bisschen draußen?',
      ),
      meaning: 'What nice things did you do last weekend? Did you get outside a bit?',
      cue: 'Share 1–2 relaxed sentences about how you spent your weekend.',
    },
    {
      id: 'level_de_3',
      tier: 'conversational',
      promptText:
        'Wenn wir einen ganzen freien Tag in Berlin ohne feste Pläne hätten, worauf hättest du am meisten Lust?',
      segments: wordTokenSegments(
        'Wenn wir einen ganzen freien Tag in Berlin ohne feste Pläne hätten, worauf hättest du am meisten Lust?',
      ),
      meaning:
        'If we had a whole free day in Berlin with no fixed plans, what would you feel most like doing?',
      cue: 'Describe your ideal spontaneous Berlin day in natural, conversational German.',
    },
    {
      id: 'level_de_4',
      tier: 'local',
      promptText:
        'Mal ehrlich, ne — wie sieht dein perfekter Feierabend im Kiez aus, wenn du dir ’ne Brezel oder ’n Kaffee schnappst und einfach abschaltest?',
      segments: wordTokenSegments(
        'Mal ehrlich, ne — wie sieht dein perfekter Feierabend im Kiez aus, wenn du dir ’ne Brezel oder ’n Kaffee schnappst und einfach abschaltest?',
      ),
      meaning:
        'Honestly, right — what does your ideal off-the-clock evening in the neighborhood look like when you grab a pretzel or a coffee and just switch off?',
      cue: 'Speak freely at full local Berlin speed — weave in casual contractions, opinions, and relaxed banter!',
    },
  ],
  flashcards: [
    {
      id: 'card_de_feierabend',
      language: 'de',
      frontText: 'der Feierabend',
      frontSegments: wordTokenSegments('der Feierabend'),
      meaning: 'off-the-clock time / end of the workday',
      exampleText: 'Endlich Feierabend — gehen wir kurz in den Park?',
      exampleSegments: wordTokenSegments('Endlich Feierabend — gehen wir kurz in den Park?'),
      exampleMeaning: 'Finally off work — shall we pop over to the park?',
      note: 'One of Germany’s most beloved everyday words for switching into evening mode.',
    },
    {
      id: 'card_de_gemuetlich',
      language: 'de',
      frontText: 'gemütlich',
      frontSegments: wordTokenSegments('gemütlich'),
      meaning: 'cozy / warm, relaxed, and unhurried',
      exampleText: 'Bei Kaffee und Kuchen ist es hier voll gemütlich.',
      exampleSegments: wordTokenSegments('Bei Kaffee und Kuchen ist es hier voll gemütlich.'),
      exampleMeaning: 'With coffee and cake it’s super cozy here.',
      note: 'Captures that famous German feeling of Gemütlichkeit — warm comfort and zero rush.',
    },
    {
      id: 'card_de_spaeti',
      language: 'de',
      frontText: 'der Späti',
      frontSegments: wordTokenSegments('der Späti'),
      meaning: 'Berlin late-night corner shop',
      exampleText: 'Ich hol mir noch kurz eine Apfelschorle am Späti.',
      exampleSegments: wordTokenSegments('Ich hol mir noch kurz eine Apfelschorle am Späti.'),
      exampleMeaning: 'I’m quickly grabbing a sparkling apple juice at the corner shop.',
      note: 'Short for Spätkauf — Berlin’s cozy Kiez hub for evening drinks and chats.',
    },
    {
      id: 'card_de_na_klar',
      language: 'de',
      frontText: 'na klar!',
      frontSegments: wordTokenSegments('na klar!'),
      meaning: 'of course! / sure thing!',
      exampleText: 'Kommst du mit zur Bäckerei? — Na klar!',
      exampleSegments: wordTokenSegments('Kommst du mit zur Bäckerei? — Na klar!'),
      exampleMeaning: 'Coming along to the bakery? — Of course!',
      note: 'Warm, upbeat everyday yes that friends use constantly.',
    },
    {
      id: 'card_de_alles_klar',
      language: 'de',
      frontText: 'alles klar',
      frontSegments: wordTokenSegments('alles klar'),
      meaning: 'all good / got it / sounds good',
      exampleText: 'Alles klar, dann sehen wir uns um sechs am Park!',
      exampleSegments: wordTokenSegments('Alles klar, dann sehen wir uns um sechs am Park!'),
      exampleMeaning: 'Sounds good, see you at six at the park then!',
      note: 'The ultimate German Swiss-army phrase — also works as a friendly check-in ("Alles klar?").',
    },
    {
      id: 'card_de_voll_gut',
      language: 'de',
      frontText: 'voll gut',
      frontSegments: wordTokenSegments('voll gut'),
      meaning: 'super good / really awesome',
      exampleText: 'Die warme Brezel heute war voll gut!',
      exampleSegments: wordTokenSegments('Die warme Brezel heute war voll gut!'),
      exampleMeaning: 'The warm pretzel today was super good!',
      note: 'Relaxed spoken German — friends say "voll gut" or "voll schön" way more than "sehr".',
    },
    {
      id: 'card_de_broetchen',
      language: 'de',
      frontText: 'das Brötchen',
      frontSegments: wordTokenSegments('das Brötchen'),
      meaning: 'fresh crusty bread roll',
      exampleText: 'Ich geh schnell Brötchen holen für das Frühstück.',
      exampleSegments: wordTokenSegments('Ich geh schnell Brötchen holen für das Frühstück.'),
      exampleMeaning: 'I’m quickly going to fetch fresh bread rolls for breakfast.',
      note: 'In Berlin you’ll also hear locals lovingly call them "Schrippen".',
    },
  ],
  conjugationCards: [
    {
      id: 'conj_de_sein',
      language: 'de',
      infinitive: 'sein (to be)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'du',
      promptSentence: '___ du heute Abend im Park?',
      answerForm: 'Bist',
      fullSentence: 'Bist du heute Abend im Park?',
      fullSegments: wordTokenSegments('Bist du heute Abend im Park?'),
      meaning: 'Are you in the park this evening?',
      miniPattern: ['ich bin', 'du bist', 'er ist', 'wir sind'],
    },
    {
      id: 'conj_de_haben',
      language: 'de',
      infinitive: 'haben (to have)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'du',
      promptSentence: '___ du heute Zeit für einen Kaffee?',
      answerForm: 'Hast',
      fullSentence: 'Hast du heute Zeit für einen Kaffee?',
      fullSegments: wordTokenSegments('Hast du heute Zeit für einen Kaffee?'),
      meaning: 'Do you have time for a coffee today?',
      miniPattern: ['ich habe', 'du hast', 'sie hat', 'wir haben'],
    },
    {
      id: 'conj_de_gehen',
      language: 'de',
      infinitive: 'gehen (to go / how it goes)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'es',
      promptSentence: 'Na, wie ___ es dir heute?',
      answerForm: 'geht',
      fullSentence: 'Na, wie geht es dir heute?',
      fullSegments: wordTokenSegments('Na, wie geht es dir heute?'),
      meaning: 'Hey, how is it going for you today?',
      miniPattern: ['ich gehe', 'du gehst', 'es geht', 'wir gehen'],
    },
    {
      id: 'conj_de_machen',
      language: 'de',
      infinitive: 'machen (to do / make)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'wir',
      promptSentence: 'Was ___ wir nach Feierabend?',
      answerForm: 'machen',
      fullSentence: 'Was machen wir nach Feierabend?',
      fullSegments: wordTokenSegments('Was machen wir nach Feierabend?'),
      meaning: 'What are we doing after work?',
      miniPattern: ['ich mache', 'du machst', 'sie macht', 'wir machen'],
    },
    {
      id: 'conj_de_koennen',
      language: 'de',
      infinitive: 'können (can / to be able to)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'du',
      promptSentence: '___ du das nochmal sagen?',
      answerForm: 'Kannst',
      fullSentence: 'Kannst du das nochmal sagen?',
      fullSegments: wordTokenSegments('Kannst du das nochmal sagen?'),
      meaning: 'Can you say that again?',
      miniPattern: ['ich kann', 'du kannst', 'er kann', 'wir können'],
    },
    {
      id: 'conj_de_moechten',
      language: 'de',
      infinitive: 'möchten (would like)',
      tenseLabel: 'Polite wish (Everyday)',
      pronoun: 'ich',
      promptSentence: 'Ich ___ gern einen Kaffee und eine Brezel.',
      answerForm: 'möchte',
      fullSentence: 'Ich möchte gern einen Kaffee und eine Brezel.',
      fullSegments: wordTokenSegments('Ich möchte gern einen Kaffee und eine Brezel.'),
      meaning: 'I’d like a coffee and a pretzel, please.',
      miniPattern: ['ich möchte', 'du möchtest', 'sie möchte', 'wir möchten'],
    },
    {
      id: 'conj_de_perf_holen',
      language: 'de',
      infinitive: 'holen (to grab — Perfekt)',
      tenseLabel: 'Spoken past (Perfekt · haben)',
      pronoun: 'ich',
      promptSentence: 'Ich habe mir ’ne warme Brezel ___.',
      answerForm: 'geholt',
      fullSentence: 'Ich habe mir ’ne warme Brezel geholt.',
      fullSegments: wordTokenSegments('Ich habe mir ’ne warme Brezel geholt.'),
      meaning: 'I grabbed myself a warm pretzel.',
      miniPattern: ['ich habe geholt', 'du hast geholt', 'sie hat geholt', 'wir haben geholt'],
    },
    {
      id: 'conj_de_perf_gehen',
      language: 'de',
      infinitive: 'gehen (to go — Perfekt with sein)',
      tenseLabel: 'Spoken past (Perfekt · sein)',
      pronoun: 'ich',
      promptSentence: 'Nach Feierabend ___ ich in den Park gegangen.',
      answerForm: 'bin',
      fullSentence: 'Nach Feierabend bin ich in den Park gegangen.',
      fullSegments: wordTokenSegments('Nach Feierabend bin ich in den Park gegangen.'),
      meaning: 'After work I walked into the park.',
      miniPattern: ['ich bin gegangen', 'du bist gegangen', 'er ist gegangen', 'wir sind gegangen'],
    },
    {
      id: 'conj_de_prat_sein',
      language: 'de',
      infinitive: 'sein (was — Präteritum)',
      tenseLabel: 'Natural past (Präteritum)',
      pronoun: 'es',
      promptSentence: 'Gestern ___ es im Kiez voll gemütlich.',
      answerForm: 'war',
      fullSentence: 'Gestern war es im Kiez voll gemütlich.',
      fullSegments: wordTokenSegments('Gestern war es im Kiez voll gemütlich.'),
      meaning: 'Yesterday it was super cozy in the neighborhood.',
      miniPattern: ['ich war', 'du warst', 'es war', 'wir waren'],
    },
    {
      id: 'conj_de_prat_haben',
      language: 'de',
      infinitive: 'haben (had — Präteritum)',
      tenseLabel: 'Natural past (Präteritum)',
      pronoun: 'ich',
      promptSentence: 'Heute ___ ich richtig Lust auf ’n Kaffee.',
      answerForm: 'hatte',
      fullSentence: 'Heute hatte ich richtig Lust auf ’n Kaffee.',
      fullSegments: wordTokenSegments('Heute hatte ich richtig Lust auf ’n Kaffee.'),
      meaning: 'Today I was really in the mood for a coffee.',
      miniPattern: ['ich hatte', 'du hattest', 'sie hatte', 'wir hatten'],
    },
    {
      id: 'conj_de_prat_koennen',
      language: 'de',
      infinitive: 'können (could — modal Präteritum)',
      tenseLabel: 'Natural past (Präteritum)',
      pronoun: 'ich',
      promptSentence: 'Ich ___ gestern leider nicht vorbeikommen.',
      answerForm: 'konnte',
      fullSentence: 'Ich konnte gestern leider nicht vorbeikommen.',
      fullSegments: wordTokenSegments('Ich konnte gestern leider nicht vorbeikommen.'),
      meaning: 'Unfortunately I couldn’t drop by yesterday.',
      miniPattern: ['ich konnte', 'du konntest', 'er konnte', 'wir konnten'],
    },
    {
      id: 'conj_de_sep_vorbeischauen',
      language: 'de',
      infinitive: 'vorbeischauen (to drop by — separable)',
      tenseLabel: 'Separable verb (prefix at end)',
      pronoun: 'ich',
      promptSentence: 'Ich schaue später am Späti ___.',
      answerForm: 'vorbei',
      fullSentence: 'Ich schaue später am Späti vorbei.',
      fullSegments: wordTokenSegments('Ich schaue später am Späti vorbei.'),
      meaning: 'I’ll drop by the corner shop later.',
      miniPattern: [
        'ich schaue vorbei',
        'du schaust vorbei',
        'sie schaut vorbei',
        'wir schauen vorbei',
      ],
    },
    {
      id: 'conj_de_sep_mitnehmen',
      language: 'de',
      infinitive: 'mitnehmen (to take along — separable)',
      tenseLabel: 'Separable verb (prefix at end)',
      pronoun: 'ich',
      promptSentence: 'Ich nehme es ___.',
      answerForm: 'mit',
      fullSentence: 'Ich nehme es mit.',
      fullSegments: wordTokenSegments('Ich nehme es mit.'),
      meaning: 'I’ll take it with me.',
      miniPattern: ['ich nehme es mit', 'du nimmst es mit', 'er nimmt es mit', 'wir nehmen es mit'],
    },
    {
      id: 'conj_de_v2_heute',
      language: 'de',
      infinitive: 'V2 word order (verb stays in slot 2)',
      tenseLabel: 'Word-order inversion (V2)',
      pronoun: 'heute + verb + ich',
      promptSentence: 'Heute ___ in den Park.',
      answerForm: 'gehe ich',
      fullSentence: 'Heute gehe ich in den Park.',
      fullSegments: wordTokenSegments('Heute gehe ich in den Park.'),
      meaning: 'Today I’m heading to the park.',
      miniPattern: ['heute gehe ich', 'morgen habe ich Zeit', 'später gehen wir', 'abends kocht er'],
    },
    {
      id: 'conj_de_case_akk',
      language: 'de',
      infinitive: 'Akkusativ (direct object & motion)',
      tenseLabel: 'Article case reflex (der → den)',
      pronoun: 'der Kaffee → einen',
      promptSentence: 'Ich hol mir ___ Kaffee zum Mitnehmen.',
      answerForm: 'einen',
      fullSentence: 'Ich hol mir einen Kaffee zum Mitnehmen.',
      fullSegments: wordTokenSegments('Ich hol mir einen Kaffee zum Mitnehmen.'),
      meaning: 'I’m grabbing a coffee to go.',
      miniPattern: ['einen Kaffee', 'eine Brezel', 'ein Brötchen', 'in den Park'],
    },
    {
      id: 'conj_de_case_dat',
      language: 'de',
      infinitive: 'Dativ (mit, location & zum)',
      tenseLabel: 'Case reflex (mit dir · im · zum)',
      pronoun: 'mit + du → mit dir',
      promptSentence: 'Nach Feierabend geh ich ___ zum Späti.',
      answerForm: 'mit dir',
      fullSentence: 'Nach Feierabend geh ich mit dir zum Späti.',
      fullSegments: wordTokenSegments('Nach Feierabend geh ich mit dir zum Späti.'),
      meaning: 'After work I’m heading to the corner shop with you.',
      miniPattern: ['mit dir', 'im Park', 'zum Späti', 'aus der Bäckerei'],
    },
  ],
  accentCards: [
    {
      id: 'accent_de_umlauts',
      focusLabel: 'Umlauts "ü" & "ö" lip rounding',
      contrastPair: 'ü (ee + round lips) · ö (eh + round lips)',
      targetPhrase: 'Möchtest du ein paar Brötchen und was Schönes im Kiez?',
      segments: wordTokenSegments('Möchtest du ein paar Brötchen und was Schönes im Kiez?'),
      phoneticCue: 'MÖKH-test · BRÖT-khen · SHÖ-nes',
      mouthFeelCue:
        'Keep the front of your tongue bright and forward like saying "ee" (for ü) or "eh" (for ö), while gently rounding your lips forward like holding a straw — never pull your tongue back into "oo" or "oh".',
      meaning: 'Would you like a few bread rolls and something nice in the neighborhood?',
    },
    {
      id: 'accent_de_ch_pair',
      focusLabel: 'Front ich-Laut vs back ach-Laut',
      contrastPair: 'ich / gemütlich (front) ≠ auch / Kuchen (back)',
      targetPhrase: 'Ich finde diesen Kuchen auch richtig gemütlich!',
      segments: wordTokenSegments('Ich finde diesen Kuchen auch richtig gemütlich!'),
      phoneticCue: 'ich / gemütlich (airy front) · Kuchen / auch (warm back)',
      mouthFeelCue:
        'After front vowels (i, e, ä, ö, ü), lift the middle of your tongue near your palate and breathe a soft whisper like the airy start of "huge". After back vowels (a, o, u), let the air brush gently farther back for a warm ach-ch.',
      meaning: 'I think this cake is super cozy too!',
    },
    {
      id: 'accent_de_vocalized_r',
      focusLabel: 'Vocalized final "-r"',
      contrastPair: 'dir → dee-uh · hier → hee-uh · Feierabend',
      targetPhrase: 'Na, wie geht’s dir hier am späten Nachmittag?',
      segments: wordTokenSegments('Na, wie geht’s dir hier am späten Nachmittag?'),
      phoneticCue: 'dee-uh · hee-uh (relaxed "-uh" glide)',
      mouthFeelCue:
        'Keep your tongue tip resting gently behind your bottom teeth. At the end of syllables like dir, hier, and Feier-, soften the "-r" into a light, relaxed "uh" glide instead of curling the tip back.',
      meaning: 'Hey, how are you doing here this late afternoon?',
    },
    {
      id: 'accent_de_devoicing',
      focusLabel: 'Final devoicing (Auslautverhärtung)',
      contrastPair: 'Tag → Tak · Feierabend → Feierabent',
      targetPhrase: 'Was für ein schöner Tag — endlich Feierabend, ne?',
      segments: wordTokenSegments('Was für ein schöner Tag — endlich Feierabend, ne?'),
      phoneticCue: 'Tahk · FY-uh-ah-bent (crisp unvoiced ends)',
      mouthFeelCue:
        'Whenever b, d, or g lands at the end of a German word or syllable, turn off your vocal-cord buzz cleanly so it sounds like p, t, or k: finish Tag with a clean "k" and Feierabend with a clean "t".',
      meaning: 'What a lovely day — finally off work, right?',
    },
    {
      id: 'accent_de_sp_st',
      focusLabel: 'Initial "sp-/st-" → "shp-/sht-"',
      contrastPair: 'Späti → Shpäti · Straße → Shtraße · Spaziergang',
      targetPhrase: 'Wir machen einen Spaziergang die Straße runter zum Späti.',
      segments: wordTokenSegments('Wir machen einen Spaziergang die Straße runter zum Späti.'),
      phoneticCue: 'Shpah-TSEER-gang · SHTRAH-suh · SHPÄ-tee',
      mouthFeelCue:
        'At the beginning of a word or stem, round your lips softly forward into "sh" right before p or t — say Shpäti, Shtraße, and Shpaziergang instead of a flat hissing "s".',
      meaning: 'We’re taking a stroll down the street to the corner shop.',
    },
    {
      id: 'accent_de_ei_ie_z',
      focusLabel: '"ei" vs "ie" & crisp "z = ts"',
      contrastPair: 'Zeit (eye) ≠ sieben (ee) · Brezel / zum (ts)',
      targetPhrase: 'Um sieben Uhr hab ich Zeit für ’ne Brezel zum Mitnehmen!',
      segments: wordTokenSegments('Um sieben Uhr hab ich Zeit für ’ne Brezel zum Mitnehmen!'),
      phoneticCue: 'ZEE-ben · TSITE · BRAY-tsel · tsoom',
      mouthFeelCue:
        'Let the second vowel lead: "ei" glides to "eye" (Zeit), while "ie" holds a clean long "ee" (sieben). For every German "z" in Zeit, Brezel, and zum, tap your tongue tip cleanly behind your top teeth for a crisp "ts" — never a buzzing English "z".',
      meaning: 'At seven o’clock I’ve got time for a pretzel to go!',
    },
  ],
  offlineEchoDemoCoach: deOfflineEchoDemoCoach,
};
