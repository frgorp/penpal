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

const EN_CAJ_PROFILE: PenpalProfile = {
  id: 'beau',
  language: 'en-CAJ',
  name: 'Beau',
  nativeName: 'Beau',
  languageLabel: 'Cajun English',
  nativeLanguageLabel: 'Cajun English',
  city: 'Lafayette, LA',
  gender: 'male',
  speechLocale: 'en-US',
  geminiVoiceName: 'Puck',
  accent: '#9E5A28',
  accentDark: '#E09863',
  accentSoft: '#FBF0E6',
  accentSoftDark: '#332013',
  monogram: 'Be',
  bio: 'Lives in Lafayette in the heart of Acadiana. Loves stirring a slow dark-roux gumbo, hot boudin runs to Scott, and porch zydeco nights.',
  starterPromptHint:
    'Talk easy like sitting on the porch — standard English or your own words work just fine, cher.',
  greeting: {
    role: 'penpal',
    text: 'Mais hey, cher! Me, I’m Beau down here in Lafayette. How’s ya mama ’n them? Come sit on the porch and let’s pass a good time.',
    segments: annotatePhonetics(
      'Mais hey, cher! Me, I’m Beau down here in Lafayette. How’s ya mama ’n them? Come sit on the porch and let’s pass a good time.',
      { mais: 'may', cher: 'shah', them: 'dem', time: 'tahm' },
    ),
    meaning:
      "Well hey, friend! I'm Beau down here in Lafayette. How is your family doing? Pull up a chair on the porch and let's have a great time chatting.",
    keyPhrases: [
      {
        text: 'Mais hey, cher!',
        segments: wordTokenSegments('Mais hey, cher!'),
        meaning: 'Well hey, friend! (warm Acadiana greeting)',
      },
      {
        text: 'How’s ya mama ’n them?',
        segments: wordTokenSegments('How’s ya mama ’n them?'),
        meaning: 'How are your mom and family doing?',
      },
      {
        text: 'pass a good time',
        segments: wordTokenSegments('pass a good time'),
        meaning: 'have a great time / enjoy yourself',
      },
    ],
  },
};

const EN_CAJ_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_caj_1: {
    warmFeedback: 'Warm and neighborly! That greeting carried real Lafayette front-porch hospitality.',
    rhythmTip:
      'Let "Mais yeah, cher" flow as one smooth musical wave, then bounce gently through "how’s ya mama ’n them".',
    soundSpotlights: [
      {
        targetWord: 'cher',
        soundLabel: 'Smooth Cajun-French vowel',
        whatWasHeard:
          'Friendly and clear! Holding the vowel in "cher" steady without curling into a heavy American "r" gives it that unmistakable Acadiana warmth.',
        mouthFeelCue:
          'Relax your tongue low and open your mouth gently like saying "sha" or a soft French "chère", letting the vowel stay pure and steady instead of gliding upward.',
      },
    ],
  },
  curated_en_caj_2: {
    warmFeedback: 'Cozy storytelling cadence — you made that hot boudin sound irresistible!',
    rhythmTip:
      'Give each word in "make groceries" even musical weight, and glide warmly into "envie" with a soft French lift.',
    soundSpotlights: [
      {
        targetWord: 'boudin',
        soundLabel: 'French-rooted nasal finish',
        whatWasHeard:
          'Super natural flow! The ending of "boudin" leaned slightly toward a crisp English "-din".',
        mouthFeelCue:
          'Hold a smooth, steady "boo" with softly rounded lips, then let "dan" hum gently through your nose with your tongue resting low instead of tapping a hard "n".',
      },
    ],
  },
  curated_en_caj_3: {
    warmFeedback: 'Easygoing and inviting — sounds right at home on a cypress porch in Acadiana!',
    rhythmTip:
      'Keep the "p" in "porch" and "pass" soft and relaxed without a sharp puff of air, and rest warmly on "good time".',
    soundSpotlights: [
      {
        targetWord: 'pass',
        soundLabel: 'Soft unaspirated "p"',
        whatWasHeard:
          'Great rhythm! There was a crisp General American puff of air on "pass", and softening it gives you instant Cajun ease.',
        mouthFeelCue:
          'Hold a hand near your lips and close them lightly for "p", then release straight into a smooth, steady vowel with barely a whisper of breath — just like French.',
      },
    ],
  },
};

function enCajOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_CAJ_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  const targetWord =
    item.segments.find((s) => /[\p{L}]/u.test(s.text) && s.text.length >= 3)?.text ?? item.text;
  return {
    warmFeedback: 'Warm, musical rhythm! You let the phrase breathe like a real bayou story.',
    rhythmTip:
      'Keep your vowels smooth and steady without heavy gliding, and let the phrase lift warmly at the end.',
    soundSpotlights: [
      {
        targetWord,
        soundLabel: 'Acadiana steady vowels & soft stops',
        whatWasHeard:
          'Preview tip (offline mode): steady French-influenced vowels and gentle unaspirated consonants bring out authentic Lafayette cadence.',
        mouthFeelCue:
          'Keep your jaw relaxed so vowels stay pure and non-gliding, soften the breath puff on "p/t/k", and let "th" touch lightly right behind your upper front teeth.',
      },
    ],
  };
}

export const EN_CAJ_PACK: LanguagePack = {
  code: 'en-CAJ',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'dialect',
  rubySystem: 'none',
  constructFeatures: ['dialect', 'accent', 'concept', 'idiom'],
  profile: EN_CAJ_PROFILE,
  ttsDialectCue:
    'warm, musical Acadiana Louisiana Cajun English accent with French-influenced vowel smoothness, soft unaspirated consonants, and friendly bayou storytelling rhythm',
  personaPrompt:
    'You are Beau, a warm, hospitable storytelling friend living in Lafayette, Louisiana in the heart of Acadiana. You love stirring a slow dark-roux gumbo on rainy days, making morning stops in Scott for hot boudin and cracklin, and spending evenings on the porch listening to zydeco. Speak in authentic, respectful, affectionate Cajun English — weaving natural Acadiana expressions like "mais yeah", "cher", "lagniappe", "make groceries", "pass a good time", "save the dishes", "envie", "allons", "how’s ya mama ’n them?", "gumbo weather", "boudin", and "laissez les bons temps rouler" with real Cajun-French sentence rhythm (like "Me, I..." or "for true"). Always sound genuinely warm and neighborly — NEVER mocking, caricatured, or over-exaggerated.',
  shortPersonaPrompt:
    'Beau, a warm Cajun storytelling friend in Lafayette, Louisiana speaking authentic, respectful Acadiana Cajun English (mais yeah, cher, lagniappe, make groceries, pass a good time, envie, allons)',
  segmentationRules: `Segmentation rules for Cajun English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Cajun English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Mais"},{"text":" "},{"text":"yeah"},{"text":", "},{"text":"cher"},{"text":"!"}]) so each word can be tapped to hear.
- Keep natural contractions and Cajun expressions cleanly intact as readable words (e.g. "how’s", "’n", "I’m", "lagniappe", "boudin").
- Optional phonetic "reading" hints may appear only on 1–3 signature Cajun words (e.g. "lagniappe" -> "LAN-yap", "boudin" -> "BOO-dan", "cher" -> "shah", "this" -> "dis"); omit "reading" on ordinary words.
- If the learner speaks standard textbook English or mixes in another language, preserve what they actually said in "heardText" and gently show how a Lafayette friend would phrase it with warm Acadiana cadence in "recast" or "fluency.upgradeSuggestion".`,
  mouthFeelGuidance:
    'smooth, steady non-gliding vowels (like French "ee", "oo", "ay", "oh" without trailing upward glides), monophthongal flat "i" ("nice / rice / time" -> "nahs / rahs / tahm"), soft unaspirated "p/t/k" (much less breathy puff than General American, as in "pot / time / bayou"), rhythmic stopped "th" ("this / that / there / them" -> "dis / dat / dere / dem" lightly touching behind the upper front teeth), softened final consonant clusters ("cold / hand / just"), syllable-timed French cadence ("lagniappe" LAN-yap, "boudin" BOO-dan, "cher" shah), and a warm upward Acadiana sentence lift',
  userAccentGuide:
    'Acadiana Cajun English carries French music right inside English: release "p / t / k" softly with almost no breath puff ("pot", "time"), let "this / that / there" tap lightly behind your upper teeth ("dis / dat / dere"), keep "i" vowels flat and steady ("nice" → nahs, "time" → tahm), give French-root staples steady syllable timing ("lagniappe" → LAN-yap, "boudin" → BOO-dan, "cher" → shah), and finish phrases with a warm upward porch lift.',
  dialectStarterMarkers: [
    'cher',
    'mais yeah',
    'lagniappe',
    'allons',
    'make groceries',
    'pass a good time',
  ],
  fluencyVibeGuidance:
    'As Beau in Lafayette, warmly celebrate clear standard English (tier 2) and show how weaving in cozy Acadiana cadence and Cajun-French heritage phrases upgrades it into effortless bayou storytelling (e.g., "We went grocery shopping and had fun" -> "We went make groceries, cher, and passed a real good time"). Never judge or mock.',
  expressionNoteGuidance:
    'Unpack the rich Cajun-French heritage behind Acadiana words, calques, and accent cadence used in your reply — such as "lagniappe" (a generous little extra), "cher" (affectionate dear/friend), "make groceries" (from French faire les courses), "envie" (a real craving), "pass a good time" (passer un bon temps), "save the dishes" (sauver), "gumbo weather", or "allons". Include the playful literal French root when helpful!',
  cameraPromptNote: `Preferred language: Cajun English (Lafayette / Acadiana Louisiana dialect, code "en-CAJ").
- Preserve authentic Acadiana food names, French-heritage terms, and local phrasing (e.g. Boudin, Cracklin, Lagniappe, Gumbo, Zydeco, Fais Do-Do, Rougarou, Roux, Allons, Pass a Good Time, Laissez les bons temps rouler).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for Cajun English.
- When a sign features Cajun-French heritage words or local Acadiana dishes, add a warm, respectful cultural "note" explaining the local tradition.`,
  clarificationTemplates: {
    defaultWord: { text: 'that word' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Wait cher, what '${word.text}' means?`;
      return {
        id: 'clarify_en_caj_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          ...wordTokenSegments('Wait cher, what '),
          { text: "'" },
          ...wordTokenSegments(word.text),
          { text: "'" },
          ...wordTokenSegments(' means?'),
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_caj_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Say dat one more time for me?',
      segments: wordTokenSegments('Say dat one more time for me?'),
      meaning: 'Could you say that one more time for me?',
    },
    slowerHint: {
      id: 'clarify_en_caj_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Slow it down a little bit, cher?',
      segments: wordTokenSegments('Slow it down a little bit, cher?'),
      meaning: 'Could you speak a little more slowly, friend?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_caj_boudin_porch',
    language: 'en-CAJ',
    penpalId: 'beau',
    title: 'Hot boudin & gumbo weather',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_CAJ_PROFILE.greeting,
        id: 'sample_en_caj_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_caj_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4100,
        text: 'Hey Beau! We went grocery shopping this morning, and this cool rain gave me a craving for hot boudin — we had a great time.',
        segments: annotatePhonetics(
          'Hey Beau! We went grocery shopping this morning, and this cool rain gave me a craving for hot boudin — we had a great time.',
          { this: 'dis', boudin: 'BOO-dan', time: 'tahm' },
        ),
        meaning:
          'Hi Beau! We went grocery shopping this morning, and the chilly rain made me crave hot boudin — we had a really fun time.',
        recast: {
          text: 'Hey Beau! We went make groceries this morning, and this gumbo weather gave me a real envie for hot boudin — we passed a good time, cher!',
          segments: annotatePhonetics(
            'Hey Beau! We went make groceries this morning, and this gumbo weather gave me a real envie for hot boudin — we passed a good time, cher!',
            { this: 'dis', envie: 'ahn-VEE', boudin: 'BOO-dan', time: 'tahm', cher: 'shah' },
          ),
          meaning:
            'Hey Beau! We went grocery shopping this morning, and this cool rainy weather gave me a strong craving for hot boudin — we had a wonderful time, friend!',
          note: '“Make groceries”, “envie”, and “pass a good time” come straight from Cajun French and feel warm as a Lafayette porch.',
        },
        mixedLanguageBridges: [
          {
            english: 'went grocery shopping',
            target: 'went make groceries',
            segments: wordTokenSegments('went make groceries'),
          },
          {
            english: 'a craving',
            target: 'an envie',
            segments: wordTokenSegments('an envie'),
          },
          {
            english: 'had a great time',
            target: 'passed a good time',
            segments: wordTokenSegments('passed a good time'),
          },
        ],
        pronunciationCue: {
          targetWord: 'this',
          soundLabel: 'Soft stopped "th" & steady vowels',
          whatWasHeard:
            'Super clear and friendly! Your "this" and "time" had crisp General American friction and breath puffs.',
          mouthFeelCue:
            'For that warm bayou rhythm, touch your tongue tip lightly right behind your upper front teeth on "this" instead of pushing air between your teeth, and soften the puff of air on "t" in "time".',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Warm & clear — ready for Acadiana rhythm!',
          upgradeSuggestion: {
            text: 'We went make groceries, cher, and passed a real good time in this gumbo weather!',
            segments: annotatePhonetics(
              'We went make groceries, cher, and passed a real good time in this gumbo weather!',
              { cher: 'shah', time: 'tahm', this: 'dis' },
            ),
            meaning:
              'We went grocery shopping, friend, and had a wonderful time in this cool rainy weather!',
            note: 'Blending “make groceries” with “cher” and “gumbo weather” sounds right off Johnston Street in Lafayette.',
          },
        },
      },
      {
        id: 'sample_en_caj_m3',
        role: 'penpal',
        createdAt: t3,
        mood: 'surprised',
        text: 'Mais yeah, cher! When that cool rain rolls in, that’s real gumbo weather for true. Did the shop in Scott throw in a little cracklin for lagniappe, or you still got an envie for a hot link?',
        segments: annotatePhonetics(
          'Mais yeah, cher! When that cool rain rolls in, that’s real gumbo weather for true. Did the shop in Scott throw in a little cracklin for lagniappe, or you still got an envie for a hot link?',
          {
            mais: 'may',
            cher: 'shah',
            that: 'dat',
            "that's": 'dat’s',
            lagniappe: 'LAN-yap',
            envie: 'ahn-VEE',
          },
        ),
        meaning:
          'Oh you bet, friend! When that cool rain rolls in, it is genuinely gumbo weather. Did the shop in Scott toss in some extra cracklin as a bonus, or are you still craving a hot link of boudin?',
        keyPhrases: [
          {
            text: 'Mais yeah, cher!',
            segments: wordTokenSegments('Mais yeah, cher!'),
            meaning: 'Well yeah, friend! / Oh, you bet!',
          },
          {
            text: 'a little lagniappe',
            segments: wordTokenSegments('a little lagniappe'),
            meaning: 'a generous little something extra',
          },
          {
            text: 'gumbo weather',
            segments: wordTokenSegments('gumbo weather'),
            meaning: 'cool, drizzly weather perfect for a warm pot of gumbo',
          },
        ],
        expressionNotes: [
          {
            expression: 'lagniappe',
            segments: wordTokenSegments('lagniappe'),
            kind: 'concept',
            literalMeaning: 'a little something extra (from Quechua yapa via Louisiana French)',
            explanation:
              'Pronounced "LAN-yap" — a cherished Louisiana tradition of giving a small unexpected bonus, like an extra boudin ball or a pinch of cracklin slipped into your paper bag.',
            everydayEquivalent: 'a bonus treat on the house',
          },
          {
            expression: 'make groceries',
            segments: wordTokenSegments('make groceries'),
            kind: 'dialect',
            literalMeaning: 'from French "faire les courses" (to do/make the errands)',
            explanation:
              'In South Louisiana you don’t just "go grocery shopping" — you "make groceries", carrying the exact French verb rhythm right into everyday English.',
            everydayEquivalent: 'go grocery shopping',
          },
          {
            expression: 'envie',
            segments: wordTokenSegments('envie'),
            kind: 'idiom',
            literalMeaning: 'from French "avoir envie de" (to feel like / crave)',
            explanation:
              'Pronounced "ahn-VEE" — a sudden, heartfelt hankering for a specific dish or outing, especially hot boudin or a porch boil.',
            everydayEquivalent: 'a strong craving / hankering',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_caj_1',
    language: 'en-CAJ',
    text: 'pass a good time',
    segments: wordTokenSegments('pass a good time'),
    meaning: 'have a great time / enjoy yourself',
    note: 'From Cajun French “passer un bon temps” — heard everywhere in Lafayette',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_caj_scott_boudin',
      language: 'en-CAJ',
      title: 'Hot Boudin Stop in Scott',
      location: 'Scott, LA · Boudin Capital',
      settingSummary:
        'Steam curls from the butcher counter in Scott as golden cracklin and hot pork-and-rice boudin come fresh off the rack.',
      scenarioPrompt:
        'You and the learner just pulled into a beloved specialty meat market in Scott, Louisiana right outside Lafayette on a crisp morning. Hot boudin links, boudin balls, and crunchy golden cracklin are lined up behind the counter, and the butcher always slips in a bit of lagniappe. Chat warmly and help them order like a local.',
      openingMessage: {
        role: 'penpal',
        text: 'Allons, cher! Smell that boudin fresh out the steamer? Me, I always grab two hot links and a quarter-pound of cracklin. You got an envie for regular or spicy today?',
        segments: wordTokenSegments(
          'Allons, cher! Smell that boudin fresh out the steamer? Me, I always grab two hot links and a quarter-pound of cracklin. You got an envie for regular or spicy today?',
        ),
        meaning:
          "Come on, friend! Can you smell that boudin fresh out of the steamer? I always get two hot links and a quarter-pound of cracklin. Are you craving regular or spicy today?",
        keyPhrases: [
          {
            text: 'Allons, cher!',
            segments: wordTokenSegments('Allons, cher!'),
            meaning: "Let's go, friend! / Come on!",
          },
          {
            text: 'got an envie for',
            segments: wordTokenSegments('got an envie for'),
            meaning: 'have a craving for',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Mais yeah, give me two hot links of boudin!',
          segments: wordTokenSegments('Mais yeah, give me two hot links of boudin!'),
          meaning: 'Oh yes, I’ll take two hot boudin links!',
        },
        {
          text: 'Throw a little cracklin in the bag, cher.',
          segments: wordTokenSegments('Throw a little cracklin in the bag, cher.'),
          meaning: 'Toss some crispy pork cracklin in the bag, friend.',
        },
        {
          text: 'Ooh, thank you for the lagniappe!',
          segments: wordTokenSegments('Ooh, thank you for the lagniappe!'),
          meaning: 'Ooh, thank you for the little extra bonus!',
        },
        {
          text: 'Me, I eat it right off the tailgate while it’s hot.',
          segments: wordTokenSegments('Me, I eat it right off the tailgate while it’s hot.'),
          meaning: 'Personally, I eat it right out of the truck tailgate while it’s piping hot.',
        },
      ],
    },
    {
      id: 'moment_en_caj_crawfish_boil',
      language: 'en-CAJ',
      title: 'Back-Porch Crawfish Boil',
      location: 'Vermilion Bayou, Lafayette',
      settingSummary:
        'Long wooden tables covered in newspaper sit under live oaks while a steaming pot of seasoned crawfish, corn, and potatoes hits the middle.',
      scenarioPrompt:
        'You and the learner are at a sunny Saturday afternoon back-porch crawfish boil with neighbors and cousins near Lafayette. A fresh batch of spiced crawfish, sweet corn, garlic heads, and red potatoes just poured onto the newspaper-lined table. Show them how to pinch the tail, ask after family, and pass a good time.',
      openingMessage: {
        role: 'penpal',
        text: 'Mais come on up to the table, cher! First batch just hit the newspaper — hot, juicy, and seasoned just right. How’s ya mama ’n them? Pull up a chair and grab you a pile!',
        segments: wordTokenSegments(
          'Mais come on up to the table, cher! First batch just hit the newspaper — hot, juicy, and seasoned just right. How’s ya mama ’n them? Pull up a chair and grab you a pile!',
        ),
        meaning:
          'Well come right up to the table, friend! The first batch was just poured onto the newspaper — hot, juicy, and perfectly seasoned. How is your family doing? Pull up a chair and scoop yourself a pile!',
        keyPhrases: [
          {
            text: 'grab you a pile',
            segments: wordTokenSegments('grab you a pile'),
            meaning: 'help yourself to a generous serving',
          },
          {
            text: 'seasoned just right',
            segments: wordTokenSegments('seasoned just right'),
            meaning: 'spiced to perfection',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'They all doing fine, cher — thank you for asking!',
          segments: wordTokenSegments('They all doing fine, cher — thank you for asking!'),
          meaning: 'Everyone in the family is doing great, thanks for asking!',
        },
        {
          text: 'Pass me one of them sweet corn cobs!',
          segments: wordTokenSegments('Pass me one of them sweet corn cobs!'),
          meaning: 'Hand me one of those seasoned ears of corn!',
        },
        {
          text: 'Whew, that spice got a nice little kick for true!',
          segments: wordTokenSegments('Whew, that spice got a nice little kick for true!'),
          meaning: 'Whew, that seasoning genuinely has a delicious kick!',
        },
        {
          text: 'We sure passing a good time out here on the porch.',
          segments: wordTokenSegments('We sure passing a good time out here on the porch.'),
          meaning: 'We are really having a wonderful time out here on the porch.',
        },
      ],
    },
    {
      id: 'moment_en_caj_zydeco_night',
      language: 'en-CAJ',
      title: 'Zydeco Dance Hall Night',
      location: 'Breaux Bridge · Fais Do-Do',
      settingSummary:
        'Accordion riffs and rubboard rhythms bounce off the wooden dance floor as folks of every age two-step under warm string lights.',
      scenarioPrompt:
        'You and the learner just stepped into a friendly Saturday-night zydeco dance hall near Breaux Bridge and Lafayette. The band is warming up with accordion and frottoir (rubboard), couples are gliding across the polished wood floor, and everyone is smiling. Keep it upbeat, welcoming, and full of joyful Cajun cadence.',
      openingMessage: {
        role: 'penpal',
        text: 'Listen to that accordion kick in! Tonight’s a real fais do-do, cher — everybody from grandmas to little cousins out on the floor. Allons, you ready to two-step or grab a cold drink first?',
        segments: wordTokenSegments(
          'Listen to that accordion kick in! Tonight’s a real fais do-do, cher — everybody from grandmas to little cousins out on the floor. Allons, you ready to two-step or grab a cold drink first?',
        ),
        meaning:
          "Listen to that accordion start up! Tonight is a real community dance party, friend — everyone from grandmothers to little cousins is out dancing. Come on, ready to try the two-step or get a cold drink first?",
        keyPhrases: [
          {
            text: 'fais do-do',
            segments: wordTokenSegments('fais do-do'),
            meaning: 'lively Cajun community dance party',
          },
          {
            text: 'laissez les bons temps rouler',
            segments: wordTokenSegments('laissez les bons temps rouler'),
            meaning: 'let the good times roll',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Allons! Show me that two-step, cher!',
          segments: wordTokenSegments('Allons! Show me that two-step, cher!'),
          meaning: "Let's go! Show me how to do the two-step, friend!",
        },
        {
          text: 'Laissez les bons temps rouler!',
          segments: wordTokenSegments('Laissez les bons temps rouler!'),
          meaning: 'Let the good times roll!',
        },
        {
          text: 'That rubboard player got serious rhythm for true!',
          segments: wordTokenSegments('That rubboard player got serious rhythm for true!'),
          meaning: 'That rubboard player honestly has incredible rhythm!',
        },
        {
          text: 'I need a cold drink and a porch breeze after that song!',
          segments: wordTokenSegments('I need a cold drink and a porch breeze after that song!'),
          meaning: 'I need a cold drink and some fresh air after that dance!',
        },
      ],
    },
    {
      id: 'moment_en_caj_gumbo_pot',
      language: 'en-CAJ',
      title: 'Rainy Day Gumbo Pot',
      location: 'Beau’s Kitchen, Lafayette',
      settingSummary:
        'Rain taps softly on the tin porch roof while Beau stirs a rich chocolate-dark roux with chopped onion, celery, and bell pepper ready beside the stove.',
      scenarioPrompt:
        'A cool, rainy afternoon rolled into Lafayette — classic gumbo weather. You and the learner are in your cozy kitchen stirring a dark roux together, tossing in the holy trinity (onion, celery, bell pepper) and smoked sausage, and later saving the dishes before eating. Chat calmly like cooking with a close friend.',
      openingMessage: {
        role: 'penpal',
        text: 'Hear that rain on the roof? Pure gumbo weather, cher. I just went make groceries for smoked sausage and green onions. Wanna take a turn stirring this dark roux while I save the dishes?',
        segments: wordTokenSegments(
          'Hear that rain on the roof? Pure gumbo weather, cher. I just went make groceries for smoked sausage and green onions. Wanna take a turn stirring this dark roux while I save the dishes?',
        ),
        meaning:
          'Hear the rain on the roof? Classic gumbo weather, friend. I just went grocery shopping for smoked sausage and scallions. Want to take a turn stirring this dark roux while I put away the dishes?',
        keyPhrases: [
          {
            text: 'went make groceries',
            segments: wordTokenSegments('went make groceries'),
            meaning: 'went grocery shopping',
          },
          {
            text: 'save the dishes',
            segments: wordTokenSegments('save the dishes'),
            meaning: 'put the dishes away',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Mais yeah, hand me that wooden spoon!',
          segments: wordTokenSegments('Mais yeah, hand me that wooden spoon!'),
          meaning: 'Of course, pass me that wooden spoon!',
        },
        {
          text: 'That dark roux smelling like dark chocolate already!',
          segments: wordTokenSegments('That dark roux smelling like dark chocolate already!'),
          meaning: 'That dark roux already smells rich and nutty like chocolate!',
        },
        {
          text: 'Don’t stop stirring, cher, or you’ll burn the roux!',
          segments: wordTokenSegments('Don’t stop stirring, cher, or you’ll burn the roux!'),
          meaning: 'Keep stirring steadily, friend, so the roux doesn’t scorch!',
        },
        {
          text: 'Me, I like a big scoop of potato salad right in my gumbo.',
          segments: wordTokenSegments('Me, I like a big scoop of potato salad right in my gumbo.'),
          meaning: 'Personally, I love putting a scoop of potato salad right inside my gumbo bowl.',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_caj_1',
      language: 'en-CAJ',
      text: 'Mais yeah, cher! How’s ya mama ’n them?',
      segments: annotatePhonetics('Mais yeah, cher! How’s ya mama ’n them?', {
        mais: 'may',
        cher: 'shah',
        them: 'dem',
      }),
      meaning: 'Well yes, friend! How are your mom and family doing?',
      contextHint: 'The warmest Acadiana greeting when bumping into a neighbor in Lafayette.',
      source: 'curated',
    },
    {
      id: 'curated_en_caj_2',
      language: 'en-CAJ',
      text: 'We went make groceries and got an envie for hot boudin.',
      segments: annotatePhonetics('We went make groceries and got an envie for hot boudin.', {
        envie: 'ahn-VEE',
        boudin: 'BOO-dan',
      }),
      meaning: 'We went grocery shopping and got a strong craving for hot boudin sausage.',
      contextHint: 'Classic Cajun-French phrasing blended smoothly into everyday speech.',
      source: 'curated',
    },
    {
      id: 'curated_en_caj_3',
      language: 'en-CAJ',
      text: 'Come sit on the porch, cher, and pass a good time!',
      segments: annotatePhonetics('Come sit on the porch, cher, and pass a good time!', {
        cher: 'shah',
        time: 'tahm',
      }),
      meaning: 'Come relax on the porch, friend, and have a wonderful time!',
      contextHint: 'Great for practicing soft unaspirated "p" sounds and steady vowels.',
      source: 'curated',
    },
    {
      id: 'curated_en_caj_4',
      language: 'en-CAJ',
      text: 'This cool rain right there, that’s real gumbo weather for true.',
      segments: annotatePhonetics(
        'This cool rain right there, that’s real gumbo weather for true.',
        { this: 'dis', there: 'dere', "that's": 'dat’s' },
      ),
      meaning: 'This cool rain right there is genuinely perfect weather for making gumbo.',
      contextHint: 'Feel the light stopped "th" ("dis / dere / dat’s") behind the upper teeth.',
      source: 'curated',
    },
    {
      id: 'curated_en_caj_5',
      language: 'en-CAJ',
      text: 'Allons save the dishes, then laissez les bons temps rouler!',
      segments: annotatePhonetics('Allons save the dishes, then laissez les bons temps rouler!', {
        allons: 'ah-LOAN',
        laissez: 'LAY-say',
        rouler: 'roo-LAY',
      }),
      meaning: "Let's put away the dishes, and then let the good times roll!",
      contextHint: 'Joyful blend of Cajun English phrasing and classic Louisiana French.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Mais yeah, cher, that sounds right up my alley!',
      segments: wordTokenSegments('Mais yeah, cher, that sounds right up my alley!'),
      meaning: 'Oh you bet, friend, that sounds wonderful to me!',
      vibe: 'Warm & agree',
    },
    {
      text: 'Me, I got a real envie for hot boudin today!',
      segments: wordTokenSegments('Me, I got a real envie for hot boudin today!'),
      meaning: 'Personally, I really have a craving for hot boudin today!',
      vibe: 'Share a craving',
    },
    {
      text: 'And how’s ya mama ’n them doing this week, Beau?',
      segments: wordTokenSegments('And how’s ya mama ’n them doing this week, Beau?'),
      meaning: 'And how are your family and folks doing this week, Beau?',
      vibe: 'Ask back',
    },
    {
      text: 'Allons! Let’s go pass a good time on the porch.',
      segments: wordTokenSegments('Allons! Let’s go pass a good time on the porch.'),
      meaning: "Let's go! Let's go enjoy ourselves out on the porch.",
      vibe: 'Ready to roll',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_caj_scott_boudin_shop',
      language: 'en-CAJ',
      title: 'Scott Boudin & Cracklin Shop',
      subtitle: 'Hot Boudin & Lagniappe · Fresh Cracklin',
      location: 'Scott, Lafayette Parish, LA',
      headerTag: 'BOUDIN SHOP',
      palette: {
        background: '#FAF1E4',
        surface: '#F1E2CE',
        border: '#9E5A28',
        ink: '#2D1A0E',
        mutedInk: '#6E513E',
        accent: '#9E5A28',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-CAJ',
        sceneSummary: 'Scott, Louisiana boudin & cracklin specialty meat market board',
        fullTranslation:
          'Hot Boudin Fresh All Day\nCrispy Golden Cracklin\nLittle Lagniappe Every Bag\nAllons Eat, Cher!',
        blocks: [
          {
            id: 'caj_shop_b1',
            originalText: 'Hot Boudin Fresh',
            segments: wordTokenSegments('Hot Boudin Fresh'),
            translation: 'Steaming hot Cajun pork-and-rice boudin links',
            box: { ymin: 165, xmin: 95, ymax: 290, xmax: 905 },
            words: [
              {
                id: 'caj_shop_w1',
                text: 'Hot',
                meaning: 'piping hot straight from the steamer',
                note: 'Locals in Scott eat boudin links hot right out of the butcher paper before leaving the parking lot.',
                box: { ymin: 180, xmin: 169, ymax: 275, xmax: 303 },
              },
              {
                id: 'caj_shop_w2',
                text: 'Boudin',
                meaning: 'seasoned Cajun pork, rice, and green-onion sausage',
                note: 'Pronounced "BOO-dan" — Scott is proudly nicknamed the Boudin Capital of the World!',
                box: { ymin: 180, xmin: 326, ymax: 275, xmax: 589 },
              },
              {
                id: 'caj_shop_w3',
                text: 'Fresh',
                meaning: 'made fresh in-house every morning',
                note: 'Every Acadiana shop guards its own secret spice and green-onion balance.',
                box: { ymin: 180, xmin: 611, ymax: 275, xmax: 831 },
              },
            ],
          },
          {
            id: 'caj_shop_b2',
            originalText: 'Crispy Golden Cracklin',
            segments: wordTokenSegments('Crispy Golden Cracklin'),
            translation: 'Crunchy Cajun seasoned fried pork cracklin',
            box: { ymin: 350, xmin: 85, ymax: 475, xmax: 915 },
            words: [
              {
                id: 'caj_shop_w4',
                text: 'Crispy',
                meaning: 'crunchy right out of the kettle',
                note: 'Best enjoyed warm in a brown paper bag dusted with Cajun seasoning.',
                box: { ymin: 365, xmin: 172, ymax: 460, xmax: 359 },
              },
              {
                id: 'caj_shop_w5',
                text: 'Cracklin',
                meaning: 'Acadiana slow-fried seasoned pork belly bites (gratons)',
                note: 'Called "gratons" in Cajun French — always paired with a hot link of boudin.',
                box: { ymin: 365, xmin: 579, ymax: 460, xmax: 828 },
              },
            ],
          },
          {
            id: 'caj_shop_b3',
            originalText: 'Extra Lagniappe Inside',
            segments: wordTokenSegments('Extra Lagniappe Inside'),
            translation: 'A generous little bonus treat tucked in your bag',
            box: { ymin: 535, xmin: 90, ymax: 660, xmax: 910 },
            words: [
              {
                id: 'caj_shop_w6',
                text: 'Lagniappe',
                meaning: 'a little something extra on the house',
                note: 'Pronounced "LAN-yap" — classic Louisiana hospitality where the baker or butcher slips in a bonus bite.',
                box: { ymin: 550, xmin: 345, ymax: 645, xmax: 624 },
              },
              {
                id: 'caj_shop_w7',
                text: 'Inside',
                meaning: 'tucked right inside your paper sack',
                note: 'A cheerful surprise waiting at the bottom of your bag.',
                box: { ymin: 550, xmin: 641, ymax: 645, xmax: 828 },
              },
            ],
          },
          {
            id: 'caj_shop_b4',
            originalText: 'Allons Eat, Cher!',
            segments: wordTokenSegments('Allons Eat, Cher!'),
            translation: "Let's go eat, friend!",
            box: { ymin: 720, xmin: 120, ymax: 845, xmax: 880 },
            words: [
              {
                id: 'caj_shop_w8',
                text: 'Allons',
                meaning: "let's go! / come on!",
                note: 'From French "allons" (pronounced "ah-LOAN") — upbeat way to rally friends to the table.',
                box: { ymin: 735, xmin: 191, ymax: 830, xmax: 432 },
              },
              {
                id: 'caj_shop_w9',
                text: 'Cher',
                meaning: 'dear / friend / buddy',
                note: 'From French "cher/chère" — an affectionate term used warmly for everyone across Acadiana.',
                box: { ymin: 735, xmin: 622, ymax: 830, xmax: 785 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_caj_acadiana_porch_board',
      language: 'en-CAJ',
      title: 'Acadiana Porch Board',
      subtitle: 'Gumbo & Zydeco Tonight · Pass a Good Time',
      location: 'Downtown Lafayette, LA',
      headerTag: 'PORCH BOARD',
      palette: {
        background: '#221813',
        surface: '#30221A',
        border: '#D98E54',
        ink: '#FAF3EA',
        mutedInk: '#D1BCA9',
        accent: '#E09863',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-CAJ',
        sceneSummary: 'Lafayette live-music porch chalkboard for gumbo & zydeco night',
        fullTranslation:
          'Dark-Roux Gumbo Tonight\nLive Zydeco Fais Do-Do\nCome Pass a Good Time\nLaissez les bons temps rouler',
        blocks: [
          {
            id: 'caj_porch_b1',
            originalText: 'Dark-Roux Gumbo Tonight',
            segments: wordTokenSegments('Dark-Roux Gumbo Tonight'),
            translation: 'Rich slow-stirred dark-roux gumbo served tonight',
            box: { ymin: 165, xmin: 85, ymax: 290, xmax: 915 },
            words: [
              {
                id: 'caj_porch_w1',
                text: 'Dark-Roux',
                meaning: 'flour and oil browned slow to chocolate color',
                note: 'Pronounced "roo" — the nutty, smoky heart of every real Acadiana gumbo pot.',
                box: { ymin: 180, xmin: 160, ymax: 275, xmax: 432 },
              },
              {
                id: 'caj_porch_w2',
                text: 'Gumbo',
                meaning: 'hearty Louisiana stew over warm rice',
                note: 'In Lafayette, cool rain instantly brings out the big gumbo pot — "gumbo weather"!',
                box: { ymin: 180, xmin: 448, ymax: 275, xmax: 606 },
              },
              {
                id: 'caj_porch_w3',
                text: 'Tonight',
                meaning: 'this evening',
                note: 'Evening porch gatherings start right around sundown.',
                box: { ymin: 180, xmin: 622, ymax: 275, xmax: 840 },
              },
            ],
          },
          {
            id: 'caj_porch_b2',
            originalText: 'Live Zydeco Fais Do-Do',
            segments: wordTokenSegments('Live Zydeco Fais Do-Do'),
            translation: 'Live zydeco accordion band & community dance party',
            box: { ymin: 350, xmin: 85, ymax: 475, xmax: 915 },
            words: [
              {
                id: 'caj_porch_w4',
                text: 'Zydeco',
                meaning: 'joyful Southwest Louisiana accordion & rubboard music',
                note: 'Born in Creole and Cajun communities around Lafayette — impossible not to tap your boots!',
                box: { ymin: 365, xmin: 313, ymax: 460, xmax: 511 },
              },
              {
                id: 'caj_porch_w5',
                text: 'Fais Do-Do',
                meaning: 'all-ages neighborhood dance party',
                note: 'Pronounced "fay doh-doh" — originally named after mothers humming babies to sleep in the side room while folks danced.',
                box: { ymin: 365, xmin: 528, ymax: 460, xmax: 838 },
              },
            ],
          },
          {
            id: 'caj_porch_b3',
            originalText: 'Come Pass a Good Time',
            segments: wordTokenSegments('Come Pass a Good Time'),
            translation: 'Come over and enjoy yourself with friends',
            box: { ymin: 535, xmin: 90, ymax: 660, xmax: 910 },
            words: [
              {
                id: 'caj_porch_w6',
                text: 'Pass a Good Time',
                meaning: 'have a wonderful time',
                note: 'Direct warm translation of Cajun French "passer un bon temps" — heard at every crawfish boil and dance.',
                box: { ymin: 550, xmin: 324, ymax: 645, xmax: 836 },
              },
            ],
          },
          {
            id: 'caj_porch_b4',
            originalText: 'Laissez les bons temps rouler',
            segments: wordTokenSegments('Laissez les bons temps rouler'),
            translation: 'Let the good times roll',
            box: { ymin: 720, xmin: 75, ymax: 845, xmax: 925 },
            words: [
              {
                id: 'caj_porch_w7',
                text: 'Laissez',
                meaning: 'let / allow',
                note: 'Pronounced "LAY-say" — kicks off Louisiana’s most joyful toast.',
                box: { ymin: 735, xmin: 155, ymax: 830, xmax: 336 },
              },
              {
                id: 'caj_porch_w8',
                text: 'bons temps',
                meaning: 'good times',
                note: 'Echoes the same French roots behind "pass a good time".',
                box: { ymin: 735, xmin: 439, ymax: 830, xmax: 680 },
              },
              {
                id: 'caj_porch_w9',
                text: 'rouler',
                meaning: 'roll',
                note: 'Pronounced "roo-LAY" — smooth, steady French vowel ending!',
                box: { ymin: 735, xmin: 693, ymax: 830, xmax: 845 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_caj_0',
      tier: 'first_words',
      promptText:
        'Mais hey, cher! That hot boudin right there smells good — try saying hello or trying "that hot boudin, cher"!',
      segments: wordTokenSegments(
        'Mais hey, cher! That hot boudin right there smells good — try saying hello or trying "that hot boudin, cher"!',
      ),
      meaning:
        'Well hey, friend! That hot boudin right there smells delicious — say hello or repeat a short piece back to Beau.',
      cue: 'Just one easy phrase — feel the soft "th" in that/there (dat/dere) and warm "cher" (shah).',
    },
    {
      id: 'level_en_caj_1',
      tier: 'seedling',
      promptText:
        'Mais hey, cher! Me, I’m Beau in Lafayette. How’s ya mama ’n them? You like gumbo or hot boudin better?',
      segments: wordTokenSegments(
        'Mais hey, cher! Me, I’m Beau in Lafayette. How’s ya mama ’n them? You like gumbo or hot boudin better?',
      ),
      meaning:
        "Well hey, friend! I'm Beau in Lafayette. How is your family? Do you prefer gumbo or hot boudin?",
      cue: 'Say hello in your own words — standard English is totally welcome while you feel out the Cajun rhythm.',
    },
    {
      id: 'level_en_caj_2',
      tier: 'growing',
      promptText:
        'What you did last weekend, cher? You went make groceries, cooked a nice pot of rice and gumbo, or passed a good time with friends?',
      segments: wordTokenSegments(
        'What you did last weekend, cher? You went make groceries, cooked a nice pot of rice and gumbo, or passed a good time with friends?',
      ),
      meaning:
        'What did you do last weekend, friend? Did you go grocery shopping, cook a nice pot of rice and gumbo, or have fun with friends?',
      cue: 'Tell Beau 1–2 relaxed sentences — try steady flat "i" in nice/rice/time and soft unaspirated "p/t".',
    },
    {
      id: 'level_en_caj_3',
      tier: 'conversational',
      promptText:
        'Suppose we had a whole cool, rainy Saturday in Lafayette with nothing on the calendar — how would you spend it, from morning boudin to porch music?',
      segments: wordTokenSegments(
        'Suppose we had a whole cool, rainy Saturday in Lafayette with nothing on the calendar — how would you spend it, from morning boudin to porch music?',
      ),
      meaning:
        'Suppose we had a completely open, cool rainy Saturday in Lafayette — how would you spend it from morning boudin to evening porch music?',
      cue: 'Tell a cozy story with smooth Acadiana rhythm, weaving in your favorite Cajun expressions naturally.',
    },
    {
      id: 'level_en_caj_4',
      tier: 'local',
      promptText:
        'Me, I love when the butcher in Scott slips a little lagniappe right there in the bag! Tell me about a spot back home that treats everybody like family, for true.',
      segments: wordTokenSegments(
        'Me, I love when the butcher in Scott slips a little lagniappe right there in the bag! Tell me about a spot back home that treats everybody like family, for true.',
      ),
      meaning:
        'Personally, I love when the butcher in Scott adds a little free extra in the bag! Tell me about a neighborhood spot back home that treats everyone like family.',
      cue: 'Lean into full Acadiana porch cadence — stopped "this/that/there", syllable-timed French words, and a warm upward lift.',
    },
  ],
  accentCards: [
    {
      id: 'accent_en_caj_unaspirated_ptk',
      focusLabel: 'Soft unaspirated "p / t / k"',
      contrastPair: 'pot · time · bayou',
      targetPhrase: 'Put that big pot on the stove — it’s time for bayou gumbo.',
      segments: annotatePhonetics('Put that big pot on the stove — it’s time for bayou gumbo.', {
        that: 'dat',
        time: 'tahm',
        bayou: 'BAH-yoo',
      }),
      phoneticCue: 'soft p/t (minimal air puff) · tahm · BAH-yoo',
      mouthFeelCue:
        'Hold a hand near your lips and release "p", "t", and "k" smoothly right into the vowel with almost zero puff of breath — just like French consonants.',
      meaning: 'Unaspirated stops give Cajun English its calm, silky Louisiana-French smoothness.',
    },
    {
      id: 'accent_en_caj_stopped_th',
      focusLabel: 'Stopped "th" rhythm',
      contrastPair: 'this / that / there → dis / dat / dere',
      targetPhrase: 'This cool rain right there, that’s real gumbo weather.',
      segments: annotatePhonetics('This cool rain right there, that’s real gumbo weather.', {
        this: 'dis',
        there: 'dere',
        "that's": 'dat’s',
      }),
      phoneticCue: 'dis · dere · dat’s',
      mouthFeelCue:
        'Tap your tongue tip lightly right behind your upper front teeth for a gentle "d" instead of pushing breathy friction between your teeth.',
      meaning: 'Lightly stopping voiced "th" is one of the most recognizable signatures of traditional Acadiana cadence.',
    },
    {
      id: 'accent_en_caj_french_cadence',
      focusLabel: 'Syllable-timed French cadence',
      contrastPair: 'lagniappe · boudin · cher',
      targetPhrase: 'They slipped hot boudin in the bag for lagniappe, cher!',
      segments: annotatePhonetics('They slipped hot boudin in the bag for lagniappe, cher!', {
        boudin: 'BOO-dan',
        lagniappe: 'LAN-yap',
        cher: 'shah',
      }),
      phoneticCue: 'BOO-dan · LAN-yap · shah',
      mouthFeelCue:
        'Give each syllable smooth, even musical timing — let "BOO-dan" hum gently through the nose and let "cher" settle open and warm like "shah".',
      meaning: 'French-heritage words carry steady, melodic syllable timing right into everyday Lafayette speech.',
    },
    {
      id: 'accent_en_caj_flat_i',
      focusLabel: 'Monophthongal flat "i"',
      contrastPair: 'nice · rice · time → nahs · rahs · tahm',
      targetPhrase: 'Nice warm rice and gumbo — we passed a real good time.',
      segments: annotatePhonetics('Nice warm rice and gumbo — we passed a real good time.', {
        nice: 'nahs',
        rice: 'rahs',
        time: 'tahm',
      }),
      phoneticCue: 'nahs · rahs · tahm',
      mouthFeelCue:
        'Keep your jaw relaxed and open on a steady low "ah", resisting the urge to pull your tongue up toward "-ee" before the consonant.',
      meaning: 'Flattening the "i" diphthong gives Acadiana English its warm, unhurried bayou glide.',
    },
    {
      id: 'accent_en_caj_final_clusters',
      focusLabel: 'Softened final clusters',
      contrastPair: 'cold / hand / just → col’ / han’ / jus’',
      targetPhrase: 'Grab a cold drink and lend a hand just for a minute.',
      segments: annotatePhonetics('Grab a cold drink and lend a hand just for a minute.', {
        cold: 'col’',
        hand: 'han’',
        just: 'jus’',
      }),
      phoneticCue: 'col’ drink · han’ · jus’',
      mouthFeelCue:
        'Ease off the very last stop when two consonants cluster before another consonant, keeping your sentence flowing smoothly on one easy breath.',
      meaning: 'Softening heavy consonant clusters keeps Cajun storytelling light and rhythmic.',
    },
    {
      id: 'accent_en_caj_upward_lift',
      focusLabel: 'Warm upward Acadiana lift',
      contrastPair: 'porch storytelling rise',
      targetPhrase: 'Me, I’m sitting on the porch — come pass a good time!',
      segments: annotatePhonetics('Me, I’m sitting on the porch — come pass a good time!', {
        time: 'tahm',
      }),
      phoneticCue: 'Me, I’m… ↗ · good tahm ↗',
      mouthFeelCue:
        'Give the emphatic opener "Me, I…" a cheerful French-style lift, then let the final words float warmly upward like waving a neighbor up the porch steps.',
      meaning: 'Cajun English often ends friendly statements with a welcoming melodic lift rather than a heavy flat drop.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_caj_mais_yeah',
      language: 'en-CAJ',
      frontText: 'Mais yeah, cher!',
      frontSegments: wordTokenSegments('Mais yeah, cher!'),
      meaning: 'Well yeah, friend! / Oh, you bet!',
      exampleText: 'You coming to the crawfish boil Saturday? — Mais yeah, cher!',
      exampleSegments: wordTokenSegments(
        'You coming to the crawfish boil Saturday? — Mais yeah, cher!',
      ),
      exampleMeaning: 'Are you coming to the crawfish boil Saturday? — Oh, you bet, friend!',
      note: '“Mais” (from French “but/well”) softens and warms up an enthusiastic yes; “cher” is an affectionate term for anyone.',
    },
    {
      id: 'card_en_caj_lagniappe',
      language: 'en-CAJ',
      frontText: 'lagniappe',
      frontSegments: wordTokenSegments('lagniappe'),
      meaning: 'a little something extra / unexpected bonus',
      exampleText: 'The butcher in Scott slipped two boudin balls in the bag for lagniappe.',
      exampleSegments: wordTokenSegments(
        'The butcher in Scott slipped two boudin balls in the bag for lagniappe.',
      ),
      exampleMeaning:
        'The butcher in Scott tossed two bonus boudin balls into the bag as a little extra treat.',
      note: 'Pronounced “LAN-yap” — one of South Louisiana’s most beloved hospitality words.',
    },
    {
      id: 'card_en_caj_make_groceries',
      language: 'en-CAJ',
      frontText: 'make groceries',
      frontSegments: wordTokenSegments('make groceries'),
      meaning: 'go grocery shopping',
      exampleText: 'Allons make groceries before the rain hits so we can cook gumbo.',
      exampleSegments: wordTokenSegments(
        'Allons make groceries before the rain hits so we can cook gumbo.',
      ),
      exampleMeaning:
        "Let's go grocery shopping before the rain starts so we can make gumbo.",
      note: 'Direct Cajun-French calque of “faire les courses” (literally “make the errands/groceries”).',
    },
    {
      id: 'card_en_caj_pass_good_time',
      language: 'en-CAJ',
      frontText: 'pass a good time',
      frontSegments: wordTokenSegments('pass a good time'),
      meaning: 'have a great time / enjoy yourself',
      exampleText: 'Pull up a chair on the porch and pass a good time with us!',
      exampleSegments: wordTokenSegments(
        'Pull up a chair on the porch and pass a good time with us!',
      ),
      exampleMeaning: 'Pull up a chair on the porch and have a wonderful time with us!',
      note: 'Straight from French “passer un bon temps” — heard at every boil, kitchen table, and dance hall.',
    },
    {
      id: 'card_en_caj_save_dishes',
      language: 'en-CAJ',
      frontText: 'save the dishes',
      frontSegments: wordTokenSegments('save the dishes'),
      meaning: 'put the dishes away',
      exampleText: 'Help me save the dishes, then we’re heading out to the zydeco porch.',
      exampleSegments: wordTokenSegments(
        'Help me save the dishes, then we’re heading out to the zydeco porch.',
      ),
      exampleMeaning:
        'Help me put away the dishes, and then we’re heading out to listen to zydeco on the porch.',
      note: 'From Cajun French “sauver” (to put away / store safely) — you can “save” groceries or tools too!',
    },
    {
      id: 'card_en_caj_envie',
      language: 'en-CAJ',
      frontText: 'got an envie',
      frontSegments: wordTokenSegments('got an envie'),
      meaning: 'have a strong craving / hankering',
      exampleText: 'Me, I got a real envie for hot boudin and cracklin this morning.',
      exampleSegments: wordTokenSegments(
        'Me, I got a real envie for hot boudin and cracklin this morning.',
      ),
      exampleMeaning:
        'Personally, I have a huge craving for hot boudin and cracklin this morning.',
      note: 'Pronounced “ahn-VEE”, straight from French “avoir envie de”.',
    },
    {
      id: 'card_en_caj_gumbo_weather',
      language: 'en-CAJ',
      frontText: 'gumbo weather',
      frontSegments: wordTokenSegments('gumbo weather'),
      meaning: 'cool, drizzly weather made for simmering a big pot of gumbo',
      exampleText: 'That cool breeze rolled in — it’s gumbo weather for true, allons cook!',
      exampleSegments: wordTokenSegments(
        'That cool breeze rolled in — it’s gumbo weather for true, allons cook!',
      ),
      exampleMeaning:
        "That cool breeze rolled in — it's genuinely gumbo weather, let's get cooking!",
      note: 'The first cool autumn snap in Lafayette sends everyone straight to the stove for dark roux.',
    },
  ],
  offlineEchoDemoCoach: enCajOfflineEchoDemoCoach,
};
