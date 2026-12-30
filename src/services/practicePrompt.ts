import { getNativeLanguagePromptName } from '@/languages/nativeLanguages';
import { getLanguagePack } from '@/languages/registry';
import {
  buildConversationHistoryContext,
  normalizeSegments,
  parseSoundSpotlight,
} from '@/services/penpalPrompt';
import type {
  EchoCoachResponse,
  GentleRecast,
  KeyPhrase,
  LanguageBridge,
  LanguageCode,
  LevelCheckAssessment,
  LevelCheckPrompt,
  NativeLanguageCode,
  ProficiencyLevel,
  ReplySpark,
  SoundSpotlight,
  TurnMessage,
} from '@/types/penpal';

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');

  if (
    firstBracket !== -1 &&
    lastBracket > firstBracket &&
    (firstBrace === -1 || firstBracket < firstBrace)
  ) {
    return trimmed.slice(firstBracket, lastBracket + 1);
  }
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function getPackLanguageDisplayName(language: LanguageCode): string {
  const pack = getLanguagePack(language);
  return pack.profile.nativeLanguageLabel &&
    pack.profile.nativeLanguageLabel !== pack.profile.languageLabel
    ? `${pack.profile.languageLabel} (${pack.profile.nativeLanguageLabel})`
    : pack.profile.languageLabel;
}

export const GEMINI_ECHO_COACH_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heardText: { type: 'STRING' },
    heardSegments: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          reading: { type: 'STRING', nullable: true },
        },
        required: ['text'],
      },
    },
    warmFeedback: { type: 'STRING' },
    rhythmTip: { type: 'STRING', nullable: true },
    naturalVariant: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        text: { type: 'STRING' },
        segments: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              text: { type: 'STRING' },
              reading: { type: 'STRING', nullable: true },
            },
            required: ['text'],
          },
        },
        meaning: { type: 'STRING' },
        note: { type: 'STRING', nullable: true },
      },
      required: ['text', 'segments', 'meaning'],
    },
    soundSpotlights: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          targetWord: { type: 'STRING' },
          soundLabel: { type: 'STRING' },
          whatWasHeard: { type: 'STRING' },
          mouthFeelCue: { type: 'STRING' },
        },
        required: ['targetWord', 'soundLabel', 'whatWasHeard', 'mouthFeelCue'],
      },
    },
  },
  required: ['heardText', 'heardSegments', 'warmFeedback'],
};

export type AudioClarityLevel = 'clear' | 'partial' | 'unclear' | 'silent';

export interface BlindAudioTranscript {
  /** Literal verbatim transcription heard before knowing any target phrase (empty if silent/noise). */
  heardText: string;
  /** Acoustic intelligibility level based purely on the raw audio signal. */
  clarity: AudioClarityLevel;
  /** Neutral acoustic observations (vowels, consonants, tones, rhythm, slurring, pauses). */
  acousticObservations: string[];
  /** Optional detected language or accent impression heard in the audio. */
  detectedAccentOrLanguage?: string;
}

export const GEMINI_BLIND_TRANSCRIPT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heardText: { type: 'STRING' },
    clarity: {
      type: 'STRING',
      enum: ['clear', 'partial', 'unclear', 'silent'],
    },
    acousticObservations: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    detectedAccentOrLanguage: { type: 'STRING', nullable: true },
  },
  required: ['heardText', 'clarity', 'acousticObservations'],
};

const VALID_AUDIO_CLARITY = new Set<AudioClarityLevel>([
  'clear',
  'partial',
  'unclear',
  'silent',
]);

/**
 * Stage 1 (Blind Audio-First): Transcribes and acoustically audits raw learner audio
 * WITHOUT showing `targetText` so the model cannot snap, hallucinate, or fake-praise.
 */
export function buildBlindAudioTranscriptPrompt(
  language: LanguageCode,
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  const pack = getLanguagePack(language);
  const languageName = getPackLanguageDisplayName(language);
  const nativeName = getNativeLanguagePromptName(nativeLanguage);

  return `You are performing a strict BLIND verbatim audio transcription and acoustic audit for a learner practicing ${languageName} (${pack.ttsDialectCue}).

CRITICAL ANTI-HALLUCINATION RULES:
- You have intentionally NOT been given any target sentence. Listen ONLY to the raw audio signal.
- Transcribe VERBATIM the exact words, syllables, hesitations, code-switching, or mispronounced forms you genuinely hear in "heardText".
- NEVER guess, autocomplete, or invent words from silence, background noise, or incoherent mumbling!
- Set "clarity" honestly:
  - "clear": intelligible spoken words are clearly audible
  - "partial": some words are recognizable, while other parts were rushed, mumbled, clipped, or cut off
  - "unclear": speech is mumbled, garbled, or not recognizable as real words
  - "silent": silence, breathing, taps, or background noise with no speech
- If "clarity" is "silent" or "unclear", set "heardText" to "" (empty string) — NEVER fabricate words!
- In "acousticObservations" (1 to 3 concise, factual bullets in ${nativeName}), describe concrete phonetic/acoustic traits you actually heard (vowel shapes, consonant releases, tone/pitch movement, rhythm, slurring, or foreign-accent pull), keeping an ear out for ${languageName} accent markers: ${pack.mouthFeelGuidance}
- PHONEME-EXISTENCE CHECK: Only reference letters/sounds in "acousticObservations" that actually occur in the words you transcribed in "heardText".
- Optionally note "detectedAccentOrLanguage" in ${nativeName} (e.g. "American-accented English" or "Clear Kyoto Japanese").

Return ONLY valid JSON matching the requested schema.`;
}

export function parseBlindAudioTranscript(rawText: string): BlindAudioTranscript {
  const jsonText = stripJsonFences(rawText);
  try {
    const candidate = JSON.parse(jsonText) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('Not a JSON object');
    }
    const parsed = candidate as Record<string, unknown>;
    const heardText = typeof parsed.heardText === 'string' ? parsed.heardText.trim() : '';
    const rawClarity =
      typeof parsed.clarity === 'string' ? parsed.clarity.trim().toLowerCase() : '';
    const clarity: AudioClarityLevel = VALID_AUDIO_CLARITY.has(rawClarity as AudioClarityLevel)
      ? (rawClarity as AudioClarityLevel)
      : heardText.length > 0
        ? 'partial'
        : 'silent';

    const acousticObservations: string[] = [];
    if (Array.isArray(parsed.acousticObservations)) {
      const seen = new Set<string>();
      for (const item of parsed.acousticObservations) {
        if (typeof item !== 'string') continue;
        const trimmed = item.trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        acousticObservations.push(trimmed);
        if (acousticObservations.length >= 4) break;
      }
    }

    const detectedAccentOrLanguage =
      typeof parsed.detectedAccentOrLanguage === 'string' &&
      parsed.detectedAccentOrLanguage.trim().length > 0
        ? parsed.detectedAccentOrLanguage.trim()
        : undefined;

    return {
      heardText: clarity === 'silent' ? '' : heardText,
      clarity,
      acousticObservations,
      ...(detectedAccentOrLanguage ? { detectedAccentOrLanguage } : {}),
    };
  } catch {
    const trimmed = rawText.trim();
    if (trimmed.length > 0 && !trimmed.startsWith('{') && !trimmed.startsWith('```')) {
      return {
        heardText: trimmed,
        clarity: 'partial',
        acousticObservations: [],
      };
    }
    return {
      heardText: '',
      clarity: 'unclear',
      acousticObservations: [],
    };
  }
}

/**
 * Stage 2 (Blind Audio-First): Coaches the learner honestly by comparing the blind
 * verbatim transcript + acoustic audit against `targetText` / `targetMeaning`.
 */
export function buildEchoCoachFromTranscriptPrompt(
  language: LanguageCode,
  targetText: string,
  targetMeaning: string,
  mode: 'echo' | 'recall',
  blindTranscript: BlindAudioTranscript,
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  const pack = getLanguagePack(language);
  const languageName = getPackLanguageDisplayName(language);
  const nativeName = getNativeLanguagePromptName(nativeLanguage);

  const modeDescription =
    mode === 'echo'
      ? `Echo & Shadow practice: The learner tried shadowing this ${languageName} phrase aloud:
- Target phrase: "${targetText}"
- Meaning: "${targetMeaning}"`
      : `Gentle Recall practice: The learner saw the meaning cue "${targetMeaning}" and tried expressing it in ${languageName} from memory (one natural version is "${targetText}", though any natural phrasing with the same meaning is welcome!).`;

  const observationsBlock =
    blindTranscript.acousticObservations.length > 0
      ? blindTranscript.acousticObservations.map((obs) => `  - ${obs}`).join('\n')
      : '  - (No specific acoustic issues noted)';
  const accentLine = blindTranscript.detectedAccentOrLanguage
    ? `\n- Detected accent/language impression: ${blindTranscript.detectedAccentOrLanguage}`
    : '';

  return `You are ${pack.shortPersonaPrompt}.

You are coaching a friend practicing ${languageName} aloud — warm, candid, and concrete, NEVER a graded test or empty fake praise.

Learner's native / explanation language: ${nativeName}.
Write ALL feedback, tips, meanings, notes, and mouth-feel cues warmly in ${nativeName}.

${modeDescription}

=== BLIND AUDIO AUDIT GROUND TRUTH (transcribed BEFORE seeing the target phrase) ===
- Literal spoken transcript: "${blindTranscript.heardText || '(no intelligible speech detected)'}"
- Acoustic clarity: "${blindTranscript.clarity}"${accentLine}
- Acoustic observations:
${observationsBlock}

Core coaching rules:
1. "heardText" & "heardSegments" (preserve ground truth):
   - If acoustic clarity is "silent" or "unclear" (or the literal spoken transcript is empty), write "(unclear / mumbled audio)" (or the natural ${nativeName} equivalent) in "heardText" — NEVER rewrite it into "${targetText}"!
   - Otherwise, preserve the literal spoken transcript faithfully in "heardText" (never silently autocorrect missed/swapped words back into "${targetText}").
2. "warmFeedback" (warm AND strictly honest — NO fake praise!):
   - If clarity is "silent" or "unclear", kindly and plainly say you couldn't catch the words and invite them to try again a bit closer/clearer (NEVER say "Great job!" or "Close!" for unintelligible/silent audio!).
   - If words were dropped, swapped, mispronounced, or differed meaningfully from "${targetText}" (in echo mode) or from natural ${languageName} (in recall mode), point that out gently and specifically (e.g., "I heard X instead of Y — try swapping in Y!").
   - Celebrate warmly ONLY when the blind transcript and acoustic observations genuinely show a clear, accurate attempt!
   - NEVER include numeric scores, percentages, letter grades, red X marks, or dry academic textbook lectures.
3. "rhythmTip" (optional native-accent cadence tip):
   - Give ONE brief ${nativeName} tip about ${pack.profile.city} spoken rhythm, tone/pitch flow, or pacing (${pack.ttsDialectCue}), or null if clarity was silent/unclear or their cadence already sounded genuinely native.
4. "naturalVariant" (optional gentle recast):
   - Include ONLY when the learner stumbled, mixed languages, dropped key words, or phrased it noticeably differently from natural ${languageName} (omit if silent/unclear or already natural).
5. "soundSpotlights" (0 to 2 native-accent & mouth-feel hints):
   - Return an empty array [] if clarity is "silent"/"unclear" OR if their pronunciation and accent genuinely sounded close to native ${pack.profile.city} speech — NEVER fabricate flaws!
   - Otherwise ground 1 to 2 concrete spotlights directly in the acoustic observations above and ${languageName} mouth-feel markers: ${pack.mouthFeelGuidance}
   - PHONEME-EXISTENCE CHECK (MANDATORY): Every specific letter, consonant, vowel, tone, or sound you coach in "soundLabel", "whatWasHeard", and "mouthFeelCue" MUST actually occur inside the exact "targetWord" you chose! NEVER coach a letter or phoneme that is absent from "targetWord" (for instance, never coach a "t" sound inside "pharmacy").

${pack.segmentationRules}

Return ONLY valid JSON matching the requested schema.`;
}

export function buildEchoCoachPrompt(
  language: LanguageCode,
  targetText: string,
  targetMeaning: string,
  mode: 'echo' | 'recall',
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  const pack = getLanguagePack(language);
  const languageName = getPackLanguageDisplayName(language);
  const nativeName = getNativeLanguagePromptName(nativeLanguage);

  const modeDescription =
    mode === 'echo'
      ? `Echo & Shadow practice: The learner just listened to this ${languageName} phrase and echoed it out loud to feel its natural sound and cadence:
- Target phrase: "${targetText}"
- Meaning: "${targetMeaning}"`
      : `Gentle Recall practice: The learner saw the meaning cue "${targetMeaning}" and tried saying it from memory in their own words (one natural version is "${targetText}", though any natural way of expressing the idea is wonderful!).`;

  return `You are ${pack.shortPersonaPrompt}.

You are listening to your friend practice speaking ${languageName} aloud — just like a warm, patient friend encouraging a child discovering words through sound and play, NEVER like a teacher grading a test.

Learner's native / explanation language: ${nativeName}.
Write ALL feedback, tips, meanings, notes, and mouth-feel cues warmly in ${nativeName}.

${modeDescription}

Core coaching rules:
1. "heardText" & "heardSegments" (strict verbatim audio-truth rule — NO sticky autocorrect!):
   - Listen strictly to the raw audio and transcribe VERBATIM the exact words and syllables you genuinely hear — NEVER hallucinate, guess, or silently snap/autofill a misspoken word, wrong syllable, wrong verb form, wrong particle/article/gender, or dropped word back to the target phrase "${targetText}"!
   - If the learner misspoke a word or swapped in a different/ungrammatical word instead of what is in "${targetText}", write the word they ACTUALLY spoke in "heardText" so they can see the slip clearly.
   - Preserve any mixed ${nativeName}/English words, hesitations, or partial attempts faithfully.
   - If the recording is silent, background noise, or incoherent mumbling you cannot recognize as real words, write "(unclear / mumbled audio)" (or the natural ${nativeName} equivalent) in "heardText".
2. "warmFeedback" (kind, supportive, and strictly honest — NO fake praise!):
   - Write 1 to 2 direct, helpful ${nativeName} sentences that honestly reflect what actually happened in the audio:
     - If the audio was incoherent mumbling, gibberish, or mostly noise/silence, say plainly and kindly that you couldn't make out the words and ask them to speak more clearly and retry (NEVER say "Great job!", "Lovely try!", or "Close!" for unintelligible audio!).
     - If they misspoke a word, used a slightly off grammar pattern/particle/tense, missed words, rushed/slurred the ending, or had noticeably off tones or vowels, tell them directly and kindly what came out vs what to aim for on retry (e.g. "I heard X instead of Y — try swapping in Y!").
     - Give strong praise ONLY when the recording genuinely sounded clear, accurate, and close to natural pronunciation.
   - NEVER include numeric scores, percentages, letter grades, red X marks, pass/fail labels, or dry academic textbook lectures ("8/10", etc.).
3. "rhythmTip" (optional native-accent cadence tip):
   - Share ONE brief ${nativeName} tip about native ${pack.profile.city} spoken melody, pitch/tone flow, regional stress, vowel stretch, or pacing (${pack.ttsDialectCue}) that will make their next attempt sound noticeably more local. Set to null only if their rhythm already sounded genuinely native.
4. "naturalVariant" (optional gentle recast):
   - ONLY include "naturalVariant" when the learner stumbled, mixed in another language, or phrased it noticeably differently from how a native friend would say it naturally.
   - If what they said already sounded natural and close to the meaning, set "naturalVariant" to null!
   - Write "naturalVariant.meaning" and an optional one-sentence warm "naturalVariant.note" in ${nativeName}.
5. "soundSpotlights" (0 to 2 native-accent & mouth-feel hints):
   - Your goal is to help the learner pick up a genuinely authentic ${pack.profile.city} ${languageName} accent (${pack.ttsDialectCue}), not just get the words roughly right!
   - Listen closely to the raw audio and include 1 to 2 concrete "soundSpotlights" whenever you hear EITHER mumbled/off-tone/unclear syllables OR noticeable non-native / generic-accent habits that a small physical adjustment would make sound much more local.
   - Tailor physical cues specifically to ${languageName}: ${pack.mouthFeelGuidance}
   - PHONEME-EXISTENCE CHECK (MANDATORY): Before writing any spotlight, verify that every specific letter, consonant, vowel, tone, or sound you mention in "soundLabel", "whatWasHeard", and "mouthFeelCue" ACTUALLY OCCURS inside the exact "targetWord" you picked! For example, NEVER coach a crisp "t" inside "pharmacy" (which has no "t") or a sound absent from "targetWord". Pick the exact word that contains the sound, or omit the spotlight.
   - Honesty rule: Be candid about real accent or tone drifts you hear (e.g. if their vowel glided too much, tone stayed flat, or consonant sounded foreign, say so plainly and kindly), AND if their accent and articulation genuinely sounded close to native ${pack.profile.city} speech, return an empty array [] — NEVER fabricate flaws when they truly nailed it!
   - Keep "whatWasHeard" plain, specific, and honest in ${nativeName}, and make "mouthFeelCue" a concrete physical feeling in ${nativeName} (tongue placement, lip rounding, jaw openness, breath release, or pitch glide) — NEVER numeric scores, red X marks, or dense IPA symbols.

${pack.segmentationRules}

Return ONLY valid JSON matching the requested schema.`;
}

export const buildEchoCoachSystemInstruction = buildEchoCoachPrompt;

export function parseEchoCoachResponse(
  rawText: string,
  language: LanguageCode,
): EchoCoachResponse {
  const defaultFeedback =
    'Lovely try! Keep letting the phrase roll off your tongue at a relaxed pace.';

  const jsonText = stripJsonFences(rawText);
  let parsed: Record<string, unknown>;
  try {
    const candidate = JSON.parse(jsonText) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('Not a JSON object');
    }
    parsed = candidate as Record<string, unknown>;
  } catch {
    const trimmed = rawText.trim();
    return {
      heardText: '...',
      heardSegments: [{ text: '...' }],
      warmFeedback:
        trimmed.length > 0 && !trimmed.startsWith('{') && !trimmed.startsWith('```')
          ? trimmed
          : defaultFeedback,
      soundSpotlights: [],
    };
  }

  const heardText =
    typeof parsed.heardText === 'string' && parsed.heardText.trim().length > 0
      ? parsed.heardText.trim()
      : '...';

  const warmFeedback =
    typeof parsed.warmFeedback === 'string' && parsed.warmFeedback.trim().length > 0
      ? parsed.warmFeedback.trim()
      : defaultFeedback;

  const rhythmTip =
    typeof parsed.rhythmTip === 'string' && parsed.rhythmTip.trim().length > 0
      ? parsed.rhythmTip.trim()
      : undefined;

  let naturalVariant: GentleRecast | undefined;
  if (parsed.naturalVariant && typeof parsed.naturalVariant === 'object') {
    const rawRecast = parsed.naturalVariant as Record<string, unknown>;
    const recastText = typeof rawRecast.text === 'string' ? rawRecast.text.trim() : '';
    if (recastText && recastText !== heardText) {
      naturalVariant = {
        text: recastText,
        segments: normalizeSegments(rawRecast.segments, recastText, language),
        meaning: typeof rawRecast.meaning === 'string' ? rawRecast.meaning.trim() : '',
        note:
          typeof rawRecast.note === 'string' && rawRecast.note.trim().length > 0
            ? rawRecast.note.trim()
            : undefined,
      };
    }
  }

  const soundSpotlights: SoundSpotlight[] = [];
  if (Array.isArray(parsed.soundSpotlights)) {
    const seenSpotlights = new Set<string>();
    for (const rawSpotlight of parsed.soundSpotlights) {
      const spotlight = parseSoundSpotlight(rawSpotlight);
      if (!spotlight) continue;
      const key = `${spotlight.targetWord.toLowerCase()}::${spotlight.soundLabel.toLowerCase()}`;
      if (seenSpotlights.has(key)) continue;
      seenSpotlights.add(key);
      soundSpotlights.push(spotlight);
      if (soundSpotlights.length >= 2) {
        break;
      }
    }
  }

  return {
    heardText,
    heardSegments: normalizeSegments(parsed.heardSegments, heardText, language),
    warmFeedback,
    rhythmTip,
    naturalVariant,
    soundSpotlights,
  };
}

export const GEMINI_REPLY_SPARKS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sparks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          segments: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                text: { type: 'STRING' },
                reading: { type: 'STRING', nullable: true },
              },
              required: ['text'],
            },
          },
          meaning: { type: 'STRING' },
          vibe: { type: 'STRING', nullable: true },
        },
        required: ['text', 'segments', 'meaning'],
      },
    },
  },
  required: ['sparks'],
};

export function buildReplySparksPrompt(
  language: LanguageCode,
  level: ProficiencyLevel,
  history: TurnMessage[],
  scenarioContext?: string,
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  const pack = getLanguagePack(language);
  const languageName = getPackLanguageDisplayName(language);
  const nativeName = getNativeLanguagePromptName(nativeLanguage);
  const historyText = buildConversationHistoryContext(history);

  const levelGuidance: Record<ProficiencyLevel, string> = {
    first_words:
      'Keep each reply idea ULTRA-SHORT and beginner-safe (3 to 6 basic survival words, single simple clause, present tense only, zero idioms).',
    seedling:
      'Keep each reply idea short, warm, and easy to say aloud (1 brief single-clause everyday sentence with familiar daily words, no subordinate clauses).',
    growing:
      'Make each reply idea relaxed, natural everyday speech (1 to 2 friendly casual sentences with at most one simple connector like "because" or "but").',
    conversational:
      'Make each reply idea expressive and flowing (1 to 2 rich sentences with natural tenses, nuance, and common everyday idioms).',
    local:
      'Make each reply idea lively, unfiltered native speech with playful local slang, idioms, and authentic close-friend banter.',
  };

  const trimmedScenario = scenarioContext?.trim();
  const scenarioLine = trimmedScenario
    ? `\nActive everyday scene:\n${trimmedScenario}\nMake sure all reply ideas fit naturally inside this scene!`
    : '';

  return `You are helping a language learner chatting with ${pack.shortPersonaPrompt}.

The learner tapped "Need a spark?" to get gentle, natural spoken reply ideas they could say next in ${languageName}.
Learner's native / explanation language: ${nativeName}.
${scenarioLine}

Recent conversation:
${historyText}

Suggest exactly 3 varied, natural spoken ways the learner could reply next in ${languageName}:
- Stay focused on the current conversation topic (especially what the learner has been talking about) — NEVER push the learner back toward stereotypical penpal food/drink clichés unless that is actually what they are talking about.
- Vary the angles (for example: a warm reaction, sharing a personal preference or little detail, and asking a friendly question back).
- ${levelGuidance[level]}
- For each spark, include:
  - "text": the natural spoken ${languageName} reply
  - "segments": tappable segments following the rules below
  - "meaning": natural ${nativeName} meaning
  - "vibe": a short, friendly 2 to 3 word ${nativeName} cue (e.g. "Warm & casual", "Ask back", "Playful", "Share a pick")
- Never include grammar explanations, fill-in-the-blank drills, or textbook labels.

${pack.segmentationRules}

Return ONLY valid JSON matching the requested schema.`;
}

export function parseReplySparksResponse(
  rawText: string,
  language: LanguageCode,
): ReplySpark[] {
  const jsonText = stripJsonFences(rawText);
  let rawList: unknown;
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      rawList = (parsed as Record<string, unknown>).sparks;
    }
  } catch {
    return [];
  }

  if (!Array.isArray(rawList)) {
    return [];
  }

  const sparks: ReplySpark[] = [];
  const seen = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
    const meaning = typeof candidate.meaning === 'string' ? candidate.meaning.trim() : '';
    if (!text || !meaning) {
      continue;
    }
    const key = text.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    const vibe =
      typeof candidate.vibe === 'string' && candidate.vibe.trim().length > 0
        ? candidate.vibe.trim()
        : undefined;

    sparks.push({
      text,
      segments: normalizeSegments(candidate.segments, text, language),
      meaning,
      ...(vibe ? { vibe } : {}),
    });

    if (sparks.length >= 4) {
      break;
    }
  }

  return sparks;
}

// ---------------------------------------------------------------------------
// 1-Minute Organic Voice Level Check-In Engine
// ---------------------------------------------------------------------------

export const GEMINI_LEVEL_CHECK_SCHEMA = {
  type: 'OBJECT',
  properties: {
    recommendedLevel: {
      type: 'STRING',
      enum: ['first_words', 'seedling', 'growing', 'conversational', 'local'],
    },
    summary: { type: 'STRING' },
    strengths: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    nextFocus: { type: 'STRING', nullable: true },
  },
  required: ['recommendedLevel', 'summary', 'strengths'],
};

export interface LevelCheckSampleInput {
  promptId: string;
  tier: ProficiencyLevel;
  promptText: string;
  /** Optional text/transcript when estimating offline or in text fallback mode. */
  spokenText?: string;
  /** Optional voice clip duration in milliseconds. */
  durationMs?: number;
  /** Optional base64-encoded audio clip sent to Gemini multimodal assessment. */
  audioBase64?: string;
  audioMimeType?: string;
}

export function buildLevelCheckPrompt(
  language: LanguageCode,
  prompts: LevelCheckPrompt[],
  nativeLanguage: NativeLanguageCode = 'en',
): string {
  const pack = getLanguagePack(language);
  const languageName = getPackLanguageDisplayName(language);
  const nativeName = getNativeLanguagePromptName(nativeLanguage);

  const promptOutline = prompts
    .map(
      (p, idx) =>
        `${idx + 1}. [${p.tier}] "${p.promptText}" (${p.meaning})`,
    )
    .join('\n');

  return `You are ${pack.shortPersonaPrompt}.

You are listening to your friend's relaxed 1-minute voice check-in in ${languageName} so you can match their comfortable conversation pace — NEVER a graded placement test, NEVER red X marks, percentages, or numeric scores!

Learner's native / explanation language: ${nativeName}.
Write "summary", "strengths", and "nextFocus" warmly in ${nativeName}.

The 3 escalating prompts your penpal responded to:
${promptOutline}

Comfort levels in Penpal (5 progressive paces):
- "first_words": Brand new to ${languageName} — skipped most prompts, gave single words, or leaned heavily on ${nativeName}/English; benefits from ultra-short 3–6 word single-clause replies and basic survival vocabulary.
- "seedling": Knows basic greetings and simple everyday words in short phrases with pauses; benefits from 1–2 short single-clause sentences and unhurried rhythm.
- "growing": Can share everyday thoughts and weekend plans in 1–2 casual sentences with simple connectors ("because", "but", "when") and occasional pauses.
- "conversational": Speaks fluidly across open-ended topics with varied tenses, natural storytelling, and common everyday idioms.
- "local": Speaks effortlessly with authentic local rhythm, rich slang/idioms, and zero simplification needed — ready for unfiltered close-friend banter!

Assessment rules:
1. Listen warmly across all clips they shared (some prompts may be short or skipped — that is completely okay!).
2. Choose the single "recommendedLevel" ("first_words", "seedling", "growing", "conversational", or "local") where chatting with ${pack.profile.name} will feel most comfortable and enjoyable right now.
3. Write a warm, encouraging 1–2 sentence "summary" in ${nativeName} celebrating how they sounded.
4. List 2 to 3 genuine "strengths" in ${nativeName} (e.g. warm rhythm, clear everyday vocabulary, fearless speaking).
5. Optionally include one gentle, inspiring "nextFocus" in ${nativeName} (no textbook jargon or grammar lectures!).

Return ONLY valid JSON matching the requested schema.`;
}

const VALID_PROFICIENCY_LEVELS = new Set<ProficiencyLevel>([
  'first_words',
  'seedling',
  'growing',
  'conversational',
  'local',
]);

export function parseLevelCheckResponse(rawText: string): LevelCheckAssessment {
  const fallback: LevelCheckAssessment = {
    recommendedLevel: 'seedling',
    summary:
      'Lovely warm-up! Starting at a cozy, relaxed pace will let everyday phrases sink in effortlessly.',
    strengths: ['Willingness to speak out loud', 'Great starting energy'],
    nextFocus: 'Play around with short everyday greetings and favorite topics.',
  };

  const jsonText = stripJsonFences(rawText);
  let parsed: Record<string, unknown>;
  try {
    const candidate = JSON.parse(jsonText) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return fallback;
    }
    parsed = candidate as Record<string, unknown>;
  } catch {
    return fallback;
  }

  const rawLevel =
    typeof parsed.recommendedLevel === 'string'
      ? parsed.recommendedLevel.trim().toLowerCase()
      : '';
  const recommendedLevel: ProficiencyLevel = VALID_PROFICIENCY_LEVELS.has(
    rawLevel as ProficiencyLevel,
  )
    ? (rawLevel as ProficiencyLevel)
    : 'seedling';

  const summary =
    typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
      ? parsed.summary.trim()
      : fallback.summary;

  const strengths: string[] = [];
  if (Array.isArray(parsed.strengths)) {
    const seen = new Set<string>();
    for (const item of parsed.strengths) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      strengths.push(trimmed);
      if (strengths.length >= 4) break;
    }
  }

  const nextFocus =
    typeof parsed.nextFocus === 'string' && parsed.nextFocus.trim().length > 0
      ? parsed.nextFocus.trim()
      : undefined;

  return {
    recommendedLevel,
    summary,
    strengths: strengths.length > 0 ? strengths : fallback.strengths,
    ...(nextFocus ? { nextFocus } : {}),
  };
}

const CJK_OR_KANA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\u{20000}-\u{2a6df}]/gu;

function estimateSampleComfortUnits(
  sample: LevelCheckSampleInput,
  language: LanguageCode,
): {
  attempted: boolean;
  units: number;
  textUnits: number;
  durationUnits: number;
  hasText: boolean;
} {
  const durationMs =
    typeof sample.durationMs === 'number' && Number.isFinite(sample.durationMs)
      ? Math.max(0, sample.durationMs)
      : 0;
  const legacyTranscript = (sample as { transcript?: unknown }).transcript;
  const text = (
    sample.spokenText ?? (typeof legacyTranscript === 'string' ? legacyTranscript : '')
  ).trim();
  const hasAudio = Boolean(sample.audioBase64 && sample.audioBase64.trim().length > 0);

  const attempted = durationMs >= 800 || text.length >= 2 || hasAudio;
  if (!attempted) {
    return { attempted: false, units: 0, textUnits: 0, durationUnits: 0, hasText: false };
  }

  // Estimate expressive depth from spoken duration and/or transcript length.
  let textUnits = 0;
  if (text.length > 0) {
    const { rubySystem } = getLanguagePack(language);
    if (rubySystem !== 'none') {
      const targetChars = text.match(CJK_OR_KANA_REGEX)?.length ?? 0;
      const latinWords = text
        .replace(CJK_OR_KANA_REGEX, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      // Target-script characters count strongly; mixed English words still count gently.
      textUnits = targetChars * 1.1 + latinWords * 0.4;
    } else {
      const words = text.split(/\s+/).filter(Boolean).length;
      textUnits = words * 2.0;
    }
  }

  // ~2.5s of steady speech ≈ 6 units; ~6s ≈ 15 units.
  const durationUnits = durationMs > 0 ? (durationMs / 1000) * 2.5 : 0;
  const units = Math.max(textUnits, durationUnits, hasAudio ? 4 : 0);

  return { attempted: true, units, textUnits, durationUnits, hasText: text.length > 0 };
}

/**
 * Pure-TS offline estimator for the 1-minute voice level check-in when no Gemini API key
 * is configured. Handles all 5 `ProficiencyLevel`s (`first_words` through `local`) cleanly
 * using clip participation, tier progression, and spoken depth, and NEVER awards `local`
 * purely on raw speaking duration/length alone when no `local`-tier probe was answered cleanly.
 */
export function estimateLevelOffline(
  language: LanguageCode,
  samples: LevelCheckSampleInput[],
): LevelCheckAssessment {
  const pack = getLanguagePack(language);
  const penpalName = pack.profile.name;
  const langLabel = pack.profile.languageLabel;

  const evaluated = samples.map((sample) => ({
    sample,
    ...estimateSampleComfortUnits(sample, language),
  }));

  const attemptedList = evaluated.filter((e) => e.attempted);
  const attemptedCount = attemptedList.length;
  const totalUnits = attemptedList.reduce((sum, e) => sum + e.units, 0);

  const firstWordsAttempt = evaluated.find(
    (e) => e.sample.tier === 'first_words' && e.attempted,
  );
  const seedlingAttempt = evaluated.find((e) => e.sample.tier === 'seedling' && e.attempted);
  const growingAttempt = evaluated.find((e) => e.sample.tier === 'growing' && e.attempted);
  const conversationalAttempt = evaluated.find(
    (e) => e.sample.tier === 'conversational' && e.attempted,
  );
  const localAttempt = evaluated.find((e) => e.sample.tier === 'local' && e.attempted);

  // A `local` recommendation requires an actual `local`-tier probe answered cleanly
  // (never awarded purely on long raw duration/length on lower-tier prompts).
  const answeredLocalProbeCleanly = Boolean(
    localAttempt &&
      ((localAttempt.hasText &&
        localAttempt.textUnits >= 14 &&
        (attemptedCount >= 2 || localAttempt.textUnits >= 20)) ||
        (!localAttempt.hasText &&
          localAttempt.durationUnits >= 12 &&
          attemptedCount >= 3 &&
          totalUnits >= 32)),
  );

  let recommendedLevel: ProficiencyLevel = 'first_words';
  if (answeredLocalProbeCleanly) {
    recommendedLevel = 'local';
  } else if (
    (attemptedCount >= 3 &&
      conversationalAttempt &&
      conversationalAttempt.units >= 12 &&
      totalUnits >= 28) ||
    (attemptedCount >= 2 && conversationalAttempt && conversationalAttempt.units >= 18) ||
    (attemptedCount >= 2 && localAttempt && localAttempt.units >= 8)
  ) {
    recommendedLevel = 'conversational';
  } else if (
    (attemptedCount >= 2 &&
      ((growingAttempt && growingAttempt.units >= 7) ||
        (conversationalAttempt && conversationalAttempt.units >= 7) ||
        totalUnits >= 14)) ||
    (growingAttempt && growingAttempt.units >= 12)
  ) {
    recommendedLevel = 'growing';
  } else if (
    attemptedCount >= 1 &&
    totalUnits >= 3.5 &&
    (seedlingAttempt ||
      growingAttempt ||
      conversationalAttempt ||
      localAttempt ||
      !firstWordsAttempt ||
      firstWordsAttempt.units >= 8)
  ) {
    recommendedLevel = 'seedling';
  }

  if (recommendedLevel === 'local') {
    return {
      recommendedLevel,
      summary: `Effortless flow across all three ${langLabel} prompts — ${penpalName} can chat with you completely unfiltered at full local speed!`,
      strengths: [
        'Rich, extended storytelling across open-ended prompts',
        'Natural rhythm and high expressive depth',
        `Ready for unfiltered ${langLabel} banter, idioms, and local slang`,
      ],
      nextFocus: `Dive into fast-paced cultural banter and local expressions with ${penpalName} in Talk.`,
    };
  }

  if (recommendedLevel === 'conversational') {
    return {
      recommendedLevel,
      summary: `You jumped right into all three ${langLabel} prompts with strong flow — ${penpalName} can chat with you at a lively, natural storyteller pace!`,
      strengths: [
        'Comfortable speaking through open-ended stories',
        'Confident rhythm across all three check-in prompts',
        `Ready for expressive ${langLabel} idioms and natural flow`,
      ],
      nextFocus: `Explore local expressions and playful banter with ${penpalName} in Talk and Everyday Moments.`,
    };
  }

  if (recommendedLevel === 'growing') {
    return {
      recommendedLevel,
      summary: `Nice relaxed flow! ${penpalName} will chat in easygoing everyday ${langLabel} with simple connectors and gentle recasts whenever helpful.`,
      strengths: [
        'Steady comfort sharing everyday moments out loud',
        'Natural momentum moving beyond quick greetings',
      ],
      nextFocus: `Try linking 2 casual sentences with ${penpalName} and save favorite phrases to echo.`,
    };
  }

  if (recommendedLevel === 'seedling') {
    return {
      recommendedLevel,
      summary: `Warm start! ${penpalName} will keep chats short, simple, and unhurried in ${langLabel} so everyday phrases sink in naturally.`,
      strengths: [
        'Jumped straight into speaking out loud',
        `Great foundation for picking up everyday ${langLabel} organically`,
      ],
      nextFocus: `Start with short 1–2 sentence chats and tap any word in ${penpalName}’s replies to hear it aloud.`,
    };
  }

  return {
    recommendedLevel: 'first_words',
    summary: `Welcome! ${penpalName} will start right from your very first words in ${langLabel} — ultra-short lines, gentle repetition, and zero pressure so you can mix in your native language anytime.`,
    strengths: [
      'Ready to explore at a cozy, zero-pressure pace',
      `Starting fresh with friendly, bite-sized ${langLabel}`,
    ],
    nextFocus: `Say a single word or mix in your native language — ${penpalName} will keep replies tiny and easy to repeat.`,
  };
}

export interface LetterTakeaways {
  bridges: LanguageBridge[];
  recasts: GentleRecast[];
  keyPhrases: KeyPhrase[];
  totalCount: number;
}

/**
 * Aggregates unique mixed-language bridges, gentle recasts, and key phrases
 * across a conversation's messages for Talk's Letter Takeaways sheet.
 */
export function extractLetterTakeaways(messages: TurnMessage[]): LetterTakeaways {
  const bridges: LanguageBridge[] = [];
  const bridgeIndexByKey = new Map<string, number>();

  const recasts: GentleRecast[] = [];
  const seenRecasts = new Set<string>();

  const keyPhrases: KeyPhrase[] = [];
  const seenKeyPhrases = new Set<string>();

  for (const message of messages) {
    if (Array.isArray(message.mixedLanguageBridges)) {
      for (const bridge of message.mixedLanguageBridges) {
        const english = bridge.english?.trim() ?? '';
        const target = bridge.target?.trim() ?? '';
        if (!english || !target) continue;
        const key = `${english.toLowerCase()}::${target.toLowerCase()}`;
        const existingIndex = bridgeIndexByKey.get(key);
        if (existingIndex === undefined) {
          bridgeIndexByKey.set(key, bridges.length);
          bridges.push({
            english,
            target,
            ...(bridge.segments && bridge.segments.length > 0
              ? { segments: bridge.segments }
              : {}),
          });
        } else if (
          (!bridges[existingIndex].segments || bridges[existingIndex].segments?.length === 0) &&
          bridge.segments &&
          bridge.segments.length > 0
        ) {
          bridges[existingIndex] = {
            english,
            target,
            segments: bridge.segments,
          };
        }
      }
    }

    if (message.recast && message.recast.text.trim().length > 0) {
      const text = message.recast.text.trim();
      const key = text.toLowerCase();
      if (!seenRecasts.has(key)) {
        seenRecasts.add(key);
        recasts.push({
          ...message.recast,
          text,
        });
      }
    }

    if (Array.isArray(message.keyPhrases)) {
      for (const phrase of message.keyPhrases) {
        const text = phrase.text?.trim() ?? '';
        const meaning = phrase.meaning?.trim() ?? '';
        if (!text || !meaning) continue;
        const key = text.toLowerCase();
        if (!seenKeyPhrases.has(key)) {
          seenKeyPhrases.add(key);
          keyPhrases.push({
            ...phrase,
            text,
            meaning,
          });
        }
      }
    }
  }

  return {
    bridges,
    recasts,
    keyPhrases,
    totalCount: bridges.length + recasts.length + keyPhrases.length,
  };
}
