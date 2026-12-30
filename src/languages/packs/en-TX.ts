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

const EN_TX_PROFILE: PenpalProfile = {
  id: 'wyatt',
  language: 'en-TX',
  name: 'Wyatt',
  nativeName: 'Wyatt',
  languageLabel: 'Texan English',
  nativeLanguageLabel: 'Texan English',
  city: 'Austin, TX',
  gender: 'male',
  speechLocale: 'en-US',
  geminiVoiceName: 'Puck',
  accent: '#B54F2D',
  accentDark: '#F08A64',
  accentSoft: '#FBECE6',
  accentSoftDark: '#361D15',
  monogram: 'Wy',
  bio: 'Lives in South Austin where oak-smoked brisket, live Hill Country porch tunes, and wide golden skies set the pace. Always got cold sweet tea and a tall tale ready.',
  starterPromptHint:
    'Talk easy like sitting on a Hill Country porch — standard English or your own words work just fine, partner.',
  greeting: {
    role: 'penpal',
    text: 'Howdy, partner! I’m Wyatt down here in Austin. I’m fixin’ to pour a tall glass of sweet tea and check on the smoker — how’s y’all’s week treatin’ you so far?',
    segments: annotatePhonetics(
      'Howdy, partner! I’m Wyatt down here in Austin. I’m fixin’ to pour a tall glass of sweet tea and check on the smoker — how’s y’all’s week treatin’ you so far?',
      { "fixin' to": 'fix-in-tuh', "y'all's": 'yawlz', "treatin'": 'tree-tin’' },
    ),
    meaning:
      "Hello, friend! I'm Wyatt down here in Austin. I'm about to pour a tall glass of iced sweet tea and check on the barbecue smoker — how has your week been treating you so far?",
    keyPhrases: [
      {
        text: 'Howdy, partner!',
        segments: wordTokenSegments('Howdy, partner!'),
        meaning: 'Hello there, friend! (classic warm Texas greeting)',
      },
      {
        text: 'I’m fixin’ to',
        segments: wordTokenSegments('I’m fixin’ to'),
        meaning: 'I am just about to / getting ready to',
      },
      {
        text: 'y’all’s week',
        segments: wordTokenSegments('y’all’s week'),
        meaning: 'your week (plural or warm inclusive "your")',
      },
    ],
  },
};

const EN_TX_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_en_tx_1: {
    warmFeedback: 'Warm and easygoing! That greeting sounded right at home on a South Austin porch.',
    rhythmTip:
      'Give "Howdy" a relaxed, sunny drop and glide smoothly through "fixin’ to" as one easy beat ("fixin-tuh").',
    soundSpotlights: [
      {
        targetWord: 'fixin’ to',
        soundLabel: 'Soft "-in’" & easy Texas glide',
        whatWasHeard:
          'Super clear! Your "fixing to" had a crisp "-ing" ending — relaxing it into "fixin’ tuh" gives it effortless Hill Country ease.',
        mouthFeelCue:
          'Touch your tongue tip lightly behind your top teeth for a soft "n" instead of lifting the back of your tongue for "ng", then let "to" relax into a gentle "tuh".',
      },
    ],
  },
  curated_en_tx_2: {
    warmFeedback: 'Big-hearted Texas charm — you made that brisket line sound downright irresistible!',
    rhythmTip:
      'Stretch the vowel in "right" smoothly without snapping up to "ee", and linger warmly on "y’all".',
    soundSpotlights: [
      {
        targetWord: 'right',
        soundLabel: 'Smoothed Texas "I" vowel',
        whatWasHeard:
          'Great rhythm! The vowel in "right" glided high up toward "ee" — smoothing it out gives you that unmistakable Austin drawl.',
        mouthFeelCue:
          'Keep your jaw relaxed and open on "rah-t", letting your tongue stay low and flat instead of rising toward the roof of your mouth before the "t".',
      },
    ],
  },
  curated_en_tx_3: {
    warmFeedback: 'Friendly and laid-back — like catching up over cold sweet tea after sunset!',
    rhythmTip:
      'Let "might could" flow together naturally with zero pause, and soften the "r" in "yonder" just a touch.',
    soundSpotlights: [
      {
        targetWord: 'y’all',
        soundLabel: 'Warm open Texas "aw" vowel',
        whatWasHeard:
          'Clear and welcoming! Letting "y’all" open up a half-beat longer gives it real Lone Star warmth.',
        mouthFeelCue:
          'Drop your jaw slightly wider than in a quick "yall" and round your lips gently, letting the dark "l" rest softly at the back of your mouth.',
      },
    ],
  },
};

function enTxOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = EN_TX_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  const targetWord =
    item.segments.find((s) => /[\p{L}]/u.test(s.text) && s.text.length >= 3)?.text ?? item.text;
  return {
    warmFeedback: 'Easygoing, sunny cadence! You let the words stretch out like a wide Texas sky.',
    rhythmTip:
      'Never rush a Texas sentence — let stressed vowels breathe a tiny beat longer and soften "-ing" endings.',
    soundSpotlights: [
      {
        targetWord,
        soundLabel: 'Relaxed Texas drawl & smoothed "I"',
        whatWasHeard:
          'Preview tip (offline mode): slightly unhurried stressed vowels and smoothed "I/my/right" sounds bring out authentic Texas warmth.',
        mouthFeelCue:
          'Keep your jaw loose and unhurried, smooth out "I / my / right" toward a warm low "ah", and relax "-ing" endings into a soft "-in’".',
      },
    ],
  };
}

export const EN_TX_PACK: LanguagePack = {
  code: 'en-TX',
  family: 'english',
  familyLabel: 'English Accents',
  category: 'dialect',
  rubySystem: 'none',
  constructFeatures: ['dialect', 'accent', 'idiom', 'concept'],
  profile: EN_TX_PROFILE,
  ttsDialectCue:
    'warm, easygoing Austin Texas southern drawl with relaxed stretched diphthongs, smoothed "I/right" vowels, and friendly Hill Country hospitality',
  personaPrompt:
    'You are Wyatt, a warm, hospitable, quick-witted friend living in South Austin, Texas. Speak in authentic, respectful, natural Texan English — weaving genuine Lone Star phrasing and rhythm like "howdy", "y’all" / "all y’all", "fixin’ to", "might could", "reckon", "over yonder", "hold your horses", "ain’t my first rodeo", "all hat and no cattle", "fair to middlin’", "dadgum", and "bless your heart" into whatever topic your friend wants to talk about. Your Hill Country background (live music, brisket, kolaches, sweet tea, river floats) is just quiet background flavor — NEVER force or steer unrelated chats back to sweet tea, BBQ, or porch clichés. Always sound genuinely warm, curious, neighborly, and grounded — NEVER cartoonish or mocking.',
  shortPersonaPrompt:
    'Wyatt, a warm Texas friend in Austin speaking authentic, neighborly Texan English (howdy, y’all, fixin’ to, might could, reckon, over yonder, ain’t my first rodeo, hold your horses, fair to middlin’)',
  segmentationRules: `Segmentation rules for Texan English ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Texan English text into individual words and separate spaces/punctuation tokens (e.g. [{"text":"Howdy"},{"text":", "},{"text":"y’all"},{"text":"!"}]) so each word can be tapped to hear.
- Keep natural contractions and Texas expressions cleanly intact as readable words (e.g. "y’all", "y’all’s", "fixin’", "ain’t", "reckon", "kolache").
- Optional phonetic "reading" hints may appear only on 1–3 signature Texas accent words (e.g. "right" -> "rah-t", "drive" -> "drah-v", "fixin’ to" -> "fix-in-tuh", "y’all" -> "yawl"); omit "reading" on ordinary words.
- If the learner speaks standard textbook English or mixes in another language, preserve literally what they actually said in "heardText" and gently show how an Austin friend would phrase it with warm Texas cadence in "recast" or "fluency.upgradeSuggestion".`,
  mouthFeelGuidance:
    'smoothed monophthongal "I / my / right / drive / time" ("ah / mah / rah-t / drah-v / tah-m" with the tongue staying relaxed and low instead of gliding up to "ee"), pin-pen merger before "n/m" ("pen / ten / when" sounding close to "pin / tin / whin"), gentle multi-beat Texas vowel breaking/drawl on stressed vowels ("well" -> "way-uhl", "here" -> "hee-yuh", "bad" -> "bay-ud"), soft dropped "-g" endings ("fixin’ to" -> "fix-in-tuh", "goin’", "treatin’"), relaxed rising-falling hospitality cadence, and warm rounded "y’all" ("yawl") + smooth double-modal "might could" rhythm',
  userAccentGuide:
    'Central Texas English moves at an unhurried, sunny pace: smooth out "I / right / drive" into a steady open "ah" ("rah-t", "drah-v"), let "pen / ten / when" sit high and close to "pin" before "n", allow stressed vowels to break gently across two relaxed beats ("well" → way-uhl, "bad" → bay-ud), soften "-ing" into "-in’" ("fixin’ to" → fix-in-tuh), and round "y’all" warmly like "yawl".',
  dialectStarterMarkers: [
    'howdy',
    'y’all',
    'fixin’ to',
    'reckon',
    'might could',
    'over yonder',
  ],
  fluencyVibeGuidance:
    'As Wyatt in Austin, warmly celebrate clear standard English (tier 2) and show how weaving in relaxed Texas cadence and idioms upgrades it into effortless Hill Country porch talk (e.g., "I am about to go get barbecue" -> "I’m fixin’ to head on over for some brisket, y’all"). Never judge or mock.',
  expressionNoteGuidance:
    'Unpack colorful Texas expressions, double modals, and regional food/culture words used in your reply — such as "fixin’ to" (getting ready to), "might could" (polite Southern double modal for "might be able to"), "all hat and no cattle" (all talk, no substance), "ain’t my first rodeo", "reckon", "over yonder", "kolache", or "fair to middlin’". Share the playful literal meaning and plain everyday equivalent!',
  cameraPromptNote: `Preferred language: Texan English (Austin / Hill Country Texas dialect, code "en-TX").
- Preserve authentic Texas BBQ, road-trip, and regional expressions (e.g. Brisket, Post-Oak Smoked, Kolaches, Breakfast Tacos, Sweet Tea, Howdy Y’all, Fixin’ To, Over Yonder, Two-Step, Honky-Tonk).
- Split "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for Texan English.
- When a sign features Texas BBQ traditions, kolaches, or classic Lone Star sayings, add a warm, neighborly cultural "note".`,
  clarificationTemplates: {
    defaultWord: { text: 'that phrase' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `Hold on partner, what’s '${word.text}' mean?`;
      return {
        id: 'clarify_en_tx_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: [
          ...wordTokenSegments('Hold on partner, what’s '),
          { text: "'" },
          ...wordTokenSegments(word.text),
          { text: "'" },
          ...wordTokenSegments(' mean?'),
        ],
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_en_tx_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: 'Come again? Say that one more time for me!',
      segments: wordTokenSegments('Come again? Say that one more time for me!'),
      meaning: 'Could you repeat that one more time for me?',
    },
    slowerHint: {
      id: 'clarify_en_tx_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: 'Hold your horses — could you slow that down a hair?',
      segments: wordTokenSegments('Hold your horses — could you slow that down a hair?'),
      meaning: 'Wait a moment — could you speak a little more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_en_tx_brisket_porch',
    language: 'en-TX',
    penpalId: 'wyatt',
    title: 'Post-oak brisket & sweet tea',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...EN_TX_PROFILE.greeting,
        id: 'sample_en_tx_m1',
        createdAt: t1,
      },
      {
        id: 'sample_en_tx_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4200,
        text: 'Hey Wyatt! My week is going pretty well. I am about to drive over there and maybe I could help you with the barbecue.',
        segments: annotatePhonetics(
          'Hey Wyatt! My week is going pretty well. I am about to drive over there and maybe I could help you with the barbecue.',
          { my: 'mah', well: 'way-uhl', drive: 'drah-v' },
        ),
        meaning:
          'Hi Wyatt! My week is going pretty well. I am about to drive over and maybe I could help you with the barbecue.',
        recast: {
          text: 'Howdy Wyatt! Week’s goin’ fair to middlin’. I’m fixin’ to head over yonder and I might could lend a hand with that brisket!',
          segments: annotatePhonetics(
            'Howdy Wyatt! Week’s goin’ fair to middlin’. I’m fixin’ to head over yonder and I might could lend a hand with that brisket!',
            { "goin'": 'go-in’', "fixin' to": 'fix-in-tuh', might: 'mah-t' },
          ),
          meaning:
            'Hey Wyatt! The week is going pretty well. I am getting ready to head over there and I might be able to help out with that brisket!',
          note: '“Fixin’ to”, “over yonder”, and “might could” sound straight out of a Hill Country backyard.',
        },
        mixedLanguageBridges: [
          {
            english: 'about to',
            target: 'fixin’ to',
            segments: wordTokenSegments('fixin’ to'),
          },
          {
            english: 'over there',
            target: 'over yonder',
            segments: wordTokenSegments('over yonder'),
          },
          {
            english: 'maybe I could',
            target: 'might could',
            segments: wordTokenSegments('might could'),
          },
        ],
        pronunciationCue: {
          targetWord: 'drive',
          soundLabel: 'Smoothed Texas "I" vowel',
          whatWasHeard:
            'Super clear and friendly! Your "drive" finished with a sharp upward "ee" glide at the end.',
          mouthFeelCue:
            'Relax your jaw and keep your tongue low on "drah-v" without sliding high toward "ee" — that one smooth vowel gives you instant Austin warmth.',
        },
        fluency: {
          tier: 2,
          vibeLabel: 'Clear & friendly — ready for some Texas drawl!',
          upgradeSuggestion: {
            text: 'I’m fixin’ to head over yonder and might could help tend that smoker, y’all!',
            segments: annotatePhonetics(
              'I’m fixin’ to head over yonder and might could help tend that smoker, y’all!',
              { "fixin' to": 'fix-in-tuh', might: 'mah-t', "y'all": 'yawl' },
            ),
            meaning:
              'I am about to head over there and might be able to help tend that barbecue smoker, everyone!',
            note: 'Blending “fixin’ to” with the classic double modal “might could” feels warm and unmistakable.',
          },
        },
      },
      {
        id: 'sample_en_tx_m3',
        role: 'penpal',
        createdAt: t3,
        mood: 'surprised',
        text: 'Well dadgum, c’mon over then! That post-oak brisket’s been smokin’ since sunrise — ain’t my first rodeo, I promise. Reckon you want a cold sweet tea or a warm jalapeño kolache first?',
        segments: annotatePhonetics(
          'Well dadgum, c’mon over then! That post-oak brisket’s been smokin’ since sunrise — ain’t my first rodeo, I promise. Reckon you want a cold sweet tea or a warm jalapeño kolache first?',
          {
            well: 'way-uhl',
            "smokin'": 'smoh-kin’',
            my: 'mah',
            kolache: 'koh-LAH-chee',
          },
        ),
        meaning:
          "Well goodness, come on over then! That post-oak brisket has been smoking since sunrise — I've done this plenty of times before, I promise. Do you think you want a cold sweet tea or a warm jalapeño kolache first?",
        keyPhrases: [
          {
            text: 'ain’t my first rodeo',
            segments: wordTokenSegments('ain’t my first rodeo'),
            meaning: "I've done this plenty of times before / I know the ropes",
          },
          {
            text: 'I reckon',
            segments: wordTokenSegments('I reckon'),
            meaning: 'I figure / I suppose / I think',
          },
          {
            text: 'Well dadgum!',
            segments: wordTokenSegments('Well dadgum!'),
            meaning: 'Well goodness! / Well I’ll be! (friendly mild exclamation)',
          },
        ],
        expressionNotes: [
          {
            expression: 'fixin’ to',
            segments: wordTokenSegments('fixin’ to'),
            kind: 'dialect',
            literalMeaning: 'getting set / preparing to do something',
            explanation:
              'One of Texas’s most beloved everyday expressions — means "about to" or "getting ready to", used for anything from pouring sweet tea to heading out the door.',
            everydayEquivalent: 'about to / getting ready to',
          },
          {
            expression: 'might could',
            segments: wordTokenSegments('might could'),
            kind: 'dialect',
            literalMeaning: 'a warm double modal combining "might" + "could"',
            explanation:
              'A polite, laid-back Southern way to soften "maybe I can" without sounding pushy — "I might could stop by around five."',
            everydayEquivalent: 'might be able to',
          },
          {
            expression: 'ain’t my first rodeo',
            segments: wordTokenSegments('ain’t my first rodeo'),
            kind: 'idiom',
            literalMeaning: 'this is not my first time riding at a rodeo',
            explanation:
              'Playful, confident Texas way of saying "I’ve got plenty of experience handling this — don’t worry, you’re in good hands."',
            everydayEquivalent: 'I’ve done this plenty of times before',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_en_tx_1',
    language: 'en-TX',
    text: 'I’m fixin’ to head on over',
    segments: wordTokenSegments('I’m fixin’ to head on over'),
    meaning: 'I am just about to head over there',
    note: 'Classic Austin & Hill Country phrasing for getting ready to go',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_en_tx_bbq_line',
      language: 'en-TX',
      title: 'Saturday Morning BBQ Line',
      location: 'East Austin Smokehouse',
      settingSummary:
        'Post-oak smoke drifts across folding lawn chairs outside a legendary Austin barbecue joint while folks swap stories in line with cold drinks.',
      scenarioPrompt:
        'You and the learner are standing together in a cheerful Saturday morning line outside a famous Central Texas barbecue joint in Austin. The smell of post-oak smoked brisket, pork ribs, and jalapeño cheddar sausage fills the air, and the pitmaster is slicing right onto butcher paper. Help them order like a Texan.',
      openingMessage: {
        role: 'penpal',
        text: 'Howdy, y’all! Smell that post-oak smoke? We’re finally fixin’ to step up to the butcher paper. You reckon we oughta go with fatty moist brisket, lean, or a little bit of both?',
        segments: wordTokenSegments(
          'Howdy, y’all! Smell that post-oak smoke? We’re finally fixin’ to step up to the butcher paper. You reckon we oughta go with fatty moist brisket, lean, or a little bit of both?',
        ),
        meaning:
          'Hello! Can you smell that post-oak wood smoke? We are finally about to step up to the counter. Do you think we should order marbled moist brisket, lean brisket, or a bit of both?',
        keyPhrases: [
          {
            text: 'fixin’ to step up',
            segments: wordTokenSegments('fixin’ to step up'),
            meaning: 'just about to walk up to the counter',
          },
          {
            text: 'You reckon we oughta',
            segments: wordTokenSegments('You reckon we oughta'),
            meaning: 'Do you think we should',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Give me half a pound of moist brisket and a link of sausage!',
          segments: wordTokenSegments(
            'Give me half a pound of moist brisket and a link of sausage!',
          ),
          meaning: 'I’ll take half a pound of marbled brisket and a sausage link!',
        },
        {
          text: 'I reckon a big scoop of potato salad wouldn’t hurt none.',
          segments: wordTokenSegments('I reckon a big scoop of potato salad wouldn’t hurt none.'),
          meaning: 'I think a generous scoop of potato salad would be great too.',
        },
        {
          text: 'Don’t forget the pickles, onions, and white bread!',
          segments: wordTokenSegments('Don’t forget the pickles, onions, and white bread!'),
          meaning: 'Make sure we grab the classic Texas BBQ pickles, sliced onion, and bread!',
        },
        {
          text: 'Dadgum, that bark on the brisket is mighty fine!',
          segments: wordTokenSegments('Dadgum, that bark on the brisket is mighty fine!'),
          meaning: 'Goodness, that peppery crust on the brisket is delicious!',
        },
      ],
    },
    {
      id: 'moment_en_tx_kolache_stop',
      language: 'en-TX',
      title: 'I-35 Kolache Road-Trip Stop',
      location: 'West, TX · Czech Bakery',
      settingSummary:
        'Trays of warm pillowy fruit kolaches and savory klobasniky line the bakery glass right off the Texas highway at sunrise.',
      scenarioPrompt:
        'You and the learner pulled off Highway I-35 in West, Texas on a sunny road trip to grab warm Czech-Texas kolaches and strong coffee. Chat warmly about road trips, flavor picks (peach, cream cheese, sausage-and-jalapeño), and Texas hospitality.',
      openingMessage: {
        role: 'penpal',
        text: 'Alright partner, we made it to the bakery before the morning rush! All y’all gotta try a warm sausage-jalapeño kolache and a peach one for the road. What’s catchin’ your eye over yonder?',
        segments: wordTokenSegments(
          'Alright partner, we made it to the bakery before the morning rush! All y’all gotta try a warm sausage-jalapeño kolache and a peach one for the road. What’s catchin’ your eye over yonder?',
        ),
        meaning:
          'Alright friend, we beat the morning rush! Everyone has to try a warm sausage-jalapeño kolache and a peach one for the drive. What looks good to you over there?',
        keyPhrases: [
          {
            text: 'all y’all',
            segments: wordTokenSegments('all y’all'),
            meaning: 'every single one of you / everybody',
          },
          {
            text: 'over yonder',
            segments: wordTokenSegments('over yonder'),
            meaning: 'over there (a short distance away)',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'I’m fixin’ to grab two sausage kolaches and a black coffee.',
          segments: wordTokenSegments('I’m fixin’ to grab two sausage kolaches and a black coffee.'),
          meaning: 'I am about to order two savory sausage kolaches and a black coffee.',
        },
        {
          text: 'Might could split a half-dozen peach ones for the drive!',
          segments: wordTokenSegments('Might could split a half-dozen peach ones for the drive!'),
          meaning: 'Maybe we could split six peach kolaches for the road trip!',
        },
        {
          text: 'Much obliged, ma’am — they smell heavenly!',
          segments: wordTokenSegments('Much obliged, ma’am — they smell heavenly!'),
          meaning: 'Thank you so much — they smell amazing!',
        },
        {
          text: 'Hold your horses, let me grab extra napkins first!',
          segments: wordTokenSegments('Hold your horses, let me grab extra napkins first!'),
          meaning: 'Wait just a second, let me grab extra napkins first!',
        },
      ],
    },
    {
      id: 'moment_en_tx_honky_tonk',
      language: 'en-TX',
      title: 'Friday Night Honky-Tonk Two-Step',
      location: 'South Congress, Austin',
      settingSummary:
        'Neon beer signs glow over a scuffed pinewood dance floor while a pedal-steel guitar glides into a classic Texas two-step.',
      scenarioPrompt:
        'You and the learner just walked into a friendly Austin honky-tonk dance hall on Friday night. A live country band with fiddle and pedal steel is playing, couples in boots are gliding smoothly counterclockwise around the pine floor, and the vibe is pure Texas joy.',
      openingMessage: {
        role: 'penpal',
        text: 'Listen to that pedal steel sing! Ain’t nothin’ beats a Friday night two-step on South Congress. Don’t worry if you’re brand new — I might could show you the basic step right here, or you wanna grab a cold drink first?',
        segments: wordTokenSegments(
          'Listen to that pedal steel sing! Ain’t nothin’ beats a Friday night two-step on South Congress. Don’t worry if you’re brand new — I might could show you the basic step right here, or you wanna grab a cold drink first?',
        ),
        meaning:
          "Listen to that pedal-steel guitar! Nothing beats dancing the two-step on South Congress on Friday night. Don't worry if you're a beginner — I can show you the basic step right here, or would you rather get a cold drink first?",
        keyPhrases: [
          {
            text: 'Ain’t nothin’ beats',
            segments: wordTokenSegments('Ain’t nothin’ beats'),
            meaning: 'Nothing is better than',
          },
          {
            text: 'might could show you',
            segments: wordTokenSegments('might could show you'),
            meaning: 'could happily show you',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Let’s give it a whirl — ain’t my first rodeo!',
          segments: wordTokenSegments('Let’s give it a whirl — ain’t my first rodeo!'),
          meaning: "Let's try it — I've done this before!",
        },
        {
          text: 'Hold your horses, teach me the footwork nice and slow!',
          segments: wordTokenSegments('Hold your horses, teach me the footwork nice and slow!'),
          meaning: 'Hang on a second, show me the steps slowly!',
        },
        {
          text: 'That fiddle player sure knows how to light up a room!',
          segments: wordTokenSegments('That fiddle player sure knows how to light up a room!'),
          meaning: 'That violinist really brings the whole hall to life!',
        },
        {
          text: 'I reckon we earned a cold sweet tea after that tune!',
          segments: wordTokenSegments('I reckon we earned a cold sweet tea after that tune!'),
          meaning: 'I figure we earned a cold iced tea after that song!',
        },
      ],
    },
    {
      id: 'moment_en_tx_hill_country_sunset',
      language: 'en-TX',
      title: 'Hill Country Porch Sunset',
      location: 'Fredericksburg, Texas Hill Country',
      settingSummary:
        'Crickets tune up across rolling limestone hills painted burnt-orange at dusk while rocking chairs creak on a wide cedar porch.',
      scenarioPrompt:
        'You and the learner are unwinding in rocking chairs on a cedar porch overlooking the Texas Hill Country at sunset with iced sweet tea and fresh peaches. Chat at a relaxed, neighborly pace about slowing down, wide open skies, and favorite Texas stories.',
      openingMessage: {
        role: 'penpal',
        text: 'Pull up a rocker and take a look at that sky over yonder — pure Texas gold. How you holdin’ up after a long week? Fair to middlin’, or ready to kick your boots off for good?',
        segments: wordTokenSegments(
          'Pull up a rocker and take a look at that sky over yonder — pure Texas gold. How you holdin’ up after a long week? Fair to middlin’, or ready to kick your boots off for good?',
        ),
        meaning:
          'Pull up a rocking chair and look at that sunset over there — pure Texas gold. How are you holding up after a long week? Doing pretty well, or totally ready to relax?',
        keyPhrases: [
          {
            text: 'fair to middlin’',
            segments: wordTokenSegments('fair to middlin’'),
            meaning: 'doing pretty well / alright',
          },
          {
            text: 'kick your boots off',
            segments: wordTokenSegments('kick your boots off'),
            meaning: 'relax completely and unwind',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Doing fair to middlin’, Wyatt — glad to be off my feet!',
          segments: wordTokenSegments('Doing fair to middlin’, Wyatt — glad to be off my feet!'),
          meaning: 'Doing pretty well, Wyatt — happy to sit down and rest!',
        },
        {
          text: 'Dadgum, you sure don’t see sunsets like that in the city.',
          segments: wordTokenSegments('Dadgum, you sure don’t see sunsets like that in the city.'),
          meaning: 'Goodness, you really never see sunsets like that in the city.',
        },
        {
          text: 'Much obliged for the sweet tea — hits the spot!',
          segments: wordTokenSegments('Much obliged for the sweet tea — hits the spot!'),
          meaning: 'Thank you kindly for the iced sweet tea — it’s so refreshing!',
        },
        {
          text: 'I reckon I could sit on this porch all evening.',
          segments: wordTokenSegments('I reckon I could sit on this porch all evening.'),
          meaning: 'I think I could happily sit on this porch all night long.',
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_en_tx_1',
      language: 'en-TX',
      text: 'Howdy, y’all! I’m fixin’ to pour some cold sweet tea.',
      segments: annotatePhonetics('Howdy, y’all! I’m fixin’ to pour some cold sweet tea.', {
        "y'all": 'yawl',
        "fixin' to": 'fix-in-tuh',
      }),
      meaning: 'Hello everyone! I am just about to pour some cold iced sweet tea.',
      contextHint: 'Classic warm Texas welcome — relax the "-g" in "fixin’" and let it glide.',
      source: 'curated',
    },
    {
      id: 'curated_en_tx_2',
      language: 'en-TX',
      text: 'That post-oak brisket right over yonder smells mighty fine!',
      segments: annotatePhonetics('That post-oak brisket right over yonder smells mighty fine!', {
        right: 'rah-t',
        mighty: 'mah-tee',
        fine: 'fahn',
      }),
      meaning: 'That oak-smoked brisket right over there smells delicious!',
      contextHint: 'Great for feeling the smoothed Texas "I" vowel in "right" and "mighty".',
      source: 'curated',
    },
    {
      id: 'curated_en_tx_3',
      language: 'en-TX',
      text: 'I reckon we might could drive out before ten, y’all.',
      segments: annotatePhonetics('I reckon we might could drive out before ten, y’all.', {
        might: 'mah-t',
        drive: 'drah-v',
        ten: 'tin',
        "y'all": 'yawl',
      }),
      meaning: 'I think we might be able to drive out before ten, everyone.',
      contextHint: 'Practice the double modal "might could", flat "drive" (drah-v), and pin-pen "ten".',
      source: 'curated',
    },
    {
      id: 'curated_en_tx_4',
      language: 'en-TX',
      text: 'Hold your horses, partner — ain’t my first rodeo!',
      segments: annotatePhonetics('Hold your horses, partner — ain’t my first rodeo!', {
        my: 'mah',
      }),
      meaning: "Slow down a second, friend — I've done this plenty of times before!",
      contextHint: 'Fun, confident Lone Star idiom with unhurried porch rhythm.',
      source: 'curated',
    },
    {
      id: 'curated_en_tx_5',
      language: 'en-TX',
      text: 'Well, grab a pen — that guy’s all hat and no cattle, bless his heart.',
      segments: annotatePhonetics(
        'Well, grab a pen — that guy’s all hat and no cattle, bless his heart.',
        { well: 'way-uhl', pen: 'pin', "guy's": 'gahz' },
      ),
      meaning: 'Well, write this down — that fellow is all talk and no action, goodness gracious.',
      contextHint: 'Pairs Texas vowel breaking ("well"), pin-pen merger ("pen"), and iconic ranch wit.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: 'Howdy Wyatt! Doing fair to middlin’ — how about y’all?',
      segments: wordTokenSegments('Howdy Wyatt! Doing fair to middlin’ — how about y’all?'),
      meaning: 'Hey Wyatt! Doing pretty well — how about you?',
      vibe: 'Warm greeting',
    },
    {
      text: 'I’m fixin’ to grab some brisket and a tall sweet tea!',
      segments: wordTokenSegments('I’m fixin’ to grab some brisket and a tall sweet tea!'),
      meaning: 'I am about to get some barbecue brisket and a tall iced tea!',
      vibe: 'Hungry & eager',
    },
    {
      text: 'I reckon I might could swing by this weekend!',
      segments: wordTokenSegments('I reckon I might could swing by this weekend!'),
      meaning: 'I think I might be able to drop by this weekend!',
      vibe: 'Laid-back yes',
    },
    {
      text: 'Much obliged, partner — ain’t my first rodeo!',
      segments: wordTokenSegments('Much obliged, partner — ain’t my first rodeo!'),
      meaning: "Thank you kindly, friend — I know what I'm doing!",
      vibe: 'Playful confidence',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'en_tx_smokehouse_board',
      language: 'en-TX',
      title: 'Hill Country Smokehouse Menu',
      subtitle: 'Post-Oak Brisket · Sweet Tea · Fixin’s',
      location: 'East Austin, TX',
      headerTag: 'SMOKEHOUSE',
      palette: {
        background: '#FAF1E6',
        surface: '#F1E2D0',
        border: '#B54F2D',
        ink: '#2E1810',
        mutedInk: '#6E4C3D',
        accent: '#B54F2D',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-TX',
        sceneSummary: 'Central Texas smokehouse menu board with brisket, sausage, and sides',
        fullTranslation:
          'Post-Oak Smoked Brisket\nJalapeño Cheddar Links\nAll the Fixin’s & Sweet Tea\nHowdy Y’all — Come Hungry!',
        blocks: [
          {
            id: 'tx_bbq_b1',
            originalText: 'Post-Oak Smoked Brisket',
            segments: wordTokenSegments('Post-Oak Smoked Brisket'),
            translation: 'Beef brisket slow-smoked over Texas post-oak wood',
            box: { ymin: 165, xmin: 85, ymax: 290, xmax: 915 },
            words: [
              {
                id: 'tx_bbq_w1',
                text: 'Post-Oak',
                meaning: 'signature Central Texas oak wood used for smoking',
                note: 'Gives Austin & Lockhart barbecue its clean, mellow smoke without overpowering the beef.',
                box: { ymin: 180, xmin: 160, ymax: 275, xmax: 402 },
              },
              {
                id: 'tx_bbq_w2',
                text: 'Brisket',
                meaning: 'slow-smoked beef brisket with peppery bark',
                note: 'Ask for "moist" (fatty point) or "lean" (flat) — locals almost always order a slice of moist!',
                box: { ymin: 180, xmin: 622, ymax: 275, xmax: 840 },
              },
            ],
          },
          {
            id: 'tx_bbq_b2',
            originalText: 'All the Fixin’s',
            segments: wordTokenSegments('All the Fixin’s'),
            translation: 'All the classic Texas side dishes and trimmings',
            box: { ymin: 350, xmin: 120, ymax: 475, xmax: 880 },
            words: [
              {
                id: 'tx_bbq_w3',
                text: 'Fixin’s',
                meaning: 'traditional side dishes and garnishes',
                note: 'Pickles, sliced white onions, pinto beans, potato salad, and slices of soft white bread.',
                box: { ymin: 365, xmin: 510, ymax: 460, xmax: 811 },
              },
            ],
          },
          {
            id: 'tx_bbq_b3',
            originalText: 'Cold Sweet Tea',
            segments: wordTokenSegments('Cold Sweet Tea'),
            translation: 'Iced black tea brewed sweet over plenty of ice',
            box: { ymin: 535, xmin: 125, ymax: 660, xmax: 875 },
            words: [
              {
                id: 'tx_bbq_w4',
                text: 'Sweet Tea',
                meaning: 'classic Southern iced tea sweetened while hot',
                note: 'Practically the unofficial house beverage of Texas — specify "unsweet" if you want plain iced tea!',
                box: { ymin: 550, xmin: 408, ymax: 645, xmax: 800 },
              },
            ],
          },
          {
            id: 'tx_bbq_b4',
            originalText: 'Howdy Y’all!',
            segments: wordTokenSegments('Howdy Y’all!'),
            translation: 'Hello everyone!',
            box: { ymin: 720, xmin: 145, ymax: 845, xmax: 855 },
            words: [
              {
                id: 'tx_bbq_w5',
                text: 'Howdy',
                meaning: 'warm, neighborly Texas hello',
                note: 'Short for "How do you do?" — friendly for strangers and lifelong friends alike.',
                box: { ymin: 735, xmin: 225, ymax: 830, xmax: 481 },
              },
              {
                id: 'tx_bbq_w6',
                text: 'Y’all',
                meaning: 'you all / everybody',
                note: 'Texas’s most useful pronoun — plural "you", and "all y’all" means the entire crowd!',
                box: { ymin: 735, xmin: 507, ymax: 830, xmax: 744 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'en_tx_roadside_kolache',
      language: 'en-TX',
      title: 'I-35 Kolache & Dance Hall Sign',
      subtitle: 'Hot Kolaches · Live Two-Step Tonight',
      location: 'West & Hill Country, TX',
      headerTag: 'ROADSIDE SIGN',
      palette: {
        background: '#221712',
        surface: '#312119',
        border: '#E8835B',
        ink: '#FAF3EA',
        mutedInk: '#D4BDB0',
        accent: '#F08A64',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'en-TX',
        sceneSummary: 'Vintage Texas highway sign for fresh kolaches and Friday honky-tonk music',
        fullTranslation:
          'Fresh Czech Kolaches Daily\nLive Honky-Tonk Two-Step\nJust Over Yonder\nY’all Come Back Now!',
        blocks: [
          {
            id: 'tx_road_b1',
            originalText: 'Fresh Kolaches Daily',
            segments: wordTokenSegments('Fresh Kolaches Daily'),
            translation: 'Warm Czech-Texas sweet & savory pastries baked every morning',
            box: { ymin: 165, xmin: 95, ymax: 290, xmax: 905 },
            words: [
              {
                id: 'tx_road_w1',
                text: 'Kolaches',
                meaning: 'soft yeast pastries filled with fruit, cream cheese, or sausage',
                note: 'Brought by Czech immigrants to Central Texas in the 1800s — a mandatory highway road-trip ritual!',
                box: { ymin: 180, xmin: 361, ymax: 275, xmax: 639 },
              },
            ],
          },
          {
            id: 'tx_road_b2',
            originalText: 'Live Honky-Tonk Two-Step',
            segments: wordTokenSegments('Live Honky-Tonk Two-Step'),
            translation: 'Live country dance hall music for classic Texas two-stepping',
            box: { ymin: 350, xmin: 85, ymax: 475, xmax: 915 },
            words: [
              {
                id: 'tx_road_w2',
                text: 'Honky-Tonk',
                meaning: 'classic live country music dance hall',
                note: 'Think wooden floors, neon signs, pedal-steel guitar, and friendly neighbors dancing.',
                box: { ymin: 365, xmin: 303, ymax: 460, xmax: 589 },
              },
              {
                id: 'tx_road_w3',
                text: 'Two-Step',
                meaning: 'traditional quick-quick-slow-slow Texas partner dance',
                note: 'Dancers glide smoothly counterclockwise around the room like a friendly wagon train.',
                box: { ymin: 365, xmin: 604, ymax: 460, xmax: 832 },
              },
            ],
          },
          {
            id: 'tx_road_b3',
            originalText: 'Just Over Yonder',
            segments: wordTokenSegments('Just Over Yonder'),
            translation: 'Right up the road / just over there',
            box: { ymin: 535, xmin: 120, ymax: 660, xmax: 880 },
            words: [
              {
                id: 'tx_road_w4',
                text: 'Over Yonder',
                meaning: 'over there (usually with a casual chin point)',
                note: 'In Texas, "over yonder" can mean across the porch or fifteen miles down a ranch road!',
                box: { ymin: 550, xmin: 379, ymax: 645, xmax: 804 },
              },
            ],
          },
          {
            id: 'tx_road_b4',
            originalText: 'Y’all Come Back Now!',
            segments: wordTokenSegments('Y’all Come Back Now!'),
            translation: 'Please visit us again soon!',
            box: { ymin: 720, xmin: 100, ymax: 845, xmax: 900 },
            words: [
              {
                id: 'tx_road_w5',
                text: 'Come Back Now',
                meaning: 'come visit again soon (classic Southern farewell)',
                note: 'Warm parting blessing — "now" adds friendly rhythm, not urgency.',
                box: { ymin: 735, xmin: 360, ymax: 830, xmax: 808 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_en_tx_0',
      tier: 'first_words',
      promptText:
        'Howdy, y’all! Right this way for cold sweet tea — give a warm "Howdy, y’all!" or tell me how you’re doin’!',
      segments: wordTokenSegments(
        'Howdy, y’all! Right this way for cold sweet tea — give a warm "Howdy, y’all!" or tell me how you’re doin’!',
      ),
      meaning:
        'Hello everyone! Right this way for cold sweet tea — try a short warm greeting back to Wyatt.',
      cue: 'Just one easy phrase — feel the round "y’all" (yawl) and smooth open "right" (rah-t).',
    },
    {
      id: 'level_en_tx_1',
      tier: 'seedling',
      promptText:
        'Howdy, partner! I’m Wyatt down in Austin. How’s your day goin’? You more of a sweet tea person or a hot coffee person?',
      segments: wordTokenSegments(
        'Howdy, partner! I’m Wyatt down in Austin. How’s your day goin’? You more of a sweet tea person or a hot coffee person?',
      ),
      meaning:
        "Hello, friend! I'm Wyatt in Austin. How is your day going? Do you prefer iced sweet tea or hot coffee?",
      cue: 'Say hello in your own easygoing words — standard English is totally fine while you warm up to the Texas drawl.',
    },
    {
      id: 'level_en_tx_2',
      tier: 'growing',
      promptText:
        'What are y’all fixin’ to do this weekend? Thinkin’ about taking a Hill Country drive, grabbing a pen to map out a road trip, or just kickin’ your boots off?',
      segments: wordTokenSegments(
        'What are y’all fixin’ to do this weekend? Thinkin’ about taking a Hill Country drive, grabbing a pen to map out a road trip, or just kickin’ your boots off?',
      ),
      meaning:
        'What are you getting ready to do this weekend? Thinking about a Hill Country drive, planning a road trip, or just relaxing?',
      cue: 'Share 1–2 relaxed sentences — feel "fixin’ to" (fix-in-tuh), flat "drive" (drah-v), and soft "-in’" endings.',
    },
    {
      id: 'level_en_tx_3',
      tier: 'conversational',
      promptText:
        'Suppose we had a wide-open Saturday in the Texas Hill Country with a full tank of gas — how’d you spend it from morning kolaches to porch music under the stars?',
      segments: wordTokenSegments(
        'Suppose we had a wide-open Saturday in the Texas Hill Country with a full tank of gas — how’d you spend it from morning kolaches to porch music under the stars?',
      ),
      meaning:
        'Suppose we had a completely open Saturday in the Texas Hill Country with a full gas tank — how would you spend it from morning pastries to evening porch music?',
      cue: 'Tell a laid-back story with unhurried Texas rhythm, weaving in your favorite Lone Star expressions.',
    },
    {
      id: 'level_en_tx_4',
      tier: 'local',
      promptText:
        'Well, ain’t it fine when you find a roadside spot right over yonder that serves real smoky brisket — not all hat and no cattle! Tell me about a favorite road-trip stop y’all might could drive to anytime.',
      segments: wordTokenSegments(
        'Well, ain’t it fine when you find a roadside spot right over yonder that serves real smoky brisket — not all hat and no cattle! Tell me about a favorite road-trip stop y’all might could drive to anytime.',
      ),
      meaning:
        'Well, isn’t it wonderful when you find a genuinely great roadside spot? Tell me about a favorite road-trip stop you could drive to anytime.',
      cue: 'Lean into full Hill Country rhythm — two-beat "well" (way-uhl), flat "right/drive/time", pin-pen vowels, and "might could".',
    },
  ],
  accentCards: [
    {
      id: 'accent_en_tx_monophthong_i',
      focusLabel: 'Monophthongal Texas "I"',
      contrastPair: 'right · drive · time → rah-t · drah-v · tah-m',
      targetPhrase: 'Take a right on the ranch road — smooth drive every time.',
      segments: annotatePhonetics('Take a right on the ranch road — smooth drive every time.', {
        right: 'rah-t',
        drive: 'drah-v',
        time: 'tah-m',
      }),
      phoneticCue: 'rah-t · drah-v · tah-m',
      mouthFeelCue:
        'Drop your jaw slightly and keep your tongue low and flat on a steady "ah" without sliding upward toward "ee" before the consonant.',
      meaning: 'Smoothing the "I" diphthong is the single warmest signature of an authentic Texas accent.',
    },
    {
      id: 'accent_en_tx_pin_pen',
      focusLabel: '"pin / pen" vowel merger',
      contrastPair: 'pen / ten / when → pin / tin / whin',
      targetPhrase: 'Grab a pen — we’re fixin’ to roll out around ten when y’all are set.',
      segments: annotatePhonetics(
        'Grab a pen — we’re fixin’ to roll out around ten when y’all are set.',
        { pen: 'pin', "fixin' to": 'fix-in-tuh', ten: 'tin', when: 'whin', "y'all": 'yawl' },
      ),
      phoneticCue: 'pin · tin · whin (before n / m)',
      mouthFeelCue:
        'Right before "n" or "m", raise the front of your tongue slightly higher so "pen", "ten", and "when" blend warmly toward "pin".',
      meaning: 'Across Texas and the South, short "e" and short "i" naturally merge right before nasal consonants.',
    },
    {
      id: 'accent_en_tx_vowel_breaking',
      focusLabel: 'Texas vowel breaking / drawl',
      contrastPair: 'well · here · bad → way-uhl · hee-yuh · bay-ud',
      targetPhrase: 'Well, it ain’t half bad sitting right here on the porch.',
      segments: annotatePhonetics('Well, it ain’t half bad sitting right here on the porch.', {
        well: 'way-uhl',
        bad: 'bay-ud',
        right: 'rah-t',
        here: 'hee-yuh',
      }),
      phoneticCue: 'way-uhl · bay-ud · hee-yuh',
      mouthFeelCue:
        'Give stressed one-syllable words an unhurried extra half-beat, letting the vowel glide gently open into a soft second beat without rushing.',
      meaning: 'Texas drawl isn’t speaking slowly — it’s letting key stressed vowels stretch into a relaxed two-part glide.',
    },
    {
      id: 'accent_en_tx_in_reduction',
      focusLabel: 'Relaxed "-in’" endings',
      contrastPair: 'fixin’ · goin’ · smokin’',
      targetPhrase: 'I’m fixin’ to check the brisket — it’s been goin’ since dawn.',
      segments: annotatePhonetics('I’m fixin’ to check the brisket — it’s been goin’ since dawn.', {
        "fixin' to": 'fix-in-tuh',
        "goin'": 'go-in’',
      }),
      phoneticCue: 'fix-in-tuh · go-in’',
      mouthFeelCue:
        'Tap your tongue tip lightly behind your top teeth for an easy front "n" instead of raising the back of your tongue for a heavy "-ng".',
      meaning: 'Soft "-in’" endings keep everyday Austin speech warm, neighborly, and effortless.',
    },
    {
      id: 'accent_en_tx_hospitality_cadence',
      focusLabel: 'Rising-falling hospitality cadence',
      contrastPair: 'warm Hill Country pitch arc',
      targetPhrase: 'Howdy, partner — pull up a chair and grab some sweet tea.',
      segments: annotatePhonetics('Howdy, partner — pull up a chair and grab some sweet tea.', {
        howdy: 'HOW-dee',
      }),
      phoneticCue: 'HOW-dee ↗↘ · sweet tea ↘',
      mouthFeelCue:
        'Open greetings with a bright, sunlit lift on the first syllable, then let the rest of the phrase settle calmly downward like rocking on a porch.',
      meaning: 'Texas hospitality lives in the melody — warm lift up front, calm unhurried landing at the end.',
    },
    {
      id: 'accent_en_tx_yall_double_modal',
      focusLabel: '"y’all" & "might could" rhythm',
      contrastPair: 'y’all (yawl) · might could (mah-t could)',
      targetPhrase: 'Y’all might could swing over yonder before sunset.',
      segments: annotatePhonetics('Y’all might could swing over yonder before sunset.', {
        "y'all": 'yawl',
        might: 'mah-t',
      }),
      phoneticCue: 'yawl · mah-t could (one smooth beat)',
      mouthFeelCue:
        'Open "y’all" warmly at the back of your mouth ("yawl") and glide "might could" together as one polite, soft beat with zero pause between modals.',
      meaning: 'Double modals like "might could" sound unhurried and considerate when spoken smoothly as a single unit.',
    },
  ],
  flashcards: [
    {
      id: 'card_en_tx_fixin_to',
      language: 'en-TX',
      frontText: 'fixin’ to',
      frontSegments: wordTokenSegments('fixin’ to'),
      meaning: 'just about to / getting ready to',
      exampleText: 'I’m fixin’ to slice this brisket — grab yourself a plate, y’all!',
      exampleSegments: wordTokenSegments(
        'I’m fixin’ to slice this brisket — grab yourself a plate, y’all!',
      ),
      exampleMeaning: 'I am just about to slice this brisket — grab a plate, everyone!',
      note: 'Texas’s signature future-intention phrase — flows together quickly like "fixin’-tuh".',
    },
    {
      id: 'card_en_tx_might_could',
      language: 'en-TX',
      frontText: 'might could',
      frontSegments: wordTokenSegments('might could'),
      meaning: 'might be able to (polite Southern double modal)',
      exampleText: 'If the rain clears up, we might could float the river this afternoon.',
      exampleSegments: wordTokenSegments(
        'If the rain clears up, we might could float the river this afternoon.',
      ),
      exampleMeaning: 'If the rain clears up, we might be able to float down the river this afternoon.',
      note: 'A classic, gentle Southern double modal that keeps suggestions neighborly and unpushy.',
    },
    {
      id: 'card_en_tx_reckon',
      language: 'en-TX',
      frontText: 'I reckon',
      frontSegments: wordTokenSegments('I reckon'),
      meaning: 'I suppose / I figure / I think',
      exampleText: 'I reckon that storm’s gonna roll right past Austin tonight.',
      exampleSegments: wordTokenSegments(
        'I reckon that storm’s gonna roll right past Austin tonight.',
      ),
      exampleMeaning: 'I figure that storm is going to pass right by Austin tonight.',
      note: 'Warm, unhurried way to share a hunch or agree ("I reckon so!").',
    },
    {
      id: 'card_en_tx_all_hat',
      language: 'en-TX',
      frontText: 'all hat and no cattle',
      frontSegments: wordTokenSegments('all hat and no cattle'),
      meaning: 'all talk and no substance / showing off without backing it up',
      exampleText: 'He bragged about his chili recipe, then bought it from a can — all hat and no cattle!',
      exampleSegments: wordTokenSegments(
        'He bragged about his chili recipe, then bought it from a can — all hat and no cattle!',
      ),
      exampleMeaning: 'He bragged about his chili recipe, then served canned chili — all talk and no action!',
      note: 'One of the wittiest ranch idioms in Texas — playful teasing for big talkers.',
    },
    {
      id: 'card_en_tx_first_rodeo',
      language: 'en-TX',
      frontText: 'ain’t my first rodeo',
      frontSegments: wordTokenSegments('ain’t my first rodeo'),
      meaning: "I've done this plenty of times before / I know how this goes",
      exampleText: 'Don’t sweat the smoker temp, partner — ain’t my first rodeo.',
      exampleSegments: wordTokenSegments(
        'Don’t sweat the smoker temp, partner — ain’t my first rodeo.',
      ),
      exampleMeaning: "Don't worry about the barbecue smoker temperature, friend — I've done this lots of times.",
      note: 'Friendly, calm confidence when handling a tricky situation.',
    },
    {
      id: 'card_en_tx_over_yonder',
      language: 'en-TX',
      frontText: 'over yonder',
      frontSegments: wordTokenSegments('over yonder'),
      meaning: 'over there (across the way or down the road)',
      exampleText: 'The best peach stand in the Hill Country is just over yonder past the creek.',
      exampleSegments: wordTokenSegments(
        'The best peach stand in the Hill Country is just over yonder past the creek.',
      ),
      exampleMeaning: 'The best peach stand in the Hill Country is just over there past the creek.',
      note: 'Best delivered with a relaxed wave or nod in the general direction.',
    },
    {
      id: 'card_en_tx_fair_to_middlin',
      language: 'en-TX',
      frontText: 'fair to middlin’',
      frontSegments: wordTokenSegments('fair to middlin’'),
      meaning: 'doing pretty well / alright',
      exampleText: 'How’s the family holdin’ up? — Oh, we’re doin’ fair to middlin’, Wyatt!',
      exampleSegments: wordTokenSegments(
        'How’s the family holdin’ up? — Oh, we’re doin’ fair to middlin’, Wyatt!',
      ),
      exampleMeaning: 'How is the family doing? — Oh, we are doing pretty well, Wyatt!',
      note: 'Humble, folksy Texas reply when someone asks how things are going.',
    },
  ],
  offlineEchoDemoCoach: enTxOfflineEchoDemoCoach,
};
