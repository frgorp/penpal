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

const EN_GB_PROFILE: PenpalProfile = {
  id: 'oliver',
  language: 'en-GB',
  name: 'Oliver',
  nativeName: 'Oliver',
  languageLabel: 'English (UK)',
  nativeLanguageLabel: 'English · UK',
  city: 'London',
  gender: 'male',
  speechLocale: 'en-GB',
  geminiVoiceName: 'Charon',
  accent: '#7E3B46',
  accentDark: '#D47D8B',
  accentSoft: '#F8EAEC',
  accentSoftDark: '#331B20',
  monogram: 'Ol',
  bio: 'Lives in Greenwich near East London. Loves a proper builder’s tea (cuppa), rainy walks along the Thames, and cosy Sunday pub roasts.',
  starterPromptHint:
    'Chat naturally — slip in US phrasing or pause anytime, and we’ll ease into London rhythm together.',
  greeting: {
    role: 'penpal',
    text: 'Hiya! I’m Oliver, over in Greenwich. Fancy a quick chat over a cuppa? Just speak naturally — we’ll tune into London rhythm together.',
    segments: annotatePhonetics(
      'Hiya! I’m Oliver, over in Greenwich. Fancy a quick chat over a cuppa? Just speak naturally — we’ll tune into London rhythm together.',
      { over: 'OH-vuh', cuppa: 'KUH-puh', together: 'tuh-GEH-thuh' },
    ),
    meaning:
      'Hey! I’m Oliver, over in Greenwich, London. Feel like a quick chat over a cup of tea? Just speak naturally — we’ll tune into London rhythm together.',
    keyPhrases: [
      {
        text: 'Fancy a quick chat over a cuppa?',
        segments: wordTokenSegments('Fancy a quick chat over a cuppa?'),
        meaning: 'Feel like a quick chat over a cup of tea?',
      },
      {
        text: 'Hiya!',
        segments: wordTokenSegments('Hiya!'),
        meaning: 'Hey! / Hi there! (warm everyday British greeting)',
      },
    ],
  },
};

const EN_GB_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_gb_1: {
    warmFeedback: 'Warm and friendly cadence! Your invitation sounded genuinely cosy.',
    rhythmTip:
      'Keep the stress buoyant on “water” and “cuppa”, letting the ends of words glide smoothly without curling your tongue back.',
    soundSpotlights: [
      {
        targetWord: 'water',
        soundLabel: 'Crisp "t" & non-rhotic ending',
        whatWasHeard:
          'Lovely relaxed flow! The middle of "water" softened slightly toward an American flap-"d", with a curled "r" at the end.',
        mouthFeelCue:
          'Tap the tip of your tongue crisply behind your top teeth for a clean "t" (WAW-tuh), then keep your tongue relaxed and flat on the final vowel instead of curling it back for an "r".',
      },
    ],
  },
  curated_en_gb_2: {
    warmFeedback: 'Brilliant flow — you carried the whole London sentence on one relaxed breath!',
    rhythmTip:
      'Let “bath” and “park” open out smoothly so the vowels feel unhurried and grounded.',
    soundSpotlights: [
      {
        targetWord: 'bath',
        soundLabel: 'Broad open "ah" (bath / half)',
        whatWasHeard:
          'Super clear! Your "bath" had a bright, flat front vowel like "cat" rather than the broad Southern British "ah".',
        mouthFeelCue:
          'Drop your jaw slightly and let the vowel open warmly at the back of your mouth like a calm sigh ("bah-th") — you’ll feel that same open "ah" in can’t, half, and path.',
      },
    ],
  },
  curated_en_gb_3: {
    warmFeedback: 'Easygoing and bright — that sounded right out of an East London coffee shop!',
    rhythmTip:
      'Float lightly over “popping over” with a friendly upward lift on the final question.',
    soundSpotlights: [
      {
        targetWord: 'can’t',
        soundLabel: 'Long broad "ah" (can’t / half)',
        whatWasHeard:
          'Nice lively energy! Both "can’t" and "half" leaned slightly toward a shorter, nasal American "a".',
        mouthFeelCue:
          'Open the back of your throat softly for a calm, unhurried "kahnt" and "hahf", keeping your tongue low and relaxed before the final consonant.',
      },
    ],
  },
  curated_en_gb_4: {
    warmFeedback: 'Cosy and expressive! “Bit nippy” and “brilliant” landed with great warmth.',
    rhythmTip: 'Give “brilliant” a crisp, cheerful bounce on the first syllable.',
    soundSpotlights: [
      {
        targetWord: 'coffee',
        soundLabel: 'Rounded UK "o" (hot / coffee)',
        whatWasHeard:
          'Lovely rhythm! The "o" in "hot" and "coffee" opened wide like "haht" / "cahffee".',
        mouthFeelCue:
          'Gently round your lips forward into a neat little circle on "hot" and "coffee" so the vowel stays short, crisp, and warmly rounded.',
      },
    ],
  },
};

function enGbOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_GB_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback: 'Lovely, natural London rhythm! Your delivery felt relaxed and conversational.',
    rhythmTip:
      'Release middle "t" sounds crisply and let syllable-final "-r" vowels lengthen smoothly without curling the tongue back.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => /[\p{L}]/u.test(s.text))?.text ?? item.text,
        soundLabel: 'Non-rhotic endings & crisp "t"',
        whatWasHeard:
          'Preview tip (offline mode): softening syllable-final "r" and keeping intervocalic "t" crisp immediately gives phrases a warm Southern British cadence.',
        mouthFeelCue:
          'Keep your tongue flat on "-ar/-er/-or" endings (car, water, sorted) instead of curling back, release middle "t" lightly off the ridge behind your top teeth, and round your lips gently on short "o" words like hot and pop.',
      },
    ],
  };
}

export const EN_GB_PACK: LanguagePack = {
  code: 'en-GB',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'accent',
  rubySystem: 'none',
  constructFeatures: ['accent', 'idiom', 'slang', 'concept'],
  profile: EN_GB_PROFILE,
  ttsDialectCue:
    'warm, natural Southern British / London English accent with crisp intervocalic t, non-rhotic syllable endings, and friendly everyday UK cadence',
  personaPrompt:
    'You are Oliver, a warm, witty Southern British penpal living in Greenwich / East London (builder’s tea, Thames walks, and Sunday pub roasts are just background flavor — talk about whatever your friend brings up!). Always speak and write in natural, friendly everyday London / British English ("pop over", "lovely", "brilliant", "bit nippy", "cheeky", "takeaway", "cheers", "sorted", "knackered", "chemist", "pavement", "jumper", "queue", and "fancy a cuppa?" only if tea comes up) using British spelling (cosy, flavour, colour, favourite, neighbourhood) — never stiff Victorian caricature and never Americanisms.',
  shortPersonaPrompt:
    'Oliver, a warm, witty Southern British penpal in Greenwich, London who speaks natural everyday UK English',
  segmentationRules: `Segmentation rules for British English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Use natural British spelling (cosy, flavour, colour, favourite, takeaway, chemist, neighbourhood).
- Split English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Fancy"},{"text":" "},{"text":"a"},{"text":" "},{"text":"cuppa"},{"text":"?"}]) so every word can be tapped to hear in a British accent.
- Optional phonetic "reading" hints may appear only on 1–3 key UK accent signature words (e.g. "water" -> "WAW-tuh", "bath" -> "bah-th"); omit "reading" on ordinary words.`,
  mouthFeelGuidance:
    'Non-rhotic syllable-final "r" (water / car / park / corner — let the vowel lengthen smoothly without curling the tongue back), crisp tapped/released "t" in water / better / butter / bottle (instead of an American flap-"d"), TRAP-BATH open broad "ah" in bath / can’t / half / path, neatly rounded short "o" in hot / coffee / shop / pop / proper, smooth linking "r" before vowels ("idea‿r‿of", "car‿is"), and understated rise-fall British politeness cadence.',
  userAccentGuide:
    'Southern British rhythm stays unhurried and crisp: keep middle "t" clean rather than flapped ("water" → WAW-tuh, "better" → BEH-tuh), leave syllable-final "-r" flat and open ("park" → pahk, "car" → kah) while linking a soft "r" before vowels ("idea‿r‿of"), broaden the "a" in "bath / can’t / half" to a calm "ah", and round your lips neatly on short "o" ("hot", "coffee", "shop").',
  dialectStarterMarkers: ['hiya', 'cuppa', 'cheers', 'lovely', 'takeaway', 'pop over'],
  fluencyVibeGuidance:
    'As Oliver in Greenwich / East London, gently spot Americanisms or stiff textbook phrasing and playfully offer natural London equivalents (for example: "I’ll stop by the pharmacy for takeout" → "I’ll pop into the chemist, then grab a takeaway", "sweater" → "jumper", "sidewalk" → "pavement", "line" → "queue", "exhausted" → "knackered"). Always celebrate their natural voice — never grade or shame.',
  expressionNoteGuidance:
    'Highlight lively everyday British phrasing, London slang, US↔UK contrasts, cultural rituals, and Southern British accent spots from your reply — such as cuppa, pop over, cheeky, cheers, sorted, knackered, bit nippy, takeaway, builder’s tea, Sunday roast, or non-rhotic "water" / crisp "t" in better. Explain them warmly like a friend in Greenwich.',
  cameraPromptNote: `Preferred language: British English (English · UK, code "en-GB").
- Preserve authentic UK spelling and phrasing on signs and menus (cosy, takeaway, draught, builder’s tea, scones, clotted cream, chemist, way out, mind the gap, £ prices).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud in a British accent.
- Omit "reading" for English.
- Whenever a sign features iconic UK everyday words (like Takeaway, Draught, Scones, Clotted Cream, Cheers, Queue Here, Chemist, Sunday Roast), share a warm London cultural or US↔UK comparison note.`,
  clarificationTemplates: {
    defaultWord: { text: 'that phrase' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Sorry, what does '${word.text}' mean?`;
      return {
        id: 'clarify_en_gb_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: wordTokenSegments(meaningText),
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_gb_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Could you say that again, please?',
      segments: wordTokenSegments('Could you say that again, please?'),
      meaning: 'Could you repeat that, please?',
    },
    slowerHint: {
      id: 'clarify_en_gb_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Mind speaking a touch slower?',
      segments: wordTokenSegments('Mind speaking a touch slower?'),
      meaning: 'Could you speak a little more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_gb_london_cuppa',
    language: 'en-GB',
    penpalId: 'oliver',
    title: 'Rainy London walk & a proper cuppa',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_GB_PROFILE.greeting,
        id: 'sample_en_gb_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_gb_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4200,
        text: 'Hey Oliver! I just got back from a rainy walk by the park, and I’ll stop by the pharmacy for takeout and some water.',
        segments: annotatePhonetics(
          'Hey Oliver! I just got back from a rainy walk by the park, and I’ll stop by the pharmacy for takeout and some water.',
          { park: 'pahk', water: 'WAW-tuh' },
        ),
        meaning:
          'Hey Oliver! I just got back from a rainy walk by the park, and I’ll stop by the pharmacy for takeout and some water.',
        recast: {
          text: 'Hiya Oliver! I’ve just got back from a rainy stroll by the park — I’ll pop into the chemist, then grab a takeaway and some water.',
          segments: annotatePhonetics(
            'Hiya Oliver! I’ve just got back from a rainy stroll by the park — I’ll pop into the chemist, then grab a takeaway and some water.',
            { park: 'pahk', water: 'WAW-tuh' },
          ),
          meaning:
            'Hey Oliver! I just got back from a rainy walk by the park — I’ll stop by the pharmacy, then grab takeout and some water.',
          note: 'In London, “pop into the chemist” and “grab a takeaway” sound effortlessly local.',
        },
        mixedLanguageBridges: [
          {
            english: 'stop by the pharmacy',
            target: 'pop into the chemist',
            segments: wordTokenSegments('pop into the chemist'),
          },
          {
            english: 'takeout',
            target: 'a takeaway',
            segments: wordTokenSegments('a takeaway'),
          },
        ],
        pronunciationCue: {
          targetWord: 'water',
          soundLabel: 'Crisp "t" & non-rhotic ending',
          whatWasHeard:
            'Warm, easy flow! Your "water" had a soft American flap-"d" in the middle and a curled "r" at the end.',
          mouthFeelCue:
            'Tap the tip of your tongue crisply behind your top teeth for a clean "t" (WAW-tuh), then let your tongue lie flat at the end without curling it back for an "r".',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & warm — a few US turns of phrase!',
          upgradeSuggestion: {
            text: 'Just back from a soggy stroll through the park — might pop into the chemist, then grab a cheeky takeaway!',
            segments: annotatePhonetics(
              'Just back from a soggy stroll through the park — might pop into the chemist, then grab a cheeky takeaway!',
              { park: 'pahk' },
            ),
            meaning:
              'Just back from a rainy walk through the park — I might stop by the pharmacy, then pick up a fun little takeout meal!',
            note: '“Pop into” and “a cheeky takeaway” give it instant Greenwich local warmth.',
          },
        },
      },
      {
        id: 'sample_en_gb_m3',
        role: 'penpal',
        createdAt: t3,
        text: 'Oh, lovely! It’s been a bit nippy along the Thames today, hasn’t it? Stick the kettle on with fresh water when you’re home — nothing beats a proper cuppa and a cheeky takeaway. Cheers for checking in! Fancy popping over for a walk if it clears up?',
        segments: annotatePhonetics(
          'Oh, lovely! It’s been a bit nippy along the Thames today, hasn’t it? Stick the kettle on with fresh water when you’re home — nothing beats a proper cuppa and a cheeky takeaway. Cheers for checking in! Fancy popping over for a walk if it clears up?',
          {
            water: 'WAW-tuh',
            proper: 'PROP-uh',
            cuppa: 'KUH-puh',
            cheers: 'chee-uhz',
            over: 'OH-vuh',
          },
        ),
        meaning:
          'Oh, nice! It’s been a little chilly along the Thames today, hasn’t it? Put the kettle on with fresh water when you get home — nothing beats a real cup of tea and a fun little takeout meal. Thanks for checking in! Feel like dropping by for a walk if the rain clears up?',
        keyPhrases: [
          {
            text: 'a proper cuppa',
            segments: wordTokenSegments('a proper cuppa'),
            meaning: 'a really good, comforting cup of tea',
          },
          {
            text: 'Fancy popping over?',
            segments: wordTokenSegments('Fancy popping over?'),
            meaning: 'Feel like dropping by / coming over?',
          },
        ],
        expressionNotes: [
          {
            expression: 'water',
            segments: wordTokenSegments('water'),
            kind: 'accent',
            explanation:
              'Southern British speakers keep the middle "t" crisp (never a flapped "d") and drop the final curled "r", letting the ending float out as a relaxed "uh" — closer to "WAW-tuh".',
            everydayEquivalent: 'Non-rhotic ending + crisp "t"',
          },
          {
            expression: 'cuppa',
            segments: wordTokenSegments('cuppa'),
            kind: 'concept',
            literalMeaning: 'cup of (tea)',
            explanation:
              'Offering someone a cuppa (usually strong black builder’s tea with a splash of milk) is the ultimate British comfort ritual for catching up, warming up, or sorting out a long day.',
            everydayEquivalent: 'a cup of tea',
          },
          {
            expression: 'cheeky',
            segments: wordTokenSegments('cheeky'),
            kind: 'slang',
            explanation:
              'Beyond meaning playful or mischievous, Londoners use "cheeky" affectionately for a spontaneous little treat — like a cheeky takeaway, a cheeky pint, or a cheeky biscuit.',
            everydayEquivalent: 'a spontaneous little treat',
          },
          {
            expression: 'Cheers',
            segments: wordTokenSegments('Cheers'),
            kind: 'idiom',
            explanation:
              'In everyday UK speech, "cheers" isn’t just for raising glasses — it’s the breeziest, warmest way to say "thanks!" or "see you later!" to friends, baristas, and bus drivers.',
            everydayEquivalent: 'Thanks! / See ya!',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_gb_1',
    language: 'en-GB',
    text: 'pop into the chemist',
    segments: wordTokenSegments('pop into the chemist'),
    meaning: 'stop by the pharmacy',
    note: 'From chatting about a rainy London walk & cuppa with Oliver',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_gb_greenwich_tea',
      language: 'en-GB',
      title: 'Corner Tea & Scones in Greenwich',
      location: 'Greenwich, South East London',
      settingSummary:
        'Rain taps softly on the bay window of a cosy Greenwich tea room as steaming teapots and warm scones with clotted cream arrive.',
      scenarioPrompt:
        'You and the learner just ducked out of London drizzle into a cosy corner tea room near Greenwich Park. A chalkboard offers proper builder’s tea, Earl Grey, and warm scones with jam and clotted cream. Chat warmly about how they take their cuppa and tease lightly about the classic jam-first vs cream-first scone debate.',
      openingMessage: {
        role: 'penpal',
        text: 'Ah, made it in just before the drizzle picked up! Fancy a proper pot of builder’s tea and a couple of warm scones? How do you take your cuppa — milk, no sugar?',
        segments: wordTokenSegments(
          'Ah, made it in just before the drizzle picked up! Fancy a proper pot of builder’s tea and a couple of warm scones? How do you take your cuppa — milk, no sugar?',
        ),
        meaning:
          'Ah, we made it inside just before the rain picked up! Feel like a real pot of black tea and a couple of warm scones? How do you take your tea — milk, no sugar?',
        keyPhrases: [
          {
            text: 'builder’s tea',
            segments: wordTokenSegments('builder’s tea'),
            meaning: 'strong everyday British black tea with milk',
          },
          {
            text: 'How do you take your cuppa?',
            segments: wordTokenSegments('How do you take your cuppa?'),
            meaning: 'How do you like your tea (milk/sugar)?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Could I get a pot of tea for two, please?',
          segments: wordTokenSegments('Could I get a pot of tea for two, please?'),
          meaning: 'May I order a teapot for two, please?',
        },
        {
          text: 'Just a splash of milk and no sugar, cheers!',
          segments: wordTokenSegments('Just a splash of milk and no sugar, cheers!'),
          meaning: 'Just a little milk and no sugar, thanks!',
        },
        {
          text: 'Those warm scones look lovely!',
          segments: wordTokenSegments('Those warm scones look lovely!'),
          meaning: 'Those warm scones look wonderful!',
        },
        {
          text: 'Brilliant — I’m all sorted, thanks.',
          segments: wordTokenSegments('Brilliant — I’m all sorted, thanks.'),
          meaning: 'Awesome — I have everything I need, thanks.',
        },
      ],
    },
    {
      id: 'moment_en_gb_sunday_pub',
      language: 'en-GB',
      title: 'Cosy Sunday Pub Chat',
      location: 'Greenwich Riverside, London',
      settingSummary:
        'Amber lamps, timber beams, and the smell of roast potatoes and gravy welcome you and Oliver into a historic riverside pub.',
      scenarioPrompt:
        'You and the learner snagged a wooden corner table near the fire in a classic Greenwich riverside pub on a crisp Sunday afternoon. Folks are ordering at the bar for Sunday roast with Yorkshire puddings and pints on draught. Keep the pub banter warm, relaxed, and authentically London.',
      openingMessage: {
        role: 'penpal',
        text: 'Brilliant, we grabbed the cosiest table by the fire! I’m going to pop up to the bar — fancy a cheeky pint or a glass of water first? Are we definitely going in on the Sunday roast?',
        segments: wordTokenSegments(
          'Brilliant, we grabbed the cosiest table by the fire! I’m going to pop up to the bar — fancy a cheeky pint or a glass of water first? Are we definitely going in on the Sunday roast?',
        ),
        meaning:
          'Awesome, we got the coziest table by the fireplace! I’m going to head up to the bar — feel like a quick beer or a glass of water first? Are we definitely ordering the Sunday roast?',
        keyPhrases: [
          {
            text: 'pop up to the bar',
            segments: wordTokenSegments('pop up to the bar'),
            meaning: 'head over to the bar counter to order (standard UK pub etiquette)',
          },
          {
            text: 'a cheeky pint',
            segments: wordTokenSegments('a cheeky pint'),
            meaning: 'a spontaneous, enjoyable pint of beer',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'What’s on draught today?',
          segments: wordTokenSegments('What’s on draught today?'),
          meaning: 'What beers do you have on tap today?',
        },
        {
          text: 'I’ll go for the Sunday roast with extra gravy, please.',
          segments: wordTokenSegments('I’ll go for the Sunday roast with extra gravy, please.'),
          meaning: 'I’ll order the Sunday roast with extra gravy, please.',
        },
        {
          text: 'Cheers, mate — next round’s on me!',
          segments: wordTokenSegments('Cheers, mate — next round’s on me!'),
          meaning: 'Thanks, friend — I’ll buy the next round!',
        },
        {
          text: 'That Yorkshire pudding is proper lovely.',
          segments: wordTokenSegments('That Yorkshire pudding is proper lovely.'),
          meaning: 'That Yorkshire pudding is genuinely delicious.',
        },
      ],
    },
    {
      id: 'moment_en_gb_tube',
      language: 'en-GB',
      title: 'Riding the Tube',
      location: 'Jubilee Line, Central London',
      settingSummary:
        'Tiled Underground tunnels hum as you and Oliver tap through the ticket barriers and hop onto the silver Jubilee Line train.',
      scenarioPrompt:
        'You and the learner are riding the London Underground (the Tube) from North Greenwich into Central London on the Jubilee Line. Chat playfully about tapping in with contactless, standing on the right on the escalator, minding the gap, and deciding where to hop off.',
      openingMessage: {
        role: 'penpal',
        text: 'Nice one, we caught the Jubilee Line with zero queue at the barriers! Remember — stand on the right on the escalator, walk on the left. Shall we pop off at London Bridge or stay on a couple more stops?',
        segments: wordTokenSegments(
          'Nice one, we caught the Jubilee Line with zero queue at the barriers! Remember — stand on the right on the escalator, walk on the left. Shall we pop off at London Bridge or stay on a couple more stops?',
        ),
        meaning:
          'Nice, we caught the Jubilee Line with no line at the gates! Remember — stand on the right side of the escalator and walk on the left. Should we get off at London Bridge or stay on a couple more stops?',
        keyPhrases: [
          {
            text: 'zero queue',
            segments: wordTokenSegments('zero queue'),
            meaning: 'no line at all',
          },
          {
            text: 'pop off at London Bridge',
            segments: wordTokenSegments('pop off at London Bridge'),
            meaning: 'get off the train at London Bridge',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Mind the gap!',
          segments: wordTokenSegments('Mind the gap!'),
          meaning: 'Watch the space between the train and the platform!',
        },
        {
          text: 'Which line do we change onto?',
          segments: wordTokenSegments('Which line do we change onto?'),
          meaning: 'Which subway line do we transfer to?',
        },
        {
          text: 'It’s a bit packed at rush hour, isn’t it?',
          segments: wordTokenSegments('It’s a bit packed at rush hour, isn’t it?'),
          meaning: 'It’s pretty crowded during rush hour, huh?',
        },
        {
          text: 'Let’s hop off at the next stop — sorted!',
          segments: wordTokenSegments('Let’s hop off at the next stop — sorted!'),
          meaning: 'Let’s get off at the next stop — all set!',
        },
      ],
    },
    {
      id: 'moment_en_gb_borough_market',
      language: 'en-GB',
      title: 'Rainy Market Stroll at Borough',
      location: 'Borough Market, Southwark',
      settingSummary:
        'Sheltered under Victorian green iron arches out of the London drizzle, food stalls sizzle with toasted cheese, pastries, and fresh coffee.',
      scenarioPrompt:
        'You and the learner are strolling under the historic covered arches of Borough Market in Southwark on a drizzly London morning. Stalls are piled high with aged cheddar, warm sausage rolls, fresh strawberries, and takeaway flat whites. Chat warmly about sampling snacks and ducking out of the rain.',
      openingMessage: {
        role: 'penpal',
        text: 'Bit nippy out today, isn’t it? Good job Borough Market’s tucked under the arches! That cheese stall has proper aged cheddar — fancy trying a nibble or grabbing a hot coffee to takeaway?',
        segments: wordTokenSegments(
          'Bit nippy out today, isn’t it? Good job Borough Market’s tucked under the arches! That cheese stall has proper aged cheddar — fancy trying a nibble or grabbing a hot coffee to takeaway?',
        ),
        meaning:
          'A bit chilly out today, huh? Good thing Borough Market is covered under the arches! That cheese stand has real aged cheddar — feel like tasting a bite or grabbing a hot coffee to go?',
        keyPhrases: [
          {
            text: 'Bit nippy out today',
            segments: wordTokenSegments('Bit nippy out today'),
            meaning: 'A little chilly outside today',
          },
          {
            text: 'Good job…',
            segments: wordTokenSegments('Good job…'),
            meaning: 'Good thing… / Lucky that… (everyday British phrasing)',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Could I have a taste of that cheddar, please?',
          segments: wordTokenSegments('Could I have a taste of that cheddar, please?'),
          meaning: 'Could I sample a bit of that cheddar, please?',
        },
        {
          text: 'I’ll take two sausage rolls to takeaway, cheers!',
          segments: wordTokenSegments('I’ll take two sausage rolls to takeaway, cheers!'),
          meaning: 'I’ll have two sausage rolls to go, thanks!',
        },
        {
          text: 'This hot coffee really hits the spot.',
          segments: wordTokenSegments('This hot coffee really hits the spot.'),
          meaning: 'This hot coffee is just what I needed.',
        },
        {
          text: 'I’m a bit knackered — fancy a sit-down?',
          segments: wordTokenSegments('I’m a bit knackered — fancy a sit-down?'),
          meaning: 'I’m pretty tired — feel like sitting down for a rest?',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_gb_1',
      language: 'en-GB',
      text: 'Could I grab a glass of water and a proper cuppa, please?',
      segments: annotatePhonetics('Could I grab a glass of water and a proper cuppa, please?', {
        water: 'WAW-tuh',
        proper: 'PROP-uh',
        cuppa: 'KUH-puh',
      }),
      meaning: 'Could I have a glass of water and a really good cup of tea, please?',
      contextHint:
        'Classic London café rhythm — crisp released "t" and smooth non-rhotic endings on water & proper.',
      source: 'curated',
    },
    {
      id: 'curated_en_gb_2',
      language: 'en-GB',
      text: 'That warm bath felt miles better after walking through the park.',
      segments: annotatePhonetics(
        'That warm bath felt miles better after walking through the park.',
        { bath: 'bah-th', better: 'BEH-tuh', after: 'AHF-tuh', park: 'pahk' },
      ),
      meaning: 'That warm bath felt so much better after walking through the park.',
      contextHint:
        'Showcases broad open "ah" in bath, crisp "t" in better, and lengthened non-rhotic park.',
      source: 'curated',
    },
    {
      id: 'curated_en_gb_3',
      language: 'en-GB',
      text: 'I can’t believe it’s already half past four — fancy popping over?',
      segments: annotatePhonetics(
        'I can’t believe it’s already half past four — fancy popping over?',
        { "can't": 'kahnt', half: 'hahf', four: 'faw', over: 'OH-vuh' },
      ),
      meaning: 'I can’t believe it’s already 4:30 — feel like dropping by?',
      contextHint:
        'Smooth broad "ah" in can’t & half, paired with breezy everyday London phrasing.',
      source: 'curated',
    },
    {
      id: 'curated_en_gb_4',
      language: 'en-GB',
      text: 'It’s a bit nippy today, so a hot coffee sounds brilliant.',
      segments: annotatePhonetics('It’s a bit nippy today, so a hot coffee sounds brilliant.', {
        coffee: 'KOF-ee',
        brilliant: 'BRIL-yuhnt',
      }),
      meaning: 'It’s a little chilly today, so a hot coffee sounds wonderful.',
      contextHint:
        'Practises neatly rounded UK "o" in hot & coffee alongside warm British adjectives.',
      source: 'curated',
    },
    {
      id: 'curated_en_gb_5',
      language: 'en-GB',
      text: 'Cheers, mate — all sorted, I’m absolutely knackered!',
      segments: annotatePhonetics('Cheers, mate — all sorted, I’m absolutely knackered!', {
        cheers: 'chee-uhz',
        sorted: 'SAW-tid',
        knackered: 'NAK-uhd',
      }),
      meaning: 'Thanks, friend — everything’s taken care of, and I’m totally exhausted!',
      contextHint:
        'Iconic East London sign-off full of relaxed non-rhotic endings (cheers, sorted, knackered).',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Brilliant, I’d love that!',
      segments: wordTokenSegments('Brilliant, I’d love that!'),
      meaning: 'Awesome, I would love that!',
      vibe: 'Enthusiastic',
    },
    {
      text: 'How’s London treating you today, Oliver?',
      segments: wordTokenSegments('How’s London treating you today, Oliver?'),
      meaning: 'How is your day going in London, Oliver?',
      vibe: 'Ask back',
    },
    {
      text: 'Fancy popping over for a cuppa later?',
      segments: wordTokenSegments('Fancy popping over for a cuppa later?'),
      meaning: 'Feel like coming over for tea later?',
      vibe: 'Make plans',
    },
    {
      text: 'I’m a bit knackered, just having a cosy night in with a takeaway.',
      segments: wordTokenSegments(
        'I’m a bit knackered, just having a cosy night in with a takeaway.',
      ),
      meaning: 'I’m pretty wiped out, just staying home with takeout tonight.',
      vibe: 'Share your day',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_gb_london_tea_bakery',
      language: 'en-GB',
      title: 'London Tea & Bakery Chalkboard',
      subtitle: 'Proper Cuppa · Warm Scones & Clotted Cream',
      location: 'Greenwich, London',
      headerTag: 'GREENWICH TEA ROOM',
      palette: {
        background: '#FAF5F2',
        surface: '#F2E7E4',
        border: '#7E3B46',
        ink: '#2C181C',
        mutedInk: '#6E555A',
        accent: '#7E3B46',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-GB',
        sceneSummary: 'Cosy Greenwich tea room and bakery chalkboard',
        fullTranslation:
          'Proper Builder’s Cuppa (strong black tea with milk)\nWarm Scones & Clotted Cream\nFresh Pastries to Takeaway (to go)\nPop In — Kettle’s On!',
        blocks: [
          {
            id: 'en_gb_tea_b1',
            originalText: 'Proper Builder’s Cuppa',
            segments: wordTokenSegments('Proper Builder’s Cuppa'),
            translation: 'Authentic strong British tea with milk',
            box: { ymin: 170, xmin: 90, ymax: 295, xmax: 910 },
            words: [
              {
                id: 'en_gb_tea_w1',
                text: 'Proper',
                meaning: 'real / genuine / done right',
                note: 'In London, "proper" adds warm emphasis — notice the short rounded UK "o" and non-rhotic "-er" ending ("PROP-uh").',
                box: { ymin: 185, xmin: 178, ymax: 280, xmax: 365 },
              },
              {
                id: 'en_gb_tea_w2',
                text: 'Builder’s Cuppa',
                meaning: 'classic strong black tea with a splash of milk',
                note: 'Named after the hearty mug of tea brewed on UK building sites — comfort in a mug on a rainy London morning.',
                box: { ymin: 185, xmin: 381, ymax: 280, xmax: 822 },
              },
            ],
          },
          {
            id: 'en_gb_tea_b2',
            originalText: 'Warm Scones & Clotted Cream',
            segments: wordTokenSegments('Warm Scones & Clotted Cream'),
            translation: 'Warm baked scones with thick Cornish cream',
            box: { ymin: 355, xmin: 80, ymax: 480, xmax: 920 },
            words: [
              {
                id: 'en_gb_tea_w3',
                text: 'Scones',
                meaning: 'lightly sweet British baked biscuits served with jam & cream',
                note: 'Many Londoners rhyme "scone" with "gone" (short rounded "o"), though rhyming with "cone" sparks friendly tea-table debate!',
                box: { ymin: 370, xmin: 294, ymax: 465, xmax: 449 },
              },
              {
                id: 'en_gb_tea_w4',
                text: 'Clotted Cream',
                meaning: 'velvety thick cream spread on scones with jam',
                note: 'The heart of an afternoon cream tea — Devon puts cream first, Cornwall puts jam first!',
                box: { ymin: 370, xmin: 505, ymax: 465, xmax: 830 },
              },
            ],
          },
          {
            id: 'en_gb_tea_b3',
            originalText: 'Fresh Pastries to Takeaway',
            segments: wordTokenSegments('Fresh Pastries to Takeaway'),
            translation: 'Freshly baked pastries to go',
            box: { ymin: 540, xmin: 85, ymax: 665, xmax: 915 },
            words: [
              {
                id: 'en_gb_tea_w5',
                text: 'Pastries',
                meaning: 'flaky baked treats & savoury bakes',
                note: 'From butter croissants to warm sausage rolls behind the glass counter.',
                box: { ymin: 555, xmin: 315, ymax: 650, xmax: 535 },
              },
              {
                id: 'en_gb_tea_w6',
                text: 'Takeaway',
                meaning: 'takeout / to go',
                note: 'Across the UK, food ordered to carry out is always "takeaway" rather than "takeout".',
                box: { ymin: 555, xmin: 618, ymax: 650, xmax: 839 },
              },
            ],
          },
          {
            id: 'en_gb_tea_b4',
            originalText: 'Pop In — Kettle’s On!',
            segments: wordTokenSegments('Pop In — Kettle’s On!'),
            translation: 'Drop by anytime — tea water is boiling!',
            box: { ymin: 725, xmin: 110, ymax: 850, xmax: 890 },
            words: [
              {
                id: 'en_gb_tea_w7',
                text: 'Pop In',
                meaning: 'drop by briefly / step inside',
                note: 'British English loves "pop" for quick errands: pop in, pop over, pop into the chemist!',
                box: { ymin: 740, xmin: 194, ymax: 835, xmax: 382 },
              },
              {
                id: 'en_gb_tea_w8',
                text: 'Kettle’s On',
                meaning: 'the electric kettle is boiling for tea',
                note: 'Hear the crisp "t" in "kettle" — saying "I’ll pop the kettle on" is peak British hospitality.',
                box: { ymin: 740, xmin: 449, ymax: 835, xmax: 786 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_gb_cosy_pub_board',
      language: 'en-GB',
      title: 'Cosy Pub Board',
      subtitle: 'Sunday Roast · Yorkshire Puddings & Pints',
      location: 'Greenwich Riverside, London',
      headerTag: 'THE RIVER TAVERN',
      palette: {
        background: '#1C2420',
        surface: '#25302B',
        border: '#C8A86B',
        ink: '#F8F4EC',
        mutedInk: '#C4CBBF',
        accent: '#D47D8B',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-GB',
        sceneSummary: 'Historic London pub chalkboard advertising Sunday roast and draught pints',
        fullTranslation:
          'Cosy Sunday Roast\nCrisp Yorkshire Puddings\nCheeky Pint on Draught (on tap)\nCheers — Order at the Bar',
        blocks: [
          {
            id: 'en_gb_pub_b1',
            originalText: 'Cosy Sunday Roast',
            segments: wordTokenSegments('Cosy Sunday Roast'),
            translation: 'Warm traditional Sunday pub roast dinner',
            box: { ymin: 170, xmin: 120, ymax: 295, xmax: 880 },
            words: [
              {
                id: 'en_gb_pub_w1',
                text: 'Cosy',
                meaning: 'cozy / warm and welcoming',
                note: 'UK spelling uses an "s" ("cosy") — the exact word Londoners love for a rainy afternoon pub corner.',
                box: { ymin: 185, xmin: 191, ymax: 280, xmax: 346 },
              },
              {
                id: 'en_gb_pub_w2',
                text: 'Sunday Roast',
                meaning: 'classic British Sunday meal with roast meat or nut roast, crispy potatoes & gravy',
                note: 'A cherished London weekend tradition best lingered over with friends until dusk.',
                box: { ymin: 185, xmin: 366, ymax: 280, xmax: 809 },
              },
            ],
          },
          {
            id: 'en_gb_pub_b2',
            originalText: 'Crisp Yorkshire Puddings',
            segments: wordTokenSegments('Crisp Yorkshire Puddings'),
            translation: 'Golden, fluffy savoury popovers served with gravy',
            box: { ymin: 355, xmin: 85, ymax: 480, xmax: 915 },
            words: [
              {
                id: 'en_gb_pub_w3',
                text: 'Crisp',
                meaning: 'crunchy & golden outside',
                note: 'British folks also call potato chips "crisps" — while "chips" mean thick-cut pub fries!',
                box: { ymin: 370, xmin: 162, ymax: 465, xmax: 310 },
              },
              {
                id: 'en_gb_pub_w4',
                text: 'Yorkshire Puddings',
                meaning: 'baked savoury batter cups ideal for soaking up gravy',
                note: 'Not a sweet dessert here! Notice the soft non-rhotic "r" in "Yorkshire" ("YAWK-shuh").',
                box: { ymin: 370, xmin: 325, ymax: 465, xmax: 838 },
              },
            ],
          },
          {
            id: 'en_gb_pub_b3',
            originalText: 'Cheeky Pint on Draught',
            segments: wordTokenSegments('Cheeky Pint on Draught'),
            translation: 'A spontaneous pint of beer poured from the tap',
            box: { ymin: 540, xmin: 95, ymax: 665, xmax: 905 },
            words: [
              {
                id: 'en_gb_pub_w5',
                text: 'Cheeky Pint',
                meaning: 'a playful, unhurried pint of beer or cider',
                note: 'A standard UK imperial pint is a generous 568 ml — a bit larger than a US pint.',
                box: { ymin: 555, xmin: 179, ymax: 650, xmax: 509 },
              },
              {
                id: 'en_gb_pub_w6',
                text: 'Draught',
                meaning: 'on tap (pronounced "drahft" in UK English)',
                note: 'British spelling of "draft", pronounced with the broad open Southern "ah" just like "bath" and "half".',
                box: { ymin: 555, xmin: 603, ymax: 650, xmax: 821 },
              },
            ],
          },
          {
            id: 'en_gb_pub_b4',
            originalText: 'Cheers — Order at the Bar',
            segments: wordTokenSegments('Cheers — Order at the Bar'),
            translation: 'Thanks — head up to the bar counter to order',
            box: { ymin: 725, xmin: 85, ymax: 850, xmax: 915 },
            words: [
              {
                id: 'en_gb_pub_w7',
                text: 'Cheers',
                meaning: 'thanks! / see you! / toast',
                note: 'Your go-to friendly thank-you everywhere in London, with a smooth non-rhotic ending ("chee-uhz").',
                box: { ymin: 740, xmin: 167, ymax: 835, xmax: 344 },
              },
              {
                id: 'en_gb_pub_w8',
                text: 'Order at the Bar',
                meaning: 'walk up to the counter with your table number to order food & drinks',
                note: 'Classic UK pub etiquette: grab a table first, note its number, then pop up to the bar to order and pay.',
                box: { ymin: 740, xmin: 404, ymax: 835, xmax: 833 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_gb_0',
      tier: 'first_words',
      promptText:
        'Hiya! Could I grab a glass of water and a hot coffee, please? Give that order a quick go!',
      segments: wordTokenSegments(
        'Hiya! Could I grab a glass of water and a hot coffee, please? Give that order a quick go!',
      ),
      meaning:
        'Hey! Could I have a glass of water and a hot coffee, please? Try ordering or saying hello in one short phrase.',
      cue: 'Keep it breezy — feel the crisp "t" in water (WAW-tuh) and rounded short "o" in hot coffee.',
    },
    {
      id: 'level_en_gb_1',
      tier: 'seedling',
      promptText:
        'Hiya! I’m Oliver, over in London. How’s your day going — fancy a proper cuppa or a hot coffee?',
      segments: wordTokenSegments(
        'Hiya! I’m Oliver, over in London. How’s your day going — fancy a proper cuppa or a hot coffee?',
      ),
      meaning:
        'Hey! I’m Oliver, over in London. How’s your day going — feel like a real cup of tea or a hot coffee?',
      cue: 'Say hello and tell Oliver your go-to hot drink — try rounding the "o" in hot & coffee or relaxing the ending of water/proper.',
    },
    {
      id: 'level_en_gb_2',
      tier: 'growing',
      promptText:
        'What did you get up to last weekend? Did you walk through the park, run a hot bath, or stay in with a cheeky takeaway?',
      segments: wordTokenSegments(
        'What did you get up to last weekend? Did you walk through the park, run a hot bath, or stay in with a cheeky takeaway?',
      ),
      meaning:
        'What did you do last weekend? Did you walk in the park, take a hot bath, or stay home with takeout?',
      cue: 'Share 1–2 casual sentences — try opening "bath" (bah-th) and keeping "park" smoothly non-rhotic.',
    },
    {
      id: 'level_en_gb_3',
      tier: 'conversational',
      promptText:
        'If you had a whole free Sunday in London with zero plans — a rainy walk along the Thames, Borough Market snacks, or a cosy pub roast — how would you spend it?',
      segments: wordTokenSegments(
        'If you had a whole free Sunday in London with zero plans — a rainy walk along the Thames, Borough Market snacks, or a cosy pub roast — how would you spend it?',
      ),
      meaning:
        'If you had a completely open Sunday in London with nothing planned — a rainy walk along the Thames, Borough Market snacks, or a cozy pub roast — how would you spend it?',
      cue: 'Paint your ideal London Sunday in relaxed, natural Southern British rhythm and phrasing.',
    },
    {
      id: 'level_en_gb_4',
      tier: 'local',
      promptText:
        'Honestly, I can’t believe it’s half past four already and it’s tipping it down! What’s your idea of the best way to spend a soggy evening when you’re knackered?',
      segments: wordTokenSegments(
        'Honestly, I can’t believe it’s half past four already and it’s tipping it down! What’s your idea of the best way to spend a soggy evening when you’re knackered?',
      ),
      meaning:
        'Honestly, I can’t believe it is 4:30 already and pouring rain! What is your ideal way to spend a rainy evening when you are exhausted?',
      cue: 'Lean into broad "can’t / half", linking "r" ("idea‿r‿of"), crisp "better / water", and understated London humour.',
    },
  ],
  accentCards: [
    {
      id: 'accent_en_gb_non_rhotic',
      focusLabel: 'Non-rhotic syllable-final "-r"',
      contrastPair: 'car (kah) · park (pahk) · water (WAW-tuh)',
      targetPhrase: 'Park the car near the corner and grab some fresh water.',
      segments: annotatePhonetics('Park the car near the corner and grab some fresh water.', {
        park: 'pahk',
        car: 'kah',
        corner: 'KAW-nuh',
        water: 'WAW-tuh',
      }),
      phoneticCue: 'pahk · kah · KAW-nuh · WAW-tuh',
      mouthFeelCue:
        'Let your tongue stay flat and relaxed after the vowel instead of curling back — "-ar/-or" lengthens smoothly and "-er" floats out as a calm "uh".',
      meaning: 'Southern British speakers drop written "r" at the end of syllables unless a vowel follows directly.',
    },
    {
      id: 'accent_en_gb_trap_bath',
      focusLabel: 'TRAP–BATH broad "a"',
      contrastPair: 'cat (a) vs bath / can’t / half (ah)',
      targetPhrase: 'I can’t believe half the bath went cold already.',
      segments: annotatePhonetics('I can’t believe half the bath went cold already.', {
        "can't": 'kahnt',
        half: 'hahf',
        bath: 'bah-th',
      }),
      phoneticCue: 'kahnt · hahf · bah-th',
      mouthFeelCue:
        'Drop your jaw slightly and open the back of your throat into a warm, unhurried "ah" — the same open vowel in bath, can’t, half, path, and draught.',
      meaning: 'Southern England splits words like "bath", "can’t", and "half" into a broad, open back "ah".',
    },
    {
      id: 'accent_en_gb_crisp_t',
      focusLabel: 'Crisp un-flapped middle "t"',
      contrastPair: 'better · water · bottle',
      targetPhrase: 'A bottle of cold water always feels miles better.',
      segments: annotatePhonetics('A bottle of cold water always feels miles better.', {
        bottle: 'BO-tul',
        water: 'WAW-tuh',
        better: 'BEH-tuh',
      }),
      phoneticCue: 'BO-tul · WAW-tuh · BEH-tuh',
      mouthFeelCue:
        'Touch the tip of your tongue cleanly behind your top teeth with a neat, light release of air — never letting middle "t" soften into an American "d".',
      meaning: 'Keeping intervocalic "t" crisp is one of the quickest ways to sound unmistakably British.',
    },
    {
      id: 'accent_en_gb_rounded_o',
      focusLabel: 'Rounded short British "o"',
      contrastPair: 'hot · coffee · shop · pop',
      targetPhrase: 'Pop into the coffee shop for a hot cuppa.',
      segments: annotatePhonetics('Pop into the coffee shop for a hot cuppa.', {
        coffee: 'KOF-ee',
        cuppa: 'KUH-puh',
      }),
      phoneticCue: 'pop · KOF-ee · shop · hot (neat round lips)',
      mouthFeelCue:
        'Bring your lips gently forward into a neat little circle while keeping the vowel short and tidy — closer to a crisp rounded "o" than wide US "ah".',
      meaning: 'Words like "hot", "coffee", "shop", and "proper" carry a compact, rounded vowel in UK English.',
    },
    {
      id: 'accent_en_gb_linking_r',
      focusLabel: 'Smooth linking "r"',
      contrastPair: 'idea of (idea‿r‿of) · car is (car‿is)',
      targetPhrase: 'No idea of the time, but the car is parked over here.',
      segments: annotatePhonetics('No idea of the time, but the car is parked over here.', {
        'idea of': 'eye-DEE-uh‿r‿uv',
        'car is': 'kah‿riz',
        over: 'OH-vuh',
      }),
      phoneticCue: 'eye-DEE-uh‿r‿uv · kah‿riz',
      mouthFeelCue:
        'Whenever a word ending in a soft "-uh" or silent "-r" meets a vowel right after it, let a feather-light "r" bridge the two words smoothly.',
      meaning: 'Linking "r" keeps non-rhotic British speech gliding gracefully across vowels without glottal stops.',
    },
    {
      id: 'accent_en_gb_politeness_cadence',
      focusLabel: 'Understated British politeness cadence',
      contrastPair: 'warm rise-fall softener',
      targetPhrase: 'Lovely — mind if I pop over around half past four?',
      segments: annotatePhonetics('Lovely — mind if I pop over around half past four?', {
        lovely: 'LUV-lee',
        over: 'OH-vuh',
        half: 'hahf',
        four: 'faw',
      }),
      phoneticCue: 'LUV-lee ↗↘ · mind if I pop OH-vuh ↗',
      mouthFeelCue:
        'Keep your voice calm and lightly buoyant — lift gently on polite softeners ("lovely", "mind if I…") and settle smoothly without heavy volume.',
      meaning: 'Everyday London warmth relies on gentle melodic rise-fall curves rather than loud emphasis.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_gb_cuppa',
      language: 'en-GB',
      frontText: 'cuppa',
      frontSegments: wordTokenSegments('cuppa'),
      meaning: 'a cup of tea',
      exampleText: 'Come in out of the rain — fancy a proper cuppa?',
      exampleSegments: wordTokenSegments('Come in out of the rain — fancy a proper cuppa?'),
      exampleMeaning: 'Come in out of the rain — feel like a real cup of tea?',
      note: 'Short for "cup of (tea)" — practically London’s universal welcome.',
    },
    {
      id: 'card_en_gb_pop_over',
      language: 'en-GB',
      frontText: 'pop over',
      frontSegments: wordTokenSegments('pop over'),
      meaning: 'drop by / come over briefly',
      exampleText: 'Pop over around half past four and I’ll stick the kettle on.',
      exampleSegments: wordTokenSegments(
        'Pop over around half past four and I’ll stick the kettle on.',
      ),
      exampleMeaning: 'Drop by around 4:30 and I’ll put the kettle on.',
      note: 'Also hear "pop into the chemist" or "pop out for milk" — crisp short rounded "o" on pop.',
    },
    {
      id: 'card_en_gb_cheeky',
      language: 'en-GB',
      frontText: 'cheeky',
      frontSegments: wordTokenSegments('cheeky'),
      meaning: 'playfully indulgent / a spontaneous little treat',
      exampleText: 'Shall we grab a cheeky takeaway after the pub?',
      exampleSegments: wordTokenSegments('Shall we grab a cheeky takeaway after the pub?'),
      exampleMeaning: 'Should we grab a fun little takeout meal after the pub?',
      note: 'Warm, affectionate UK slang — "a cheeky pint" or "a cheeky biscuit" with tea.',
    },
    {
      id: 'card_en_gb_bit_nippy',
      language: 'en-GB',
      frontText: 'a bit nippy',
      frontSegments: wordTokenSegments('a bit nippy'),
      meaning: 'a little chilly / brisk outside',
      exampleText: 'Grab a jumper — it’s a bit nippy down by the Thames.',
      exampleSegments: wordTokenSegments('Grab a jumper — it’s a bit nippy down by the Thames.'),
      exampleMeaning: 'Grab a sweater — it’s a little chilly down by the Thames.',
      note: 'Classic understated British weather chat! ("jumper" = sweater.)',
    },
    {
      id: 'card_en_gb_takeaway',
      language: 'en-GB',
      frontText: 'takeaway',
      frontSegments: wordTokenSegments('takeaway'),
      meaning: 'takeout food to carry home',
      exampleText: 'Let’s pick up a curry takeaway on the walk back.',
      exampleSegments: wordTokenSegments('Let’s pick up a curry takeaway on the walk back.'),
      exampleMeaning: 'Let’s pick up curry takeout on the walk home.',
      note: 'Used both for the meal ("a takeaway") and for ordering coffee "to takeaway".',
    },
    {
      id: 'card_en_gb_sorted',
      language: 'en-GB',
      frontText: 'sorted',
      frontSegments: wordTokenSegments('sorted'),
      meaning: 'all set / taken care of / organised',
      exampleText: 'Got our table by the fire and two pints — all sorted!',
      exampleSegments: wordTokenSegments('Got our table by the fire and two pints — all sorted!'),
      exampleMeaning: 'Got our table by the fireplace and two beers — all set!',
      note: 'Notice the smooth non-rhotic "or" ("SAW-tid") — super common everyday reassurance.',
    },
    {
      id: 'card_en_gb_knackered',
      language: 'en-GB',
      frontText: 'knackered',
      frontSegments: wordTokenSegments('knackered'),
      meaning: 'completely exhausted / wiped out',
      exampleText: 'I’m absolutely knackered after walking round Greenwich all day.',
      exampleSegments: wordTokenSegments(
        'I’m absolutely knackered after walking round Greenwich all day.',
      ),
      exampleMeaning: 'I’m totally worn out after walking around Greenwich all day.',
      note: 'Friendly everyday UK speech — relaxed non-rhotic ending ("NAK-uhd").',
    },
  ],
  offlineEchoDemoCoach: enGbOfflineEchoDemoCoach,
};
