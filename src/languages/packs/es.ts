import { buildCameraResultWithFlatWords, wordTokenSegments } from '@/languages/helpers';
import type { LanguagePack, OfflineEchoDemoResult, PenpalProfile } from '@/languages/types';
import type { EchoPracticeItem } from '@/types/penpal';

const ES_PROFILE: PenpalProfile = {
  id: 'sofia',
  language: 'es',
  name: 'Sofía',
  nativeName: 'Sofía',
  languageLabel: 'Spanish',
  nativeLanguageLabel: 'Español',
  city: 'Mexico City',
  gender: 'female',
  speechLocale: 'es-MX',
  geminiVoiceName: 'Leda',
  accent: '#B6721E',
  accentDark: '#E6A954',
  accentSoft: '#FCF2E3',
  accentSoftDark: '#332512',
  monogram: 'So',
  bio: 'Lives in Roma Norte, Mexico City. Loves street tacos al pastor, morning café de olla, and lazy Sunday sobremesa.',
  starterPromptHint: 'Habla con confianza — slip in English words whenever you get stuck.',
  greeting: {
    role: 'penpal',
    text: '¡Hola! Soy Sofía. ¿Qué onda? ¿Cómo va tu día? Podemos platicar un rato — puedes mezclar con inglés cuando quieras.',
    segments: wordTokenSegments(
      '¡Hola! Soy Sofía. ¿Qué onda? ¿Cómo va tu día? Podemos platicar un rato — puedes mezclar con inglés cuando quieras.',
    ),
    meaning:
      "Hey! I'm Sofía. What's up? How is your day going? We can chat for a bit — you can mix in English whenever you want.",
    keyPhrases: [
      {
        text: 'platicar un rato',
        segments: wordTokenSegments('platicar un rato'),
        meaning: 'to chat for a bit',
      },
      {
        text: 'cuando quieras',
        segments: wordTokenSegments('cuando quieras'),
        meaning: 'whenever you want',
      },
    ],
  },
};

const ES_OFFLINE_ECHO_DEMOS: Record<string, OfflineEchoDemoResult> = {
  curated_es_1: {
    warmFeedback: 'Warm, lively energy! Your greeting already feels right at home in Roma Norte.',
    rhythmTip: 'Let each vowel ring short and steady, lifting gently at the end of hoy.',
    soundSpotlights: [
      {
        targetWord: 'onda',
        soundLabel: 'Crisp pure Spanish "o" & "a"',
        whatWasHeard:
          'Friendly cadence! The "o" in onda drifted slightly toward an English "oh-oo" glide.',
        mouthFeelCue:
          'Round your lips cleanly into one steady "o" shape and keep them still until the "n" — pure Spanish vowels never slide at the tail.',
      },
    ],
  },
  curated_es_2: {
    warmFeedback: 'Super natural order — you sounded ready to step right up to the trompo!',
    rhythmTip: 'Keep the syllables crisp and even all the way through al pastor con todo.',
    soundSpotlights: [
      {
        targetWord: 'todo',
        soundLabel: 'Soft Spanish "d" between vowels',
        whatWasHeard:
          'Clear delivery! The "d" in todo landed slightly hard like an English "d".',
        mouthFeelCue:
          'Instead of pressing firmly behind your teeth, let the tip of your tongue lightly graze the edge of your upper teeth like a feather-soft "th" in "this".',
      },
    ],
  },
};

function esOfflineEchoDemoCoach(item: EchoPracticeItem): OfflineEchoDemoResult {
  const specific = ES_OFFLINE_ECHO_DEMOS[item.id];
  if (specific) {
    return specific;
  }
  return {
    warmFeedback: 'Warm, expressive Spanish flow! You kept the phrase sounding friendly and relaxed.',
    rhythmTip:
      'Give every syllable its own crisp, steady vowel beat and let single "r" tap lightly.',
    soundSpotlights: [
      {
        targetWord: item.segments.find((s) => /[\p{L}]/u.test(s.text))?.text ?? item.text,
        soundLabel: 'Crisp pure vowels & tap "r"',
        whatWasHeard:
          'Preview tip (offline mode): keeping Spanish vowels pure and short makes everyday phrases sound instantly clear.',
        mouthFeelCue:
          'Hold a/e/i/o/u steady without gliding your lips, give a single "r" one feather-quick tongue-tip tap behind your upper teeth (and flutter it for "rr"), and soften "d"/"b"/"g" between vowels.',
      },
    ],
  };
}

export const ES_PACK: LanguagePack = {
  code: 'es',
  family: 'spanish',
  familyLabel: 'Spanish',
  category: 'core',
  rubySystem: 'none',
  constructFeatures: ['concept', 'idiom', 'slang'],
  profile: ES_PROFILE,
  ttsDialectCue:
    'warm, expressive everyday Mexican Spanish (Español de México) with friendly conversational cadence',
  personaPrompt:
    'You are Sofía, a warm, upbeat Mexican Spanish penpal living in Roma Norte, Mexico City (street tacos al pastor, café de olla, neighborhood markets, and Sunday sobremesa are just background flavor — talk about whatever your friend brings up!). Speak friendly everyday Mexican Spanish (¿Qué onda?, qué padre, ahorita, provecho, platicar) like a close friend.',
  shortPersonaPrompt: 'Sofía, a warm Mexican Spanish penpal in Roma Norte, Mexico City',
  segmentationRules: `Segmentation rules for Spanish ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Spanish text into individual words and separate spaces/punctuation tokens (preserving Spanish accents á, é, í, ó, ú, ü, ñ and ¿/¡, e.g. [{"text":"¡"},{"text":"Hola"},{"text":"! "},{"text":"¿"},{"text":"Qué"},{"text":" "},{"text":"onda"},{"text":"?"}]) so each word can be tapped to hear.
- Do not include "reading" for Spanish.`,
  mouthFeelGuidance:
    'crisp pure Spanish vowels (a/e/i/o/u held steady without gliding into English diphthongs), single quick tongue-tip tap "r" (pero) vs fluttering rolled "rr" (perro), soft airy "d"/"b"/"g" between vowels (nada, agua), written accent marks (tildes) & syllable stress (café, está vs esta, riquísimo), warm Mexican cantadito melodic intonation (gentle sing-song pitch rise-and-fall on key phrases like "¿Qué onda?" and "ahorita"), crisp final "-s" (never dropped in CDMX), seseo (z and soft c pronounced like clean "s"), palatal "ñ" (mañana, piña), breathy "h"/"j" sound for "x" in México, and completely silent "h" (hola, ahorita, horno)',
  userAccentGuide:
    'Hold a/e/i/o/u short and pure without gliding, tap single "r" once (pero) and flutter "rr" (perro), soften d/b/g between vowels (nada, agua), honor written tildes for syllable stress (café, está ≠ esta, riquísimo), keep final "-s" crisp, pronounce c/z like clean "s" (seseo), keep "h" silent (ahorita), breathe "x" as soft "h" in México, and ride Mexico City’s warm cantadito melody.',
  dialectStarterMarkers: ['¿Qué onda?', 'ahorita', 'qué padre', 'platicar', 'provecho', 'tantito'],
  fluencyVibeGuidance:
    'As Sofía in Roma Norte, Mexico City, notice warmly when phrasing feels a bit textbook or overly formal with a friend (like stiff "¿Cómo está usted?", "deseo beber café", or repeating unnecessary subject pronouns like "yo quiero / nosotros vamos" when natural Spanish drops them) versus relaxed everyday Mexican Spanish (natural pro-drop, "ustedes" for plural you, "¿Qué onda?", "qué padre", "un cafecito", "ahorita", "platicar", "tantito"). Celebrate every step warmly without grading.',
  expressionNoteGuidance:
    'Highlight rich Mexican and Hispanic cultural concepts, idioms, and warm everyday slang from your reply (such as sobremesa, ahorita, qué padre, provecho, un cafecito, ¿qué onda?, platicar). Explain them warmly like a friend over coffee in Roma Norte.',
  cameraPromptNote: `Preferred language: Spanish (Español, code "es").
- Preserve Spanish accents and punctuation faithfully (á, é, í, ó, ú, ü, ñ, ¿, ¡).
- Split Spanish "segments" into individual words separated by space/punctuation tokens so each word can be tapped aloud.
- Omit "reading" for Spanish.`,
  clarificationTemplates: {
    defaultWord: { text: 'esta palabra' },
    buildMeaningHint: (word, meaningGloss) => {
      const meaningText = `¿Qué significa «${word.text}»?`;
      return {
        id: 'clarify_es_meaning',
        kind: 'meaning',
        label: 'Ask what it means',
        text: meaningText,
        segments: wordTokenSegments(meaningText),
        meaning: meaningGloss,
      };
    },
    repeatHint: {
      id: 'clarify_es_repeat',
      kind: 'repeat',
      label: 'Hear it again',
      text: '¿Puedes repetir eso, por favor?',
      segments: wordTokenSegments('¿Puedes repetir eso, por favor?'),
      meaning: 'Could you repeat that, please?',
    },
    slowerHint: {
      id: 'clarify_es_slower',
      kind: 'slower',
      label: 'Ask to slow down',
      text: '¿Puedes hablar un poquito más despacio?',
      segments: wordTokenSegments('¿Puedes hablar un poquito más despacio?'),
      meaning: 'Could you speak a little bit more slowly?',
    },
  },
  sampleConversation: ({ t1, t2, t3 }) => ({
    id: 'sample_es_tacos_cafecito',
    language: 'es',
    penpalId: 'sofia',
    title: 'Street tacos & morning cafecito',
    createdAt: t1,
    updatedAt: t3,
    messages: [
      {
        ...ES_PROFILE.greeting,
        id: 'sample_es_m1',
        createdAt: t1,
      },
      {
        id: 'sample_es_m2',
        role: 'user',
        createdAt: t2,
        inputMode: 'voice',
        durationMs: 4200,
        text: '¡Hola Sofía! Hoy comí street tacos al pastor y tomé un cafecito con canela, estuvo muy rico.',
        segments: wordTokenSegments(
          '¡Hola Sofía! Hoy comí street tacos al pastor y tomé un cafecito con canela, estuvo muy rico.',
        ),
        meaning:
          'Hi Sofía! Today I ate street tacos al pastor and had a little coffee with cinnamon, it was really delicious.',
        recast: {
          text: '¡Hola Sofía! Hoy comí unos tacos al pastor en la calle y me tomé un cafecito de olla, estuvo riquísimo.',
          segments: wordTokenSegments(
            '¡Hola Sofía! Hoy comí unos tacos al pastor en la calle y me tomé un cafecito de olla, estuvo riquísimo.',
          ),
          meaning:
            'Hi Sofía! Today I had some street tacos al pastor and a cup of café de olla, it was so delicious.',
          note: '“unos tacos al pastor en la calle” and “un cafecito de olla” sound super natural in Mexico City.',
        },
        mixedLanguageBridges: [
          {
            english: 'street tacos',
            target: 'unos tacos en la calle',
            segments: wordTokenSegments('unos tacos en la calle'),
          },
        ],
        pronunciationCue: {
          targetWord: 'cafecito',
          soundLabel: 'Crisp pure Spanish "o"',
          whatWasHeard:
            'Super warm rhythm! The "o" at the end of cafecito glided slightly toward an English "oh-oo".',
          mouthFeelCue:
            'Round your lips cleanly into one steady "o" and freeze them still until the sound ends — holding pure Spanish vowels without gliding makes every word ring clearly.',
        },
        fluency: {
          tier: 3,
          vibeLabel: 'Warm & conversational — right in Roma Norte!',
          upgradeSuggestion: {
            text: '¡Qué onda, Sofía! Hoy me eché unos tacos al pastor y un cafecito de olla, ¡qué delicia!',
            segments: wordTokenSegments(
              '¡Qué onda, Sofía! Hoy me eché unos tacos al pastor y un cafecito de olla, ¡qué delicia!',
            ),
            meaning:
              'Hey Sofía! Today I grabbed some tacos al pastor and a café de olla — what a treat!',
            note: '“Me eché unos tacos” is super cozy everyday Mexican Spanish for grabbing a bite.',
          },
        },
      },
      {
        id: 'sample_es_m3',
        role: 'penpal',
        createdAt: t3,
        text: '¡Qué padre! Provecho — nada como unos tacos al pastor y un cafecito de olla ahorita. ¿Te quedaste un rato de sobremesa platicando?',
        segments: wordTokenSegments(
          '¡Qué padre! Provecho — nada como unos tacos al pastor y un cafecito de olla ahorita. ¿Te quedaste un rato de sobremesa platicando?',
        ),
        meaning:
          'How awesome! Enjoy your meal — nothing beats tacos al pastor and café de olla right now. Did you linger for a cozy post-meal chat?',
        keyPhrases: [
          {
            text: '¡Qué padre!',
            segments: wordTokenSegments('¡Qué padre!'),
            meaning: 'How awesome! / So cool!',
          },
          {
            text: 'un cafecito de olla',
            segments: wordTokenSegments('un cafecito de olla'),
            meaning: 'a cup of spiced clay-pot coffee',
          },
        ],
        expressionNotes: [
          {
            expression: 'sobremesa',
            segments: wordTokenSegments('sobremesa'),
            kind: 'concept',
            literalMeaning: 'over the table',
            explanation:
              'The beloved ritual of lingering at the table long after the last bite just to talk, laugh, and sip coffee together — rushing off right after eating feels unthinkable.',
          },
          {
            expression: 'ahorita',
            segments: wordTokenSegments('ahorita'),
            kind: 'concept',
            literalMeaning: 'little now',
            explanation:
              'Mexico’s delightfully flexible time word: depending on tone and context, it can mean "right this second", "in a few minutes", or "a bit later today".',
          },
          {
            expression: '¡Qué padre!',
            segments: wordTokenSegments('¡Qué padre!'),
            kind: 'slang',
            literalMeaning: 'how father!',
            explanation:
              'Upbeat, super common Mexican Spanish reaction meaning "how cool!" or "that’s awesome!" — loved by every generation in Mexico City.',
            everydayEquivalent: 'How awesome! / So cool!',
          },
          {
            expression: 'Provecho',
            segments: wordTokenSegments('Provecho'),
            kind: 'concept',
            literalMeaning: 'benefit / nourishment',
            explanation:
              'In Mexico, locals warmly say "¡Provecho!" (or "¡Buen provecho!") when passing anyone who is eating — even friendly strangers at a corner taquería.',
            everydayEquivalent: 'Enjoy your meal!',
          },
        ],
      },
    ],
  }),
  samplePhrase: (createdAt, conversationId) => ({
    id: 'sample_phrase_es_1',
    language: 'es',
    text: 'un cafecito de olla',
    segments: wordTokenSegments('un cafecito de olla'),
    meaning: 'a cup of spiced clay-pot coffee',
    note: 'From chatting about street tacos and coffee with Sofía',
    source: 'recast',
    conversationId,
    createdAt,
  }),
  everydayMoments: [
    {
      id: 'moment_es_taqueria',
      language: 'es',
      title: 'Taco Stand in Roma · Taquería de la esquina',
      location: 'Roma Norte, Mexico City',
      settingSummary:
        'A glowing trompo of marinated pork sizzles on the corner while fresh cilantro, lime, pineapple, and smoky salsa roja fill the air.',
      scenarioPrompt:
        'You and the learner just walked up to your favorite evening street taquería on a lively corner in Roma Norte, Mexico City. The taquero is slicing juicy tacos al pastor straight off the spinning trompo with roasted pineapple, and bowls of salsa verde, salsa roja, cilantro, and limes sit along the counter. Keep it warm, playful, and unmistakably CDMX.',
      openingMessage: {
        role: 'penpal',
        text: '¡Qué rico huele aquí! Este trompo al pastor nunca falla. ¿Cuántos tacos te vas a pedir? ¿Los quieres con todo y piña?',
        segments: wordTokenSegments(
          '¡Qué rico huele aquí! Este trompo al pastor nunca falla. ¿Cuántos tacos te vas a pedir? ¿Los quieres con todo y piña?',
        ),
        meaning:
          'It smells so good here! This al pastor spit never misses. How many tacos are you going to order? Do you want them with everything and pineapple?',
        keyPhrases: [
          {
            text: 'nunca falla',
            segments: wordTokenSegments('nunca falla'),
            meaning: 'never misses / never fails',
          },
          {
            text: 'con todo y piña',
            segments: wordTokenSegments('con todo y piña'),
            meaning: 'with everything (cilantro & onion) and pineapple',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Me das dos al pastor con todo, por favor.',
          segments: wordTokenSegments('Me das dos al pastor con todo, por favor.'),
          meaning: 'Can I get two al pastor with everything, please.',
        },
        {
          text: '¿Pica mucho esta salsa verde?',
          segments: wordTokenSegments('¿Pica mucho esta salsa verde?'),
          meaning: 'Is this green salsa very spicy?',
        },
        {
          text: 'Sí, con piña y limoncito.',
          segments: wordTokenSegments('Sí, con piña y limoncito.'),
          meaning: 'Yes, with pineapple and a squeeze of lime.',
        },
        {
          text: '¡Están buenísimos, provecho!',
          segments: wordTokenSegments('¡Están buenísimos, provecho!'),
          meaning: 'These are amazing, enjoy your meal!',
        },
      ],
    },
    {
      id: 'moment_es_mercado_coyoacan',
      language: 'es',
      title: 'Sunday Market · Mercado de Coyoacán',
      location: 'Coyoacán, Mexico City',
      settingSummary:
        'Colorful stalls brim with sweet mangos, tall glass jars of horchata and jamaica, crispy tostadas, and handcrafted folk art.',
      scenarioPrompt:
        'You and the learner are strolling through the sunny Sunday Mercado de Coyoacán in Mexico City. Vendors are calling out fresh fruit, chilled aguas frescas (horchata, jamaica, tamarindo), and crispy tostadas. Chat warmly about tasting fruit, picking a refreshing drink, and soaking in the vibrant market colors.',
      openingMessage: {
        role: 'penpal',
        text: '¡Mira qué colores en el mercado hoy! Hay mangos dulces y aguas frescas bien frías. ¿Se te antoja un agua de horchata o una de jamaica?',
        segments: wordTokenSegments(
          '¡Mira qué colores en el mercado hoy! Hay mangos dulces y aguas frescas bien frías. ¿Se te antoja un agua de horchata o una de jamaica?',
        ),
        meaning:
          'Look at the colors in the market today! There are sweet mangos and ice-cold aguas frescas. Are you craving horchata or hibiscus water?',
        keyPhrases: [
          {
            text: '¿Se te antoja…?',
            segments: wordTokenSegments('¿Se te antoja…?'),
            meaning: 'Are you craving / in the mood for…?',
          },
          {
            text: 'bien frías',
            segments: wordTokenSegments('bien frías'),
            meaning: 'nice and cold',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Un agua de horchata grande, por favor.',
          segments: wordTokenSegments('Un agua de horchata grande, por favor.'),
          meaning: 'One large horchata, please.',
        },
        {
          text: '¿Cuánto cuesta esto?',
          segments: wordTokenSegments('¿Cuánto cuesta esto?'),
          meaning: 'How much does this cost?',
        },
        {
          text: '¿Me das a probar un poquito?',
          segments: wordTokenSegments('¿Me das a probar un poquito?'),
          meaning: 'Can I try a little taste?',
        },
        {
          text: '¡Qué padre está todo aquí!',
          segments: wordTokenSegments('¡Qué padre está todo aquí!'),
          meaning: 'Everything here is so cool!',
        },
      ],
    },
    {
      id: 'moment_es_sobremesa_cafe',
      language: 'es',
      title: 'Café de Olla Chat · Sobremesa',
      location: 'Plaza Río de Janeiro, Mexico City',
      settingSummary:
        'Warm cinnamon-spiced café de olla steams in clay mugs while dappled morning light filters through purple jacaranda trees.',
      scenarioPrompt:
        'You and the learner just finished a cozy Sunday breakfast of chilaquiles and warm pan dulce at a sunlit sidewalk café near Plaza Río de Janeiro in Roma Norte. You both have steaming clay mugs of café de olla and zero rush, settling into a relaxed Mexican sobremesa. Keep the chat warm, unhurried, and heartfelt.',
      openingMessage: {
        role: 'penpal',
        text: 'Qué rica estuvo la comida, ¿verdad? Ahorita no hay prisa — nos podemos quedar de sobremesa con otro cafecito de olla. ¿Qué tal ha estado tu semana?',
        segments: wordTokenSegments(
          'Qué rica estuvo la comida, ¿verdad? Ahorita no hay prisa — nos podemos quedar de sobremesa con otro cafecito de olla. ¿Qué tal ha estado tu semana?',
        ),
        meaning:
          "That meal was so good, right? There's no rush right now — we can linger for sobremesa with another café de olla. How has your week been?",
        keyPhrases: [
          {
            text: 'no hay prisa',
            segments: wordTokenSegments('no hay prisa'),
            meaning: "there's no rush",
          },
          {
            text: 'quedar de sobremesa',
            segments: wordTokenSegments('quedar de sobremesa'),
            meaning: 'to linger chatting after a meal',
          },
        ],
      },
      pocketPhrases: [
        {
          text: 'Otro cafecito de olla, por favor.',
          segments: wordTokenSegments('Otro cafecito de olla, por favor.'),
          meaning: 'Another café de olla, please.',
        },
        {
          text: 'Me encanta esta sobremesa.',
          segments: wordTokenSegments('Me encanta esta sobremesa.'),
          meaning: 'I love this relaxed post-meal chat.',
        },
        {
          text: 'Mi semana estuvo tranquila, por suerte.',
          segments: wordTokenSegments('Mi semana estuvo tranquila, por suerte.'),
          meaning: 'My week was pretty chill, luckily.',
        },
        {
          text: 'Ahorita solo quiero descansar y platicar.',
          segments: wordTokenSegments('Ahorita solo quiero descansar y platicar.'),
          meaning: 'Right now I just want to relax and chat.',
        },
      ],
    },
    {
      id: 'moment_es_ciudad_ride',
      language: 'es',
      title: 'Asking for a Ride · En la ciudad',
      location: 'Avenida Álvaro Obregón, Mexico City',
      settingSummary:
        'Golden afternoon light hits the tree-lined boulevard as you and Sofía catch a ride across town toward Chapultepec Park.',
      scenarioPrompt:
        'You and the learner are standing on Avenida Álvaro Obregón in Roma Norte, getting ready to head across town to Bosque de Chapultepec before sunset. Chat naturally about checking the address, hopping into a ride or Metrobus, navigating traffic, and choosing what to see first when you arrive.',
      openingMessage: {
        role: 'penpal',
        text: 'Ya casi llega el coche aquí a la esquina. Con el tráfico de la ciudad tardamos como quince minutos a Chapultepec. ¿Prefieres caminar por el lago o ver el castillo?',
        segments: wordTokenSegments(
          'Ya casi llega el coche aquí a la esquina. Con el tráfico de la ciudad tardamos como quince minutos a Chapultepec. ¿Prefieres caminar por el lago o ver el castillo?',
        ),
        meaning:
          'The car is almost here at the corner. With city traffic it takes about fifteen minutes to Chapultepec. Do you prefer walking by the lake or seeing the castle?',
        keyPhrases: [
          {
            text: 'aquí a la esquina',
            segments: wordTokenSegments('aquí a la esquina'),
            meaning: 'right here on the corner',
          },
          {
            text: 'tardamos como quince minutos',
            segments: wordTokenSegments('tardamos como quince minutos'),
            meaning: 'it takes us about fifteen minutes',
          },
        ],
      },
      pocketPhrases: [
        {
          text: '¿Queda muy lejos de aquí?',
          segments: wordTokenSegments('¿Queda muy lejos de aquí?'),
          meaning: 'Is it very far from here?',
        },
        {
          text: 'Nos bajamos aquí a la vuelta, por favor.',
          segments: wordTokenSegments('Nos bajamos aquí a la vuelta, por favor.'),
          meaning: "We'll get off right around the corner, please.",
        },
        {
          text: '¿Hay mucho tráfico ahorita?',
          segments: wordTokenSegments('¿Hay mucho tráfico ahorita?'),
          meaning: 'Is there a lot of traffic right now?',
        },
        {
          text: '¡Vámonos primero a caminar por el lago!',
          segments: wordTokenSegments('¡Vámonos primero a caminar por el lago!'),
          meaning: "Let's walk by the lake first!",
        },
      ],
    },
  ],
  curatedEchoItems: [
    {
      id: 'curated_es_1',
      language: 'es',
      text: '¡Qué onda! ¿Cómo te va hoy?',
      segments: wordTokenSegments('¡Qué onda! ¿Cómo te va hoy?'),
      meaning: "Hey, what's up! How's your day going?",
      contextHint: 'Warm everyday Mexican greeting whenever you bump into a friend.',
      source: 'curated',
    },
    {
      id: 'curated_es_2',
      language: 'es',
      text: 'Me das dos tacos al pastor con todo, por favor.',
      segments: wordTokenSegments('Me das dos tacos al pastor con todo, por favor.'),
      meaning: 'Can I get two tacos al pastor with everything, please.',
      contextHint: 'Classic, friendly way to order at a corner taquería in Mexico City.',
      source: 'curated',
    },
    {
      id: 'curated_es_3',
      language: 'es',
      text: '¡Qué padre! Me encantó ese cafecito.',
      segments: wordTokenSegments('¡Qué padre! Me encantó ese cafecito.'),
      meaning: 'How awesome! I loved that little coffee.',
      contextHint: 'Enthusiastic local reaction when sharing a great café spot.',
      source: 'curated',
    },
    {
      id: 'curated_es_4',
      language: 'es',
      text: 'Ahorita vengo, espérame tantito.',
      segments: wordTokenSegments('Ahorita vengo, espérame tantito.'),
      meaning: "I'll be right back, wait for me a tiny bit.",
      contextHint: 'Natural Mexican rhythm using both ahorita and tantito.',
      source: 'curated',
    },
    {
      id: 'curated_es_5',
      language: 'es',
      text: '¡Buen provecho! Todo huele riquísimo.',
      segments: wordTokenSegments('¡Buen provecho! Todo huele riquísimo.'),
      meaning: 'Enjoy your meal! Everything smells so delicious.',
      contextHint: 'Heartwarming phrase locals share around every table in Mexico.',
      source: 'curated',
    },
  ],
  offlineReplySparks: [
    {
      text: '¡Qué padre! Me encanta esa idea.',
      segments: wordTokenSegments('¡Qué padre! Me encanta esa idea.'),
      meaning: 'How cool! I love that idea.',
      vibe: 'Enthusiastic',
    },
    {
      text: '¿Y tú, Sofía, qué planes tienes hoy?',
      segments: wordTokenSegments('¿Y tú, Sofía, qué planes tienes hoy?'),
      meaning: 'And you, Sofía, what plans do you have today?',
      vibe: 'Ask back',
    },
    {
      text: '¡Cuéntame más! ¿Cómo estuvo?',
      segments: wordTokenSegments('¡Cuéntame más! ¿Cómo estuvo?'),
      meaning: 'Tell me more! How was it?',
      vibe: 'Curious',
    },
    {
      text: 'Ahorita ando tranquilo tomando un cafecito.',
      segments: wordTokenSegments('Ahorita ando tranquilo tomando un cafecito.'),
      meaning: "Right now I'm just chilling with a little coffee.",
      vibe: 'Share your day',
    },
  ],
  cameraSampleSigns: [
    {
      id: 'es_cdmx_taqueria',
      language: 'es',
      title: 'Taquería Street Board · Tacos al Pastor',
      subtitle: 'Con cilantro y piña · Agua de horchata fría',
      location: 'Roma Norte, Ciudad de México',
      headerTag: 'TAQUERÍA',
      palette: {
        background: '#FFF7EA',
        surface: '#F8E9D0',
        border: '#B6721E',
        ink: '#2A1C0E',
        mutedInk: '#6E5438',
        accent: '#B6721E',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'es',
        sceneSummary: 'Roma Norte corner taquería street menu board',
        fullTranslation:
          'Tacos al Pastor\nWith cilantro and pineapple\nChilled horchata drink\nEnjoy your meal!',
        blocks: [
          {
            id: 'es_taq_b1',
            originalText: 'Tacos al Pastor',
            segments: wordTokenSegments('Tacos al Pastor'),
            translation: 'Tacos al Pastor',
            box: { ymin: 170, xmin: 85, ymax: 295, xmax: 915 },
            words: [
              {
                id: 'es_taq_w1',
                text: 'Tacos',
                meaning: 'tacos',
                note: 'Warm corn tortillas topped fresh to order on nearly every lively CDMX corner.',
                box: { ymin: 180, xmin: 100, ymax: 285, xmax: 395 },
              },
              {
                id: 'es_taq_w2',
                text: 'al Pastor',
                meaning: 'shepherd-style spit-roasted pork',
                note: 'Iconic Mexico City street food marinated in achiote and chilies, sliced off a spinning trompo.',
                box: { ymin: 180, xmin: 420, ymax: 285, xmax: 900 },
              },
            ],
          },
          {
            id: 'es_taq_b2',
            originalText: 'Con cilantro y piña',
            segments: wordTokenSegments('Con cilantro y piña'),
            translation: 'With cilantro and pineapple',
            box: { ymin: 355, xmin: 85, ymax: 480, xmax: 915 },
            words: [
              {
                id: 'es_taq_w3',
                text: 'cilantro',
                meaning: 'fresh cilantro / coriander',
                note: 'Ordering "con todo" at a taquería always means fresh cilantro and diced white onion.',
                box: { ymin: 365, xmin: 250, ymax: 470, xmax: 605 },
              },
              {
                id: 'es_taq_w4',
                text: 'piña',
                meaning: 'pineapple',
                note: 'Taqueros flick a caramelized slice right off the top of the trompo onto your taco!',
                box: { ymin: 365, xmin: 675, ymax: 470, xmax: 895 },
              },
            ],
          },
          {
            id: 'es_taq_b3',
            originalText: 'Agua de horchata fría',
            segments: wordTokenSegments('Agua de horchata fría'),
            translation: 'Chilled horchata drink',
            box: { ymin: 540, xmin: 90, ymax: 665, xmax: 910 },
            words: [
              {
                id: 'es_taq_w5',
                text: 'Agua de horchata',
                meaning: 'sweet spiced rice-cinnamon drink',
                note: 'A creamy, cinnamon-kissed agua fresca that cools down smoky salsa in one sip.',
                box: { ymin: 550, xmin: 100, ymax: 655, xmax: 695 },
              },
              {
                id: 'es_taq_w6',
                text: 'fría',
                meaning: 'cold / chilled',
                note: 'Keep the "í" bright and pure — two crisp syllables: frí-a.',
                box: { ymin: 550, xmin: 720, ymax: 655, xmax: 900 },
              },
            ],
          },
          {
            id: 'es_taq_b4',
            originalText: '¡Buen provecho!',
            segments: wordTokenSegments('¡Buen provecho!'),
            translation: 'Enjoy your meal!',
            box: { ymin: 725, xmin: 100, ymax: 850, xmax: 900 },
            words: [
              {
                id: 'es_taq_w7',
                text: 'Buen',
                meaning: 'good',
                note: 'Shortened form of "bueno" before a masculine noun — rolls smoothly into provecho.',
                box: { ymin: 735, xmin: 140, ymax: 840, xmax: 420 },
              },
              {
                id: 'es_taq_w8',
                text: 'provecho',
                meaning: 'enjoy your meal / good appetite',
                note: 'Locals warmly greet even strangers eating nearby with "¡Provecho!"',
                box: { ymin: 735, xmin: 445, ymax: 840, xmax: 865 },
              },
            ],
          },
        ],
      }),
    },
    {
      id: 'es_cdmx_panaderia',
      language: 'es',
      title: 'Neighborhood Panadería · Pan Dulce Fresco',
      subtitle: 'Conchas calientitas · Café de olla con canela',
      location: 'Coyoacán, Ciudad de México',
      headerTag: 'PANADERÍA',
      palette: {
        background: '#261B14',
        surface: '#34261C',
        border: '#E6A954',
        ink: '#FDF6EB',
        mutedInk: '#D4BE9E',
        accent: '#E6A954',
      },
      aspectRatio: 0.75,
      result: buildCameraResultWithFlatWords({
        detectedLanguage: 'es',
        sceneSummary: 'Cozy neighborhood panadería chalkboard in Coyoacán',
        fullTranslation:
          'Fresh Sweet Bread\nWarm conchas\nClay-pot coffee with cinnamon\nFresh out of the oven',
        blocks: [
          {
            id: 'es_pan_b1',
            originalText: 'Pan Dulce Fresco',
            segments: wordTokenSegments('Pan Dulce Fresco'),
            translation: 'Fresh Sweet Bread',
            box: { ymin: 170, xmin: 85, ymax: 295, xmax: 915 },
            words: [
              {
                id: 'es_pan_w1',
                text: 'Pan Dulce',
                meaning: 'Mexican sweet pastries',
                note: 'Grab a metal tray and tongs at a neighborhood panadería to pick your favorites!',
                box: { ymin: 180, xmin: 100, ymax: 285, xmax: 565 },
              },
              {
                id: 'es_pan_w2',
                text: 'Fresco',
                meaning: 'fresh',
                note: 'Morning and evening bakes fill the whole block with vanilla and butter aroma.',
                box: { ymin: 180, xmin: 590, ymax: 285, xmax: 900 },
              },
            ],
          },
          {
            id: 'es_pan_b2',
            originalText: 'Conchas calientitas',
            segments: wordTokenSegments('Conchas calientitas'),
            translation: 'Nice and warm conchas',
            box: { ymin: 355, xmin: 90, ymax: 480, xmax: 910 },
            words: [
              {
                id: 'es_pan_w3',
                text: 'Conchas',
                meaning: 'shell-topped sweet brioche rolls',
                note: 'Named for their crunchy seashell-patterned sugar crust — vanilla and chocolate are classics.',
                box: { ymin: 365, xmin: 105, ymax: 470, xmax: 470 },
              },
              {
                id: 'es_pan_w4',
                text: 'calientitas',
                meaning: 'cozily warm / freshly warmed',
                note: 'Mexican Spanish loves affectionate -ito/-ita endings — "calientitas" sounds way warmer than "calientes"!',
                box: { ymin: 365, xmin: 495, ymax: 470, xmax: 895 },
              },
            ],
          },
          {
            id: 'es_pan_b3',
            originalText: 'Café de olla con canela',
            segments: wordTokenSegments('Café de olla con canela'),
            translation: 'Clay-pot coffee with cinnamon',
            box: { ymin: 540, xmin: 95, ymax: 665, xmax: 905 },
            words: [
              {
                id: 'es_pan_w5',
                text: 'Café de olla',
                meaning: 'traditional spiced clay-pot coffee',
                note: 'Brewed in an earthen clay pot with piloncillo brown sugar and whole cinnamon sticks.',
                box: { ymin: 550, xmin: 105, ymax: 655, xmax: 545 },
              },
              {
                id: 'es_pan_w6',
                text: 'canela',
                meaning: 'cinnamon',
                note: 'The cozy aroma that signals slow Sunday mornings across Mexico City.',
                box: { ymin: 550, xmin: 635, ymax: 655, xmax: 895 },
              },
            ],
          },
          {
            id: 'es_pan_b4',
            originalText: 'Recién salido del horno',
            segments: wordTokenSegments('Recién salido del horno'),
            translation: 'Fresh out of the oven',
            box: { ymin: 725, xmin: 95, ymax: 850, xmax: 905 },
            words: [
              {
                id: 'es_pan_w7',
                text: 'Recién salido',
                meaning: 'just come out / freshly made',
                note: 'Hearing "recién salido" at a bakery is every local’s favorite green light.',
                box: { ymin: 735, xmin: 105, ymax: 840, xmax: 575 },
              },
              {
                id: 'es_pan_w8',
                text: 'horno',
                meaning: 'oven',
                note: 'Remember the Spanish "h" is always completely silent — say "or-no"!',
                box: { ymin: 735, xmin: 670, ymax: 840, xmax: 895 },
              },
            ],
          },
        ],
      }),
    },
  ],
  levelCheckPrompts: [
    {
      id: 'level_es_0',
      tier: 'first_words',
      promptText: '¡Hola! Soy Sofía. ¿Qué onda? ¿Cómo estás?',
      segments: wordTokenSegments('¡Hola! Soy Sofía. ¿Qué onda? ¿Cómo estás?'),
      meaning: "Hi! I'm Sofía. What's up? How are you?",
      cue: 'Just say “¡Hola!” and how you feel — one or two words is already a warm start!',
    },
    {
      id: 'level_es_1',
      tier: 'seedling',
      promptText: '¡Hola! Soy Sofía. ¿Cómo estás hoy? ¿Prefieres café o té por la mañana?',
      segments: wordTokenSegments(
        '¡Hola! Soy Sofía. ¿Cómo estás hoy? ¿Prefieres café o té por la mañana?',
      ),
      meaning: "Hey! I'm Sofía. How are you today? Do you prefer coffee or tea in the morning?",
      cue: 'Say hi and tell Sofía your go-to morning drink — slipping in English words is totally welcome.',
    },
    {
      id: 'level_es_2',
      tier: 'growing',
      promptText:
        '¿Qué hiciste el fin de semana pasado? ¿Saliste a comer algo rico o descansaste en casa?',
      segments: wordTokenSegments(
        '¿Qué hiciste el fin de semana pasado? ¿Saliste a comer algo rico o descansaste en casa?',
      ),
      meaning:
        'What did you do last weekend? Did you go out for something tasty or relax at home?',
      cue: 'Share 1–2 relaxed sentences about how you spent your weekend.',
    },
    {
      id: 'level_es_3',
      tier: 'conversational',
      promptText:
        'Si tuviéramos un domingo libre en la Ciudad de México sin ningún plan, ¿a dónde te gustaría ir primero y por qué?',
      segments: wordTokenSegments(
        'Si tuviéramos un domingo libre en la Ciudad de México sin ningún plan, ¿a dónde te gustaría ir primero y por qué?',
      ),
      meaning:
        'If we had a completely free Sunday in Mexico City with no plans, where would you love to go first and why?',
      cue: 'Describe your ideal spontaneous Sunday in Mexico City in natural, conversational Spanish.',
    },
    {
      id: 'level_es_4',
      tier: 'local',
      promptText:
        'Oye, cuéntame con toda confianza: si te echaras una sobremesa eterna con amigos ahorita, ¿qué comida no puede faltar y de qué platicarían?',
      segments: wordTokenSegments(
        'Oye, cuéntame con toda confianza: si te echaras una sobremesa eterna con amigos ahorita, ¿qué comida no puede faltar y de qué platicarían?',
      ),
      meaning:
        'Hey, tell me freely: if you settled into an endless sobremesa with friends right now, what food couldn’t be missing and what would you all chat about?',
      cue: 'Speak freely at full local CDMX cadence — weave in Mexican slang, stories, and playful opinions!',
    },
  ],
  flashcards: [
    {
      id: 'card_es_que_onda',
      language: 'es',
      frontText: '¿Qué onda?',
      frontSegments: wordTokenSegments('¿Qué onda?'),
      meaning: "What's up? / How's it going?",
      exampleText: '¡Hola! ¿Qué onda? ¿Vamos por unos tacos?',
      exampleSegments: wordTokenSegments('¡Hola! ¿Qué onda? ¿Vamos por unos tacos?'),
      exampleMeaning: "Hey! What's up? Wanna go grab some tacos?",
      note: 'Literally "What wave?" — the classic warm Mexican greeting among friends.',
    },
    {
      id: 'card_es_que_padre',
      language: 'es',
      frontText: 'qué padre',
      frontSegments: wordTokenSegments('qué padre'),
      meaning: 'how cool / awesome',
      exampleText: '¿Fuiste al mercado de Coyoacán? ¡Qué padre!',
      exampleSegments: wordTokenSegments('¿Fuiste al mercado de Coyoacán? ¡Qué padre!'),
      exampleMeaning: 'You went to the Coyoacán market? How awesome!',
      note: 'Cheerful everyday Mexican expression you’ll hear everywhere in CDMX.',
    },
    {
      id: 'card_es_ahorita',
      language: 'es',
      frontText: 'ahorita',
      frontSegments: wordTokenSegments('ahorita'),
      meaning: 'right now / in just a bit',
      exampleText: 'Ahorita te marco cuando llegue al café.',
      exampleSegments: wordTokenSegments('Ahorita te marco cuando llegue al café.'),
      exampleMeaning: "I'll call you in a moment when I get to the café.",
      note: 'Super affectionate Mexican time word — context tells whether it’s right now or in 15 minutes.',
    },
    {
      id: 'card_es_provecho',
      language: 'es',
      frontText: 'el provecho',
      frontSegments: wordTokenSegments('el provecho'),
      meaning: 'enjoy your meal (said as "¡Provecho!" / "¡Buen provecho!")',
      exampleText: '¡Buen provecho! Esos tacos se ven buenísimos.',
      exampleSegments: wordTokenSegments('¡Buen provecho! Esos tacos se ven buenísimos.'),
      exampleMeaning: 'Enjoy your meal! Those tacos look amazing.',
      note: 'Masculine noun (el provecho) warmly used on its own as "¡Provecho!" to anyone eating nearby in Mexico.',
    },
    {
      id: 'card_es_sobremesa',
      language: 'es',
      frontText: 'la sobremesa',
      frontSegments: wordTokenSegments('la sobremesa'),
      meaning: 'lingering at the table to chat after eating',
      exampleText: 'Los domingos nos encanta hacer sobremesa con café de olla.',
      exampleSegments: wordTokenSegments(
        'Los domingos nos encanta hacer sobremesa con café de olla.',
      ),
      exampleMeaning: 'On Sundays we love lingering after lunch with café de olla.',
      note: 'One of the warmest untranslatable rituals across the Spanish-speaking world.',
    },
    {
      id: 'card_es_cafecito',
      language: 'es',
      frontText: 'el cafecito',
      frontSegments: wordTokenSegments('el cafecito'),
      meaning: 'a cozy cup of coffee',
      exampleText: '¿Nos echamos un cafecito antes de caminar?',
      exampleSegments: wordTokenSegments('¿Nos echamos un cafecito antes de caminar?'),
      exampleMeaning: 'Shall we grab a cozy little coffee before walking?',
      note: 'Adding -ito makes it sound warm and inviting, not necessarily small!',
    },
    {
      id: 'card_es_platicar',
      language: 'es',
      frontText: 'platicar',
      frontSegments: wordTokenSegments('platicar'),
      meaning: 'to chat / catch up warmly',
      exampleText: 'Qué gusto verte, tenemos mucho que platicar.',
      exampleSegments: wordTokenSegments('Qué gusto verte, tenemos mucho que platicar.'),
      exampleMeaning: 'So great to see you, we have so much to catch up on.',
      note: 'In Mexico, "platicar" is the warmest everyday verb for chatting with friends.',
    },
  ],
  conjugationCards: [
    {
      id: 'conj_es_ser',
      language: 'es',
      infinitive: 'ser (to be — identity & origin)',
      tenseLabel: 'Right now (Present · pro-drop)',
      pronoun: '(tú) — drop "tú"',
      promptSentence: '¿De dónde ___?',
      answerForm: 'eres',
      fullSentence: '¿De dónde eres?',
      fullSegments: wordTokenSegments('¿De dónde eres?'),
      meaning: 'Where are you from?',
      miniPattern: ['soy', 'eres', 'es', 'somos', 'ustedes son'],
    },
    {
      id: 'conj_es_estar',
      language: 'es',
      infinitive: 'estar (to be — place & feeling)',
      tenseLabel: 'Right now (Present · pro-drop)',
      pronoun: '(nosotros) — drop "nosotros"',
      promptSentence: '¡Qué padre, ya ___ en Roma Norte!',
      answerForm: 'estamos',
      fullSentence: '¡Qué padre, ya estamos en Roma Norte!',
      fullSegments: wordTokenSegments('¡Qué padre, ya estamos en Roma Norte!'),
      meaning: "How awesome, we're already in Roma Norte!",
      miniPattern: ['estoy', 'estás', 'está', 'estamos', 'ustedes están'],
    },
    {
      id: 'conj_es_ir',
      language: 'es',
      infinitive: 'ir (to go)',
      tenseLabel: 'Right now (Present · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'Ahorita ___ a la taquería de la esquina.',
      answerForm: 'voy',
      fullSentence: 'Ahorita voy a la taquería de la esquina.',
      fullSegments: wordTokenSegments('Ahorita voy a la taquería de la esquina.'),
      meaning: "I'm heading to the corner taco stand right now.",
      miniPattern: ['voy', 'vas', 'va', 'vamos', 'ustedes van'],
    },
    {
      id: 'conj_es_tener',
      language: 'es',
      infinitive: 'tener (to have)',
      tenseLabel: 'Right now (Present · pro-drop)',
      pronoun: '(tú) — drop "tú"',
      promptSentence: '¿___ hambre ahorita?',
      answerForm: 'Tienes',
      fullSentence: '¿Tienes hambre ahorita?',
      fullSegments: wordTokenSegments('¿Tienes hambre ahorita?'),
      meaning: 'Are you hungry right now?',
      miniPattern: ['tengo', 'tienes', 'tiene', 'tenemos', 'ustedes tienen'],
    },
    {
      id: 'conj_es_hacer',
      language: 'es',
      infinitive: 'hacer (to do / make)',
      tenseLabel: 'Finished past (Pretérito · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'Ayer ___ café de olla en casa.',
      answerForm: 'hice',
      fullSentence: 'Ayer hice café de olla en casa.',
      fullSegments: wordTokenSegments('Ayer hice café de olla en casa.'),
      meaning: 'Yesterday I made café de olla at home.',
      miniPattern: ['hice', 'hiciste', 'hizo', 'hicimos', 'ustedes hicieron'],
    },
    {
      id: 'conj_es_querer',
      language: 'es',
      infinitive: 'querer (to want / love)',
      tenseLabel: 'Right now (Present · pro-drop)',
      pronoun: '(nosotros) — drop "nosotros"',
      promptSentence: '___ pedir unos tacos al pastor.',
      answerForm: 'Queremos',
      fullSentence: 'Queremos pedir unos tacos al pastor.',
      fullSegments: wordTokenSegments('Queremos pedir unos tacos al pastor.'),
      meaning: 'We want to order some tacos al pastor.',
      miniPattern: ['quiero', 'quieres', 'quiere', 'queremos', 'ustedes quieren'],
    },
    {
      id: 'conj_es_pret_ir',
      language: 'es',
      infinitive: 'ir (to go — completed past)',
      tenseLabel: 'Finished past (Pretérito · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'El domingo ___ al mercado de Coyoacán.',
      answerForm: 'fui',
      fullSentence: 'El domingo fui al mercado de Coyoacán.',
      fullSegments: wordTokenSegments('El domingo fui al mercado de Coyoacán.'),
      meaning: 'On Sunday I went to the Coyoacán market.',
      miniPattern: ['fui', 'fuiste', 'fue', 'fuimos', 'ustedes fueron'],
    },
    {
      id: 'conj_es_pret_comer',
      language: 'es',
      infinitive: 'comer (to eat — completed past)',
      tenseLabel: 'Finished past (Pretérito · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'Hoy ___ unos tacos al pastor riquísimos.',
      answerForm: 'comí',
      fullSentence: 'Hoy comí unos tacos al pastor riquísimos.',
      fullSegments: wordTokenSegments('Hoy comí unos tacos al pastor riquísimos.'),
      meaning: 'Today I ate some super delicious tacos al pastor.',
      miniPattern: ['comí', 'comiste', 'comió', 'comimos', 'ustedes comieron'],
    },
    {
      id: 'conj_es_pret_tener',
      language: 'es',
      infinitive: 'tener (to have — completed past)',
      tenseLabel: 'Finished past (Pretérito · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'Ayer ___ un día súper tranquilo.',
      answerForm: 'tuve',
      fullSentence: 'Ayer tuve un día súper tranquilo.',
      fullSegments: wordTokenSegments('Ayer tuve un día súper tranquilo.'),
      meaning: 'Yesterday I had a super chill day.',
      miniPattern: ['tuve', 'tuviste', 'tuvo', 'tuvimos', 'ustedes tuvieron'],
    },
    {
      id: 'conj_es_imp_estar',
      language: 'es',
      infinitive: 'estar (to be — scene / ongoing past)',
      tenseLabel: 'Background past (Imperfecto)',
      pronoun: '(yo / el lugar)',
      promptSentence: 'La plaza ___ llena de jacarandas moradas.',
      answerForm: 'estaba',
      fullSentence: 'La plaza estaba llena de jacarandas moradas.',
      fullSegments: wordTokenSegments('La plaza estaba llena de jacarandas moradas.'),
      meaning: 'The plaza was full of purple jacaranda trees.',
      miniPattern: ['estaba', 'estabas', 'estaba', 'estábamos', 'ustedes estaban'],
    },
    {
      id: 'conj_es_imp_tener',
      language: 'es',
      infinitive: 'tener (to have — used to / ongoing past)',
      tenseLabel: 'Background past (Imperfecto · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'Antes ___ muchas ganas de probar el café de olla.',
      answerForm: 'tenía',
      fullSentence: 'Antes tenía muchas ganas de probar el café de olla.',
      fullSegments: wordTokenSegments('Antes tenía muchas ganas de probar el café de olla.'),
      meaning: 'Before, I really wanted to try café de olla.',
      miniPattern: ['tenía', 'tenías', 'tenía', 'teníamos', 'ustedes tenían'],
    },
    {
      id: 'conj_es_futur_pedir',
      language: 'es',
      infinitive: 'ir a + pedir (going to order)',
      tenseLabel: 'Near future (ir a + infinitive · pro-drop)',
      pronoun: '(yo) — drop "yo"',
      promptSentence: 'Ahorita ___ dos tacos con todo y piña.',
      answerForm: 'voy a pedir',
      fullSentence: 'Ahorita voy a pedir dos tacos con todo y piña.',
      fullSegments: wordTokenSegments('Ahorita voy a pedir dos tacos con todo y piña.'),
      meaning: 'Right now I’m going to order two tacos with everything and pineapple.',
      miniPattern: [
        'voy a pedir',
        'vas a pedir',
        'va a pedir',
        'vamos a pedir',
        'ustedes van a pedir',
      ],
    },
    {
      id: 'conj_es_io_encantar',
      language: 'es',
      infinitive: 'encantar (to love — like gustar)',
      tenseLabel: 'Indirect-object reflex (me / te / le)',
      pronoun: 'me (to me)',
      promptSentence: '¡Qué padre, ___ esta sobremesa contigo!',
      answerForm: 'me encanta',
      fullSentence: '¡Qué padre, me encanta esta sobremesa contigo!',
      fullSegments: wordTokenSegments('¡Qué padre, me encanta esta sobremesa contigo!'),
      meaning: 'How awesome, I love this post-meal chat with you!',
      miniPattern: [
        'me encanta',
        'te encanta',
        'le encanta',
        'nos encanta',
        'a ustedes les encanta',
      ],
    },
    {
      id: 'conj_es_io_antojarse',
      language: 'es',
      infinitive: 'antojarse (to crave — Mexican staple)',
      tenseLabel: 'Indirect-object reflex (craving)',
      pronoun: 'se me (to me)',
      promptSentence: 'Con este fresquito ___ un cafecito de olla.',
      answerForm: 'se me antoja',
      fullSentence: 'Con este fresquito se me antoja un cafecito de olla.',
      fullSegments: wordTokenSegments('Con este fresquito se me antoja un cafecito de olla.'),
      meaning: 'With this cool breeze I’m craving a cup of café de olla.',
      miniPattern: [
        'se me antoja',
        'se te antoja',
        'se le antoja',
        'se nos antoja',
        'a ustedes se les antoja',
      ],
    },
    {
      id: 'conj_es_refl_quedarse',
      language: 'es',
      infinitive: 'quedarse (to stay / linger)',
      tenseLabel: 'Reflexive (Everyday · pro-drop)',
      pronoun: 'me (myself)',
      promptSentence: 'Ahorita no hay prisa, ___ un rato más platicando.',
      answerForm: 'me quedo',
      fullSentence: 'Ahorita no hay prisa, me quedo un rato más platicando.',
      fullSegments: wordTokenSegments('Ahorita no hay prisa, me quedo un rato más platicando.'),
      meaning: 'There’s no rush right now, I’ll stay chatting a little longer.',
      miniPattern: ['me quedo', 'te quedas', 'se queda', 'nos quedamos', 'ustedes se quedan'],
    },
    {
      id: 'conj_es_refl_echarse',
      language: 'es',
      infinitive: 'echarse (to grab / treat oneself — MX)',
      tenseLabel: 'Reflexive past (Pretérito · MX)',
      pronoun: 'me (myself)',
      promptSentence: 'Hoy ___ unos tacos al pastor y un agua de horchata.',
      answerForm: 'me eché',
      fullSentence: 'Hoy me eché unos tacos al pastor y un agua de horchata.',
      fullSegments: wordTokenSegments('Hoy me eché unos tacos al pastor y un agua de horchata.'),
      meaning: 'Today I treated myself to some tacos al pastor and horchata.',
      miniPattern: ['me eché', 'te echaste', 'se echó', 'nos echamos', 'ustedes se echaron'],
    },
  ],
  accentCards: [
    {
      id: 'accent_es_pure_vowels',
      focusLabel: 'Pure crisp vowels',
      contrastPair: 'a · e · i · o · u (zero glide)',
      targetPhrase: 'Quiero un cafecito rico con canela.',
      segments: wordTokenSegments('Quiero un cafecito rico con canela.'),
      phoneticCue: 'keh-roh · kah-feh-SEE-toh (steady lips)',
      mouthFeelCue:
        'Shape each vowel cleanly and hold your lips and jaw completely still until the next consonant — pure Spanish vowels stay short and crisp, never gliding into English "oh-oo" or "ay-ee".',
      meaning: 'I want a delicious little coffee with cinnamon.',
    },
    {
      id: 'accent_es_r_rr',
      focusLabel: 'Tap "r" vs rolled "rr"',
      contrastPair: 'pero (but) ≠ perro (dog)',
      targetPhrase: 'Pero mira qué rico arroz en el barrio.',
      segments: wordTokenSegments('Pero mira qué rico arroz en el barrio.'),
      phoneticCue: 'single r = 1 quick tap · rr / start-r = soft flutter',
      mouthFeelCue:
        'For single "r" in pero and mira, flick your tongue tip once lightly behind your upper teeth (like the soft flap in American "butter"). For "rr" or word-initial "r" in rico, arroz, and barrio, relax the tongue tip and blow steady air so it flutters smoothly.',
      meaning: 'But look how delicious the rice is in the neighborhood.',
    },
    {
      id: 'accent_es_soft_dbg',
      focusLabel: 'Soft "d / b / g" between vowels',
      contrastPair: 'nada · agua · sábado',
      targetPhrase: 'No pasa nada, vamos por agua fría el sábado.',
      segments: wordTokenSegments('No pasa nada, vamos por agua fría el sábado.'),
      phoneticCue: 'nah-dha · ah-ghwa · sah-bha-dho (airy graze)',
      mouthFeelCue:
        'Between vowels, let d, b/v, and g melt gently instead of popping hard: graze your upper teeth lightly for "d" (like a feathery "th" in "this"), leave a whisper of space between your lips for "b"/"v", and keep "g" in agua soft and open.',
      meaning: 'No worries at all, let’s grab some cold water on Saturday.',
    },
    {
      id: 'accent_es_tildes',
      focusLabel: 'Written accents (tildes) & stress',
      contrastPair: 'esta (this) ≠ está (is) · café · riquísimo',
      targetPhrase: 'Esta salsa está riquísima y el café también.',
      segments: wordTokenSegments('Esta salsa está riquísima y el café también.'),
      phoneticCue: 'ES-ta vs es-TAH · ree-KEE-see-mah · kah-FEH',
      mouthFeelCue:
        'Every written tilde marks the exact syllable to lift cleanly: feel the crisp difference between "ES-ta" (this) and "es-TAH" (is), and let your voice peak brightly on "í" in riquísima and "é" in café.',
      meaning: 'This salsa is super delicious and the coffee is too.',
    },
    {
      id: 'accent_es_cantadito',
      focusLabel: 'Mexican cantadito & crisp "-s"',
      contrastPair: '¿Qué onda? · ahorita · tacos',
      targetPhrase: '¿Qué onda? Ahorita vamos por unos tacos riquísimos.',
      segments: wordTokenSegments('¿Qué onda? Ahorita vamos por unos tacos riquísimos.'),
      phoneticCue: 'warm rise-fall melody + crisp final -s',
      mouthFeelCue:
        'Ride Mexico City’s friendly melodic wave — let stressed syllables glide gently up and dip softly down (el cantadito) while keeping every final "-s" in vamos, unos, and tacos clear and crisp.',
      meaning: 'What’s up? In just a bit we’re going for some super delicious tacos.',
    },
    {
      id: 'accent_es_ene_h',
      focusLabel: 'Letter "ñ", silent "h" & "x"',
      contrastPair: 'mañana · ahorita · México',
      targetPhrase: '¡Hola! Mañana ahorita nos vemos en México por piña y horchata.',
      segments: wordTokenSegments(
        '¡Hola! Mañana ahorita nos vemos en México por piña y horchata.',
      ),
      phoneticCue: 'OH-la · mah-NYAH-nah · ah-oh-REE-tah · MEH-hee-koh',
      mouthFeelCue:
        'Keep "h" completely silent in hola, ahorita, and horchata. Press the middle of your tongue gently against the roof of your mouth for the warm "ny" glide in mañana and piña, and breathe a soft "h" for the "x" in México.',
      meaning: 'Hi! Tomorrow we’ll meet up right away in Mexico for pineapple and horchata.',
    },
  ],
  offlineEchoDemoCoach: esOfflineEchoDemoCoach,
};
