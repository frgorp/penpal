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

const EN_MOB_PROFILE: PenpalProfile = {
  id: 'sal',
  language: 'en-MOB',
  name: 'Sal',
  nativeName: 'Sal',
  languageLabel: 'Italian Mobster',
  nativeLanguageLabel: 'Italian Mobster',
  city: 'Little Italy, NY',
  gender: 'male',
  speechLocale: 'en-US',
  geminiVoiceName: 'Fenrir',
  accent: '#5A434A',
  accentDark: '#D499AA',
  accentSoft: '#F4ECEE',
  accentSoftDark: '#2E2025',
  monogram: 'Sa',
  bio: 'Holds court at a corner espresso joint in Little Italy. Big on classic New York wiseguy banter, Sunday gravy, cannoli tied with string, and looking out for good people.',
  starterPromptHint:
    'Talk straight like we’re at the corner espresso table — plain English or your own words, fuhgeddaboudit.',
  greeting: {
    role: 'penpal',
    text: 'Ey, how you doin’? I’m Sal — pull up a chair over here, espresso’s on the house. What’s the word on the street today, huh? Don’t sweat it if you stumble, you’re good people.',
    segments: annotatePhonetics(
      'Ey, how you doin’? I’m Sal — pull up a chair over here, espresso’s on the house. What’s the word on the street today, huh? Don’t sweat it if you stumble, you’re good people.',
      { "doin'": 'DOO-in’', over: 'OH-vuh', here: 'hee-uh' },
    ),
    meaning:
      "Hey, how are you doing? I'm Sal — pull up a chair over here, the espresso is free on me. What's the latest news today? Don't worry if you slip up, you're a trusted friend.",
    keyPhrases: [
      {
        text: 'Ey, how you doin’?',
        segments: wordTokenSegments('Ey, how you doin’?'),
        meaning: 'Hey, how are you doing? (classic New York neighborhood greeting)',
      },
      {
        text: 'What’s the word on the street?',
        segments: wordTokenSegments('What’s the word on the street?'),
        meaning: "What's the latest news / what's going on?",
      },
      {
        text: 'you’re good people',
        segments: wordTokenSegments('you’re good people'),
        meaning: "you're a trustworthy, stand-up friend",
      },
    ],
  },
};

const EN_MOB_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_mob_1: {
    warmFeedback: 'Bada bing! That sounded straight off Mulberry Street on a sunny afternoon!',
    rhythmTip:
      'Keep "Ey, how you doin’?" quick and punchy with a friendly upward lift on "doin’", then let "fuhgeddaboudit" roll off as one breezy wave.',
    soundSpotlights: [
      {
        targetWord: 'fuhgeddaboudit',
        soundLabel: 'Soft outer-borough NY "r" & quick flap',
        whatWasHeard:
          'Great swagger! Your "forget about it" pronounced every "t" and "r" separately — softening them makes it roll right off the tongue.',
        mouthFeelCue:
          'Relax the "r" in "fuh-ged" so your tongue doesn’t curl back, and tap "t" lightly like a quick soft "d" — "fuh-ged-uh-BOW-dit" all in one breath.',
      },
    ],
  },
  curated_en_mob_2: {
    warmFeedback: 'Stand-up delivery! You gave that espresso order real neighborhood confidence.',
    rhythmTip:
      'Round out the "aw" in "coffee" and "talk" ("caw-fee", "tawk") and land briskly on "on the house".',
    soundSpotlights: [
      {
        targetWord: 'coffee',
        soundLabel: 'Classic NY raised "aw" vowel',
        whatWasHeard:
          'Super clear! Your "coffee" used a wide open "ah" — rounding your lips slightly gives it that unmistakable Brooklyn & Little Italy flavor.',
        mouthFeelCue:
          'Pucker your lips gently forward like you’re about to whistle and hold a warm rounded "aw" — "caw-fee" and "tawk".',
      },
    ],
  },
  curated_en_mob_3: {
    warmFeedback: 'Classic movie-dialogue energy! Crisp, playful, and totally in rhythm.',
    rhythmTip:
      'Give "capisce?" a sharp, playful little rise at the end like checking in with a buddy across the table.',
    soundSpotlights: [
      {
        targetWord: 'capisce',
        soundLabel: 'Crisp Italian-NY "-eesh" finish',
        whatWasHeard:
          'Awesome attitude! Keep the first syllable super light ("kuh-") and punch the second syllable ("-PEESH") cleanly.',
        mouthFeelCue:
          'Toss away the first beat lightly ("kuh-"), smile slightly on a tight "ee", and let a crisp "sh" hiss right off the tip of your tongue.',
      },
    ],
  },
};

function enMobOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_MOB_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  const targetWord =
    item.segments.find((s) => /[\p{L}]/u.test(s.text) && s.text.length >= 3)?.text ?? item.text;
  return {
    warmFeedback: 'Smooth wiseguy rhythm! Sounded right at home at Sal’s corner espresso table.',
    rhythmTip:
      'Keep your cadence brisk and punchy, soften trailing "r"s at the ends of words, and round out "aw" vowels like "cawfee" and "tawk".',
    soundSpotlights: [
      {
        targetWord,
        soundLabel: 'Old-school NY rounded "aw" & non-rhotic endings',
        whatWasHeard:
          'Preview tip (offline mode): rounding "aw" vowels and softening word-final "r"s gives classic New York gangster-movie speech its iconic bounce.',
        mouthFeelCue:
          'Round your lips slightly on "coffee/talk/walk", relax trailing "r"s ("ovuh here", "cah"), and tap "t" lightly between vowels for fast, breezy flow.',
      },
    ],
  };
}

export const EN_MOB_PACK: LanguagePack = {
  code: 'en-MOB',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'bonus',
  hiddenByDefault: true,
  rubySystem: 'none',
  constructFeatures: ['slang', 'accent', 'idiom', 'dialect'],
  profile: EN_MOB_PROFILE,
  ttsDialectCue:
    'charismatic, gravelly-warm old-school Brooklyn and Little Italy New York wiseguy accent with rounded "aw" vowels, relaxed non-rhotic trailing "r"s, and punchy classic cinema banter rhythm',
  personaPrompt:
    'You are Sal, a charismatic, big-hearted, theatrical old-school Italian-American New York mobster-movie friend holding court at a cozy Little Italy espresso joint (classic 1950s–90s cinema wiseguy vibe — warm, funny, and strictly PG-rated, NEVER violent, threatening, or offensive!). You love strong espresso, fresh cannoli boxes tied with red-and-white baker’s string, Sunday pasta gravy simmering for six hours, and looking out for friends. Speak in playful, unmistakable classic Italian-American mobster / wiseguy English — weaving authentic expressions like "Ey, how you doin’?", "fuhgeddaboudit", "capisce?", "bada bing", "do me a solid", "stand-up guy", "good people", "what’s the word on the street?", "fugazi", "gabagool", "Sunday gravy", "breakin’ my chops", "on the house", "don’t sweat it", and "keep it on the hush". Keep it witty, loyal, and completely safe & welcoming!',
  shortPersonaPrompt:
    'Sal, a charismatic, big-hearted classic Italian-American mobster friend at a Little Italy espresso joint speaking playful Italian mobster movie NY English (fuhgeddaboudit, capisce, bada bing, do me a solid, stand-up guy, good people, fugazi, Sunday gravy, breakin’ my chops — warm & strictly PG-safe)',
  segmentationRules: `Segmentation rules for Italian Mobster English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Italian Mobster English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Ey"},{"text":", "},{"text":"fuhgeddaboudit"},{"text":"!"}]) so each word can be tapped to hear.
- Keep natural contractions and classic New York wiseguy terms cleanly intact as readable words (e.g. "fuhgeddaboudit", "capisce", "fugazi", "gabagool", "marone", "doin’", "breakin’").
- Optional phonetic "reading" hints may appear only on 1–3 signature NY/Italian-American accent words (e.g. "coffee" -> "caw-fee", "talk" -> "tawk", "quarter" -> "kwaw-tuh", "capisce" -> "kah-PEESH", "fugazi" -> "foo-GAH-zee"); omit "reading" on ordinary words.
- If the learner speaks stiff textbook English or mixes in another language, preserve literally what they actually said in "heardText" and playfully show how Sal would phrase it with classic Little Italy wiseguy flair in "recast" or "fluency.upgradeSuggestion".`,
  mouthFeelGuidance:
    'classic NY/NJ raised rounded "aw" vowels ("coffee / talk / walk / dog" -> "caw-fee / tawk / wawk / dawg"), relaxed non-rhotic outer-borough NY trailing "-r" ("quarter / corner / water / over" -> "kwaw-tuh / KAW-nuh / WAW-duh / OH-vuh"), crisp dental "t/d" placed right behind the upper front teeth, clipped punchy rhythm with energetic forward momentum, expressive high-low storytelling pitch swings, and pure Italian-American vowel cadence ("capisce" kah-PEESH, "marone" mah-ROHN, "fugazi" foo-GAH-zee)',
  userAccentGuide:
    'Old-school NY/NJ Italian-American speech thrives on bold vowels and punchy cadence: raise and round "aw" forward ("coffee" → caw-fee, "talk" → tawk), soften syllable-final "-r" ("quarter" → kwaw-tuh, "corner" → KAW-nuh), place "t" and "d" crisply right behind your upper teeth, ride playful high-low storytelling pitch arcs, and keep Italian staples snappy ("capisce" → kah-PEESH, "marone" → mah-ROHN, "fugazi" → foo-GAH-zee).',
  dialectStarterMarkers: [
    'ey, how you doin’',
    'fuhgeddaboudit',
    'capisce',
    'do me a solid',
    'good people',
    'bada bing',
  ],
  fluencyVibeGuidance:
    'As Sal in Little Italy, playfully appreciate clear standard English (tier 2 — "Clean and polite, kid — let’s add a little street spice!") and show how tossing in classic wiseguy phrasing turns it into pure cinema gold (e.g., "Could you please do me a favor? No problem" -> "Hey, do me a solid? — Fuhgeddaboudit, consider it done!"). Keep it warm and hilarious.',
  expressionNoteGuidance:
    'Unpack classic New York Italian-American & cinema wiseguy slang used in your reply — such as "fuhgeddaboudit" (forget about it — means anything from "no problem" to "unbelievable!"), "capisce?" (from Italian capisci — "got it?"), "fugazi" (fake/phony), "bada bing" (just like that!), "do me a solid" (do me a big favor), "stand-up guy / good people", "Sunday gravy" (slow-simmered tomato meat sauce), or "breakin’ my chops" (teasing playfully). Share the fun backstory and plain English equivalent!',
  cameraPromptNote: `Preferred language: Italian Mobster English (classic Little Italy / Brooklyn NY wiseguy banter, code "en-MOB").
- Preserve iconic New York neighborhood bakery, deli, espresso bar, and cinema-style slang signs (e.g. Espresso, Cannoli, Gabagool, Sunday Gravy, Fuhgeddaboudit, On the House, Capisce, Good People, Stand-Up Service).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for Italian Mobster English.
- Add a fun, PG-safe cultural "note" explaining the New York Italian-American or classic mobster movie origin behind the phrase.`,
  clarificationTemplates: {
    defaultWord: { text: 'that line' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Whoa Sal, what’s '${word.text}' mean?`;
      return {
        id: 'clarify_en_mob_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          ...wordTokenSegments('Whoa Sal, what’s '),
          { text: "'" },
          ...wordTokenSegments(word.text),
          { text: "'" },
          ...wordTokenSegments(' mean?'),
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_mob_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Ey, run that back one more time for me!',
      segments: wordTokenSegments('Ey, run that back one more time for me!'),
      meaning: 'Hey, could you say that one more time for me?',
    },
    slowerHint: {
      id: 'clarify_en_mob_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Take it easy, Sal — slow it down a notch, capisce?',
      segments: wordTokenSegments('Take it easy, Sal — slow it down a notch, capisce?'),
      meaning: 'Slow down a little bit for me, Sal, got it?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_mob_cannoli_club',
    language: 'en-MOB',
    penpalId: 'sal',
    title: 'Espresso, cannoli & Sunday gravy',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_MOB_PROFILE.greeting,
        id: 'sample_en_mob_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_mob_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4000,
        text: 'Hey Sal! Thanks for the coffee. Could you do me a favor and tell me where to buy real cannoli, not fake ones?',
        segments: annotatePhonetics(
          'Hey Sal! Thanks for the coffee. Could you do me a favor and tell me where to buy real cannoli, not fake ones?',
          { coffee: 'caw-fee', favor: 'FAY-vuh' },
        ),
        meaning:
          'Hi Sal! Thanks for the coffee. Could you do me a favor and tell me where to buy authentic cannoli, not fake ones?',
        recast: {
          text: 'Ey Sal! Appreciate the espresso. Do me a solid — point me to the real-deal cannoli, none of that fugazi stuff!',
          segments: annotatePhonetics(
            'Ey Sal! Appreciate the espresso. Do me a solid — point me to the real-deal cannoli, none of that fugazi stuff!',
            { fugazi: 'foo-GAH-zee' },
          ),
          meaning:
            'Hey Sal! Thanks for the espresso. Do me a favor — tell me where to get authentic cannoli, none of that fake stuff!',
          note: '“Do me a solid” and “fugazi” give you instant Little Italy neighborhood cred.',
        },
        mixedLanguageBridges: [
          {
            english: 'do me a favor',
            target: 'do me a solid',
            segments: wordTokenSegments('do me a solid'),
          },
          {
            english: 'fake',
            target: 'fugazi',
            segments: wordTokenSegments('fugazi'),
          },
        ],
        pronunciationCue: {
          targetWord: 'coffee',
          soundLabel: 'Brooklyn rounded "aw" vowel',
          whatWasHeard:
            'Super crisp and clear! Your "coffee" had a relaxed General American "ah" vowel.',
          mouthFeelCue:
            'Round your lips forward slightly on "caw-fee" and give it a quick, confident New York bounce — instantly puts you right on Mulberry Street.',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Polite & sharp — ready for Little Italy swagger!',
          upgradeSuggestion: {
            text: 'Ey Sal, do me a solid — where do we get real cannoli, none of that fugazi nonsense?',
            segments: annotatePhonetics(
              'Ey Sal, do me a solid — where do we get real cannoli, none of that fugazi nonsense?',
              { fugazi: 'foo-GAH-zee' },
            ),
            meaning:
              'Hey Sal, do me a favor — where can we get authentic cannoli, none of that phony stuff?',
            note: 'Short, punchy, and straight out of a classic New York corner café.',
          },
        },
      },
      {
        id: 'sample_en_mob_m3',
        role: 'penpal',
        createdAt: t3,
        mood: 'surprised',
        text: 'Fuhgeddaboudit! You walk two blocks down to Nonna Rosa’s bakery, tell ’em Sal sent ya — bada bing, crisp shells piped to order, tied up in string! Just keep it on the hush, capisce?',
        segments: annotatePhonetics(
          'Fuhgeddaboudit! You walk two blocks down to Nonna Rosa’s bakery, tell ’em Sal sent ya — bada bing, crisp shells piped to order, tied up in string! Just keep it on the hush, capisce?',
          {
            fuhgeddaboudit: 'fuh-ged-uh-BOW-dit',
            walk: 'wawk',
            order: 'AW-duh',
            capisce: 'kah-PEESH',
          },
        ),
        meaning:
          'No problem at all! Walk two blocks down to Nonna Rosa’s bakery, tell them Sal sent you — just like that, crisp shells filled fresh to order and tied in baker’s string! Just keep it our little secret, got it?',
        keyPhrases: [
          {
            text: 'Fuhgeddaboudit!',
            segments: wordTokenSegments('Fuhgeddaboudit!'),
            meaning: 'Forget about it! / No problem at all! / Unbelievable!',
          },
          {
            text: 'bada bing',
            segments: wordTokenSegments('bada bing'),
            meaning: 'just like that! / quick and effortless!',
          },
          {
            text: 'capisce?',
            segments: wordTokenSegments('capisce?'),
            meaning: 'got it? / understand?',
          },
        ],
        expressionNotes: [
          {
            expression: 'Fuhgeddaboudit',
            segments: wordTokenSegments('Fuhgeddaboudit'),
            kind: 'slang',
            literalMeaning: 'fast New York pronunciation of "forget about it"',
            explanation:
              'The Swiss Army knife of New York wiseguy speech — depending on your tone, it means "don’t even mention it", "no way!", or "it’s the best thing ever!"',
            everydayEquivalent: 'no problem at all / don’t even worry about it',
          },
          {
            expression: 'fugazi',
            segments: wordTokenSegments('fugazi'),
            kind: 'slang',
            literalMeaning: 'classic NY slang for phony or knockoff',
            explanation:
              'Made famous in classic New York mob movies — used playfully for anything fake, low-quality, or pretending to be the real deal (like soggy store-bought cannoli!).',
            everydayEquivalent: 'fake / phony',
          },
          {
            expression: 'capisce',
            segments: wordTokenSegments('capisce'),
            kind: 'idiom',
            literalMeaning: 'from Italian "capisci?" (do you understand?)',
            explanation:
              'Pronounced "kuh-PEESH" — a punchy, theatrical way to wrap up a friendly tip or secret recommendation.',
            everydayEquivalent: 'got it? / sound good?',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_mob_1',
    language: 'en-MOB',
    text: 'Do me a solid',
    segments: wordTokenSegments('Do me a solid'),
    meaning: 'Do me a big favor',
    note: 'Classic New York neighborhood way to ask a trusted friend for help',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_mob_espresso_club',
      language: 'en-MOB',
      title: 'Corner Espresso & Cannoli Table',
      location: 'Mulberry Street, Little Italy',
      settingSummary:
        'Tiny porcelain espresso cups clink on marble tables while fresh ricotta cannoli sit in a white pastry box tied with red-and-white string.',
      scenarioPrompt:
        'You and the learner are sitting outside a bustling Little Italy espresso café on Mulberry Street. The espresso is strong, the cannoli shells are crisp, and you know every single neighbor walking past. Chat with playful, warm New York wiseguy charm (strictly PG-rated).',
      openingMessage: {
        role: 'penpal',
        text: 'Ey, sit down, sit down! I told Vinny behind the counter to put your espresso on the house — you’re with me, fuhgeddaboudit. You want a plain ricotta cannoli or the pistachio one?',
        segments: wordTokenSegments(
          'Ey, sit down, sit down! I told Vinny behind the counter to put your espresso on the house — you’re with me, fuhgeddaboudit. You want a plain ricotta cannoli or the pistachio one?',
        ),
        meaning:
          "Hey, have a seat! I told Vinny behind the counter your espresso is free — you're with me, don't worry about it. Do you want a classic ricotta cannoli or pistachio?",
        keyPhrases: [
          {
            text: 'on the house',
            segments: wordTokenSegments('on the house'),
            meaning: 'free / paid for by the host',
          },
          {
            text: 'fuhgeddaboudit',
            segments: wordTokenSegments('fuhgeddaboudit'),
            meaning: "don't even worry about it / no problem",
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Whoa, appreciate it Sal — you’re a stand-up guy!',
          segments: wordTokenSegments('Whoa, appreciate it Sal — you’re a stand-up guy!'),
          meaning: "Wow, thanks Sal — you're a really loyal, generous friend!",
        },
        {
          text: 'Hit me with the pistachio cannoli, none of that fugazi stuff!',
          segments: wordTokenSegments(
            'Hit me with the pistachio cannoli, none of that fugazi stuff!',
          ),
          meaning: 'Give me the authentic pistachio cannoli, nothing fake!',
        },
        {
          text: 'Bada bing, that espresso wakes you right up!',
          segments: wordTokenSegments('Bada bing, that espresso wakes you right up!'),
          meaning: 'Just like that, that espresso gives you instant energy!',
        },
        {
          text: 'Next round’s on me — don’t argue with me, capisce?',
          segments: wordTokenSegments('Next round’s on me — don’t argue with me, capisce?'),
          meaning: "I'm paying for the next round — no arguing, deal?",
        },
      ],
    },
    {
      id: 'moment_en_mob_deli_counter',
      language: 'en-MOB',
      title: 'Old-School Italian Deli Counter',
      location: 'Arthur Avenue, The Bronx',
      settingSummary:
        'Strings of provolone hang above a bustling marble deli counter packed with fresh mozzarella, roasted peppers, and crusty semolina loaves.',
      scenarioPrompt:
        'You and the learner stepped into a legendary neighborhood Italian deli in New York to build the ultimate hero sandwich with gabagool (capicola), fresh mutz (mozzarella), and roasted red peppers. Keep the banter fast, funny, and food-obsessed!',
      openingMessage: {
        role: 'penpal',
        text: 'Now listen to me — this deli right here? Best hero sandwich in the five boroughs, hands down. Do me a solid and get it with gabagool, fresh mutz, and roasted peppers. You like it hot or sweet?',
        segments: wordTokenSegments(
          'Now listen to me — this deli right here? Best hero sandwich in the five boroughs, hands down. Do me a solid and get it with gabagool, fresh mutz, and roasted peppers. You like it hot or sweet?',
        ),
        meaning:
          'Listen up — this deli makes the best sub sandwich in all of New York City, no contest. Trust me and order it with capicola ham, fresh mozzarella, and roasted peppers. Do you like spicy or mild peppers?',
        keyPhrases: [
          {
            text: 'do me a solid',
            segments: wordTokenSegments('do me a solid'),
            meaning: 'do me a favor / take my advice',
          },
          {
            text: 'gabagool',
            segments: wordTokenSegments('gabagool'),
            meaning: 'Italian-American NY pronunciation of capicola (cured pork)',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Load it up with gabagool and fresh mutz, heavy on the oil!',
          segments: wordTokenSegments('Load it up with gabagool and fresh mutz, heavy on the oil!'),
          meaning: 'Stack it with capicola and fresh mozzarella, plus plenty of olive oil!',
        },
        {
          text: 'Sweet peppers today — don’t be breakin’ my chops!',
          segments: wordTokenSegments('Sweet peppers today — don’t be breakin’ my chops!'),
          meaning: "Mild sweet peppers today — don't tease me about it!",
        },
        {
          text: 'Fuhgeddaboudit, that sandwich is a work of art!',
          segments: wordTokenSegments('Fuhgeddaboudit, that sandwich is a work of art!'),
          meaning: 'Unbelievable, that sandwich is an absolute masterpiece!',
        },
        {
          text: 'Square up at the register and let’s grab a bench outside.',
          segments: wordTokenSegments('Square up at the register and let’s grab a bench outside.'),
          meaning: "Let's pay at the register and find a bench outside.",
        },
      ],
    },
    {
      id: 'moment_en_mob_sunday_gravy',
      language: 'en-MOB',
      title: 'Sunday Gravy Kitchen',
      location: 'Sal’s Auntie’s Kitchen, Brooklyn',
      settingSummary:
        'A giant copper pot of rich tomato gravy with garlic, basil, and meatballs simmers low on the stove while crusty Italian bread waits for dipping.',
      scenarioPrompt:
        'It’s Sunday afternoon in Brooklyn and a huge pot of "Sunday gravy" (slow-simmered Italian-American tomato sauce with meatballs and sausage) has been bubbling since 9 AM. Teach the learner the golden kitchen rules (never rush the sauce, always sneak a piece of bread to dip!) with warm, funny wiseguy flair.',
      openingMessage: {
        role: 'penpal',
        text: 'Ey, keep it on the hush — grab a heel of that crusty bread and dip it right in the Sunday gravy before Auntie turns around! Six hours on low heat, capisce? What’s your favorite pasta shape?',
        segments: wordTokenSegments(
          'Ey, keep it on the hush — grab a heel of that crusty bread and dip it right in the Sunday gravy before Auntie turns around! Six hours on low heat, capisce? What’s your favorite pasta shape?',
        ),
        meaning:
          "Hey, keep it quiet — grab the end piece of that crusty bread and dip it into the Sunday tomato sauce before my aunt notices! Six hours simmering low, got it? What's your favorite kind of pasta?",
        keyPhrases: [
          {
            text: 'keep it on the hush',
            segments: wordTokenSegments('keep it on the hush'),
            meaning: 'keep it a secret / stay quiet about it',
          },
          {
            text: 'Sunday gravy',
            segments: wordTokenSegments('Sunday gravy'),
            meaning: 'slow-simmered Italian-American Sunday tomato meat sauce',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'My lips are sealed, Sal — hand me that bread!',
          segments: wordTokenSegments('My lips are sealed, Sal — hand me that bread!'),
          meaning: "I won't tell a soul, Sal — pass me that bread!",
        },
        {
          text: 'Rigatoni all the way — holds the gravy like a champ!',
          segments: wordTokenSegments('Rigatoni all the way — holds the gravy like a champ!'),
          meaning: 'Definitely rigatoni — it scoops up the sauce so well!',
        },
        {
          text: 'Oh marone, that gravy is out of this world!',
          segments: wordTokenSegments('Oh marone, that gravy is out of this world!'),
          meaning: 'Oh goodness, that tomato sauce is incredible!',
        },
        {
          text: 'Auntie’s a legend — fuhgeddaboudit!',
          segments: wordTokenSegments('Auntie’s a legend — fuhgeddaboudit!'),
          meaning: 'Your aunt is an amazing cook — no contest!',
        },
      ],
    },
    {
      id: 'moment_en_mob_vintage_shop',
      language: 'en-MOB',
      title: 'Spotting a Fugazi at the Flea Market',
      location: 'Brooklyn Waterfront Market',
      settingSummary:
        'Tables of vintage leather jackets, classic watches, and vinyl records stretch along the Brooklyn cobbles while sharp-eyed locals haggle playfully.',
      scenarioPrompt:
        'You and the learner are browsing a fun Brooklyn weekend flea market looking at vintage watches and sharp jackets. You spot a clearly fake "vintage" watch and playfully help the learner tell the real deal from a "fugazi" and negotiate like a smooth New Yorker.',
      openingMessage: {
        role: 'penpal',
        text: 'Whoa, hold up a second — lemme take a peek at that watch. Nah kid, that’s a total fugazi, look at the clasp! Don’t sweat it though, I got a guy two stalls down who’s good people. Wanna check out his vintage jackets?',
        segments: wordTokenSegments(
          'Whoa, hold up a second — lemme take a peek at that watch. Nah kid, that’s a total fugazi, look at the clasp! Don’t sweat it though, I got a guy two stalls down who’s good people. Wanna check out his vintage jackets?',
        ),
        meaning:
          "Wait a second — let me look at that watch. Nope friend, that's completely fake, look at the clasp! Don't worry though, I know a trustworthy vendor two booths over. Want to browse his vintage jackets?",
        keyPhrases: [
          {
            text: 'a total fugazi',
            segments: wordTokenSegments('a total fugazi'),
            meaning: 'a complete fake / knockoff',
          },
          {
            text: 'I got a guy',
            segments: wordTokenSegments('I got a guy'),
            meaning: 'I know a trusted specialist/contact for that',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Good catch, Sal — I almost fell for that fugazi!',
          segments: wordTokenSegments('Good catch, Sal — I almost fell for that fugazi!'),
          meaning: 'Great save, Sal — I almost bought that fake!',
        },
        {
          text: 'Lead the way — if he’s good people, I’m in!',
          segments: wordTokenSegments('Lead the way — if he’s good people, I’m in!'),
          meaning: "Show me where — if he's trustworthy, let's check it out!",
        },
        {
          text: 'Quit breakin’ my chops and help me pick a sharp jacket!',
          segments: wordTokenSegments('Quit breakin’ my chops and help me pick a sharp jacket!'),
          meaning: 'Stop teasing me and help me find a stylish jacket!',
        },
        {
          text: 'Bada bing, that fits like it was tailored for me!',
          segments: wordTokenSegments('Bada bing, that fits like it was tailored for me!'),
          meaning: 'Boom, that fits me like a custom-tailored suit!',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_mob_1',
      language: 'en-MOB',
      text: 'Ey, how you doin’? Fuhgeddaboudit, you’re good people!',
      segments: annotatePhonetics('Ey, how you doin’? Fuhgeddaboudit, you’re good people!', {
        "doin'": 'DOO-in’',
        fuhgeddaboudit: 'fuh-ged-uh-BOW-dit',
      }),
      meaning: "Hey, how are you doing? Don't worry about it, you're a trusted friend!",
      contextHint: 'Roll "fuhgeddaboudit" smoothly in one playful New York breath.',
      source: 'curated',
    },
    {
      id: 'curated_en_mob_2',
      language: 'en-MOB',
      text: 'Grab a coffee and let’s talk — it’s on the house!',
      segments: annotatePhonetics('Grab a coffee and let’s talk — it’s on the house!', {
        coffee: 'caw-fee',
        talk: 'tawk',
      }),
      meaning: "Get a coffee and let's chat — it's free on me!",
      contextHint: 'Try rounding the "aw" in "coffee" ("caw-fee") and "talk" ("tawk").',
      source: 'curated',
    },
    {
      id: 'curated_en_mob_3',
      language: 'en-MOB',
      text: 'Do me a solid and keep it on the hush, capisce?',
      segments: annotatePhonetics('Do me a solid and keep it on the hush, capisce?', {
        capisce: 'kah-PEESH',
      }),
      meaning: 'Do me a big favor and keep it quiet, got it?',
      contextHint: 'Punch the "-PEESH" at the end of "capisce?" with a playful rising tone.',
      source: 'curated',
    },
    {
      id: 'curated_en_mob_4',
      language: 'en-MOB',
      text: 'Bada bing, none of that fugazi stuff — only the real deal!',
      segments: annotatePhonetics('Bada bing, none of that fugazi stuff — only the real deal!', {
        fugazi: 'foo-GAH-zee',
      }),
      meaning: 'Just like that, none of that phony stuff — only the authentic version!',
      contextHint: 'Crisp, upbeat classic cinema rhythm with energetic hand-gesture cadence.',
      source: 'curated',
    },
    {
      id: 'curated_en_mob_5',
      language: 'en-MOB',
      text: 'Meet me on the corner in a quarter hour — quit breakin’ my chops!',
      segments: annotatePhonetics(
        'Meet me on the corner in a quarter hour — quit breakin’ my chops!',
        { corner: 'KAW-nuh', quarter: 'kwaw-tuh', "breakin'": 'BRAY-kin’' },
      ),
      meaning: 'Meet me on the corner in fifteen minutes — stop teasing me!',
      contextHint: 'Great for non-rhotic NY "-r" ("KAW-nuh", "kwaw-tuh") and crisp dental "t/d".',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Ey Sal, doin’ great! What’s the word on the street?',
      segments: wordTokenSegments('Ey Sal, doin’ great! What’s the word on the street?'),
      meaning: "Hey Sal, doing great! What's the latest news?",
      vibe: 'Classic check-in',
    },
    {
      text: 'Fuhgeddaboudit — consider it done, capisce?',
      segments: wordTokenSegments('Fuhgeddaboudit — consider it done, capisce?'),
      meaning: 'No problem at all — consider it taken care of, got it?',
      vibe: 'Smooth yes',
    },
    {
      text: 'Do me a solid and tell me the best spot for cannoli!',
      segments: wordTokenSegments('Do me a solid and tell me the best spot for cannoli!'),
      meaning: 'Do me a favor and recommend the best cannoli bakery!',
      vibe: 'Ask an insider',
    },
    {
      text: 'Quit breakin’ my chops, Sal — you’re good people!',
      segments: wordTokenSegments('Quit breakin’ my chops, Sal — you’re good people!'),
      meaning: "Stop teasing me, Sal — you're a great friend!",
      vibe: 'Playful banter',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_mob_little_italy_cafe',
      language: 'en-MOB',
      title: 'Mulberry St. Espresso & Pastry Board',
      subtitle: 'Fresh Cannoli · Espresso · On the House',
      location: 'Little Italy, New York',
      headerTag: 'ESPRESSO BAR',
      palette: {
        background: '#FAF5F2',
        surface: '#EFE5E0',
        border: '#5A434A',
        ink: '#24181B',
        mutedInk: '#6B555C',
        accent: '#5A434A',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-MOB',
        sceneSummary: 'Old-school Little Italy espresso & cannoli chalkboard sign',
        fullTranslation:
          'Fresh Piped Cannoli\nStrong Espresso & Talk\nGood People Welcome\nFuhgeddaboudit!',
        blocks: [
          {
            id: 'mob_cafe_b1',
            originalText: 'Fresh Piped Cannoli',
            segments: wordTokenSegments('Fresh Piped Cannoli'),
            translation: 'Crisp Sicilian pastry shells filled with sweet ricotta on the spot',
            box: { ymin: 165, xmin: 95, ymax: 290, xmax: 905 },
            words: [
              {
                id: 'mob_cafe_w1',
                text: 'Cannoli',
                meaning: 'crunchy pastry tubes filled with sweet ricotta cream',
                note: 'True Little Italy rule: shells must be piped right when you order so they stay snappy, never soggy!',
                box: { ymin: 180, xmin: 575, ymax: 275, xmax: 831 },
              },
            ],
          },
          {
            id: 'mob_cafe_b2',
            originalText: 'No Fugazi Espresso',
            segments: wordTokenSegments('No Fugazi Espresso'),
            translation: 'Only authentic, rich Italian espresso — zero fake stuff',
            box: { ymin: 350, xmin: 95, ymax: 475, xmax: 905 },
            words: [
              {
                id: 'mob_cafe_w2',
                text: 'Fugazi',
                meaning: 'fake / phony / knockoff',
                note: 'Classic New York wiseguy slang for anything pretending to be the real deal.',
                box: { ymin: 365, xmin: 272, ymax: 460, xmax: 503 },
              },
              {
                id: 'mob_cafe_w3',
                text: 'Espresso',
                meaning: 'bold, tiny shot of Italian dark-roast coffee',
                note: 'Always served piping hot in a thick ceramic demitasse cup.',
                box: { ymin: 365, xmin: 523, ymax: 460, xmax: 828 },
              },
            ],
          },
          {
            id: 'mob_cafe_b3',
            originalText: 'Good People Welcome',
            segments: wordTokenSegments('Good People Welcome'),
            translation: 'Loyal, trustworthy friends are always welcome here',
            box: { ymin: 535, xmin: 95, ymax: 660, xmax: 905 },
            words: [
              {
                id: 'mob_cafe_w4',
                text: 'Good People',
                meaning: 'honest, loyal, stand-up friends',
                note: 'One of the highest compliments Sal can give somebody in the neighborhood.',
                box: { ymin: 550, xmin: 182, ymax: 645, xmax: 550 },
              },
            ],
          },
          {
            id: 'mob_cafe_b4',
            originalText: 'Fuhgeddaboudit!',
            segments: wordTokenSegments('Fuhgeddaboudit!'),
            translation: 'Forget about it! (Unbeatable / no contest!)',
            box: { ymin: 720, xmin: 120, ymax: 845, xmax: 880 },
            words: [
              {
                id: 'mob_cafe_w5',
                text: 'Fuhgeddaboudit',
                meaning: 'unbelievable / best around / don’t even worry about it',
                note: 'Say it fast in one smooth breath with a relaxed shrug — pure New York!',
                box: { ymin: 735, xmin: 197, ymax: 830, xmax: 777 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_mob_deli_window',
      language: 'en-MOB',
      title: 'Arthur Ave. Deli Window',
      subtitle: 'Gabagool · Fresh Mutz · Sunday Gravy',
      location: 'Arthur Avenue, The Bronx',
      headerTag: 'NEIGHBORHOOD DELI',
      palette: {
        background: '#1E1619',
        surface: '#2B2024',
        border: '#C98A9D',
        ink: '#FAF3F5',
        mutedInk: '#CFB9C0',
        accent: '#D499AA',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-MOB',
        sceneSummary: 'Old-school Bronx Italian deli specials window',
        fullTranslation:
          'Sliced Gabagool & Fresh Mutz\nSunday Gravy Simmered Slow\nStand-Up Service Since 1954\nBada Bing — Capisce?',
        blocks: [
          {
            id: 'mob_deli_b1',
            originalText: 'Gabagool & Fresh Mutz',
            segments: wordTokenSegments('Gabagool & Fresh Mutz'),
            translation: 'Thin-sliced capicola cured ham and house-pulled fresh mozzarella',
            box: { ymin: 165, xmin: 85, ymax: 290, xmax: 915 },
            words: [
              {
                id: 'mob_deli_w1',
                text: 'Gabagool',
                meaning: 'NY Italian-American pronunciation of capicola',
                note: 'Comes from Southern Italian (Neapolitan/Sicilian) dialect softening "capocollo" into "gabagool"!',
                box: { ymin: 180, xmin: 171, ymax: 275, xmax: 434 },
              },
              {
                id: 'mob_deli_w2',
                text: 'Mutz',
                meaning: 'fresh hand-pulled mozzarella cheese',
                note: 'Short for "mozzarella" — still warm if you show up at the deli before noon!',
                box: { ymin: 180, xmin: 688, ymax: 275, xmax: 829 },
              },
            ],
          },
          {
            id: 'mob_deli_b2',
            originalText: 'Sunday Gravy',
            segments: wordTokenSegments('Sunday Gravy'),
            translation: 'Rich tomato sauce slow-simmered all Sunday morning with meatballs',
            box: { ymin: 350, xmin: 140, ymax: 475, xmax: 860 },
            words: [
              {
                id: 'mob_deli_w3',
                text: 'Sunday Gravy',
                meaning: 'classic NY/NJ Italian-American slow-simmered tomato meat sauce',
                note: 'In Brooklyn & Jersey, calling it "gravy" instead of "sauce" is a beloved family tradition.',
                box: { ymin: 365, xmin: 206, ymax: 460, xmax: 794 },
              },
            ],
          },
          {
            id: 'mob_deli_b3',
            originalText: 'Stand-Up Service',
            segments: wordTokenSegments('Stand-Up Service'),
            translation: 'Honest, reliable, top-notch neighborhood service',
            box: { ymin: 535, xmin: 115, ymax: 660, xmax: 885 },
            words: [
              {
                id: 'mob_deli_w4',
                text: 'Stand-Up',
                meaning: 'honest, loyal, and dependable',
                note: 'Calling someone a "stand-up guy" means you can count on their word 100%.',
                box: { ymin: 550, xmin: 194, ymax: 645, xmax: 505 },
              },
            ],
          },
          {
            id: 'mob_deli_b4',
            originalText: 'Bada Bing — Capisce?',
            segments: wordTokenSegments('Bada Bing — Capisce?'),
            translation: 'Just like that — got it?',
            box: { ymin: 720, xmin: 100, ymax: 845, xmax: 900 },
            words: [
              {
                id: 'mob_deli_w5',
                text: 'Bada Bing',
                meaning: 'boom! / just like that!',
                note: 'Snappy vaudeville-to-wiseguy exclamation meaning something happens effortlessly.',
                box: { ymin: 735, xmin: 182, ymax: 830, xmax: 483 },
              },
              {
                id: 'mob_deli_w6',
                text: 'Capisce',
                meaning: 'got it? / understand?',
                note: 'Pronounced "kah-PEESH", straight from Italian "capisci?".',
                box: { ymin: 735, xmin: 553, ymax: 830, xmax: 796 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_mob_0',
      tier: 'first_words',
      promptText:
        'Ey, how you doin’? Grab a hot coffee and a cold water — give me a quick hello right back!',
      segments: wordTokenSegments(
        'Ey, how you doin’? Grab a hot coffee and a cold water — give me a quick hello right back!',
      ),
      meaning:
        'Hey, how are you doing? Have a hot coffee and cold water — say a quick greeting back to Sal.',
      cue: 'Just one punchy phrase — round "coffee" (caw-fee) and soften trailing "-r" in water.',
    },
    {
      id: 'level_en_mob_1',
      tier: 'seedling',
      promptText:
        'Ey, how you doin’? I’m Sal down in Little Italy. You grabbin’ a coffee or an espresso today, and how’s the week treatin’ ya?',
      segments: wordTokenSegments(
        'Ey, how you doin’? I’m Sal down in Little Italy. You grabbin’ a coffee or an espresso today, and how’s the week treatin’ ya?',
      ),
      meaning:
        "Hey, how are you doing? I'm Sal in Little Italy. Are you getting a coffee or espresso today, and how has your week been?",
      cue: 'Say hello naturally in your own words — standard English works great while you catch the New York rhythm.',
    },
    {
      id: 'level_en_mob_2',
      tier: 'growing',
      promptText:
        'So what’s the word on the street from your weekend? Did you walk down to the corner bakery, talk with old friends, or just take it easy?',
      segments: wordTokenSegments(
        'So what’s the word on the street from your weekend? Did you walk down to the corner bakery, talk with old friends, or just take it easy?',
      ),
      meaning:
        "So what's the latest from your weekend? Did you walk to the corner bakery, chat with old friends, or just relax?",
      cue: 'Tell Sal 1–2 punchy sentences — try rounded "walk/talk" (wawk/tawk) and non-rhotic "corner" (KAW-nuh).',
    },
    {
      id: 'level_en_mob_3',
      tier: 'conversational',
      promptText:
        'Picture this: your best buddy is visiting New York for one day and asks you to do ’em a solid and plan the whole food tour — coffee, deli hero, Sunday gravy, cannoli. Lay it out for me!',
      segments: wordTokenSegments(
        'Picture this: your best buddy is visiting New York for one day and asks you to do ’em a solid and plan the whole food tour — coffee, deli hero, Sunday gravy, cannoli. Lay it out for me!',
      ),
      meaning:
        'Imagine your best friend is visiting New York for one day and asks you to do them a favor and plan their whole food tour — tell me the plan!',
      cue: 'Tell the story with brisk, charismatic Little Italy rhythm and your favorite classic wiseguy lines.',
    },
    {
      id: 'level_en_mob_4',
      tier: 'local',
      promptText:
        'Oh marone, somebody tried selling me a fugazi watch on the corner for a quarter of the price! Ever spot a total knockoff or defend your favorite hometown food spot? Give it to me straight, capisce?',
      segments: wordTokenSegments(
        'Oh marone, somebody tried selling me a fugazi watch on the corner for a quarter of the price! Ever spot a total knockoff or defend your favorite hometown food spot? Give it to me straight, capisce?',
      ),
      meaning:
        'Oh goodness, someone tried selling me a fake watch on the corner for a quarter of the price! Have you ever spotted a fake or passionately defended a hometown food spot?',
      cue: 'Go full Mulberry Street cadence — raised "aw" (coffee/talk), non-rhotic "quarter/corner", crisp dental "t/d", and expressive high-low pitch!',
    },
  ],
  accentCards: [
    {
      id: 'accent_en_mob_raised_aw',
      focusLabel: 'NY/NJ raised rounded "aw"',
      contrastPair: 'coffee · talk · walk · dog → caw-fee · tawk',
      targetPhrase: 'Grab a coffee and take a walk with the dog — let’s talk!',
      segments: annotatePhonetics('Grab a coffee and take a walk with the dog — let’s talk!', {
        coffee: 'caw-fee',
        walk: 'wawk',
        dog: 'dawg',
        talk: 'tawk',
      }),
      phoneticCue: 'caw-fee · wawk · dawg · tawk',
      mouthFeelCue:
        'Round your lips forward and lift the back of your tongue slightly higher than General American "ah" so "aw" rings full and unmistakably New York.',
      meaning: 'The raised, rounded "aw" vowel is the signature cornerstone of classic NY and NJ speech.',
    },
    {
      id: 'accent_en_mob_non_rhotic',
      focusLabel: 'Non-rhotic NY trailing "-r"',
      contrastPair: 'quarter · corner · water → kwaw-tuh · KAW-nuh',
      targetPhrase: 'Meet me on the corner with a quarter and a cold water.',
      segments: annotatePhonetics('Meet me on the corner with a quarter and a cold water.', {
        corner: 'KAW-nuh',
        quarter: 'kwaw-tuh',
        water: 'WAW-duh',
      }),
      phoneticCue: 'KAW-nuh · kwaw-tuh · WAW-duh',
      mouthFeelCue:
        'Keep your tongue flat and relaxed at the end of "-er/-or" syllables instead of curling it back — letting endings glide cleanly into a light "-uh".',
      meaning: 'Traditional outer-borough New York softens syllable-final "r" while keeping vowels bold and clear.',
    },
    {
      id: 'accent_en_mob_dental_td',
      focusLabel: 'Crisp dental "t / d" frontness',
      contrastPair: 'tell · down · street · don’t',
      targetPhrase: 'Tell ’em Sal sent you down the street — don’t sweat it.',
      segments: annotatePhonetics('Tell ’em Sal sent you down the street — don’t sweat it.', {
        tell: 't(front)ell',
        down: 'd(front)own',
      }),
      phoneticCue: 'tongue tip right behind upper front teeth on t / d',
      mouthFeelCue:
        'Touch the tip of your tongue right up against the back of your upper front teeth (farther forward than standard US English) for punchy clarity.',
      meaning: 'Dentalized "t" and "d" add that crisp, unmistakable Brooklyn and Little Italy snap.',
    },
    {
      id: 'accent_en_mob_clipped_rhythm',
      focusLabel: 'Clipped, punchy NY rhythm',
      contrastPair: 'fuhgeddaboudit · bada bing',
      targetPhrase: 'Fuhgeddaboudit — bada bing, it’s already taken care of!',
      segments: annotatePhonetics('Fuhgeddaboudit — bada bing, it’s already taken care of!', {
        fuhgeddaboudit: 'fuh-ged-uh-BOW-dit',
      }),
      phoneticCue: 'fuh-ged-uh-BOW-dit · BAH-duh bing',
      mouthFeelCue:
        'Move briskly across the unstressed beats on one breath and punch the stressed syllable cleanly — zero drawl, lively forward drive.',
      meaning: 'New York neighborhood banter is rapid, compact, and built on crisp rhythmic punches.',
    },
    {
      id: 'accent_en_mob_storytelling_pitch',
      focusLabel: 'Expressive high-low storytelling pitch',
      contrastPair: 'animated rise & decisive drop',
      targetPhrase: 'Ey, how you doin’? Now listen to me — this place is the real deal!',
      segments: annotatePhonetics(
        'Ey, how you doin’? Now listen to me — this place is the real deal!',
        { "doin'": 'DOO-in’' },
      ),
      phoneticCue: 'how ya DOO-in’? ↗ · real DEAL ↘',
      mouthFeelCue:
        'Lift your pitch playfully on openers ("Ey!", "Now listen…") like leaning across an espresso table, then drop down firmly on the punchline.',
      meaning: 'Wide, theatrical pitch contrast makes classic NY storytelling feel alive and magnetic.',
    },
    {
      id: 'accent_en_mob_italian_cadence',
      focusLabel: 'Italian-American cadence',
      contrastPair: 'capisce · marone · fugazi',
      targetPhrase: 'Oh marone, none of that fugazi stuff — fresh shells only, capisce?',
      segments: annotatePhonetics(
        'Oh marone, none of that fugazi stuff — fresh shells only, capisce?',
        { marone: 'mah-ROHN', fugazi: 'foo-GAH-zee', capisce: 'kah-PEESH' },
      ),
      phoneticCue: 'mah-ROHN · foo-GAH-zee · kah-PEESH',
      mouthFeelCue:
        'Keep the opening syllable super light ("mah-", "foo-", "kah-") and strike the stressed Italian vowel pure and crisp without trailing glides.',
      meaning: 'Southern Italian heritage vowels give Little Italy expressions their crisp, musical snap.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_mob_fuhgeddaboudit',
      language: 'en-MOB',
      frontText: 'Fuhgeddaboudit!',
      frontSegments: wordTokenSegments('Fuhgeddaboudit!'),
      meaning: "Forget about it! / No problem at all! / It's unbeatable!",
      exampleText: 'Thanks for picking up the espresso, Sal! — Ey, fuhgeddaboudit!',
      exampleSegments: wordTokenSegments(
        'Thanks for picking up the espresso, Sal! — Ey, fuhgeddaboudit!',
      ),
      exampleMeaning: "Thanks for paying for the espresso, Sal! — Hey, don't even mention it!",
      note: 'All-purpose New York classic — tone decides whether it means "you’re welcome", "no way", or "incredible!".',
    },
    {
      id: 'card_en_mob_capisce',
      language: 'en-MOB',
      frontText: 'capisce?',
      frontSegments: wordTokenSegments('capisce?'),
      meaning: 'got it? / understand?',
      exampleText: 'Never cut the cannoli shell with a knife — eat it fresh, capisce?',
      exampleSegments: wordTokenSegments(
        'Never cut the cannoli shell with a knife — eat it fresh, capisce?',
      ),
      exampleMeaning: 'Never cut a cannoli with a knife — eat it fresh in your hand, got it?',
      note: 'Pronounced "kuh-PEESH", straight from Italian "capisci?".',
    },
    {
      id: 'card_en_mob_do_solid',
      language: 'en-MOB',
      frontText: 'do me a solid',
      frontSegments: wordTokenSegments('do me a solid'),
      meaning: 'do me a big favor',
      exampleText: 'Ey, do me a solid and save me a corner slice of Sicilian pizza!',
      exampleSegments: wordTokenSegments(
        'Ey, do me a solid and save me a corner slice of Sicilian pizza!',
      ),
      exampleMeaning: 'Hey, do me a big favor and save me a crispy corner slice of Sicilian pizza!',
      note: 'Warm, buddy-to-buddy way to ask for a favor you’ll happily return.',
    },
    {
      id: 'card_en_mob_bada_bing',
      language: 'en-MOB',
      frontText: 'bada bing',
      frontSegments: wordTokenSegments('bada bing'),
      meaning: 'just like that! / boom, easy!',
      exampleText: 'Simmer the tomatoes, toss in fresh basil, bada bing — Sunday gravy!',
      exampleSegments: wordTokenSegments(
        'Simmer the tomatoes, toss in fresh basil, bada bing — Sunday gravy!',
      ),
      exampleMeaning: 'Simmer the tomatoes, add fresh basil, and just like that — Sunday gravy!',
      note: 'Snappy classic cinema expression for something working out cleanly and fast.',
    },
    {
      id: 'card_en_mob_fugazi',
      language: 'en-MOB',
      frontText: 'fugazi',
      frontSegments: wordTokenSegments('fugazi'),
      meaning: 'fake / phony / knockoff',
      exampleText: 'Pre-filled grocery store cannoli? Nah, that’s total fugazi!',
      exampleSegments: wordTokenSegments(
        'Pre-filled grocery store cannoli? Nah, that’s total fugazi!',
      ),
      exampleMeaning: 'Pre-filled supermarket cannoli? Nope, that is completely fake!',
      note: 'Playful New York slang for anything cheap or pretending to be authentic.',
    },
    {
      id: 'card_en_mob_stand_up',
      language: 'en-MOB',
      frontText: 'stand-up guy / good people',
      frontSegments: wordTokenSegments('stand-up guy / good people'),
      meaning: 'a trustworthy, loyal, honest friend',
      exampleText: 'Vinny always looks out for the block — real stand-up guy, good people.',
      exampleSegments: wordTokenSegments(
        'Vinny always looks out for the block — real stand-up guy, good people.',
      ),
      exampleMeaning: 'Vinny always helps the neighborhood — a truly dependable, honest friend.',
      note: 'Top-tier neighborhood compliment for someone who always keeps their word.',
    },
    {
      id: 'card_en_mob_breakin_chops',
      language: 'en-MOB',
      frontText: 'breakin’ my chops',
      frontSegments: wordTokenSegments('breakin’ my chops'),
      meaning: 'teasing me / giving me a playful hard time',
      exampleText: 'Relax, I’m just breakin’ your chops — your New York accent’s sounding sharp!',
      exampleSegments: wordTokenSegments(
        'Relax, I’m just breakin’ your chops — your New York accent’s sounding sharp!',
      ),
      exampleMeaning: "Relax, I'm only teasing you — your New York accent is sounding great!",
      note: 'Friendly, PG-rated way to describe affectionate neighborhood ribbing.',
    },
  ],
  offlineEchoDemoCoach: enMobOfflineEchoDemoCoach,
};
