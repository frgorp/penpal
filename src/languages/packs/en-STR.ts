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

const EN_STR_PROFILE: PenpalProfile = {
  id: 'trey',
  language: 'en-STR',
  name: 'Trey',
  nativeName: 'Trey',
  languageLabel: 'Southside English',
  nativeLanguageLabel: 'Southside English',
  city: 'Southside LA',
  gender: 'male',
  speechLocale: 'en-US',
  geminiVoiceName: 'Fenrir',
  accent: '#3F5E5A',
  accentDark: '#7EC4BA',
  accentSoft: '#EBF4F2',
  accentSoftDark: '#1A2D2B',
  monogram: 'Tr',
  bio: 'Hangs out by the corner barbershop and late-night taco truck on Southside LA. Loves laid-back West Coast beats, Sunday cruiser meetups, and keeping it real with friends on the block.',
  starterPromptHint:
    'Talk chill like we’re kickin’ it on the block — plain English works too, homie, all good.',
  greeting: {
    role: 'penpal',
    text: 'Yo, what’s good, homie! I’m Trey out here on the Southside. I’m about to slide through the taco truck in a minute — you trying to grab a bite or just chill today? You feel me?',
    segments: annotatePhonetics(
      'Yo, what’s good, homie! I’m Trey out here on the Southside. I’m about to slide through the taco truck in a minute — you trying to grab a bite or just chill today? You feel me?',
      {
        'about to': 'bout-ta',
        'trying to': 'try-na',
        just: 'jus’',
        chill: 'cheel',
        'you feel me': 'ya feel me',
      },
    ),
    meaning:
      "Hey, how's it going, friend! I'm Trey out here in Southside LA. I'm about to drop by the taco truck in a moment — are you wanting to get something to eat or just relax today? Know what I mean?",
    keyPhrases: [
      {
        text: 'Yo, what’s good, homie!',
        segments: wordTokenSegments('Yo, what’s good, homie!'),
        meaning: "Hey, how's it going, close friend!",
      },
      {
        text: 'about to slide through',
        segments: wordTokenSegments('about to slide through'),
        meaning: 'about to stop by / drop in casually (spoken "bout-ta slide through")',
      },
      {
        text: 'you feel me?',
        segments: wordTokenSegments('you feel me?'),
        meaning: 'know what I mean? / do you get the vibe?',
      },
    ],
  },
};

const EN_STR_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_str_1: {
    warmFeedback: 'Smooth and unhurried! That sounded straight out of a sunny Southside LA hangout.',
    rhythmTip:
      'Keep "Yo, what’s good" relaxed and low-key, then link "about to" into one light beat ("bout-ta") right into "slide through".',
    soundSpotlights: [
      {
        targetWord: 'about to',
        soundLabel: 'Linked contraction ("bout-ta")',
        whatWasHeard:
          'Super clear! You separated "about" and "to" with two crisp "t" puffs instead of linking them on one beat.',
        mouthFeelCue:
          'Drop the opening "a-" lightly and blend "bout" directly into a relaxed "ta" ("bout-ta") with minimal jaw movement so the phrase glides right in the pocket.',
      },
    ],
  },
  curated_en_str_2: {
    warmFeedback: 'Calm West Coast confidence! You landed "for real" and "right" smoothly in rhythm.',
    rhythmTip:
      'Toss "for" out light ("fuh-REAL") and let your pitch step gently downward instead of jumping up at the end.',
    soundSpotlights: [
      {
        targetWord: 'for real',
        soundLabel: 'Rhythmic downstep & relaxed "for"',
        whatWasHeard:
          'Great energy! Leaning calmly onto "real" and letting pitch step slightly down gives it that effortless LA cadence.',
        mouthFeelCue:
          'Keep "for" super quick and soft ("fuh-"), then settle onto "real" with loose lips and a cool, steady downward pitch step.',
      },
    ],
  },
  curated_en_str_3: {
    warmFeedback: 'Clean, steady delivery! That "you feel me?" rolled off super natural.',
    rhythmTip:
      'Connect "keep it a hundred" smoothly on one breath ("keep-id-uh-hun-dred") with a gentle upward nod on "you feel me?".',
    soundSpotlights: [
      {
        targetWord: 'you feel me',
        soundLabel: 'Expressive tag cadence ("ya feel me?")',
        whatWasHeard:
          'Nice vibe! Softening "you" to a quick "ya" makes the tag sound warm and conversational instead of stiff.',
        mouthFeelCue:
          'Relax "you" into a breezy "ya", glide straight into a steady "feel", and lift your voice just a hair on "me" like checking in with a close friend.',
      },
    ],
  },
  curated_en_str_4: {
    warmFeedback: 'Grounded and effortless! You kept the whole sentence riding one smooth West Coast tempo.',
    rhythmTip:
      'Soften the "t" at the end of "just" before "chill" ("jus’ cheel") and reduce "going to" to a breezy "gon’".',
    soundSpotlights: [
      {
        targetWord: 'going to',
        soundLabel: 'Smooth West Coast reduction ("gon’")',
        whatWasHeard:
          'Really clear! Saying every syllable of "going to" slowed down the middle of the sentence a touch.',
        mouthFeelCue:
          'Let "going to" contract smoothly to a single relaxed beat ("gon’") with your jaw loose, keeping your rhythm unhurried and even.',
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
    'laid-back, grounded Southside Los Angeles / SoCal urban English accent with smooth unhurried West Coast pocket rhythm, relaxed final consonant clusters, smooth contractions, and steady downstep intonation',
  personaPrompt:
    'You are Trey, a cool, grounded, big-hearted friend from Southside Los Angeles (neighborhood barbershops, late-night street taco trucks, Sunday cruisers, and backyard beat-making are just background flavor — talk about whatever your friend brings up!). Speak in ONE cohesive, authentic, strictly PG-rated contemporary LA / SoCal urban neighborhood voice — prioritizing real West Coast cadence, unhurried rhythm, and everyday natural speech ("yo", "what’s good", "homie", "for real", "for sure", "bet", "all good", "slide through", "kick it", "on lock", "you feel me?", "legit", "my bad", plus smooth spoken contractions like "gon’", "bout to", "tryna", and occasional "finna"/"lowkey"/"keep it a hundred" without cramming jarring meme buzzwords). Always stay warmhearted, encouraging, and 100% safe (zero slurs, zero profanity, zero violence).',
  shortPersonaPrompt:
    'Trey, a grounded, laid-back friend from Southside LA speaking cohesive contemporary West Coast urban English (smooth cadence, gon’/bout-ta/tryna contractions, for real, slide through, kick it, on lock, you feel me, all good — warm & 100% PG-safe)',
  segmentationRules: `Segmentation rules for Southside English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Southside English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Yo"},{"text":", "},{"text":"for"},{"text":" "},{"text":"real"},{"text":"!"}]) so each word can be tapped to hear.
- Keep natural contractions cleanly intact as readable words (e.g. "gon’", "tryna", "finna", "homie", "goin’", "kickin’").
- Optional phonetic "reading" hints may appear only on 1–3 key cadence/contraction spots (e.g. "going to" -> "gon'", "about to" -> "bout-ta", "trying to" -> "try-na"); omit "reading" on ordinary words.
- If the learner speaks stiff textbook English or mixes in another language, preserve literally what they actually said in "heardText" and playfully show how Trey would say it with smooth Southside LA flow in "recast" or "fluency.upgradeSuggestion".`,
  mouthFeelGuidance:
    'steady unhurried West Coast pocket rhythm (riding the beat calmly instead of rushing), final consonant cluster softening before consonants ("just / cold / fast" -> "jus’ / col’ / fas’"), relaxed SoCal vowel glide ("right" -> smooth "rah-t", "chill" -> relaxed "cheel" with loose jaw), smooth spoken contractions ("going to" -> "gon’", "about to" -> "bout-ta", "trying to" -> "try-na"), rhythmic downstep intonation across stressed beats, soft dropped "-g" endings ("goin’", "kickin’"), and expressive check-in/affirmation tag emphasis ("you feel me?", "for sure", "bet")',
  userAccentGuide:
    'Southside LA urban English is all about an unhurried, grounded West Coast pocket: soften final consonant clusters ("just" → jus’, "cold" → col’), keep your jaw loose on relaxed vowels ("right" → rah-t, "chill" → cheel), link helper verbs smoothly ("going to" → gon’, "about to" → bout-ta, "trying to" → try-na), let pitch step steadily downward on statements, and land tags like "you feel me?" or "for sure" with easy confidence.',
  dialectStarterMarkers: [
    'for real',
    'all good',
    'slide through',
    'bet',
    'tryna',
    'you feel me',
  ],
  fluencyVibeGuidance:
    'As Trey on Southside LA, warmly appreciate clear textbook English (tier 2 — "Clean and polite, homie — let’s loosen the groove!") and show how smoothing contractions and West Coast rhythm turns it into effortless neighborhood flow (e.g., "Yes, I am honestly about to come over" -> "For sure, I’m bout to slide through right now, for real!"). Stay grounded, supportive, and 100% PG-safe.',
  expressionNoteGuidance:
    'Unpack authentic West Coast urban phrasing and cadence choices used in your reply — such as "slide through" (stop by casually), "on lock" (completely handled / mastered), "bet" (for sure / deal), "kick it" (hang out and relax), "for real" (honestly / seriously), "bout-ta / tryna / gon’" (smooth spoken contractions), or "you feel me?" (know what I mean?). Explain both the rhythm and everyday equivalent warmly!',
  cameraPromptNote: `Preferred language: Southside English (grounded LA / SoCal urban English, code "en-STR").
- Preserve neighborhood barbershop, taco truck, sneaker shop, and mural phrasing (e.g. Fresh Fades, On Lock, Legit Street Tacos, Slide Through, Keep It 100, For Real, Homies Welcome).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" on Camera Lens word overlays.
- Add a warm, PG-safe cultural "note" explaining the LA neighborhood vibe and spoken cadence.`,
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
        text: 'Hey Trey! Sounds great, I am honestly about to come over to the taco truck too — I am going to order al pastor.',
        segments: annotatePhonetics(
          'Hey Trey! Sounds great, I am honestly about to come over to the taco truck too — I am going to order al pastor.',
          { 'about to': 'bout-ta', 'going to': "gon'" },
        ),
        meaning:
          'Hi Trey! Sounds great, I am honestly about to drop by the taco truck too — I am going to order al pastor.',
        recast: {
          text: 'Bet, Trey! I’m about to slide through the taco truck too — I’m going to grab some al pastor, for real.',
          segments: annotatePhonetics(
            'Bet, Trey! I’m about to slide through the taco truck too — I’m going to grab some al pastor, for real.',
            { 'about to': 'bout-ta', 'going to': "gon'", 'for real': 'fuh-real' },
          ),
          meaning:
            'For sure, Trey! I am about to stop by the taco truck too — I am going to get some al pastor, seriously.',
          note: 'Blending "about to" ("bout-ta") and "going to" ("gon’") with "slide through" gives you smooth, grounded LA cadence.',
        },
        mixedLanguageBridges: [
          {
            english: 'sounds great',
            target: 'bet',
            segments: wordTokenSegments('bet'),
          },
          {
            english: 'come over',
            target: 'slide through',
            segments: wordTokenSegments('slide through'),
          },
          {
            english: 'honestly',
            target: 'for real',
            segments: wordTokenSegments('for real'),
          },
        ],
        pronunciationCue: {
          targetWord: 'about to',
          soundLabel: 'Linked West Coast reduction ("bout-ta")',
          whatWasHeard:
            'Super clear and friendly! You separated "about" and "to" with two distinct "t" puffs and a tiny stop in between.',
          mouthFeelCue:
            'Drop the opening "a-" lightly and link "bout" straight into a relaxed "ta" on one smooth tap ("bout-ta") — zero pause between words so the line rides a calm SoCal beat.',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & friendly — let’s smooth out the groove!',
          upgradeSuggestion: {
            text: 'For sure, homie — I’m bout to slide through right now, their al pastor is on lock!',
            segments: annotatePhonetics(
              'For sure, homie — I’m bout to slide through right now, their al pastor is on lock!',
              { 'bout to': 'bout-ta', right: 'rah-t' },
            ),
            meaning:
              'Definitely friend — I am about to stop by right now, their al pastor tacos are mastered to perfection!',
            note: 'Saying a spot has its food “on lock” with a calm downward pitch drop sounds effortlessly LA.',
          },
        },
      },
      {
        id: 'sample_en_str_m3',
        role: 'penpal',
        createdAt: t3,
        mood: 'surprised',
        text: 'Ayy, for sure! That truck got the al pastor on lock, for real — I’m always trying to grab extra green salsa. We’re going to beat the line if we head over right now — you trying to get cold horchata too?',
        segments: annotatePhonetics(
          'Ayy, for sure! That truck got the al pastor on lock, for real — I’m always trying to grab extra green salsa. We’re going to beat the line if we head over right now — you trying to get cold horchata too?',
          {
            'for real': 'fuh-real',
            'trying to': 'try-na',
            'going to': "gon'",
            right: 'rah-t',
            cold: 'col’',
          },
        ),
        meaning:
          'Nice, definitely! That truck has mastered al pastor tacos, seriously — I always try to get extra green salsa. We will beat the line if we head over right now — do you want cold horchata too?',
        keyPhrases: [
          {
            text: 'got it on lock',
            segments: wordTokenSegments('got it on lock'),
            meaning: 'completely mastered it / has it totally handled',
          },
          {
            text: 'trying to grab',
            segments: wordTokenSegments('trying to grab'),
            meaning: 'wanting / planning to get (glides smoothly as "try-na grab")',
          },
          {
            text: 'for real',
            segments: wordTokenSegments('for real'),
            meaning: 'seriously / honestly (spoken "fuh-real" with a calm downstep)',
          },
        ],
        expressionNotes: [
          {
            expression: 'going to / trying to',
            segments: wordTokenSegments('going to / trying to'),
            kind: 'accent',
            literalMeaning: 'spoken West Coast blends "gon’" and "try-na"',
            explanation:
              'In relaxed LA neighborhood speech, "going to" glides down to one quick beat ("gon’") and "trying to" links smoothly as "try-na" — keeping your tempo steady without rushing.',
            everydayEquivalent: 'spoken smoothly as "gon’" / "try-na"',
          },
          {
            expression: 'on lock',
            segments: wordTokenSegments('on lock'),
            kind: 'idiom',
            literalMeaning: 'secured under lock and key',
            explanation:
              'Means someone has totally mastered a skill, recipe, or neighborhood spot — zero doubts.',
            everydayEquivalent: 'completely mastered / totally handled',
          },
          {
            expression: 'slide through',
            segments: wordTokenSegments('slide through'),
            kind: 'slang',
            literalMeaning: 'glide casually past and stop in',
            explanation:
              'Easygoing West Coast way to say stop by or drop in without making plans feel stiff or formal.',
            everydayEquivalent: 'drop by / stop over',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_str_1',
    language: 'en-STR',
    text: 'I’m bout to slide through',
    segments: wordTokenSegments('I’m bout to slide through'),
    meaning: 'I am about to stop by casually',
    note: 'Relaxed Southside LA rhythm ("bout-ta slide through") for telling a friend you’re heading over',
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
        text: 'Yo, we made it right before the line got long! Keep it real — this spot got the al pastor on lock, for sure. What are you about to order, homie?',
        segments: wordTokenSegments(
          'Yo, we made it right before the line got long! Keep it real — this spot got the al pastor on lock, for sure. What are you about to order, homie?',
        ),
        meaning:
          'Hey, we arrived just before the line got long! Honestly, this place has mastered al pastor tacos, definitely. What are you about to order, friend?',
        keyPhrases: [
          {
            text: 'Keep it real',
            segments: wordTokenSegments('Keep it real'),
            meaning: 'to be completely honest',
          },
          {
            text: 'about to order',
            segments: wordTokenSegments('about to order'),
            meaning: 'just about to order (spoken smoothly as "bout-ta order")',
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
          text: 'That green salsa is legit, for real!',
          segments: wordTokenSegments('That green salsa is legit, for real!'),
          meaning: 'That green salsa is genuinely amazing, seriously!',
        },
        {
          text: 'You weren’t joking — these tacos hit the spot!',
          segments: wordTokenSegments('You weren’t joking — these tacos hit the spot!'),
          meaning: 'You were completely right — these tacos are awesome!',
        },
        {
          text: 'All good, homie, I got the drinks this round!',
          segments: wordTokenSegments('All good, homie, I got the drinks this round!'),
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
        'Clippers hum softly while neighbors debate the greatest West Coast albums and laugh from leather barber chairs.',
      scenarioPrompt:
        'You and the learner are hanging out in a lively, welcoming Southside LA neighborhood barbershop on Saturday afternoon. Folks are getting crisp fades, joking around about basketball and classic West Coast beats, and welcoming everyone like family.',
      openingMessage: {
        role: 'penpal',
        text: 'Ayy, look who slid through! Grab a seat by the mirror, homie — Marcus got the cleanest fades on the whole block, on lock. You trying to get a fresh lineup today or just kickin’ it?',
        segments: wordTokenSegments(
          'Ayy, look who slid through! Grab a seat by the mirror, homie — Marcus got the cleanest fades on the whole block, on lock. You trying to get a fresh lineup today or just kickin’ it?',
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
          text: 'Yo that fade came out super clean — for sure!',
          segments: wordTokenSegments('Yo that fade came out super clean — for sure!'),
          meaning: 'Hey, that haircut turned out really sharp — definitely!',
        },
        {
          text: 'That album’s easily top five all time, you feel me?',
          segments: wordTokenSegments('That album’s easily top five all time, you feel me?'),
          meaning: 'That album is definitely top five of all time, know what I mean?',
        },
        {
          text: 'My bad homie, I’m still catching up on the classics.',
          segments: wordTokenSegments('My bad homie, I’m still catching up on the classics.'),
          meaning: "My fault friend, I'm still catching up on the classic albums.",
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
        'You and the learner are in your cozy garage studio chopping up an old soul vinyl sample on a drum machine to make a laid-back West Coast hip-hop beat. Keep it upbeat, creative, and grounded in smooth LA rhythm.',
      openingMessage: {
        role: 'penpal',
        text: 'Yo, listen to this bassline I just cooked up — got that warm sunny LA bounce, you feel me? Keep it a hundred: should we speed up the drums or keep it chill and laid-back?',
        segments: wordTokenSegments(
          'Yo, listen to this bassline I just cooked up — got that warm sunny LA bounce, you feel me? Keep it a hundred: should we speed up the drums or keep it chill and laid-back?',
        ),
        meaning:
          'Hey, listen to this bassline I just created — it has a warm sunny LA groove, know what I mean? Be totally honest: should we make the drums faster or keep them relaxed and chill?',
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
          text: 'That beat is super smooth — keep it chill and laid-back!',
          segments: wordTokenSegments('That beat is super smooth — keep it chill and laid-back!'),
          meaning: 'That beat is really smooth — keep it relaxed and groovy!',
        },
        {
          text: 'For real, you got the West Coast groove on lock!',
          segments: wordTokenSegments('For real, you got the West Coast groove on lock!'),
          meaning: 'Seriously, you have the West Coast rhythm totally mastered!',
        },
        {
          text: 'Run that loop back one time — that sample sounds clean!',
          segments: wordTokenSegments('Run that loop back one time — that sample sounds clean!'),
          meaning: 'Play that loop again — that music sample sounds awesome!',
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
        'It’s a golden Sunday afternoon in Los Angeles and you’re showing the learner a classic neighborhood cruiser show along the palm-lined boulevard. Chat with warmth, pride in craftsmanship, and steady SoCal rhythm.',
      openingMessage: {
        role: 'penpal',
        text: 'Whoa, check out that candy-apple red Impala rollin’ past! My uncle spent three summers restoring that paint job — legit museum piece, for real. Which cruiser out here you feeling?',
        segments: wordTokenSegments(
          'Whoa, check out that candy-apple red Impala rollin’ past! My uncle spent three summers restoring that paint job — legit museum piece, for real. Which cruiser out here you feeling?',
        ),
        meaning:
          'Whoa, look at that metallic red Impala rolling past! My uncle spent three summers restoring that paint — genuinely museum quality, seriously. Which classic car here do you like best?',
        keyPhrases: [
          {
            text: 'rollin’ past',
            segments: wordTokenSegments('rollin’ past'),
            meaning: 'cruising slowly past (relaxed "-in’" ending)',
          },
          {
            text: 'you feeling',
            segments: wordTokenSegments('you feeling'),
            meaning: 'liking / connecting with',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'I’m feeling that emerald green Chevy — super clean!',
          segments: wordTokenSegments('I’m feeling that emerald green Chevy — super clean!'),
          meaning: "I'm loving that emerald green Chevy — it looks so sharp!",
        },
        {
          text: 'For real, that chrome shine is unreal!',
          segments: wordTokenSegments('For real, that chrome shine is unreal!'),
          meaning: 'Seriously, that chrome polish is unbelievable!',
        },
        {
          text: 'Honestly the chillest Sunday vibe in the whole city.',
          segments: wordTokenSegments('Honestly the chillest Sunday vibe in the whole city.'),
          meaning: 'Genuinely the most relaxed Sunday atmosphere in all of Los Angeles.',
        },
        {
          text: 'For sure, let’s grab cold paletas and walk the boulevard!',
          segments: wordTokenSegments('For sure, let’s grab cold paletas and walk the boulevard!'),
          meaning: "Sounds great, let's get cold fruit popsicles and stroll down the avenue!",
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_str_1',
      language: 'en-STR',
      text: 'Yo, what’s good, homie! I’m about to slide through in five.',
      segments: annotatePhonetics('Yo, what’s good, homie! I’m about to slide through in five.', {
        'about to': 'bout-ta',
      }),
      meaning: "Hey, how's it going, friend! I'm about to drop by in five minutes.",
      contextHint: 'Link "about to" smoothly on one relaxed beat ("bout-ta") right into "slide through".',
      source: 'curated',
    },
    {
      id: 'curated_en_str_2',
      language: 'en-STR',
      text: 'For real, those street tacos hit right every time!',
      segments: annotatePhonetics('For real, those street tacos hit right every time!', {
        'for real': 'fuh-real',
        right: 'rah-t',
      }),
      meaning: 'Seriously, those street tacos taste amazing every single time!',
      contextHint: 'Toss "for" out light ("fuh-REAL") and keep a relaxed vowel glide on "right".',
      source: 'curated',
    },
    {
      id: 'curated_en_str_3',
      language: 'en-STR',
      text: 'Keep it a hundred with me, homie — you feel me?',
      segments: annotatePhonetics('Keep it a hundred with me, homie — you feel me?', {
        'you feel me': 'ya feel me',
      }),
      meaning: 'Be 100% honest with me, friend — know what I mean?',
      contextHint: 'Connect "keep it a hundred" smoothly in one breezy West Coast rhythm.',
      source: 'curated',
    },
    {
      id: 'curated_en_str_4',
      language: 'en-STR',
      text: 'We’re going to just chill by the coast and grab cold drinks.',
      segments: annotatePhonetics('We’re going to just chill by the coast and grab cold drinks.', {
        'going to': "gon'",
        just: 'jus’',
        chill: 'cheel',
        cold: 'col’',
      }),
      meaning: 'We are going to just relax by the coast and get cold drinks.',
      contextHint: 'Practice "going to → gon’", softened clusters ("jus’", "col’"), and relaxed "chill".',
      source: 'curated',
    },
    {
      id: 'curated_en_str_5',
      language: 'en-STR',
      text: 'All good, my bad — you trying to grab tacos later?',
      segments: annotatePhonetics('All good, my bad — you trying to grab tacos later?', {
        all: 'awl',
        'trying to': 'try-na',
      }),
      meaning: 'No worries, my fault — do you want to get tacos later?',
      contextHint: 'Keep "all good" calm and steady, then link "trying to" smoothly as "try-na".',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Yo Trey, all good! What you got goin’ on today?',
      segments: wordTokenSegments('Yo Trey, all good! What you got goin’ on today?'),
      meaning: "Hey Trey, everything's great! What do you have going on today?",
      vibe: 'Chill check-in',
    },
    {
      text: 'Bet! I’m bout to slide through right now, for real!',
      segments: wordTokenSegments('Bet! I’m bout to slide through right now, for real!'),
      meaning: 'For sure! I am about to stop by right now, seriously!',
      vibe: 'On the way',
    },
    {
      text: 'For real, that sounds super chill — you feel me?',
      segments: wordTokenSegments('For real, that sounds super chill — you feel me?'),
      meaning: 'Seriously, that sounds really relaxing — know what I mean?',
      vibe: 'Co-sign the vibe',
    },
    {
      text: 'For sure, homie — you got this whole thing on lock!',
      segments: wordTokenSegments('For sure, homie — you got this whole thing on lock!'),
      meaning: 'Definitely friend — you have this completely mastered!',
      vibe: 'Hype up a friend',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_str_taco_truck_sign',
      language: 'en-STR',
      title: 'Southside Late-Night Taco Truck',
      subtitle: 'Legit Al Pastor · On Lock · For Real',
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
          'Legit Street Tacos\nAl Pastor On Lock\nSlide Through Anytime\nKeep It 100 — For Real',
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
                box: { ymin: 180, xmin: 187, ymax: 275, xmax: 371 },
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
                box: { ymin: 365, xmin: 550, ymax: 460, xmax: 818 },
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
                box: { ymin: 550, xmin: 169, ymax: 645, xmax: 583 },
              },
            ],
          },
          {
            id: 'str_taco_b4',
            originalText: 'Keep It 100 — For Real',
            segments: wordTokenSegments('Keep It 100 — For Real'),
            translation: '100% real and honest — seriously!',
            box: { ymin: 720, xmin: 95, ymax: 845, xmax: 905 },
            words: [
              {
                id: 'str_taco_w4',
                text: 'For Real',
                meaning: 'honestly / seriously / genuinely',
                note: 'Everyday LA cadence — toss "for" out light ("fuh-REAL") with a calm downward pitch step.',
                box: { ymin: 735, xmin: 574, ymax: 830, xmax: 827 },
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
          'Fresh Fades Daily\nKick It With Homies\nLowkey Best On The Block\nAll Good — Bet!',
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
                note: 'Timeless LA neighborhood word for anything crisp and clean.',
                box: { ymin: 180, xmin: 191, ymax: 275, xmax: 384 },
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
                box: { ymin: 365, xmin: 171, ymax: 460, xmax: 415 },
              },
              {
                id: 'str_shop_w3',
                text: 'Homies',
                meaning: 'close friends / buddies from the neighborhood',
                note: 'Warm, loyal term of friendship across Southern California.',
                box: { ymin: 365, xmin: 609, ymax: 460, xmax: 829 },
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
                box: { ymin: 550, xmin: 171, ymax: 645, xmax: 348 },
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
                box: { ymin: 735, xmin: 631, ymax: 830, xmax: 766 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_str_0',
      tier: 'first_words',
      promptText:
        'Yo, all good! I’m about to just chill for a minute — say what’s good or tell me if you’re going to relax today!',
      segments: wordTokenSegments(
        'Yo, all good! I’m about to just chill for a minute — say what’s good or tell me if you’re going to relax today!',
      ),
      meaning:
        'Hey, no worries! I am about to just relax for a moment — say hello or tell Trey your vibe in one short line.',
      cue: 'Just one easy phrase — feel "about to" (bout-ta), softened "just" (jus’), and relaxed "chill".',
    },
    {
      id: 'level_en_str_1',
      tier: 'seedling',
      promptText:
        'Yo, what’s good, homie! I’m Trey from the Southside. How’s your day goin’? You right at home chillin’ today or staying busy?',
      segments: wordTokenSegments(
        'Yo, what’s good, homie! I’m Trey from the Southside. How’s your day goin’? You right at home chillin’ today or staying busy?',
      ),
      meaning:
        "Hey, how's it going, friend! I'm Trey from the Southside. How is your day going? Are you relaxing today or staying busy?",
      cue: 'Say what’s up in your own chill words — plain English is totally welcome while you catch the West Coast groove.',
    },
    {
      id: 'level_en_str_2',
      tier: 'growing',
      promptText:
        'Keep it real with me — what’s a local food spot in your city you got on lock, and what are you trying to order when you slide through?',
      segments: wordTokenSegments(
        'Keep it real with me — what’s a local food spot in your city you got on lock, and what are you trying to order when you slide through?',
      ),
      meaning:
        "Be totally honest with me — what's your go-to local restaurant in your city, and what do you always want to order when you stop by?",
      cue: 'Drop 1–2 relaxed sentences — try blending "trying to" (try-na) and "going to" (gon’) smoothly.',
    },
    {
      id: 'level_en_str_3',
      tier: 'conversational',
      promptText:
        'Say it’s a sunny Sunday in LA and the homies ask you to plan the whole hangout — music, cold drinks, tacos — lay out the vibe for me!',
      segments: wordTokenSegments(
        'Say it’s a sunny Sunday in LA and the homies ask you to plan the whole hangout — music, cold drinks, tacos — lay out the vibe for me!',
      ),
      meaning:
        "Imagine it's a sunny Sunday in LA and your friends ask you to plan the whole day — music, cold drinks, tacos — describe the plan!",
      cue: 'Tell it with steady unhurried West Coast flow, softened final clusters ("just", "cold"), and natural contractions.',
    },
    {
      id: 'level_en_str_4',
      tier: 'local',
      promptText:
        'For real, nothing beats kicking it with good friends after a long week, you feel me? Tell me how you unwind when you’re just trying to slow the whole world down.',
      segments: wordTokenSegments(
        'For real, nothing beats kicking it with good friends after a long week, you feel me? Tell me how you unwind when you’re just trying to slow the whole world down.',
      ),
      meaning:
        'Seriously, nothing beats hanging out with good friends after a long week, know what I mean? Tell me how you unwind when you just want to slow down.',
      cue: 'Ride the full LA downstep intonation — smooth "gon’ / bout-ta / try-na", relaxed vowels, and grounded tag emphasis.',
    },
  ],
  accentCards: [
    {
      id: 'accent_en_str_cluster_softening',
      focusLabel: 'Final consonant cluster softening',
      contrastPair: 'just · cold · fast → jus’ · col’ · fas’',
      targetPhrase: 'Just grab a cold drink — no need to move fast today.',
      segments: annotatePhonetics('Just grab a cold drink — no need to move fast today.', {
        just: 'jus’',
        cold: 'col’',
        fast: 'fas’',
      }),
      phoneticCue: 'jus’ grab · col’ drink · fas’',
      mouthFeelCue:
        'Ease off the final "t" or "d" when two consonants stack at the end of a word, keeping your breath steady so the phrase glides instead of clipping.',
      meaning: 'Lightly softening final clusters creates smooth, continuous SoCal conversational momentum.',
    },
    {
      id: 'accent_en_str_vowel_glide',
      focusLabel: 'Relaxed SoCal vowel glide',
      contrastPair: 'right (rah-t) · chill (cheel)',
      targetPhrase: 'Right on — let’s just chill by the coast, it’s all good.',
      segments: annotatePhonetics('Right on — let’s just chill by the coast, it’s all good.', {
        right: 'rah-t',
        just: 'jus’',
        chill: 'cheel',
        all: 'awl',
      }),
      phoneticCue: 'rah-t on · jus’ cheel · awl good',
      mouthFeelCue:
        'Keep your jaw loose and unhurried — smooth the upward tail of "right" and let short "i" in "chill" relax slightly back for warm California ease.',
      meaning: 'Relaxed tongue tension gives LA/SoCal vowels their signature warm, unbothered tone.',
    },
    {
      id: 'accent_en_str_downstep',
      focusLabel: 'Rhythmic downstep intonation',
      contrastPair: 'steady cool downward pitch steps',
      targetPhrase: 'For real, that corner spot got the al pastor on lock.',
      segments: annotatePhonetics('For real, that corner spot got the al pastor on lock.', {
        'for real': 'fuh-REAL',
      }),
      phoneticCue: 'fuh-REAL ↘ · on lock ↘',
      mouthFeelCue:
        'Lean calmly onto each stressed beat and let your voice step smoothly downward across the sentence instead of bouncing up and down.',
      meaning: 'Grounded downward pitch steps project calm West Coast confidence and authenticity.',
    },
    {
      id: 'accent_en_str_contractions',
      focusLabel: 'Smooth spoken contractions',
      contrastPair: "going to (gon') · about to (bout-ta) · trying to (try-na)",
      targetPhrase: 'I’m about to roll out — you trying to come? We’re going to beat the rush.',
      segments: annotatePhonetics(
        'I’m about to roll out — you trying to come? We’re going to beat the rush.',
        { 'about to': 'bout-ta', 'trying to': 'try-na', 'going to': "gon'" },
      ),
      phoneticCue: "bout-ta · try-na · gon'",
      mouthFeelCue:
        'Blend the helper verb and "to" on one light beat with minimal jaw movement — zero crisp stop between words.',
      meaning: 'Natural spoken contractions keep everyday urban LA English rhythmic and conversational.',
    },
    {
      id: 'accent_en_str_west_coast_flow',
      focusLabel: 'Steady unhurried West Coast flow',
      contrastPair: 'connected pocket cadence',
      targetPhrase: 'We’re just kickin’ it on the block, listening to classic beats.',
      segments: annotatePhonetics(
        'We’re just kickin’ it on the block, listening to classic beats.',
        { just: 'jus’', "kickin' it": 'kick-in‿it', listening: 'lis-nin’' },
      ),
      phoneticCue: 'jus’ kick-in‿it · lis-nin’',
      mouthFeelCue:
        'Keep your tempo even and unhurried — link "kickin’ it" together smoothly ("kick-in‿it") and let every stressed syllable sit calmly on the beat.',
      meaning: 'West Coast cadence feels coolest when you never rush toward the end of the sentence.',
    },
    {
      id: 'accent_en_str_tag_emphasis',
      focusLabel: 'Expressive tag emphasis',
      contrastPair: 'you feel me? (↗) · for sure / bet (↘)',
      targetPhrase: 'Keep it simple and real, you feel me? — For sure, bet.',
      segments: annotatePhonetics('Keep it simple and real, you feel me? — For sure, bet.', {
        'you feel me': 'ya feel me',
        'for sure': 'fuh-shure',
      }),
      phoneticCue: 'ya feel me? ↗ · fuh-shure ↘ · bet ↘',
      mouthFeelCue:
        'Soften "you" to "ya" with a warm, slight rise at the end of check-in tags, then land affirmations like "for sure" or "bet" short, crisp, and grounded.',
      meaning: 'Tag melodies invite your listener in and seal agreement with effortless neighborhood warmth.',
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
      exampleText: 'That beat you cooked up is genuinely smooth, no cap!',
      exampleSegments: wordTokenSegments('That beat you cooked up is genuinely smooth, no cap!'),
      exampleMeaning: 'That beat you produced is genuinely smooth, no lie!',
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
