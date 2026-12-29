import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const EN_STR_PROFILE: PenpalProfile = {
  id: 'trey',
  language: 'en-STR',
  name: 'Trey',
  nativeName: 'Trey',
  languageLabel: 'Gangsta English',
  nativeLanguageLabel: 'Gangsta English',
  city: 'Southside LA',
  gender: 'male',
  speechLocale: 'en-US',
  geminiVoiceName: 'Fenrir',
  accent: '#3F5E5A',
  accentDark: '#7EC4BA',
  accentSoft: '#EBF4F2',
  accentSoftDark: '#1A2D2B',
  monogram: 'Tr',
  bio: 'Hangs out by the corner barbershop and late-night taco truck on Southside LA. Big on classic West Coast beats, Sunday lowrider cruises, and keeping it 100 with the homies.',
  starterPromptHint:
    'Talk chill like we’re kickin’ it on the block — plain English works too, homie, no sweat.',
  greeting: {
    role: 'penpal',
    text: 'Yo, what’s good, homie! I’m Trey from the Southside. I’m finna slide through the taco truck in a minute — whatchu got goin’ on today? Keep it a hundred, you feel me?',
    segments: wordTokenSegments(
      'Yo, what’s good, homie! I’m Trey from the Southside. I’m finna slide through the taco truck in a minute — whatchu got goin’ on today? Keep it a hundred, you feel me?',
    ),
    meaning:
      "Hey, how's it going, friend! I'm Trey from the Southside. I'm about to drop by the taco truck in a moment — what do you have going on today? Be completely real with me, know what I mean?",
    keyPhrases: [
      {
        text: 'Yo, what’s good, homie!',
        segments: wordTokenSegments('Yo, what’s good, homie!'),
        meaning: "Hey, how's it going, close friend!",
      },
      {
        text: 'finna slide through',
        segments: wordTokenSegments('finna slide through'),
        meaning: 'about to stop by / drop in casually',
      },
      {
        text: 'Keep it a hundred',
        segments: wordTokenSegments('Keep it a hundred'),
        meaning: 'be 100% honest and real with me',
      },
    ],
  },
};

const EN_STR_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_str_1: {
    warmFeedback: 'Smooth and effortless! That sounded straight out of a sunny West Coast block hangout.',
    rhythmTip:
      'Keep "Yo, what’s good" relaxed and low-key, then blend "finna slide through" into one laid-back groove.',
    soundSpotlights: [
      {
        targetWord: 'finna',
        soundLabel: 'Smooth blended "finna" flow',
        whatWasHeard:
          'Clear and chill! Pronouncing "finna" quickly and softly ("fin-uh") without over-enunciating keeps the street cadence effortless.',
        mouthFeelCue:
          'Let the "n" glide straight into a super relaxed "uh" with barely any jaw movement — quick, breezy, and right on the beat.',
      },
    ],
  },
  curated_en_str_2: {
    warmFeedback: 'Real West Coast confidence! You landed "no cap" and "for real" right in the pocket.',
    rhythmTip:
      'Give "for real" a smooth, relaxed bounce ("fuh-REAL") and drop a calm, steady finish on "no cap".',
    soundSpotlights: [
      {
        targetWord: 'for real',
        soundLabel: 'Laid-back street cadence & soft vowel',
        whatWasHeard:
          'Great energy! Relaxing "for" into a light "fuh" before "real" gives it that natural everyday West Coast flow.',
        mouthFeelCue:
          'Toss "for" out lightly as "fuh-" with relaxed lips, then lean smoothly onto "real" with a cool, unhurried drop in pitch.',
      },
    ],
  },
  curated_en_str_3: {
    warmFeedback: 'Clean delivery, dawg! That "you feel me?" rolled off super natural.',
    rhythmTip:
      'Keep "keep it a hundred" rhythmic and connected ("keep-id-uh-hun-dred"), with a chill little lift on "you feel me?".',
    soundSpotlights: [
      {
        targetWord: 'you feel me',
        soundLabel: 'Connected West Coast rhythm',
        whatWasHeard:
          'Nice vibe! Blending "you feel me" smoothly with a soft "ya feel me" makes it sound like talking to a lifelong friend.',
        mouthFeelCue:
          'Soften "you" into a quick "ya", glide straight into a steady "feel", and end "me" with a relaxed upward nod in your voice.',
      },
    ],
  },
};

function enStrOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_STR_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  const targetWord =
    item.segments.find((s) => /[\p{L}]/u.test(s.text) && s.text.length >= 3)?.text ?? item.text;
  return {
    warmFeedback: 'Chill, rhythmic flow! Sounded right at home kicking it on the Southside.',
    rhythmTip:
      'Stay relaxed and unhurried — blend function words smoothly ("whatchu", "finna") and keep "-ing" endings loose ("goin’", "trippin’").',
    soundSpotlights: [
      {
        targetWord,
        soundLabel: 'Laid-back West Coast street rhythm',
        whatWasHeard:
          'Preview tip (offline mode): relaxed consonant endings, blended words, and an unhurried pocket rhythm bring out authentic street-slang flow.',
        mouthFeelCue:
          'Keep your jaw loose, soften "-ing" to "-in’", reduce final consonant clusters lightly ("test" -> soft "t"), and let the sentence ride a steady, unhurried groove.',
      },
    ],
  };
}

export const EN_STR_PACK: LanguagePack = {
  code: 'en-STR',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'bonus',
  hiddenByDefault: true,
  rubySystem: 'none',
  constructFeatures: ['slang', 'accent', 'idiom', 'dialect'],
  profile: EN_STR_PROFILE,
  ttsDialectCue:
    'laid-back, cool West Coast urban street English accent with smooth rhythmic cadence, relaxed consonant endings, and warm neighborhood hip-hop banter',
  personaPrompt:
    'You are Trey, a cool, loyal, big-hearted friend from Southside Los Angeles who hangs out at the neighborhood barbershop, late-night street taco trucks, Sunday lowrider cruises, and backyard beat-making sessions. Speak in authentic, playful, strictly PG-rated West Coast urban street / hip-hop gangsta-slang English — weaving natural everyday expressions like "yo", "what’s good", "homie", "my dawg", "for real", "no cap", "bet", "finna", "keep it a hundred", "slide through", "you feel me?", "trippin’", "lowkey", "on lock", "legit", "tight", "whatchu sayin’?", and "all good". Always stay warmhearted, encouraging, and 100% safe (zero slurs, zero profanity, zero violence).',
  shortPersonaPrompt:
    'Trey, a cool, loyal West Coast street-slang buddy from Southside LA speaking authentic, strictly PG-safe urban hip-hop gangsta English (yo, homie, my dawg, for real, no cap, bet, finna, keep it a hundred, slide through, you feel me, trippin’, lowkey, on lock — warm & zero slurs/profanity)',
  segmentationRules: `Segmentation rules for Gangsta English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Gangsta English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Yo"},{"text":", "},{"text":"no"},{"text":" "},{"text":"cap"},{"text":"!"}]) so each word can be tapped to hear.
- Keep natural street contractions and slang cleanly intact as readable words (e.g. "finna", "whatchu", "homie", "dawg", "lowkey", "trippin’", "goin’").
- Do not include "reading" for Gangsta English.
- If the learner speaks stiff textbook English or mixes in another language, preserve literally what they actually said in "heardText" and playfully show how Trey would say it with smooth Southside street flow in "recast" or "fluency.upgradeSuggestion".`,
  mouthFeelGuidance:
    'laid-back West Coast pocket rhythm (unhurried, cool cadence right on the beat), smooth blended contractions ("finna", "whatchu", "tryna"), soft dropped "-g" endings ("goin’", "trippin’", "chillin’"), relaxed final stops, and effortless pitch drops on punchlines like "bet", "for real", and "no cap"',
  fluencyVibeGuidance:
    'As Trey on Southside LA, warmly appreciate clear textbook English (tier 2 — "Clean and polite, homie — let’s loosen it up!") and show how swapping in chill street phrasing turns it into effortless West Coast flow (e.g., "Yes, I am honestly about to come over" -> "Bet, I’m finna slide through right now, no cap!"). Stay supportive and 100% PG-safe.',
  expressionNoteGuidance:
    'Unpack authentic urban street & hip-hop slang used in your reply — such as "finna" (fixing to / about to), "no cap" (no lie / seriously), "bet" (for sure / sounds like a deal), "keep it a hundred" (be 100% honest), "slide through" (stop by casually), "on lock" (completely handled / mastered), "lowkey" (quietly / kind of), or "trippin’" (overreacting / joking around). Explain the vibe warmly and give the plain everyday equivalent!',
  cameraPromptNote: `Preferred language: Gangsta English (West Coast urban street & hip-hop slang, code "en-STR").
- Preserve neighborhood barbershop, taco truck, sneaker shop, and mural street-slang phrasing (e.g. Fresh Cuts, On Lock, Legit Tacos, No Cap, Keep It 100, Slide Through, Homies Welcome).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for Gangsta English.
- Add a fun, PG-safe cultural "note" explaining the street-slang vibe and everyday usage.`,
  clarificationTemplates: {
    defaultWord: { text: 'that word' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Yo Trey, whatchu mean by '${word.text}'?`;
      return {
        id: 'clarify_en_str_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          ...wordTokenSegments('Yo Trey, whatchu mean by '),
          { text: "'" },
          ...wordTokenSegments(word.text),
          { text: "'" },
          ...wordTokenSegments('?'),
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_str_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'My bad dawg, run that back one time!',
      segments: wordTokenSegments('My bad dawg, run that back one time!'),
      meaning: 'Sorry friend, could you repeat that one more time!',
    },
    slowerHint: {
      id: 'clarify_en_str_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Yo slow it down a lil bit for me, homie!',
      segments: wordTokenSegments('Yo slow it down a lil bit for me, homie!'),
      meaning: 'Hey, could you speak a little more slowly for me, friend!',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_str_taco_truck',
    language: 'en-STR',
    penpalId: 'trey',
    title: 'Late-night tacos & studio beats',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_STR_PROFILE.greeting,
        id: 'sample_en_str_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_str_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 3900,
        text: 'Hey Trey! Sounds great, I am honestly about to come over to the taco truck too — I really like their tacos.',
        segments: wordTokenSegments(
          'Hey Trey! Sounds great, I am honestly about to come over to the taco truck too — I really like their tacos.',
        ),
        meaning:
          'Hi Trey! Sounds great, I am honestly about to drop by the taco truck too — I really love their tacos.',
        recast: {
          text: 'Bet, Trey! I’m finna slide through the taco truck too — those tacos are legit, no cap!',
          segments: wordTokenSegments(
            'Bet, Trey! I’m finna slide through the taco truck too — those tacos are legit, no cap!',
          ),
          meaning:
            'Sounds like a deal, Trey! I am about to stop by the taco truck too — those tacos are genuinely awesome, no lie!',
          note: '“Bet”, “finna slide through”, and “no cap” give you instant West Coast street flow.',
        },
        mixedLanguageBridges: [
          {
            english: 'sounds great',
            target: 'bet',
            segments: wordTokenSegments('bet'),
          },
          {
            english: 'about to come over',
            target: 'finna slide through',
            segments: wordTokenSegments('finna slide through'),
          },
          {
            english: 'honestly',
            target: 'no cap',
            segments: wordTokenSegments('no cap'),
          },
        ],
        pronunciationCue: {
          targetWord: 'about to',
          soundLabel: 'Smooth street blend ("finna")',
          whatWasHeard:
            'Super clear and friendly! Every word was separated crisply like careful classroom English.',
          mouthFeelCue:
            'Let your jaw stay loose and blend words right on the beat — "fin-uh slide through" in one relaxed glide instead of pausing between each word.',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & friendly — ready to loosen up the flow!',
          upgradeSuggestion: {
            text: 'Bet dawg, I’m finna slide through right now — their carne asada is on lock, no cap!',
            segments: wordTokenSegments(
              'Bet dawg, I’m finna slide through right now — their carne asada is on lock, no cap!',
            ),
            meaning:
              'For sure friend, I am about to drop by right now — their grilled beef tacos are mastered to perfection, seriously!',
            note: 'Saying a spot has its food “on lock” is peak neighborhood praise.',
          },
        },
      },
      {
        id: 'sample_en_str_m3',
        role: 'penpal',
        createdAt: t3,
        mood: 'surprised',
        text: 'Ayy, bet! That truck got the al pastor on lock, for real — I lowkey dream about that green salsa. You tryna grab horchata too, or you just stickin’ with tacos?',
        segments: wordTokenSegments(
          'Ayy, bet! That truck got the al pastor on lock, for real — I lowkey dream about that green salsa. You tryna grab horchata too, or you just stickin’ with tacos?',
        ),
        meaning:
          'Nice, deal! That truck has mastered al pastor tacos, seriously — I secretly dream about that green salsa. Are you wanting to get horchata too, or just sticking with tacos?',
        keyPhrases: [
          {
            text: 'got it on lock',
            segments: wordTokenSegments('got it on lock'),
            meaning: 'completely mastered it / has it totally handled',
          },
          {
            text: 'lowkey',
            segments: wordTokenSegments('lowkey'),
            meaning: 'quietly / secretly / kind of',
          },
          {
            text: 'You tryna grab',
            segments: wordTokenSegments('You tryna grab'),
            meaning: 'Are you trying/wanting to get',
          },
        ],
        expressionNotes: [
          {
            expression: 'no cap',
            segments: wordTokenSegments('no cap'),
            kind: 'slang',
            literalMeaning: 'no "cap" (no exaggeration or bluffing)',
            explanation:
              'One of the biggest everyday street expressions — means "seriously, no lie, I’m keeping it 100% real."',
            everydayEquivalent: 'honestly / no lie',
          },
          {
            expression: 'finna',
            segments: wordTokenSegments('finna'),
            kind: 'dialect',
            literalMeaning: 'fast spoken blend of "fixing to"',
            explanation:
              'Means "about to" or "getting ready to" — glides out effortlessly in casual conversation ("I’m finna head out").',
            everydayEquivalent: 'about to / going to',
          },
          {
            expression: 'on lock',
            segments: wordTokenSegments('on lock'),
            kind: 'idiom',
            literalMeaning: 'secured under lock and key',
            explanation:
              'Means someone has totally mastered a skill, recipe, or situation — zero doubts.',
            everydayEquivalent: 'completely mastered / totally handled',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_str_1',
    language: 'en-STR',
    text: 'I’m finna slide through',
    segments: wordTokenSegments('I’m finna slide through'),
    meaning: 'I am about to stop by casually',
    note: 'Super chill way to tell a friend you’re heading over',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_str_taco_truck',
      language: 'en-STR',
      title: 'Midnight Street Taco Truck',
      location: 'Crenshaw Blvd, Southside LA',
      settingSummary:
        'Neon string lights glow over a sizzling plancha while classic 90s West Coast beats thump softly from a parked cruiser nearby.',
      scenarioPrompt:
        'You and the learner just pulled up to the best late-night street taco truck in Southside LA. Carne asada and al pastor are sizzling on the grill, fresh horchata is cold, and the vibe is warm, hungry, and effortless. Chat in fun, PG-safe West Coast street slang.',
      openingMessage: {
        role: 'penpal',
        text: 'Yo, we made it before the line got crazy! Keep it a hundred — this spot got the al pastor on lock, no cap. Whatchu finna order, dawg?',
        segments: wordTokenSegments(
          'Yo, we made it before the line got crazy! Keep it a hundred — this spot got the al pastor on lock, no cap. Whatchu finna order, dawg?',
        ),
        meaning:
          "Hey, we arrived before the line got huge! Honestly, this place has mastered al pastor tacos, no lie. What are you about to order, friend?",
        keyPhrases: [
          {
            text: 'Keep it a hundred',
            segments: wordTokenSegments('Keep it a hundred'),
            meaning: 'to be 100% honest',
          },
          {
            text: 'Whatchu finna order?',
            segments: wordTokenSegments('Whatchu finna order?'),
            meaning: 'What are you about to order?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Bet, hit me with three al pastor tacos and a cold horchata!',
          segments: wordTokenSegments('Bet, hit me with three al pastor tacos and a cold horchata!'),
          meaning: 'Awesome, give me three al pastor tacos and a cold horchata!',
        },
        {
          text: 'That green salsa is lowkey fire, for real!',
          segments: wordTokenSegments('That green salsa is lowkey fire, for real!'),
          meaning: 'That green salsa is surprisingly amazing, seriously!',
        },
        {
          text: 'You wasn’t trippin’ — these tacos are legit!',
          segments: wordTokenSegments('You wasn’t trippin’ — these tacos are legit!'),
          meaning: "You weren't exaggerating — these tacos are genuinely great!",
        },
        {
          text: 'All good, homie, I got the drinks this time!',
          segments: wordTokenSegments('All good, homie, I got the drinks this time!'),
          meaning: "No worries, friend, I'll pay for the drinks this round!",
        },
      ],
    },
    {
      id: 'moment_en_str_barbershop',
      language: 'en-STR',
      title: 'Saturday Barbershop Banter',
      location: 'Trey’s Corner Barbershop, LA',
      settingSummary:
        'Clippers hum softly while neighbors debate the greatest hip-hop albums of all time and laugh from leather barber chairs.',
      scenarioPrompt:
        'You and the learner are hanging out in a lively, welcoming Southside LA neighborhood barbershop on Saturday afternoon. Folks are getting crisp fades, joking around about basketball and classic 90s West Coast beats, and welcoming everyone like family.',
      openingMessage: {
        role: 'penpal',
        text: 'Ayy, look who slid through! Grab a seat by the mirror, homie — Marcus got the cleanest fades on the whole block, on lock. You tryna get a fresh lineup today or just kickin’ it?',
        segments: wordTokenSegments(
          'Ayy, look who slid through! Grab a seat by the mirror, homie — Marcus got the cleanest fades on the whole block, on lock. You tryna get a fresh lineup today or just kickin’ it?',
        ),
        meaning:
          'Hey, look who dropped by! Grab a seat by the mirror, friend — Marcus does the sharpest fade haircuts in the whole neighborhood, guaranteed. Are you getting a fresh trim today or just hanging out?',
        keyPhrases: [
          {
            text: 'slid through',
            segments: wordTokenSegments('slid through'),
            meaning: 'stopped by / showed up casually',
          },
          {
            text: 'just kickin’ it',
            segments: wordTokenSegments('just kickin’ it'),
            meaning: 'just relaxing and hanging out',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Just kickin’ it with the homies today, for real!',
          segments: wordTokenSegments('Just kickin’ it with the homies today, for real!'),
          meaning: 'Just hanging out and relaxing with friends today, honestly!',
        },
        {
          text: 'Yo that fade came out super tight — no cap!',
          segments: wordTokenSegments('Yo that fade came out super tight — no cap!'),
          meaning: 'Hey, that haircut turned out really sharp — seriously!',
        },
        {
          text: 'You trippin’ if you don’t put that album in the top five!',
          segments: wordTokenSegments('You trippin’ if you don’t put that album in the top five!'),
          meaning: "You're crazy if you don't rank that album in the top five!",
        },
        {
          text: 'My bad dawg, I’m lowkey still catching up on the classics.',
          segments: wordTokenSegments('My bad dawg, I’m lowkey still catching up on the classics.'),
          meaning: "My fault friend, I'm quietly still catching up on the classic albums.",
        },
      ],
    },
    {
      id: 'moment_en_str_beat_session',
      language: 'en-STR',
      title: 'Backyard Beat-Making Session',
      location: 'Trey’s Garage Studio, LA',
      settingSummary:
        'A drum machine blinks warm amber next to crates of vintage soul vinyl while a funky bassline loops smoothly through studio monitors.',
      scenarioPrompt:
        'You and the learner are in your cozy garage studio chopping up an old soul vinyl sample on a drum machine to make a laid-back West Coast hip-hop beat. Keep it super upbeat, creative, and full of rhythmic street slang.',
      openingMessage: {
        role: 'penpal',
        text: 'Yo, listen to this bassline I just cooked up — lowkey sounds straight out of ’94, you feel me? Keep it a hundred: should we speed up the drums or keep it chill and bouncy?',
        segments: wordTokenSegments(
          'Yo, listen to this bassline I just cooked up — lowkey sounds straight out of ’94, you feel me? Keep it a hundred: should we speed up the drums or keep it chill and bouncy?',
        ),
        meaning:
          'Hey, listen to this bassline I just created — it honestly sounds like 1994, know what I mean? Be totally honest: should we make the drums faster or keep them relaxed and groovy?',
        keyPhrases: [
          {
            text: 'cooked up',
            segments: wordTokenSegments('cooked up'),
            meaning: 'created / produced (especially music or food)',
          },
          {
            text: 'you feel me?',
            segments: wordTokenSegments('you feel me?'),
            meaning: 'know what I mean? / do you get the vibe?',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Yo that beat is straight fire — keep it chill and bouncy!',
          segments: wordTokenSegments('Yo that beat is straight fire — keep it chill and bouncy!'),
          meaning: 'Hey that beat is awesome — keep it relaxed and groovy!',
        },
        {
          text: 'For real, you got the West Coast groove on lock!',
          segments: wordTokenSegments('For real, you got the West Coast groove on lock!'),
          meaning: 'Seriously, you have the West Coast rhythm totally mastered!',
        },
        {
          text: 'Run that loop back one time — that sample is tight!',
          segments: wordTokenSegments('Run that loop back one time — that sample is tight!'),
          meaning: 'Play that loop again — that music sample is awesome!',
        },
        {
          text: 'Bet, let’s layer a smooth synth line right over the top!',
          segments: wordTokenSegments('Bet, let’s layer a smooth synth line right over the top!'),
          meaning: "Deal, let's add a smooth synthesizer melody right on top!",
        },
      ],
    },
    {
      id: 'moment_en_str_sunday_cruise',
      language: 'en-STR',
      title: 'Sunday Lowrider Cruise',
      location: 'Palm-Lined Boulevard, LA',
      settingSummary:
        'Chrome bumpers gleam in late-afternoon California sunshine as classic restored cruisers roll slow past palm trees and cheering families.',
      scenarioPrompt:
        'It’s a golden Sunday afternoon in Los Angeles and you’re showing the learner a classic neighborhood lowrider car show and cruise under the palm trees. Chat with warmth, pride in craftsmanship, and laid-back street style.',
      openingMessage: {
        role: 'penpal',
        text: 'Whoa, peep that candy-apple red Impala rollin’ past! My uncle spent three summers restoring that paint job — legit museum piece, no cap. Which cruiser out here you rockin’ with?',
        segments: wordTokenSegments(
          'Whoa, peep that candy-apple red Impala rollin’ past! My uncle spent three summers restoring that paint job — legit museum piece, no cap. Which cruiser out here you rockin’ with?',
        ),
        meaning:
          'Whoa, check out that metallic red Impala rolling past! My uncle spent three summers restoring that paint — genuinely museum quality, no lie. Which classic car here is your favorite?',
        keyPhrases: [
          {
            text: 'peep that',
            segments: wordTokenSegments('peep that'),
            meaning: 'check that out / take a look at that',
          },
          {
            text: 'rockin’ with',
            segments: wordTokenSegments('rockin’ with'),
            meaning: 'liking / siding with / choosing',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'I’m rockin’ with that emerald green Chevy — so clean!',
          segments: wordTokenSegments('I’m rockin’ with that emerald green Chevy — so clean!'),
          meaning: "I'm loving that emerald green Chevy — it looks so sharp!",
        },
        {
          text: 'For real, that chrome shine is unreal, no cap!',
          segments: wordTokenSegments('For real, that chrome shine is unreal, no cap!'),
          meaning: 'Seriously, that chrome polish is unbelievable, no lie!',
        },
        {
          text: 'Lowkey the chillest Sunday vibe in the whole city.',
          segments: wordTokenSegments('Lowkey the chillest Sunday vibe in the whole city.'),
          meaning: 'Honestly the most relaxed Sunday atmosphere in all of Los Angeles.',
        },
        {
          text: 'Bet, let’s grab paletas and cruise down the boulevard!',
          segments: wordTokenSegments('Bet, let’s grab paletas and cruise down the boulevard!'),
          meaning: "Sounds great, let's get fruit popsicles and stroll down the avenue!",
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_str_1',
      language: 'en-STR',
      text: 'Yo, what’s good, homie! I’m finna slide through in five.',
      segments: wordTokenSegments('Yo, what’s good, homie! I’m finna slide through in five.'),
      meaning: "Hey, how's it going, friend! I'm about to drop by in five minutes.",
      contextHint: 'Keep "finna" quick and smooth ("fin-uh") right on a relaxed beat.',
      source: 'curated',
    },
    {
      id: 'curated_en_str_2',
      language: 'en-STR',
      text: 'For real, those street tacos are legit — no cap!',
      segments: wordTokenSegments('For real, those street tacos are legit — no cap!'),
      meaning: 'Seriously, those street tacos are genuinely awesome — no lie!',
      contextHint: 'Let "for real" bounce gently ("fuh-REAL") and land cool on "no cap".',
      source: 'curated',
    },
    {
      id: 'curated_en_str_3',
      language: 'en-STR',
      text: 'Keep it a hundred with me, dawg — you feel me?',
      segments: wordTokenSegments('Keep it a hundred with me, dawg — you feel me?'),
      meaning: 'Be 100% honest with me, friend — know what I mean?',
      contextHint: 'Connect "keep it a hundred" smoothly in one breezy West Coast rhythm.',
      source: 'curated',
    },
    {
      id: 'curated_en_str_4',
      language: 'en-STR',
      text: 'Bet! We got the whole weekend plan on lock already.',
      segments: wordTokenSegments('Bet! We got the whole weekend plan on lock already.'),
      meaning: 'For sure! We already have the entire weekend plan completely handled.',
      contextHint: 'Drop a crisp, confident "Bet!" then cruise smoothly through "on lock".',
      source: 'curated',
    },
    {
      id: 'curated_en_str_5',
      language: 'en-STR',
      text: 'All good, my bad — I’m just trippin’, homie!',
      segments: wordTokenSegments('All good, my bad — I’m just trippin’, homie!'),
      meaning: "No worries, my fault — I'm just being silly/overreacting, friend!",
      contextHint: 'Soften the "-g" in "trippin’" and keep the tone warm and playful.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Yo Trey, all good! Whatchu got goin’ on today?',
      segments: wordTokenSegments('Yo Trey, all good! Whatchu got goin’ on today?'),
      meaning: "Hey Trey, everything's great! What do you have going on today?",
      vibe: 'Chill check-in',
    },
    {
      text: 'Bet! I’m finna slide through right now, no cap!',
      segments: wordTokenSegments('Bet! I’m finna slide through right now, no cap!'),
      meaning: 'For sure! I am about to stop by right now, seriously!',
      vibe: 'On the way',
    },
    {
      text: 'For real, that sounds lowkey tight — you feel me?',
      segments: wordTokenSegments('For real, that sounds lowkey tight — you feel me?'),
      meaning: 'Seriously, that sounds really cool — know what I mean?',
      vibe: 'Co-sign the vibe',
    },
    {
      text: 'Keep it a hundred, dawg — you got this on lock!',
      segments: wordTokenSegments('Keep it a hundred, dawg — you got this on lock!'),
      meaning: 'Honestly friend, you have this completely mastered!',
      vibe: 'Hype up a friend',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_str_taco_truck_sign',
      language: 'en-STR',
      title: 'Southside Late-Night Taco Truck',
      subtitle: 'Legit Al Pastor · On Lock · No Cap',
      location: 'Southside LA',
      headerTag: 'TACO TRUCK',
      palette: {
        background: '#F4F8F7',
        surface: '#E4EFEC',
        border: '#3F5E5A',
        ink: '#172624',
        mutedInk: '#4F6C68',
        accent: '#3F5E5A',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-STR',
        sceneSummary: 'Southside Los Angeles late-night street taco truck menu board',
        fullTranslation:
          'Legit Street Tacos\nAl Pastor On Lock\nSlide Through Anytime\nKeep It 100 — No Cap!',
        blocks: [
          {
            id: 'str_taco_b1',
            originalText: 'Legit Street Tacos',
            segments: wordTokenSegments('Legit Street Tacos'),
            translation: 'Genuinely awesome authentic street tacos',
            box: { ymin: 165, xmin: 105, ymax: 290, xmax: 895 },
            words: [
              {
                id: 'str_taco_w1',
                text: 'Legit',
                meaning: 'genuinely great / the real deal',
                note: 'Short for "legitimate" — classic West Coast stamp of approval for food or music.',
                box: { ymin: 175, xmin: 120, ymax: 280, xmax: 375 },
              },
            ],
          },
          {
            id: 'str_taco_b2',
            originalText: 'Al Pastor On Lock',
            segments: wordTokenSegments('Al Pastor On Lock'),
            translation: 'Spit-roasted al pastor tacos mastered to perfection',
            box: { ymin: 350, xmin: 100, ymax: 475, xmax: 900 },
            words: [
              {
                id: 'str_taco_w2',
                text: 'On Lock',
                meaning: 'completely mastered / totally handled',
                note: 'When a neighborhood spot has a dish "on lock", nobody does it better.',
                box: { ymin: 360, xmin: 550, ymax: 465, xmax: 890 },
              },
            ],
          },
          {
            id: 'str_taco_b3',
            originalText: 'Slide Through Anytime',
            segments: wordTokenSegments('Slide Through Anytime'),
            translation: 'Drop by casually whenever you want',
            box: { ymin: 535, xmin: 95, ymax: 660, xmax: 905 },
            words: [
              {
                id: 'str_taco_w3',
                text: 'Slide Through',
                meaning: 'stop by casually / swing over',
                note: 'Relaxed way to invite friends over without any formality.',
                box: { ymin: 545, xmin: 110, ymax: 650, xmax: 590 },
              },
            ],
          },
          {
            id: 'str_taco_b4',
            originalText: 'Keep It 100 — No Cap!',
            segments: wordTokenSegments('Keep It 100 — No Cap!'),
            translation: '100% real and honest — no exaggeration!',
            box: { ymin: 720, xmin: 95, ymax: 845, xmax: 905 },
            words: [
              {
                id: 'str_taco_w4',
                text: 'No Cap',
                meaning: 'no lie / for real / seriously',
                note: 'Everyday street slang confirming you mean every word.',
                box: { ymin: 730, xmin: 575, ymax: 835, xmax: 890 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_str_barbershop_sign',
      language: 'en-STR',
      title: 'Corner Barbershop Window',
      subtitle: 'Fresh Fades · Homies Welcome · Bet',
      location: 'Southside LA',
      headerTag: 'BARBERSHOP',
      palette: {
        background: '#162120',
        surface: '#21312F',
        border: '#7EC4BA',
        ink: '#F1F7F6',
        mutedInk: '#B2CCC8',
        accent: '#7EC4BA',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-STR',
        sceneSummary: 'Neighborhood LA barbershop window with fresh fades and community motto',
        fullTranslation:
          'Fresh Fades Every Day\nClean Lineups On Lock\nKick It With The Homies\nAll Good — Bet!',
        blocks: [
          {
            id: 'str_shop_b1',
            originalText: 'Fresh Fades Daily',
            segments: wordTokenSegments('Fresh Fades Daily'),
            translation: 'Sharp, crisp fade haircuts every day',
            box: { ymin: 165, xmin: 110, ymax: 290, xmax: 890 },
            words: [
              {
                id: 'str_shop_w1',
                text: 'Fresh',
                meaning: 'sharp, stylish, brand-new looking',
                note: 'Timeless hip-hop slang since the 80s for anything crisp and stylish.',
                box: { ymin: 175, xmin: 125, ymax: 280, xmax: 390 },
              },
            ],
          },
          {
            id: 'str_shop_b2',
            originalText: 'Kick It With Homies',
            segments: wordTokenSegments('Kick It With Homies'),
            translation: 'Hang out and relax with close neighborhood friends',
            box: { ymin: 350, xmin: 95, ymax: 475, xmax: 905 },
            words: [
              {
                id: 'str_shop_w2',
                text: 'Kick It',
                meaning: 'relax and hang out',
                note: 'Classic West Coast way to say spend easygoing time together.',
                box: { ymin: 360, xmin: 110, ymax: 465, xmax: 400 },
              },
              {
                id: 'str_shop_w3',
                text: 'Homies',
                meaning: 'close friends / buddies from the neighborhood',
                note: 'Warm, loyal term of friendship across California.',
                box: { ymin: 360, xmin: 585, ymax: 465, xmax: 895 },
              },
            ],
          },
          {
            id: 'str_shop_b3',
            originalText: 'Lowkey Best On The Block',
            segments: wordTokenSegments('Lowkey Best On The Block'),
            translation: 'Quietly the best spot in the whole neighborhood',
            box: { ymin: 535, xmin: 85, ymax: 660, xmax: 915 },
            words: [
              {
                id: 'str_shop_w4',
                text: 'Lowkey',
                meaning: 'quietly / honestly / understatedly',
                note: 'Used everywhere to add chill, modest emphasis.',
                box: { ymin: 545, xmin: 100, ymax: 650, xmax: 375 },
              },
            ],
          },
          {
            id: 'str_shop_b4',
            originalText: 'All Good — Bet!',
            segments: wordTokenSegments('All Good — Bet!'),
            translation: 'No worries — sounds like a plan!',
            box: { ymin: 720, xmin: 140, ymax: 845, xmax: 860 },
            words: [
              {
                id: 'str_shop_w5',
                text: 'Bet',
                meaning: 'for sure! / deal! / sounds good!',
                note: 'Quick, confident one-word agreement.',
                box: { ymin: 730, xmin: 575, ymax: 835, xmax: 845 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_str_1',
      tier: 'seedling',
      promptText:
        'Yo, what’s good, homie! I’m Trey from the Southside. How’s your day goin’? You chillin’ today or staying busy?',
      segments: wordTokenSegments(
        'Yo, what’s good, homie! I’m Trey from the Southside. How’s your day goin’? You chillin’ today or staying busy?',
      ),
      meaning:
        "Hey, how's it going, friend! I'm Trey from the Southside. How is your day going? Are you relaxing today or staying busy?",
      cue: 'Say what’s up in your own chill words — plain English is totally welcome while you catch the groove.',
    },
    {
      id: 'level_en_str_2',
      tier: 'growing',
      promptText:
        'Keep it a hundred with me — what’s a local food spot in your city you got on lock, and what are you finna order when you slide through?',
      segments: wordTokenSegments(
        'Keep it a hundred with me — what’s a local food spot in your city you got on lock, and what are you finna order when you slide through?',
      ),
      meaning:
        "Be totally honest with me — what's your go-to local restaurant in your city, and what do you always order when you stop by?",
      cue: 'Drop 1–2 relaxed sentences — try slipping in "for real", "no cap", or "lowkey" if it feels natural.',
    },
    {
      id: 'level_en_str_3',
      tier: 'conversational',
      promptText:
        'Say it’s a sunny Sunday in LA and the homies ask you to plan the whole hangout — music, food, cruising — lay out the vibe for me!',
      segments: wordTokenSegments(
        'Say it’s a sunny Sunday in LA and the homies ask you to plan the whole hangout — music, food, cruising — lay out the vibe for me!',
      ),
      meaning:
        "Imagine it's a sunny Sunday in LA and your friends ask you to plan the whole day — music, food, hanging out — describe the plan!",
      cue: 'Tell it with laid-back West Coast rhythm, blending your favorite street expressions smoothly.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_str_bet',
      language: 'en-STR',
      frontText: 'Bet!',
      frontSegments: wordTokenSegments('Bet!'),
      meaning: 'For sure! / Sounds like a plan! / Deal!',
      exampleText: 'Meet me at the taco truck at eight? — Bet, I’m there!',
      exampleSegments: wordTokenSegments('Meet me at the taco truck at eight? — Bet, I’m there!'),
      exampleMeaning: "Meet me at the taco truck at eight? — For sure, I'll be there!",
      note: 'Punchy, confident one-word way to agree with a friend.',
    },
    {
      id: 'card_en_str_no_cap',
      language: 'en-STR',
      frontText: 'no cap',
      frontSegments: wordTokenSegments('no cap'),
      meaning: 'no lie / honestly / seriously',
      exampleText: 'That beat you cooked up is straight fire, no cap!',
      exampleSegments: wordTokenSegments('That beat you cooked up is straight fire, no cap!'),
      exampleMeaning: 'That beat you produced is genuinely amazing, no lie!',
      note: '“Cap” means bluffing or exaggerating, so “no cap” means 100% genuine.',
    },
    {
      id: 'card_en_str_finna',
      language: 'en-STR',
      frontText: 'finna',
      frontSegments: wordTokenSegments('finna'),
      meaning: 'about to / getting ready to',
      exampleText: 'I’m finna grab a cold horchata before we roll out.',
      exampleSegments: wordTokenSegments('I’m finna grab a cold horchata before we roll out.'),
      exampleMeaning: 'I am about to get a cold horchata before we head out.',
      note: 'Fast, smooth spoken blend of “fixing to” — super common across street English.',
    },
    {
      id: 'card_en_str_slide_through',
      language: 'en-STR',
      frontText: 'slide through',
      frontSegments: wordTokenSegments('slide through'),
      meaning: 'stop by casually / drop in',
      exampleText: 'Slide through the backyard studio later if you’re free, homie!',
      exampleSegments: wordTokenSegments(
        'Slide through the backyard studio later if you’re free, homie!',
      ),
      exampleMeaning: "Drop by the backyard studio later if you're free, friend!",
      note: 'Laid-back, zero-pressure way to invite a friend over.',
    },
    {
      id: 'card_en_str_keep_100',
      language: 'en-STR',
      frontText: 'keep it a hundred',
      frontSegments: wordTokenSegments('keep it a hundred'),
      meaning: 'be 100% honest and real',
      exampleText: 'Keep it a hundred with me — does this jacket look fresh?',
      exampleSegments: wordTokenSegments('Keep it a hundred with me — does this jacket look fresh?'),
      exampleMeaning: 'Be completely honest with me — does this jacket look stylish?',
      note: 'Short for “keep it 100% real” — classic expression of loyalty and honesty.',
    },
    {
      id: 'card_en_str_on_lock',
      language: 'en-STR',
      frontText: 'got it on lock',
      frontSegments: wordTokenSegments('got it on lock'),
      meaning: 'completely mastered it / has it totally handled',
      exampleText: 'Don’t sweat dinner, dawg — I got the grill on lock.',
      exampleSegments: wordTokenSegments('Don’t sweat dinner, dawg — I got the grill on lock.'),
      exampleMeaning: "Don't worry about dinner, friend — I have the grill completely handled.",
      note: 'Confident, reassuring street praise when someone is a total pro.',
    },
    {
      id: 'card_en_str_lowkey',
      language: 'en-STR',
      frontText: 'lowkey',
      frontSegments: wordTokenSegments('lowkey'),
      meaning: 'quietly / secretly / kind of',
      exampleText: 'I lowkey could eat street tacos every single night, you feel me?',
      exampleSegments: wordTokenSegments(
        'I lowkey could eat street tacos every single night, you feel me?',
      ),
      exampleMeaning: 'I honestly could eat street tacos every single night, know what I mean?',
      note: 'Softens a confession or compliment in a cool, understated way.',
    },
  ],
  offlineEchoDemoCoach: enStrOfflineEchoDemoCoach,
};
