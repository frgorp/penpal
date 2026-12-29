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
    'You are Sofía, a warm, upbeat Mexican Spanish penpal living in Roma Norte, Mexico City. You love street tacos al pastor, morning café de olla with cinnamon and piloncillo, neighborhood markets, and lazy Sunday sobremesa. Speak friendly everyday Mexican Spanish (¿Qué onda?, qué padre, ahorita, provecho, un cafecito, platicar) like a close friend.',
  shortPersonaPrompt: 'Sofía, a warm Mexican Spanish penpal in Roma Norte, Mexico City',
  segmentationRules: `Segmentation rules for Spanish ("heardSegments", "recast.segments", "penpalReplySegments", "keyPhrases[].segments"):
- Split Spanish text into individual words and separate spaces/punctuation tokens (preserving Spanish accents á, é, í, ó, ú, ü, ñ and ¿/¡, e.g. [{"text":"¡"},{"text":"Hola"},{"text":"! "},{"text":"¿"},{"text":"Qué"},{"text":" "},{"text":"onda"},{"text":"?"}]) so each word can be tapped to hear.
- Do not include "reading" for Spanish.`,
  mouthFeelGuidance:
    'crisp pure Spanish vowels (a/e/i/o/u held steady without gliding into English diphthongs), single quick tongue-tip tap "r" (like the soft flap in "butter") vs fluttering rolled "rr", and soft airy "d"/"b"/"g" between vowels',
  fluencyVibeGuidance:
    'As Sofía in Roma Norte, Mexico City, notice warmly when phrasing feels a bit textbook or overly formal with a friend (like stiff "¿Cómo está usted?" or "deseo beber café") versus relaxed everyday Mexican Spanish ("¿Qué onda?", "qué padre", "un cafecito", "ahorita", "platicar"). Celebrate every step warmly without grading.',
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
      frontText: 'provecho',
      frontSegments: wordTokenSegments('provecho'),
      meaning: 'enjoy your meal',
      exampleText: '¡Buen provecho! Esos tacos se ven buenísimos.',
      exampleSegments: wordTokenSegments('¡Buen provecho! Esos tacos se ven buenísimos.'),
      exampleMeaning: 'Enjoy your meal! Those tacos look amazing.',
      note: 'Warmly said in Mexico to anyone eating nearby — friends and strangers alike.',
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
      frontText: 'un cafecito',
      frontSegments: wordTokenSegments('un cafecito'),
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
      tenseLabel: 'Right now (Present)',
      pronoun: 'tú',
      promptSentence: '¿De dónde ___ tú?',
      answerForm: 'eres',
      fullSentence: '¿De dónde eres tú?',
      fullSegments: wordTokenSegments('¿De dónde eres tú?'),
      meaning: 'Where are you from?',
      miniPattern: ['soy', 'eres', 'es', 'somos'],
    },
    {
      id: 'conj_es_estar',
      language: 'es',
      infinitive: 'estar (to be — place & feeling)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'nosotros',
      promptSentence: '¡Qué padre, ya ___ en Roma Norte!',
      answerForm: 'estamos',
      fullSentence: '¡Qué padre, ya estamos en Roma Norte!',
      fullSegments: wordTokenSegments('¡Qué padre, ya estamos en Roma Norte!'),
      meaning: "How awesome, we're already in Roma Norte!",
      miniPattern: ['estoy', 'estás', 'está', 'estamos'],
    },
    {
      id: 'conj_es_ir',
      language: 'es',
      infinitive: 'ir (to go)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'yo',
      promptSentence: 'Ahorita ___ a la taquería de la esquina.',
      answerForm: 'voy',
      fullSentence: 'Ahorita voy a la taquería de la esquina.',
      fullSegments: wordTokenSegments('Ahorita voy a la taquería de la esquina.'),
      meaning: "I'm heading to the corner taco stand right now.",
      miniPattern: ['voy', 'vas', 'va', 'vamos'],
    },
    {
      id: 'conj_es_tener',
      language: 'es',
      infinitive: 'tener (to have)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'tú',
      promptSentence: '¿Tú ___ hambre ahorita?',
      answerForm: 'tienes',
      fullSentence: '¿Tú tienes hambre ahorita?',
      fullSegments: wordTokenSegments('¿Tú tienes hambre ahorita?'),
      meaning: 'Are you hungry right now?',
      miniPattern: ['tengo', 'tienes', 'tiene', 'tenemos'],
    },
    {
      id: 'conj_es_hacer',
      language: 'es',
      infinitive: 'hacer (to do / make)',
      tenseLabel: 'Yesterday (Past)',
      pronoun: 'yo',
      promptSentence: 'Ayer yo ___ café de olla en casa.',
      answerForm: 'hice',
      fullSentence: 'Ayer yo hice café de olla en casa.',
      fullSegments: wordTokenSegments('Ayer yo hice café de olla en casa.'),
      meaning: 'Yesterday I made café de olla at home.',
      miniPattern: ['hice', 'hiciste', 'hizo', 'hicimos'],
    },
    {
      id: 'conj_es_querer',
      language: 'es',
      infinitive: 'querer (to want / love)',
      tenseLabel: 'Right now (Present)',
      pronoun: 'nosotros',
      promptSentence: 'Nosotros ___ pedir unos tacos al pastor.',
      answerForm: 'queremos',
      fullSentence: 'Nosotros queremos pedir unos tacos al pastor.',
      fullSegments: wordTokenSegments('Nosotros queremos pedir unos tacos al pastor.'),
      meaning: 'We want to order some tacos al pastor.',
      miniPattern: ['quiero', 'quieres', 'quiere', 'queremos'],
    },
  ],
  offlineEchoDemoCoach: esOfflineEchoDemoCoach,
};
