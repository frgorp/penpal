import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  type GestureResponderEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Reanimated from 'react-native-reanimated';

import { FuriganaText } from '@/components/FuriganaText';
import {
  AnimatedProgressBar,
  DirectionalCardSlide,
  EXPAND_ENTERING,
  EXPAND_EXITING,
  RoundCompletePostcard,
  TactilePressable,
} from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { ACCENT_DRILL_CARDS, getOfflineEchoDemoCoach } from '@/constants/practiceData';
import { Fonts, getPaperCardShadow, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import type { formatTemplate, UiTranslations } from '@/i18n/translations';
import {
  getLanguagePack,
  getPenpalAccent,
  supportsRubyReadings,
} from '@/languages/registry';
import { readAudioUriAsBase64 } from '@/services/audioFiles';
import { evaluateSpokenPracticeWithGemini } from '@/services/geminiPractice';
import {
  playAudioUri,
  speakWithDeviceVoice,
  stopAllAudioPlayback,
} from '@/services/speech';
import type {
  AccentDrillCard,
  ConjugationCard,
  EchoCoachResponse,
  EchoPracticeItem,
  LanguageCode,
  PenpalExpression,
  PhraseFamiliarity,
  SavedPhrase,
  TextSegment,
  VocabFlashcard,
} from '@/types/penpal';

type SubDeckMode = 'vocab' | 'accent' | 'conjugation';
type FlipDirection = 'target-first' | 'meaning-first';

interface UnifiedVocabCard {
  key: string;
  cardId: string;
  curatedId?: string;
  phraseId?: string;
  frontText: string;
  frontSegments: TextSegment[];
  meaning: string;
  exampleText?: string;
  exampleSegments?: TextSegment[];
  exampleMeaning?: string;
  note?: string;
  source: 'phrasebook' | 'curated';
}

interface ActiveSpokenTarget {
  cardKey: string;
  kind: 'conjugation' | 'accent';
  targetText: string;
  targetSegments: TextSegment[];
  targetMeaning: string;
  contextHint: string;
  accentCard?: AccentDrillCard;
  conjugationCard?: ConjugationCard;
}

interface FlashcardsStudioProps {
  language?: LanguageCode;
}

const FAMILIARITY_RANK: Record<PhraseFamiliarity, number> = {
  new: 0,
  warming_up: 1,
  natural: 2,
};

function getNonRegressingFamiliarity(
  existing: PhraseFamiliarity | undefined,
  requested: PhraseFamiliarity,
): PhraseFamiliarity | null {
  if (!existing) return requested;
  if (FAMILIARITY_RANK[requested] > FAMILIARITY_RANK[existing]) {
    return requested;
  }
  return null;
}

function formatTimer(millis: number): string {
  const totalSeconds = Math.max(0, Math.floor(millis / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function normalizeCardKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

function shuffleStrings(items: string[]): string[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isNestedButtonPressOnWeb(event: GestureResponderEvent): boolean {
  if (Platform.OS !== 'web') return false;
  const target = event.target as unknown as { closest?: (selector: string) => unknown } | null;
  const currentTarget = event.currentTarget as unknown;
  if (target && typeof target.closest === 'function') {
    const closestButton = target.closest('[role="button"], button');
    if (closestButton && closestButton !== currentTarget) {
      return true;
    }
  }
  return false;
}

function stopWebPropagation(event: GestureResponderEvent) {
  if (typeof event.stopPropagation === 'function') {
    event.stopPropagation();
  }
}

function buildUnifiedVocabDeck(
  language: LanguageCode,
  savedPhrases: SavedPhrase[],
  curatedFlashcards: VocabFlashcard[],
  cardFamiliarityMap: Record<string, PhraseFamiliarity>,
): UnifiedVocabCard[] {
  const curatedByKey = new Map<string, VocabFlashcard>();
  for (const card of curatedFlashcards) {
    const key = normalizeCardKey(card.frontText);
    if (key && !curatedByKey.has(key)) {
      curatedByKey.set(key, card);
    }
  }

  const langPhrases = savedPhrases.filter(
    (p) => p.language === language && p.text.trim().length > 0,
  );

  const newPhrases: SavedPhrase[] = [];
  const warmingPhrases: SavedPhrase[] = [];
  const naturalPhrases: SavedPhrase[] = [];

  for (const phrase of langPhrases) {
    if (!phrase.familiarity || phrase.familiarity === 'new') {
      newPhrases.push(phrase);
    } else if (phrase.familiarity === 'warming_up') {
      warmingPhrases.push(phrase);
    } else {
      naturalPhrases.push(phrase);
    }
  }

  newPhrases.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  warmingPhrases.sort((a, b) => {
    const aTime = a.lastPracticedAt ?? '';
    const bTime = b.lastPracticedAt ?? '';
    return aTime !== bTime ? aTime.localeCompare(bTime) : b.createdAt.localeCompare(a.createdAt);
  });
  naturalPhrases.sort((a, b) => {
    const aTime = a.lastPracticedAt ?? '';
    const bTime = b.lastPracticedAt ?? '';
    return aTime !== bTime ? aTime.localeCompare(bTime) : b.createdAt.localeCompare(a.createdAt);
  });

  const deck: UnifiedVocabCard[] = [];
  const seen = new Set<string>();

  const pushSavedPhrase = (phrase: SavedPhrase) => {
    const trimmed = phrase.text.trim();
    const key = normalizeCardKey(trimmed);
    if (!key || seen.has(key)) return;
    seen.add(key);

    const matchedCurated = curatedByKey.get(key);
    const segments: TextSegment[] =
      phrase.segments && phrase.segments.length > 0
        ? phrase.segments
        : matchedCurated?.frontSegments ?? [{ text: trimmed }];

    deck.push({
      key,
      cardId: phrase.id,
      curatedId: matchedCurated?.id,
      phraseId: phrase.id,
      frontText: trimmed,
      frontSegments: segments,
      meaning: phrase.meaning || matchedCurated?.meaning || '',
      exampleText: matchedCurated?.exampleText,
      exampleSegments: matchedCurated?.exampleSegments,
      exampleMeaning: matchedCurated?.exampleMeaning,
      note: phrase.note?.trim() || matchedCurated?.note,
      source: 'phrasebook',
    });
  };

  const pushCuratedCard = (card: VocabFlashcard) => {
    const trimmed = card.frontText.trim();
    const key = normalizeCardKey(trimmed);
    if (!key || seen.has(key)) return;
    seen.add(key);

    deck.push({
      key,
      cardId: card.id,
      curatedId: card.id,
      frontText: trimmed,
      frontSegments:
        card.frontSegments && card.frontSegments.length > 0
          ? card.frontSegments
          : [{ text: trimmed }],
      meaning: card.meaning,
      exampleText: card.exampleText,
      exampleSegments: card.exampleSegments,
      exampleMeaning: card.exampleMeaning,
      note: card.note,
      source: 'curated',
    });
  };

  for (const phrase of newPhrases) {
    pushSavedPhrase(phrase);
  }
  for (const phrase of warmingPhrases) {
    pushSavedPhrase(phrase);
  }

  // Prioritize curated cards that are new or warming up before natural ones.
  const curatedNew: VocabFlashcard[] = [];
  const curatedWarming: VocabFlashcard[] = [];
  const curatedNatural: VocabFlashcard[] = [];
  for (const card of curatedFlashcards) {
    const fam = cardFamiliarityMap[card.id];
    if (!fam || fam === 'new') {
      curatedNew.push(card);
    } else if (fam === 'warming_up') {
      curatedWarming.push(card);
    } else {
      curatedNatural.push(card);
    }
  }

  for (const card of curatedNew) {
    pushCuratedCard(card);
  }
  for (const card of curatedWarming) {
    pushCuratedCard(card);
  }
  for (const phrase of naturalPhrases) {
    pushSavedPhrase(phrase);
  }
  for (const card of curatedNatural) {
    pushCuratedCard(card);
  }

  return deck;
}

function sortIdsByFamiliarity<T extends { id: string }>(
  cards: T[],
  cardFamMap: Record<string, PhraseFamiliarity>,
): string[] {
  const fresh: string[] = [];
  const warming: string[] = [];
  const natural: string[] = [];
  for (const card of cards) {
    const fam = cardFamMap[card.id];
    if (!fam || fam === 'new') {
      fresh.push(card.id);
    } else if (fam === 'warming_up') {
      warming.push(card.id);
    } else {
      natural.push(card.id);
    }
  }
  return [...fresh, ...warming, ...natural];
}

function renderPromptSentenceWithBlank(
  sentence: string,
  accent: string,
  accentSoft: string,
  textColor: string,
) {
  const parts = sentence.split('___');
  if (parts.length <= 1) {
    return (
      <Text style={[styles.conjPromptSentence, { color: textColor }]}>{sentence}</Text>
    );
  }

  return (
    <Text style={[styles.conjPromptSentence, { color: textColor }]}>
      {parts.map((part, idx) => (
        <React.Fragment key={`${idx}-${part}`}>
          {part}
          {idx < parts.length - 1 ? (
            <Text
              style={[
                styles.conjBlankInline,
                {
                  color: accent,
                  backgroundColor: accentSoft,
                },
              ]}>
              {'  ___  '}
            </Text>
          ) : null}
        </React.Fragment>
      ))}
    </Text>
  );
}

function buildOfflineSpokenCheckDemo(
  language: LanguageCode,
  penpalName: string,
  target: ActiveSpokenTarget,
  ui: UiTranslations,
  fmt: typeof formatTemplate,
): EchoCoachResponse {
  if (target.kind === 'accent' && target.accentCard) {
    const card = target.accentCard;
    return {
      heardText: card.targetPhrase,
      heardSegments: target.targetSegments,
      warmFeedback: fmt(ui.flashcards.offlineAccentFeedback, { name: penpalName }),
      rhythmTip: fmt(ui.flashcards.contrastFocus, { pair: card.contrastPair }),
      soundSpotlights: [
        {
          targetWord: card.targetPhrase,
          soundLabel: card.focusLabel,
          whatWasHeard: fmt(ui.flashcards.offlineAccentHeard, { name: penpalName }),
          mouthFeelCue: card.mouthFeelCue,
        },
      ],
    };
  }

  const syntheticItem: EchoPracticeItem = {
    id: `offline_${target.cardKey}`,
    language,
    text: target.targetText,
    segments: target.targetSegments,
    meaning: target.targetMeaning,
    contextHint: target.contextHint,
    source: 'curated',
  };
  const demo = getOfflineEchoDemoCoach(syntheticItem);
  const answerHint = target.conjugationCard?.answerForm;
  return {
    ...demo,
    warmFeedback: answerHint
      ? fmt(ui.flashcards.offlineConjFeedback, {
          name: penpalName,
          sentence: target.targetText,
          answer: answerHint,
        })
      : demo.warmFeedback,
  };
}

export function FlashcardsStudio({ language: propLanguage }: FlashcardsStudioProps = {}) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    settings,
    activeLanguage,
    phrases,
    cardFamiliarityByLanguage,
    updateCardFamiliarity,
    updatePhraseFamiliarity,
    isPhraseSaved,
    toggleSavedPhrase,
  } = usePenpal();

  const language = propLanguage ?? activeLanguage;
  const pack = getLanguagePack(language);
  const penpal = pack.profile;
  const accent = getPenpalAccent(language, isDark);
  const accentSoft = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const hasApiKey = settings.geminiApiKey.trim().length > 0;
  const usesRuby = supportsRubyReadings(language);

  const accentCards: AccentDrillCard[] = useMemo(
    () => pack.accentCards ?? ACCENT_DRILL_CARDS[language] ?? [],
    [language, pack.accentCards],
  );
  const hasAccentDeck = accentCards.length > 0;

  const conjugationCards: ConjugationCard[] = useMemo(
    () => pack.conjugationCards ?? [],
    [pack.conjugationCards],
  );
  const hasConjugationDeck = conjugationCards.length > 0;

  const subDeckTabCount = 1 + (hasAccentDeck ? 1 : 0) + (hasConjugationDeck ? 1 : 0);
  const hasSubDeckBar = subDeckTabCount > 1;

  const cardFamMap = useMemo(
    () => cardFamiliarityByLanguage[language] ?? {},
    [cardFamiliarityByLanguage, language],
  );

  const [subDeck, setSubDeck] = useState<SubDeckMode>('vocab');
  const [direction, setDirection] = useState<FlipDirection>('target-first');

  const liveVocabDeck = useMemo(
    () => buildUnifiedVocabDeck(language, phrases, pack.flashcards, cardFamMap),
    [language, phrases, pack.flashcards, cardFamMap],
  );

  const liveVocabByKey = useMemo(() => {
    const map = new Map<string, UnifiedVocabCard>();
    for (const card of liveVocabDeck) {
      map.set(card.key, card);
    }
    return map;
  }, [liveVocabDeck]);

  const liveAccentById = useMemo(() => {
    const map = new Map<string, AccentDrillCard>();
    for (const card of accentCards) {
      map.set(card.id, card);
    }
    return map;
  }, [accentCards]);

  const liveConjById = useMemo(() => {
    const map = new Map<string, ConjugationCard>();
    for (const card of conjugationCards) {
      map.set(card.id, card);
    }
    return map;
  }, [conjugationCards]);

  // Local session queues so re-queueing & familiarity updates never jump the current card unexpectedly.
  const [vocabQueue, setVocabQueue] = useState<string[]>(() =>
    liveVocabDeck.map((c) => c.key),
  );
  const [vocabIndex, setVocabIndex] = useState(0);

  const [accentQueue, setAccentQueue] = useState<string[]>(() =>
    sortIdsByFamiliarity(accentCards, cardFamMap),
  );
  const [accentIndex, setAccentIndex] = useState(0);

  const [conjQueue, setConjQueue] = useState<string[]>(() =>
    sortIdsByFamiliarity(conjugationCards, cardFamMap),
  );
  const [conjIndex, setConjIndex] = useState(0);

  const [isFlipped, setIsFlipped] = useState(false);
  const [roundComplete, setRoundComplete] = useState(false);
  const [slideDirection, setSlideDirection] = useState<-1 | 0 | 1>(0);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [sessionToast, setSessionToast] = useState<string | null>(null);

  // Inline Speak & Check audio recorder + A→B coaching state (used by Conjugation & Accent & Flow).
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 120);
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [userRecordingUri, setUserRecordingUri] = useState<string | null>(null);
  const [userDurationMs, setUserDurationMs] = useState(0);
  const [isEvaluatingSpeech, setIsEvaluatingSpeech] = useState(false);
  const [speechCoach, setSpeechCoach] = useState<EchoCoachResponse | null>(null);
  const [isOfflineCoachPreview, setIsOfflineCoachPreview] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const isRecording = isRecordingLocal || recorderState.isRecording;
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;

  const lastLanguageRef = useRef<LanguageCode>(language);
  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const compareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const compareSeqRef = useRef(0);
  const evalSeqRef = useRef(0);
  const recordSessionSeqRef = useRef(0);
  const pressStartRef = useRef<number | null>(null);
  const lastPointerPressInRef = useRef<number>(0);
  const recordingStartRef = useRef(0);
  const recorderDurationRef = useRef(0);
  recorderDurationRef.current = recorderState.durationMillis ?? 0;

  const flipAnim = useRef(new Animated.Value(1)).current;
  const flipRotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isFlippingRef = useRef(false);

  const clearCompareTimer = () => {
    if (compareTimerRef.current) {
      clearTimeout(compareTimerRef.current);
      compareTimerRef.current = null;
    }
  };

  const resetAudioModeAfterRecording = async () => {
    if (Platform.OS !== 'web') {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    }
  };

  const cancelActiveAudioAndRecording = async () => {
    compareSeqRef.current += 1;
    evalSeqRef.current += 1;
    recordSessionSeqRef.current += 1;
    clearCompareTimer();
    await stopAllAudioPlayback();
    if (isMountedRef.current) {
      setPlayingKey(null);
    }
    if (isRecordingRef.current) {
      pressStartRef.current = null;
      if (isMountedRef.current) {
        setIsRecordingLocal(false);
      }
      try {
        await recorder.stop();
      } catch {
        // Ignore stop errors during cleanup/transition.
      } finally {
        await resetAudioModeAfterRecording();
      }
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      compareSeqRef.current += 1;
      evalSeqRef.current += 1;
      clearCompareTimer();
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      void stopAllAudioPlayback();
      if (isRecordingRef.current) {
        void recorder
          .stop()
          .catch(() => {})
          .finally(() => {
            if (Platform.OS !== 'web') {
              void setAudioModeAsync({
                allowsRecording: false,
                playsInSilentMode: true,
              }).catch(() => {});
            }
          });
      }
    };
  }, [recorder]);

  // Recording elapsed timer & gentle pulse animation.
  useEffect(() => {
    if (!isRecording) {
      recordingStartRef.current = 0;
      setElapsedMs(0);
      pulseAnim.setValue(1);
      return;
    }

    if (!recordingStartRef.current) {
      recordingStartRef.current = Date.now();
    }

    const updateElapsed = () => {
      const wallElapsed = Math.max(0, Date.now() - recordingStartRef.current);
      setElapsedMs(Math.max(recorderDurationRef.current, wallElapsed));
    };
    updateElapsed();
    const interval = setInterval(updateElapsed, 150);

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.12,
          duration: 620,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 620,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseLoop.start();

    return () => {
      clearInterval(interval);
      pulseLoop.stop();
    };
  }, [isRecording, pulseAnim]);

  // Reset sub-deck and queues cleanly when switching languages.
  useEffect(() => {
    const vocabKeys = liveVocabDeck.map((c) => c.key);
    const accentIds = sortIdsByFamiliarity(accentCards, cardFamMap);
    const conjIds = sortIdsByFamiliarity(conjugationCards, cardFamMap);

    if (lastLanguageRef.current !== language) {
      lastLanguageRef.current = language;
      setSubDeck((prev) => {
        if (prev === 'accent' && !hasAccentDeck) return 'vocab';
        if (prev === 'conjugation' && !hasConjugationDeck) return 'vocab';
        return prev;
      });
      setVocabQueue(vocabKeys);
      setVocabIndex(0);
      setAccentQueue(accentIds);
      setAccentIndex(0);
      setConjQueue(conjIds);
      setConjIndex(0);
      setIsFlipped(false);
      setSlideDirection(0);
      setRoundComplete(false);
      setSessionToast(null);
      void cancelActiveAudioAndRecording();
      return;
    }

    // Reconcile newly added/removed items without disturbing current card position.
    setVocabQueue((prev) => {
      const liveSet = new Set(vocabKeys);
      const kept = prev.filter((k) => liveSet.has(k));
      const keptSet = new Set(kept);
      const added = vocabKeys.filter((k) => !keptSet.has(k));
      if (added.length === 0 && kept.length === prev.length) {
        return prev;
      }
      return [...kept, ...added];
    });

    setAccentQueue((prev) => {
      const liveSet = new Set(accentIds);
      const kept = prev.filter((id) => liveSet.has(id));
      const keptSet = new Set(kept);
      const added = accentIds.filter((id) => !keptSet.has(id));
      if (added.length === 0 && kept.length === prev.length) {
        return prev;
      }
      return [...kept, ...added];
    });

    setConjQueue((prev) => {
      const liveSet = new Set(conjIds);
      const kept = prev.filter((id) => liveSet.has(id));
      const keptSet = new Set(kept);
      const added = conjIds.filter((id) => !keptSet.has(id));
      if (added.length === 0 && kept.length === prev.length) {
        return prev;
      }
      return [...kept, ...added];
    });
  }, [
    accentCards,
    cardFamMap,
    conjugationCards,
    hasAccentDeck,
    hasConjugationDeck,
    language,
    liveVocabDeck,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const orderedVocabDeck = useMemo(() => {
    const out: UnifiedVocabCard[] = [];
    for (const key of vocabQueue) {
      const card = liveVocabByKey.get(key);
      if (card) out.push(card);
    }
    return out.length > 0 ? out : liveVocabDeck;
  }, [liveVocabByKey, liveVocabDeck, vocabQueue]);

  const orderedAccentDeck = useMemo(() => {
    const out: AccentDrillCard[] = [];
    for (const id of accentQueue) {
      const card = liveAccentById.get(id);
      if (card) out.push(card);
    }
    return out.length > 0 ? out : accentCards;
  }, [accentCards, accentQueue, liveAccentById]);

  const orderedConjDeck = useMemo(() => {
    const out: ConjugationCard[] = [];
    for (const id of conjQueue) {
      const card = liveConjById.get(id);
      if (card) out.push(card);
    }
    return out.length > 0 ? out : conjugationCards;
  }, [conjQueue, conjugationCards, liveConjById]);

  const activeSubDeck: SubDeckMode =
    subDeck === 'accent' && hasAccentDeck
      ? 'accent'
      : subDeck === 'conjugation' && hasConjugationDeck
        ? 'conjugation'
        : 'vocab';

  const safeVocabIndex =
    orderedVocabDeck.length > 0 ? Math.min(vocabIndex, orderedVocabDeck.length - 1) : 0;
  const safeAccentIndex =
    orderedAccentDeck.length > 0 ? Math.min(accentIndex, orderedAccentDeck.length - 1) : 0;
  const safeConjIndex =
    orderedConjDeck.length > 0 ? Math.min(conjIndex, orderedConjDeck.length - 1) : 0;

  const currentVocabCard = orderedVocabDeck[safeVocabIndex];
  const currentAccentCard = orderedAccentDeck[safeAccentIndex];
  const currentConjCard = orderedConjDeck[safeConjIndex];

  const activeSpokenTarget: ActiveSpokenTarget | null = useMemo(() => {
    if (activeSubDeck === 'conjugation' && currentConjCard) {
      return {
        cardKey: `conj:${language}:${currentConjCard.id}`,
        kind: 'conjugation',
        targetText: currentConjCard.fullSentence,
        targetSegments:
          currentConjCard.fullSegments.length > 0
            ? currentConjCard.fullSegments
            : [{ text: currentConjCard.fullSentence }],
        targetMeaning: currentConjCard.meaning,
        contextHint: `${currentConjCard.infinitive} · ${currentConjCard.tenseLabel} (${currentConjCard.pronoun} → ${currentConjCard.answerForm})`,
        conjugationCard: currentConjCard,
      };
    }
    if (activeSubDeck === 'accent' && currentAccentCard) {
      return {
        cardKey: `accent:${language}:${currentAccentCard.id}`,
        kind: 'accent',
        targetText: currentAccentCard.targetPhrase,
        targetSegments:
          currentAccentCard.segments.length > 0
            ? currentAccentCard.segments
            : [{ text: currentAccentCard.targetPhrase }],
        targetMeaning: currentAccentCard.meaning,
        contextHint: `${currentAccentCard.focusLabel} · ${currentAccentCard.contrastPair}`,
        accentCard: currentAccentCard,
      };
    }
    return null;
  }, [activeSubDeck, currentAccentCard, currentConjCard, language]);

  const activeSpokenCardKey = activeSpokenTarget?.cardKey ?? '';

  // Reset inline voice check state cleanly whenever switching cards, sub-decks, or language.
  useEffect(() => {
    evalSeqRef.current += 1;
    compareSeqRef.current += 1;
    clearCompareTimer();
    setUserRecordingUri(null);
    setUserDurationMs(0);
    setIsEvaluatingSpeech(false);
    setSpeechCoach(null);
    setIsOfflineCoachPreview(false);
    setSpeechError(null);
  }, [activeSpokenCardKey]);

  const getVocabFamiliarity = (card: UnifiedVocabCard): PhraseFamiliarity | undefined => {
    if (card.phraseId) {
      const matchedPhrase = phrases.find((p) => p.id === card.phraseId);
      if (matchedPhrase?.familiarity) {
        return matchedPhrase.familiarity;
      }
    }
    if (card.curatedId && cardFamMap[card.curatedId]) {
      return cardFamMap[card.curatedId];
    }
    return cardFamMap[card.cardId];
  };

  const getCardFamiliarity = (cardId: string): PhraseFamiliarity | undefined =>
    cardFamMap[cardId];

  const { vocabWarmedUpCount, vocabNaturalCount } = useMemo(() => {
    let warmed = 0;
    let natural = 0;
    for (const card of orderedVocabDeck) {
      const fam = card.phraseId
        ? phrases.find((p) => p.id === card.phraseId)?.familiarity ??
          (card.curatedId ? cardFamMap[card.curatedId] : undefined)
        : cardFamMap[card.cardId];
      if (fam === 'warming_up') warmed += 1;
      else if (fam === 'natural') natural += 1;
    }
    return { vocabWarmedUpCount: warmed, vocabNaturalCount: natural };
  }, [cardFamMap, orderedVocabDeck, phrases]);

  const accentWarmedUpCount = useMemo(
    () => orderedAccentDeck.filter((card) => cardFamMap[card.id] === 'warming_up').length,
    [cardFamMap, orderedAccentDeck],
  );

  const accentNaturalCount = useMemo(
    () => orderedAccentDeck.filter((card) => cardFamMap[card.id] === 'natural').length,
    [cardFamMap, orderedAccentDeck],
  );

  const conjWarmedUpCount = useMemo(
    () => orderedConjDeck.filter((card) => cardFamMap[card.id] === 'warming_up').length,
    [cardFamMap, orderedConjDeck],
  );

  const conjNaturalCount = useMemo(
    () => orderedConjDeck.filter((card) => cardFamMap[card.id] === 'natural').length,
    [cardFamMap, orderedConjDeck],
  );

  const isPlayingNative = Boolean(playingKey && playingKey !== 'user-clip');
  const liveExpression: PenpalExpression =
    isRecording || isEvaluatingSpeech
      ? 'listening'
      : isPlayingNative
        ? 'talking'
        : speechCoach
          ? 'surprised'
          : 'happy';

  const showToast = (message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setSessionToast(message);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setSessionToast(null);
      }
    }, 2200);
  };

  const resetFlipInstant = () => {
    flipRotateAnim.setValue(0);
    flipAnim.setValue(1);
  };

  const flipCardAnimatedStyle = {
    transform: [
      { perspective: 1100 },
      {
        rotateY: flipRotateAnim.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: ['-82deg', '0deg', '82deg'],
        }),
      },
      { scale: flipAnim },
    ],
  };

  const handleToggleFlip = (event?: GestureResponderEvent) => {
    if (event && isNestedButtonPressOnWeb(event)) {
      return;
    }
    if (isFlippingRef.current) return;
    isFlippingRef.current = true;
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => {});
    }

    Animated.parallel([
      Animated.timing(flipRotateAnim, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(flipAnim, {
        toValue: 0.96,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!isMountedRef.current) return;
      setIsFlipped((prev) => !prev);
      flipRotateAnim.setValue(-1);
      Animated.parallel([
        Animated.spring(flipRotateAnim, {
          toValue: 0,
          friction: 9,
          tension: 110,
          useNativeDriver: true,
        }),
        Animated.spring(flipAnim, {
          toValue: 1,
          friction: 8,
          tension: 120,
          useNativeDriver: true,
        }),
      ]).start(() => {
        isFlippingRef.current = false;
      });
    });
  };

  const stopPlayback = async () => {
    compareSeqRef.current += 1;
    clearCompareTimer();
    await stopAllAudioPlayback();
    if (isMountedRef.current) {
      setPlayingKey(null);
    }
  };

  const handleSpeak = async (text: string, key: string, rate = 0.94) => {
    if (playingKey === key) {
      await stopPlayback();
      return;
    }

    compareSeqRef.current += 1;
    clearCompareTimer();
    const seq = compareSeqRef.current;
    setPlayingKey(key);
    await speakWithDeviceVoice(text, language, {
      rate,
      onFinish: () => {
        if (isMountedRef.current && compareSeqRef.current === seq) {
          setPlayingKey((prev) => (prev === key ? null : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current && compareSeqRef.current === seq) {
        setPlayingKey((prev) => (prev === key ? null : prev));
      }
    });
  };

  const handlePlayUserRecording = async () => {
    if (!userRecordingUri || isRecording) return;
    if (playingKey === 'user-clip') {
      await stopPlayback();
      return;
    }

    compareSeqRef.current += 1;
    clearCompareTimer();
    const seq = compareSeqRef.current;
    setPlayingKey('user-clip');
    await playAudioUri(userRecordingUri, {
      rate: 1.0,
      onFinish: () => {
        if (isMountedRef.current && compareSeqRef.current === seq) {
          setPlayingKey((prev) => (prev === 'user-clip' ? null : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current && compareSeqRef.current === seq) {
        setPlayingKey((prev) => (prev === 'user-clip' ? null : prev));
      }
    });
  };

  const handleCompareAB = async () => {
    if (!userRecordingUri || !activeSpokenTarget || isRecording) return;
    if (playingKey === 'compare-ab') {
      await stopPlayback();
      return;
    }

    compareSeqRef.current += 1;
    clearCompareTimer();
    const seq = compareSeqRef.current;
    const targetPhrase = activeSpokenTarget.targetText;
    setPlayingKey('compare-ab');

    try {
      await playAudioUri(userRecordingUri, {
        rate: 1.0,
        onFinish: () => {
          if (!isMountedRef.current || compareSeqRef.current !== seq) return;
          compareTimerRef.current = setTimeout(() => {
            compareTimerRef.current = null;
            if (!isMountedRef.current || compareSeqRef.current !== seq) return;
            void speakWithDeviceVoice(targetPhrase, language, {
              rate: 0.92,
              onFinish: () => {
                if (isMountedRef.current && compareSeqRef.current === seq) {
                  setPlayingKey((prev) => (prev === 'compare-ab' ? null : prev));
                }
              },
            }).catch(() => {
              if (isMountedRef.current && compareSeqRef.current === seq) {
                setPlayingKey((prev) => (prev === 'compare-ab' ? null : prev));
              }
            });
          }, 240);
        },
      });
    } catch {
      if (isMountedRef.current && compareSeqRef.current === seq) {
        setPlayingKey((prev) => (prev === 'compare-ab' ? null : prev));
      }
    }
  };

  const startVoiceCheckRecording = async () => {
    if (isEvaluatingSpeech || isRecordingRef.current || !activeSpokenTarget) return;
    const recordSeq = ++recordSessionSeqRef.current;
    setSpeechError(null);

    try {
      await stopPlayback();

      const permission = await requestRecordingPermissionsAsync();
      if (!isMountedRef.current || recordSessionSeqRef.current !== recordSeq) {
        await resetAudioModeAfterRecording();
        return;
      }
      if (!permission.granted) {
        setSpeechError(ui.flashcards.micPermissionError);
        return;
      }

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }

      await recorder.prepareToRecordAsync();
      if (!isMountedRef.current || recordSessionSeqRef.current !== recordSeq) {
        await resetAudioModeAfterRecording();
        return;
      }
      recordingStartRef.current = Date.now();
      recorder.record();
      setIsRecordingLocal(true);
    } catch (err) {
      pressStartRef.current = null;
      setIsRecordingLocal(false);
      await resetAudioModeAfterRecording();
      if (isMountedRef.current) {
        setSpeechError(
          err instanceof Error ? err.message : ui.dock.startRecordingError,
        );
      }
    }
  };

  const stopVoiceCheckRecording = async (discard = false) => {
    if (!isRecordingRef.current) return;

    const measuredDuration = Math.max(
      recorderState.durationMillis || 0,
      Date.now() - recordingStartRef.current,
    );
    const snapshotTarget = activeSpokenTarget;

    pressStartRef.current = null;
    setIsRecordingLocal(false);

    try {
      try {
        await recorder.stop();
      } finally {
        await resetAudioModeAfterRecording();
      }

      if (Platform.OS !== 'web') {
        await Haptics.notificationAsync(
          discard
            ? Haptics.NotificationFeedbackType.Warning
            : Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
      }

      if (discard || !snapshotTarget || !isMountedRef.current) return;

      const uri = recorder.uri;
      if (!uri) {
        setSpeechError(ui.echo.emptyRecordingError);
        return;
      }

      if (measuredDuration < 350) {
        setSpeechError(ui.flashcards.shortRecordingError);
        return;
      }

      setUserRecordingUri(uri);
      setUserDurationMs(measuredDuration);
      setSpeechError(null);

      if (!hasApiKey) {
        setSpeechCoach(
          buildOfflineSpokenCheckDemo(language, penpal.name, snapshotTarget, ui, fmt),
        );
        setIsOfflineCoachPreview(true);
        return;
      }

      const seq = ++evalSeqRef.current;
      setIsEvaluatingSpeech(true);
      setIsOfflineCoachPreview(false);

      try {
        const encoded = await readAudioUriAsBase64(uri);
        const result = await evaluateSpokenPracticeWithGemini({
          apiKey: settings.geminiApiKey,
          model: settings.chatModel,
          language,
          targetText: snapshotTarget.targetText,
          targetMeaning: snapshotTarget.targetMeaning,
          mode: 'echo',
          audioBase64: encoded.base64,
          audioMimeType: encoded.mimeType,
          nativeLanguage: settings.nativeLanguage,
        });

        if (!isMountedRef.current || evalSeqRef.current !== seq) return;
        setSpeechCoach(result);
        setIsOfflineCoachPreview(false);
      } catch (err) {
        if (!isMountedRef.current || evalSeqRef.current !== seq) return;
        setSpeechError(
          err instanceof Error ? err.message : ui.flashcards.geminiVoiceCheckError,
        );
      } finally {
        if (isMountedRef.current && evalSeqRef.current === seq) {
          setIsEvaluatingSpeech(false);
        }
      }
    } catch (err) {
      await resetAudioModeAfterRecording();
      if (isMountedRef.current) {
        setSpeechError(
          err instanceof Error ? err.message : ui.dock.finishRecordingError,
        );
      }
    }
  };

  const handleSpeakCheckPressIn = (e: GestureResponderEvent) => {
    stopWebPropagation(e);
    lastPointerPressInRef.current = Date.now();
    if (isEvaluatingSpeech) return;
    if (isRecordingRef.current) {
      pressStartRef.current = null;
      void stopVoiceCheckRecording(false);
      return;
    }
    pressStartRef.current = Date.now();
    void startVoiceCheckRecording();
  };

  const handleSpeakCheckPressOut = (e: GestureResponderEvent) => {
    stopWebPropagation(e);
    if (!pressStartRef.current) return;
    const heldMs = Date.now() - pressStartRef.current;
    pressStartRef.current = null;
    // Push-to-talk: holding >= 400ms finishes on release; short tap stays recording until tapped again.
    if (heldMs >= 400 && isRecordingRef.current) {
      void stopVoiceCheckRecording(false);
    }
  };

  const handleSpeakCheckFallbackPress = (e: GestureResponderEvent) => {
    stopWebPropagation(e);
    // Ignore when already handled by pointer onPressIn/onPressOut; supports keyboard/a11y activation.
    if (Date.now() - lastPointerPressInRef.current < 1000) return;
    if (isEvaluatingSpeech) return;
    if (isRecordingRef.current) {
      void stopVoiceCheckRecording(false);
    } else {
      void startVoiceCheckRecording();
    }
  };

  const handlePreviewOfflineVoiceCheck = (e: GestureResponderEvent) => {
    stopWebPropagation(e);
    if (!activeSpokenTarget) return;
    setSpeechError(null);
    setSpeechCoach(
      buildOfflineSpokenCheckDemo(language, penpal.name, activeSpokenTarget, ui, fmt),
    );
    setIsOfflineCoachPreview(true);
  };

  const handleSwitchSubDeck = (next: SubDeckMode) => {
    if (next === activeSubDeck) return;
    void cancelActiveAudioAndRecording();
    setIsFlipped(false);
    setSlideDirection(0);
    setRoundComplete(false);
    setSessionToast(null);
    resetFlipInstant();
    setSubDeck(next);
  };

  const handleToggleDirection = () => {
    void stopPlayback();
    setIsFlipped(false);
    setDirection((prev) => (prev === 'target-first' ? 'meaning-first' : 'target-first'));
  };

  const handleStep = (delta: number) => {
    void cancelActiveAudioAndRecording();
    setIsFlipped(false);
    resetFlipInstant();
    if (activeSubDeck === 'vocab') {
      if (delta > 0 && safeVocabIndex >= orderedVocabDeck.length - 1) {
        setRoundComplete(true);
        return;
      }
      if (orderedVocabDeck.length <= 1) return;
      setSlideDirection(delta > 0 ? 1 : -1);
      setVocabIndex((prev) => (prev + delta + orderedVocabDeck.length) % orderedVocabDeck.length);
    } else if (activeSubDeck === 'accent') {
      if (delta > 0 && safeAccentIndex >= orderedAccentDeck.length - 1) {
        setRoundComplete(true);
        return;
      }
      if (orderedAccentDeck.length <= 1) return;
      setSlideDirection(delta > 0 ? 1 : -1);
      setAccentIndex(
        (prev) => (prev + delta + orderedAccentDeck.length) % orderedAccentDeck.length,
      );
    } else {
      if (delta > 0 && safeConjIndex >= orderedConjDeck.length - 1) {
        setRoundComplete(true);
        return;
      }
      if (orderedConjDeck.length <= 1) return;
      setSlideDirection(delta > 0 ? 1 : -1);
      setConjIndex((prev) => (prev + delta + orderedConjDeck.length) % orderedConjDeck.length);
    }
  };

  const handleShuffle = () => {
    void cancelActiveAudioAndRecording();
    setIsFlipped(false);
    setSlideDirection(0);
    setRoundComplete(false);
    resetFlipInstant();
    if (activeSubDeck === 'vocab') {
      setVocabQueue(shuffleStrings(orderedVocabDeck.map((c) => c.key)));
      setVocabIndex(0);
    } else if (activeSubDeck === 'accent') {
      setAccentQueue(shuffleStrings(orderedAccentDeck.map((c) => c.id)));
      setAccentIndex(0);
    } else {
      setConjQueue(shuffleStrings(orderedConjDeck.map((c) => c.id)));
      setConjIndex(0);
    }
    showToast(ui.flashcards.toastShuffled);
  };

  const requeueTwoAhead = (
    keys: string[],
    idx: number,
  ): { nextQueue: string[]; nextIndex: number } => {
    if (keys.length <= 1) {
      return { nextQueue: keys, nextIndex: 0 };
    }
    const currentKey = keys[idx];
    const withoutCurrent = keys.filter((_, i) => i !== idx);
    if (idx >= withoutCurrent.length) {
      const insertAt = Math.min(2, withoutCurrent.length);
      const nextQueue = [...withoutCurrent];
      nextQueue.splice(insertAt, 0, currentKey);
      return { nextQueue, nextIndex: 0 };
    }
    const insertAt = Math.min(idx + 2, withoutCurrent.length);
    const nextQueue = [...withoutCurrent];
    nextQueue.splice(insertAt, 0, currentKey);
    return { nextQueue, nextIndex: idx };
  };

  const handleConfidenceAction = (action: 'again' | 'getting' | 'got') => {
    void cancelActiveAudioAndRecording();
    resetFlipInstant();

    if (activeSubDeck === 'vocab' && currentVocabCard) {
      const existingFam = getVocabFamiliarity(currentVocabCard);

      const persistVocabFamiliarity = (requested: PhraseFamiliarity) => {
        const nextFam = getNonRegressingFamiliarity(existingFam, requested);
        if (!nextFam) return;
        if (currentVocabCard.phraseId) {
          updatePhraseFamiliarity(currentVocabCard.phraseId, nextFam);
        }
        if (currentVocabCard.curatedId) {
          updateCardFamiliarity(language, currentVocabCard.curatedId, nextFam);
        } else if (!currentVocabCard.phraseId) {
          updateCardFamiliarity(language, currentVocabCard.cardId, nextFam);
        }
      };

      if (action === 'again') {
        persistVocabFamiliarity('new');
        const currentKeys = orderedVocabDeck.map((c) => c.key);
        const { nextQueue, nextIndex } = requeueTwoAhead(currentKeys, safeVocabIndex);
        setSlideDirection(1);
        setVocabQueue(nextQueue);
        setVocabIndex(nextIndex);
        setIsFlipped(false);
        showToast(
          currentKeys.length > 1
            ? ui.flashcards.toastRequeued
            : ui.flashcards.toastKeepLooping,
        );
        return;
      }

      persistVocabFamiliarity(action === 'got' ? 'natural' : 'warming_up');
      setIsFlipped(false);
      if (safeVocabIndex >= orderedVocabDeck.length - 1) {
        setRoundComplete(true);
        return;
      }
      setSlideDirection(1);
      setVocabIndex((prev) => prev + 1);
      showToast(
        action === 'got' ? ui.flashcards.toastMarkedNatural : ui.flashcards.toastMarkedWarming,
      );
      return;
    }

    if (activeSubDeck === 'conjugation' && currentConjCard) {
      const existingFam = getCardFamiliarity(currentConjCard.id);

      if (action === 'again') {
        const nextFam = getNonRegressingFamiliarity(existingFam, 'new');
        if (nextFam) {
          updateCardFamiliarity(language, currentConjCard.id, nextFam);
        }
        const currentIds = orderedConjDeck.map((c) => c.id);
        const { nextQueue, nextIndex } = requeueTwoAhead(currentIds, safeConjIndex);
        setSlideDirection(1);
        setConjQueue(nextQueue);
        setConjIndex(nextIndex);
        setIsFlipped(false);
        showToast(
          currentIds.length > 1
            ? ui.flashcards.toastRequeued
            : ui.flashcards.toastKeepLooping,
        );
        return;
      }

      const requested: PhraseFamiliarity = action === 'got' ? 'natural' : 'warming_up';
      const nextFam = getNonRegressingFamiliarity(existingFam, requested);
      if (nextFam) {
        updateCardFamiliarity(language, currentConjCard.id, nextFam);
      }
      setIsFlipped(false);
      if (safeConjIndex >= orderedConjDeck.length - 1) {
        setRoundComplete(true);
        return;
      }
      setSlideDirection(1);
      setConjIndex((prev) => prev + 1);
      showToast(
        action === 'got' ? ui.flashcards.toastFeelsNatural : ui.flashcards.toastGettingRhythm,
      );
    }
  };

  const handleAccentFamiliarity = (requested: PhraseFamiliarity) => {
    if (!currentAccentCard) return;

    const existing = getCardFamiliarity(currentAccentCard.id);
    const nextFam = getNonRegressingFamiliarity(existing, requested);
    if (nextFam) {
      updateCardFamiliarity(language, currentAccentCard.id, nextFam);
      showToast(
        nextFam === 'natural'
          ? ui.flashcards.toastMarkedNatural
          : nextFam === 'warming_up'
            ? ui.flashcards.toastMarkedWarming
            : ui.flashcards.toastMarkedNew,
      );
      return;
    }

    if (existing && FAMILIARITY_RANK[requested] < FAMILIARITY_RANK[existing]) {
      showToast(
        existing === 'natural'
          ? ui.flashcards.toastKeptNatural
          : ui.flashcards.toastKeptWarming,
      );
    }
  };

  const renderFamiliarityBadge = (familiarity?: PhraseFamiliarity) => {
    const label =
      familiarity === 'natural'
        ? ui.journal.feelsNatural
        : familiarity === 'warming_up'
          ? ui.journal.familiarityWarming
          : ui.journal.familiarityNew;
    const bg =
      familiarity === 'natural'
        ? colors.sageSoft
        : familiarity === 'warming_up'
          ? colors.amberSoft
          : colors.backgroundElement;
    const fg =
      familiarity === 'natural'
        ? colors.sage
        : familiarity === 'warming_up'
          ? colors.amber
          : colors.textSecondary;

    return (
      <View style={[styles.famBadge, { backgroundColor: bg }]}>
        <Text style={[styles.famBadgeText, { color: fg }]}>{label}</Text>
      </View>
    );
  };

  const renderInlineSpeakCheckPanel = (target: ActiveSpokenTarget) => {
    const hasAudioComparison = Boolean(userRecordingUri) || Boolean(speechCoach);
    const nativePlayKey = `spoken-native-${target.kind}`;
    const slowPlayKey = `spoken-slow-${target.kind}`;

    return (
      <View style={[styles.inlineSpeakSection, { borderTopColor: colors.border }]}>
        <View style={styles.speakActionRow}>
          {isRecording ? (
            <TactilePressable
              pressedScale={0.94}
              onPress={(e) => {
                stopWebPropagation(e);
                void stopVoiceCheckRecording(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={ui.dock.a11yCancelRecording}
              style={[styles.cancelRecBtn, { backgroundColor: colors.dangerSoft }]}>
              <Ionicons name="close" size={18} color={colors.danger} />
            </TactilePressable>
          ) : null}

          <Animated.View style={[styles.speakBtnWrap, { transform: [{ scale: pulseAnim }] }]}>
            <TactilePressable
              depth="chunky"
              haptic="light"
              onPress={handleSpeakCheckFallbackPress}
              onPressIn={handleSpeakCheckPressIn}
              onPressOut={handleSpeakCheckPressOut}
              disabled={isEvaluatingSpeech}
              accessibilityRole="button"
              accessibilityLabel={isRecording ? ui.common.stop : ui.practice.speakAndCheck}
              style={[
                styles.speakCheckBtn,
                {
                  backgroundColor: isRecording
                    ? colors.danger
                    : isEvaluatingSpeech
                      ? colors.backgroundSelected
                      : accent,
                },
              ]}>
              {isEvaluatingSpeech ? (
                <ActivityIndicator size="small" color={accent} />
              ) : (
                <Ionicons
                  name={isRecording ? 'stop' : 'mic'}
                  size={17}
                  color={isRecording ? '#FFFFFF' : onAccentText}
                />
              )}
              <Text
                style={[
                  styles.speakCheckBtnText,
                  {
                    color: isRecording
                      ? '#FFFFFF'
                      : isEvaluatingSpeech
                        ? colors.textSecondary
                        : onAccentText,
                  },
                ]}
                numberOfLines={1}>
                {isRecording
                  ? `${ui.common.stop} · ${formatTimer(elapsedMs)}`
                  : isEvaluatingSpeech
                    ? fmt(ui.flashcards.penpalListening, { name: penpal.name })
                    : userRecordingUri
                      ? ui.flashcards.speakAndCheckAgain
                      : ui.practice.speakAndCheck}
              </Text>
            </TactilePressable>
          </Animated.View>

          {!hasApiKey && !isRecording && !speechCoach ? (
            <TactilePressable
              onPress={handlePreviewOfflineVoiceCheck}
              accessibilityRole="button"
              accessibilityLabel={ui.echo.previewCoaching}
              style={[
                styles.demoCheckBtn,
                {
                  backgroundColor: colors.backgroundElement,
                },
              ]}>
              <Ionicons name="sparkles-outline" size={13} color={accent} />
              <Text style={[styles.demoCheckBtnText, { color: colors.textSecondary }]}>
                {ui.flashcards.demo}
              </Text>
            </TactilePressable>
          ) : null}
        </View>

        <Text style={[styles.speakMicroHint, { color: colors.textMuted }]}>
          {isRecording
            ? ui.flashcards.speakHintRecording
            : ui.flashcards.speakHintIdle}
        </Text>

        {speechError ? (
          <View
            style={[
              styles.speechErrorBox,
              {
                backgroundColor: colors.dangerSoft,
              },
            ]}>
            <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
            <Text style={[styles.speechErrorText, { color: colors.danger }]}>
              {speechError}
            </Text>
          </View>
        ) : null}

        {hasAudioComparison ? (
          <Reanimated.View
            entering={EXPAND_ENTERING}
            style={[
              styles.voiceCheckCard,
              {
                backgroundColor: colors.background,
              },
            ]}>
            {/* Compact A -> B Audio Comparison Controls */}
            <View style={styles.abControlsRow}>
              {userRecordingUri ? (
                <TactilePressable
                  onPress={(e) => {
                    stopWebPropagation(e);
                    void handlePlayUserRecording();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    playingKey === 'user-clip' ? ui.common.stop : ui.feedback.replayYours
                  }
                  style={[
                    styles.abPill,
                    {
                      backgroundColor:
                        playingKey === 'user-clip' ? accent : colors.backgroundElement,
                      borderColor:
                        playingKey === 'user-clip' ? accent : colors.borderStrong,
                    },
                  ]}>
                  <Ionicons
                    name={playingKey === 'user-clip' ? 'stop' : 'play'}
                    size={13}
                    color={playingKey === 'user-clip' ? onAccentText : colors.text}
                  />
                  <Text
                    style={[
                      styles.abPillText,
                      { color: playingKey === 'user-clip' ? onAccentText : colors.text },
                    ]}>
                    {playingKey === 'user-clip'
                      ? ui.common.stop
                      : `${ui.feedback.yours}${userDurationMs ? ` (${formatTimer(userDurationMs)})` : ''}`}
                  </Text>
                </TactilePressable>
              ) : null}

              <TactilePressable
                onPress={(e) => {
                  stopWebPropagation(e);
                  void handleSpeak(target.targetText, nativePlayKey, 0.94);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  playingKey === nativePlayKey
                    ? ui.common.stop
                    : fmt(ui.echo.hearWord, { word: target.targetText })
                }
                style={[
                  styles.abPill,
                  {
                    backgroundColor: playingKey === nativePlayKey ? accent : accentSoft,
                    borderColor: `${accent}45`,
                  },
                ]}>
                <Ionicons
                  name={playingKey === nativePlayKey ? 'stop' : 'volume-high'}
                  size={13}
                  color={playingKey === nativePlayKey ? onAccentText : accent}
                />
                <Text
                  style={[
                    styles.abPillText,
                    { color: playingKey === nativePlayKey ? onAccentText : accent },
                  ]}>
                  {playingKey === nativePlayKey ? ui.common.stop : ui.common.listen}
                </Text>
              </TactilePressable>

              <TactilePressable
                onPress={(e) => {
                  stopWebPropagation(e);
                  void handleSpeak(target.targetText, slowPlayKey, 0.75);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  playingKey === slowPlayKey
                    ? ui.common.stop
                    : ui.practice.listenSlow075
                }
                style={[
                  styles.abPill,
                  {
                    backgroundColor:
                      playingKey === slowPlayKey ? accent : colors.backgroundElement,
                    borderColor: playingKey === slowPlayKey ? accent : colors.border,
                  },
                ]}>
                <Ionicons
                  name={playingKey === slowPlayKey ? 'stop' : 'ear-outline'}
                  size={13}
                  color={playingKey === slowPlayKey ? onAccentText : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.abPillText,
                    {
                      color:
                        playingKey === slowPlayKey ? onAccentText : colors.textSecondary,
                    },
                  ]}>
                  {playingKey === slowPlayKey ? ui.common.stop : '0.75×'}
                </Text>
              </TactilePressable>

              {userRecordingUri ? (
                <TactilePressable
                  onPress={(e) => {
                    stopWebPropagation(e);
                    void handleCompareAB();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    playingKey === 'compare-ab' ? ui.common.stop : ui.feedback.compareAB
                  }
                  style={[
                    styles.abPill,
                    {
                      backgroundColor:
                        playingKey === 'compare-ab' ? accent : colors.sageSoft,
                      borderColor:
                        playingKey === 'compare-ab' ? accent : `${colors.sage}50`,
                    },
                  ]}>
                  <Ionicons
                    name={playingKey === 'compare-ab' ? 'stop' : 'swap-horizontal'}
                    size={13}
                    color={playingKey === 'compare-ab' ? onAccentText : colors.sage}
                  />
                  <Text
                    style={[
                      styles.abPillText,
                      {
                        color: playingKey === 'compare-ab' ? onAccentText : colors.sage,
                      },
                    ]}>
                    {playingKey === 'compare-ab'
                      ? ui.feedback.comparing
                      : ui.feedback.compareAB}
                  </Text>
                </TactilePressable>
              ) : null}
            </View>

            {/* Warm Feedback & Mouth-Feel Tip */}
            {speechCoach ? (
              <View style={styles.coachBody}>
                <View style={styles.coachHeaderRow}>
                  <View style={styles.coachHeaderIdentity}>
                    <PenpalAvatar
                      language={language}
                      size={44}
                      expression={liveExpression}
                    />
                    <Text style={[styles.coachTitle, { color: accent }]} numberOfLines={1}>
                      {fmt(ui.echo.penpalsEar, { name: penpal.name })}
                    </Text>
                  </View>
                  {isOfflineCoachPreview ? (
                    <View
                      style={[
                        styles.offlinePill,
                        { backgroundColor: colors.amberSoft },
                      ]}>
                      <Text style={[styles.offlinePillText, { color: colors.amber }]}>
                        {ui.echo.offlinePreview}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {!isOfflineCoachPreview && speechCoach.heardText ? (
                  <View
                    style={[
                      styles.heardRow,
                      { backgroundColor: colors.backgroundPaper },
                    ]}>
                    <Text style={[styles.heardMicroLabel, { color: colors.textMuted }]}>
                      {ui.flashcards.heardLabel}
                    </Text>
                    <FuriganaText
                      segments={speechCoach.heardSegments}
                      language={language}
                      showFurigana={settings.showFurigana}
                      fontSize={15}
                      accentColor={accent}
                    />
                  </View>
                ) : null}

                <Text style={[styles.coachFeedbackText, { color: colors.text }]}>
                  {speechCoach.warmFeedback}
                </Text>

                {speechCoach.rhythmTip ? (
                  <View
                    style={[
                      styles.rhythmTipRow,
                      { backgroundColor: colors.amberSoft },
                    ]}>
                    <Ionicons name="musical-notes-outline" size={13} color={colors.amber} />
                    <Text style={[styles.rhythmTipText, { color: colors.text }]}>
                      {speechCoach.rhythmTip}
                    </Text>
                  </View>
                ) : null}

                {speechCoach.soundSpotlights && speechCoach.soundSpotlights.length > 0 ? (
                  <View style={styles.spotlightsStack}>
                    {speechCoach.soundSpotlights.map((spotlight, idx) => {
                      const spotKey = `spot-${target.cardKey}-${idx}`;
                      const isSpotPlaying = playingKey === spotKey;
                      return (
                        <View
                          key={spotKey}
                          style={[
                            styles.spotlightBox,
                            {
                              backgroundColor: accentSoft,
                            },
                          ]}>
                          <View style={styles.spotlightTop}>
                            <Text
                              style={[styles.spotlightLabel, { color: accent }]}
                              numberOfLines={2}>
                              {spotlight.soundLabel}
                            </Text>
                            <TactilePressable
                              onPress={(e) => {
                                stopWebPropagation(e);
                                void handleSpeak(spotlight.targetWord, spotKey, 0.8);
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={
                                isSpotPlaying
                                  ? ui.common.stop
                                  : fmt(ui.echo.hearWord, { word: spotlight.targetWord })
                              }
                              style={[
                                styles.hearSpotBtn,
                                {
                                  backgroundColor: isSpotPlaying
                                    ? accent
                                    : colors.backgroundPaper,
                                },
                              ]}>
                              <Ionicons
                                name={isSpotPlaying ? 'stop' : 'volume-high-outline'}
                                size={12}
                                color={isSpotPlaying ? onAccentText : accent}
                              />
                              <Text
                                style={[
                                  styles.hearSpotBtnText,
                                  { color: isSpotPlaying ? onAccentText : accent },
                                ]}
                                numberOfLines={1}>
                                {isSpotPlaying ? ui.common.stop : spotlight.targetWord}
                              </Text>
                            </TactilePressable>
                          </View>
                          <Text
                            style={[styles.spotlightCueText, { color: colors.text }]}>
                            {spotlight.mouthFeelCue}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {speechCoach.naturalVariant ? (
                  <View
                    style={[
                      styles.naturalVariantBox,
                      {
                        backgroundColor: colors.sageSoft,
                      },
                    ]}>
                    <Text style={[styles.naturalVariantLabel, { color: colors.sage }]}>
                      {ui.turnCard.naturally}
                    </Text>
                    <FuriganaText
                      segments={speechCoach.naturalVariant.segments}
                      language={language}
                      showFurigana={settings.showFurigana}
                      fontSize={15}
                      accentColor={colors.sage}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </Reanimated.View>
        ) : null}
      </View>
    );
  };

  const deckCount =
    activeSubDeck === 'vocab'
      ? orderedVocabDeck.length
      : activeSubDeck === 'accent'
        ? orderedAccentDeck.length
        : orderedConjDeck.length;
  const activeIndex =
    activeSubDeck === 'vocab'
      ? safeVocabIndex
      : activeSubDeck === 'accent'
        ? safeAccentIndex
        : safeConjIndex;
  const naturalCount =
    activeSubDeck === 'vocab'
      ? vocabNaturalCount
      : activeSubDeck === 'accent'
        ? accentNaturalCount
        : conjNaturalCount;
  const warmedUpCount =
    activeSubDeck === 'vocab'
      ? vocabWarmedUpCount
      : activeSubDeck === 'accent'
        ? accentWarmedUpCount
        : conjWarmedUpCount;
  const deckProgress = roundComplete
    ? 1
    : deckCount > 0
      ? (activeIndex + 1) / deckCount
      : 0;
  const activeCardSlideKey =
    activeSubDeck === 'vocab'
      ? `vocab:${language}:${currentVocabCard?.key ?? safeVocabIndex}`
      : activeSubDeck === 'accent'
        ? `accent:${language}:${currentAccentCard?.id ?? safeAccentIndex}`
        : `conj:${language}:${currentConjCard?.id ?? safeConjIndex}`;

  const currentVocabSaved = currentVocabCard
    ? isPhraseSaved(language, currentVocabCard.frontText)
    : false;
  const currentVocabFam = currentVocabCard ? getVocabFamiliarity(currentVocabCard) : undefined;
  const currentAccentFam = currentAccentCard
    ? getCardFamiliarity(currentAccentCard.id)
    : undefined;
  const currentConjFam = currentConjCard
    ? getCardFamiliarity(currentConjCard.id)
    : undefined;

  const isThreeTabs = subDeckTabCount === 3;

  return (
    <View style={styles.container}>
      {/* Up to 3 compact Sub-Deck Pill Tabs (390px-safe) */}
      {hasSubDeckBar ? (
        <View
          style={[
            styles.subDeckBar,
            { backgroundColor: colors.backgroundElement },
          ]}>
          <TactilePressable
            haptic="selection"
            onPress={() => handleSwitchSubDeck('vocab')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSubDeck === 'vocab' }}
            style={[
              styles.subDeckPill,
              isThreeTabs && styles.subDeckPillCompact,
              isThreeTabs && { flex: 0.82 },
              activeSubDeck === 'vocab' && {
                backgroundColor: colors.backgroundPaper,
                shadowColor: colors.shadow,
                shadowOpacity: 0.08,
                shadowRadius: 4,
                shadowOffset: { width: 0, height: 1 },
                elevation: 2,
              },
            ]}>
            <Ionicons
              name={activeSubDeck === 'vocab' ? 'layers' : 'layers-outline'}
              size={isThreeTabs ? 13 : 14}
              color={activeSubDeck === 'vocab' ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.subDeckPillText,
                isThreeTabs && styles.subDeckPillTextCompact,
                { color: activeSubDeck === 'vocab' ? colors.text : colors.textSecondary },
              ]}
              numberOfLines={1}>
              {ui.flashcards.tabVocab}
            </Text>
          </TactilePressable>

          {hasAccentDeck ? (
            <TactilePressable
              haptic="selection"
              onPress={() => handleSwitchSubDeck('accent')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeSubDeck === 'accent' }}
              style={[
                styles.subDeckPill,
                isThreeTabs && styles.subDeckPillCompact,
                isThreeTabs && { flex: 1.18 },
                activeSubDeck === 'accent' && {
                  backgroundColor: colors.backgroundPaper,
                  shadowColor: colors.shadow,
                  shadowOpacity: 0.08,
                  shadowRadius: 4,
                  shadowOffset: { width: 0, height: 1 },
                  elevation: 2,
                },
              ]}>
              <Ionicons
                name={activeSubDeck === 'accent' ? 'ear' : 'ear-outline'}
                size={isThreeTabs ? 13 : 14}
                color={activeSubDeck === 'accent' ? accent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.subDeckPillText,
                  isThreeTabs && styles.subDeckPillTextCompact,
                  { color: activeSubDeck === 'accent' ? colors.text : colors.textSecondary },
                ]}
                numberOfLines={1}>
                {ui.practice.accentAndFlow}
              </Text>
            </TactilePressable>
          ) : null}

          {hasConjugationDeck ? (
            <TactilePressable
              haptic="selection"
              onPress={() => handleSwitchSubDeck('conjugation')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeSubDeck === 'conjugation' }}
              style={[
                styles.subDeckPill,
                isThreeTabs && styles.subDeckPillCompact,
                isThreeTabs && { flex: 1.08 },
                activeSubDeck === 'conjugation' && {
                  backgroundColor: colors.backgroundPaper,
                  shadowColor: colors.shadow,
                  shadowOpacity: 0.08,
                  shadowRadius: 4,
                  shadowOffset: { width: 0, height: 1 },
                  elevation: 2,
                },
              ]}>
              <Ionicons
                name={activeSubDeck === 'conjugation' ? 'flash' : 'flash-outline'}
                size={isThreeTabs ? 13 : 14}
                color={activeSubDeck === 'conjugation' ? accent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.subDeckPillText,
                  isThreeTabs && styles.subDeckPillTextCompact,
                  {
                    color:
                      activeSubDeck === 'conjugation' ? colors.text : colors.textSecondary,
                  },
                ]}
                numberOfLines={1}>
                {ui.flashcards.tabConjugation}
              </Text>
            </TactilePressable>
          ) : null}
        </View>
      ) : null}

      {/* Top Progress + Direction Control (Vocab only) + Animated Progress Bar */}
      <View style={styles.progressHeader}>
        <View style={styles.controlsRow}>
          <Text style={[styles.progressText, { color: colors.textSecondary }]} numberOfLines={1}>
            {fmt(ui.flashcards.cardProgress, {
              current: roundComplete ? deckCount : deckCount > 0 ? activeIndex + 1 : 0,
              total: deckCount,
              natural: naturalCount,
            })}
          </Text>

          {activeSubDeck === 'vocab' && !roundComplete ? (
            <TactilePressable
              haptic="selection"
              onPress={handleToggleDirection}
              accessibilityRole="button"
              accessibilityLabel={
                direction === 'target-first'
                  ? ui.flashcards.dirTargetFirst
                  : ui.flashcards.dirMeaningFirst
              }
              style={[
                styles.directionPill,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="swap-horizontal" size={13} color={accent} />
              <Text style={[styles.directionPillText, { color: colors.text }]} numberOfLines={1}>
                {direction === 'target-first'
                  ? ui.flashcards.dirTargetFirst
                  : ui.flashcards.dirMeaningFirst}
              </Text>
            </TactilePressable>
          ) : null}
        </View>
        <AnimatedProgressBar
          progress={deckProgress}
          color={accent}
          trackColor={colors.backgroundElement}
        />
      </View>

      {roundComplete ? (
        <RoundCompletePostcard
          language={language}
          penpalName={penpal.name}
          accent={accent}
          count={deckCount}
          warmedUpCount={warmedUpCount}
          naturalCount={naturalCount}
          onChatWithPenpal={() => {
            void cancelActiveAudioAndRecording();
            router.navigate('/');
          }}
          onAnotherRound={() => {
            void cancelActiveAudioAndRecording();
            setSlideDirection(0);
            setIsFlipped(false);
            resetFlipInstant();
            if (activeSubDeck === 'vocab') {
              setVocabIndex(0);
            } else if (activeSubDeck === 'accent') {
              setAccentIndex(0);
            } else {
              setConjIndex(0);
            }
            setRoundComplete(false);
          }}
        />
      ) : (
        <>
          <DirectionalCardSlide cardKey={activeCardSlideKey} direction={slideDirection}>
      {/* 1. VOCAB FLIP CARD */}
      {activeSubDeck === 'vocab' && currentVocabCard ? (
        <Animated.View style={flipCardAnimatedStyle}>
          <TactilePressable
            pressedScale={0.98}
            pressedOpacity={0.96}
            onPress={handleToggleFlip}
            accessibilityRole="button"
            accessibilityLabel={
              isFlipped ? ui.flashcards.tapToFlipBack : ui.flashcards.tapToFlip
            }
            style={[
              styles.paperCard,
              getPaperCardShadow(isDark),
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: isFlipped ? `${accent}50` : colors.border,
                borderTopColor: accent,
              },
            ]}>
            {/* Card Header */}
            <View style={styles.cardTopRow}>
              <View style={styles.cardHeaderIdentity}>
                <PenpalAvatar language={language} size={32} expression={liveExpression} />
                <View
                  style={[
                    styles.sourceBadge,
                    {
                      backgroundColor:
                        currentVocabCard.source === 'phrasebook'
                          ? accentSoft
                          : colors.backgroundElement,
                    },
                  ]}>
                  <Ionicons
                    name={
                      currentVocabCard.source === 'phrasebook' ? 'bookmark' : 'sparkles-outline'
                    }
                    size={11}
                    color={
                      currentVocabCard.source === 'phrasebook' ? accent : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.sourceBadgeText,
                      {
                        color:
                          currentVocabCard.source === 'phrasebook' ? accent : colors.textSecondary,
                      },
                    ]}
                    numberOfLines={1}>
                    {currentVocabCard.source === 'phrasebook'
                      ? ui.flashcards.sourcePhrasebook
                      : fmt(ui.flashcards.sourceCurated, { name: penpal.name })}
                  </Text>
                </View>
              </View>

              {renderFamiliarityBadge(currentVocabFam)}
            </View>

            {/* Card Face Content */}
            {(!isFlipped && direction === 'target-first') ||
            (isFlipped && direction === 'meaning-first') ? (
              <View style={styles.cardMainBody}>
                <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
                  {isFlipped
                    ? fmt(ui.flashcards.eyebrowInLanguage, {
                        language: ui.languageNames[language],
                      })
                    : ui.flashcards.eyebrowTapWord}
                </Text>

                <View style={styles.targetWordWrap}>
                  <FuriganaText
                    segments={currentVocabCard.frontSegments}
                    language={language}
                    showFurigana={settings.showFurigana}
                    fontSize={26}
                    accentColor={accent}
                    showTranslationOnTap={false}
                  />
                </View>

                <View style={styles.audioRow}>
                  <TactilePressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentVocabCard.frontText, 'vocab-normal', 0.94);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingKey === 'vocab-normal'
                        ? ui.common.stop
                        : fmt(ui.echo.hearWord, { word: currentVocabCard.frontText })
                    }
                    style={[
                      styles.audioPrimaryBtn,
                      {
                        backgroundColor: playingKey === 'vocab-normal' ? accent : accentSoft,
                      },
                    ]}>
                    <Ionicons
                      name={playingKey === 'vocab-normal' ? 'stop' : 'volume-high'}
                      size={15}
                      color={playingKey === 'vocab-normal' ? onAccentText : accent}
                    />
                    <Text
                      style={[
                        styles.audioPrimaryText,
                        { color: playingKey === 'vocab-normal' ? onAccentText : accent },
                      ]}>
                      {playingKey === 'vocab-normal' ? ui.common.stop : `1.0× ${ui.common.listen}`}
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentVocabCard.frontText, 'vocab-slow', 0.75);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingKey === 'vocab-slow'
                        ? ui.common.stop
                        : ui.practice.listenSlow075
                    }
                    style={[
                      styles.audioSecondaryBtn,
                      {
                        backgroundColor:
                          playingKey === 'vocab-slow' ? accent : colors.backgroundElement,
                      },
                    ]}>
                    <Ionicons
                      name={playingKey === 'vocab-slow' ? 'stop' : 'ear-outline'}
                      size={14}
                      color={
                        playingKey === 'vocab-slow' ? onAccentText : colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.audioSecondaryText,
                        {
                          color:
                            playingKey === 'vocab-slow' ? onAccentText : colors.textSecondary,
                        },
                      ]}>
                      {playingKey === 'vocab-slow' ? ui.common.stop : `0.75× ${ui.common.slow}`}
                    </Text>
                  </TactilePressable>
                </View>

                {/* When direction is meaning-first and card is flipped, show context & example right here */}
                {isFlipped ? (
                  <View style={styles.backDetailsStack}>
                    <Text style={[styles.subtleMeaningRecall, { color: colors.textSecondary }]}>
                      “{currentVocabCard.meaning}”
                    </Text>

                    {currentVocabCard.exampleText ? (
                      <View
                        style={[
                          styles.exampleBox,
                          {
                            backgroundColor: colors.background,
                          },
                        ]}>
                        <View style={styles.exampleHeader}>
                          <Text style={[styles.exampleEyebrow, { color: accent }]}>
                            {ui.flashcards.inRealSpeech}
                          </Text>
                          <TactilePressable
                            onPress={(e) => {
                              stopWebPropagation(e);
                              void handleSpeak(
                                currentVocabCard.exampleText!,
                                'vocab-example',
                                0.9,
                              );
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={
                              playingKey === 'vocab-example'
                                ? ui.common.stop
                                : ui.common.listen
                            }
                            style={[
                              styles.miniListenBtn,
                              {
                                backgroundColor:
                                  playingKey === 'vocab-example' ? accent : accentSoft,
                              },
                            ]}>
                            <Ionicons
                              name={
                                playingKey === 'vocab-example' ? 'stop' : 'volume-high-outline'
                              }
                              size={13}
                              color={playingKey === 'vocab-example' ? onAccentText : accent}
                            />
                            <Text
                              style={[
                                styles.miniListenText,
                                {
                                  color:
                                    playingKey === 'vocab-example' ? onAccentText : accent,
                                },
                              ]}>
                              {playingKey === 'vocab-example' ? ui.common.stop : ui.common.listen}
                            </Text>
                          </TactilePressable>
                        </View>

                        <FuriganaText
                          segments={
                            currentVocabCard.exampleSegments &&
                            currentVocabCard.exampleSegments.length > 0
                              ? currentVocabCard.exampleSegments
                              : [{ text: currentVocabCard.exampleText }]
                          }
                          language={language}
                          showFurigana={settings.showFurigana}
                          fontSize={16}
                          accentColor={accent}
                        />

                        {currentVocabCard.exampleMeaning ? (
                          <Text
                            style={[styles.exampleMeaning, { color: colors.textSecondary }]}>
                            {currentVocabCard.exampleMeaning}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    {currentVocabCard.note ? (
                      <View
                        style={[
                          styles.noteBox,
                          { backgroundColor: colors.backgroundElement },
                        ]}>
                        <Ionicons
                          name="chatbubble-ellipses-outline"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                          {currentVocabCard.note}
                        </Text>
                      </View>
                    ) : null}

                    {currentVocabCard.curatedId ? (
                      <TactilePressable
                        onPress={(e) => {
                          stopWebPropagation(e);
                          toggleSavedPhrase({
                            language,
                            text: currentVocabCard.frontText,
                            segments: currentVocabCard.frontSegments,
                            meaning: currentVocabCard.meaning,
                            note: currentVocabCard.note,
                            source: 'practice',
                          });
                        }}
                        accessibilityRole="button"
                        style={[
                          styles.savePhraseBtn,
                          {
                            backgroundColor: currentVocabSaved
                              ? accentSoft
                              : colors.backgroundElement,
                          },
                        ]}>
                        <Ionicons
                          name={currentVocabSaved ? 'bookmark' : 'bookmark-outline'}
                          size={15}
                          color={currentVocabSaved ? accent : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.savePhraseBtnText,
                            { color: currentVocabSaved ? accent : colors.textSecondary },
                          ]}>
                          {currentVocabSaved
                            ? ui.flashcards.savedInPhrasebook
                            : ui.flashcards.saveToPhrasebook}
                        </Text>
                      </TactilePressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : !isFlipped && direction === 'meaning-first' ? (
              <View style={styles.cardMainBody}>
                <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
                  {ui.flashcards.howWouldYouSay}
                </Text>
                <Text style={[styles.meaningHeadline, { color: colors.text }]}>
                  “{currentVocabCard.meaning}”
                </Text>
                {currentVocabCard.note ? (
                  <Text style={[styles.meaningFrontHint, { color: colors.textSecondary }]}>
                    {currentVocabCard.note}
                  </Text>
                ) : null}
              </View>
            ) : (
              /* Back side when direction === 'target-first' */
              <View style={styles.cardMainBody}>
                <View style={styles.backHeaderRow}>
                  <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
                    {ui.practice.meaning}
                  </Text>
                  <TactilePressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentVocabCard.frontText, 'vocab-back-echo', 0.92);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingKey === 'vocab-back-echo'
                        ? ui.common.stop
                        : fmt(ui.echo.hearWord, { word: currentVocabCard.frontText })
                    }
                    style={[
                      styles.miniListenBtn,
                      {
                        backgroundColor:
                          playingKey === 'vocab-back-echo' ? accent : accentSoft,
                      },
                    ]}>
                    <Ionicons
                      name={playingKey === 'vocab-back-echo' ? 'stop' : 'volume-high-outline'}
                      size={13}
                      color={playingKey === 'vocab-back-echo' ? onAccentText : accent}
                    />
                    <Text
                      style={[
                        styles.miniListenText,
                        { color: playingKey === 'vocab-back-echo' ? onAccentText : accent },
                      ]}
                      numberOfLines={1}>
                      {currentVocabCard.frontText}
                    </Text>
                  </TactilePressable>
                </View>

                <Text style={[styles.meaningHeadline, { color: colors.text }]}>
                  {currentVocabCard.meaning}
                </Text>

                {currentVocabCard.exampleText ? (
                  <View
                    style={[
                      styles.exampleBox,
                      {
                        backgroundColor: colors.background,
                      },
                    ]}>
                    <View style={styles.exampleHeader}>
                      <Text style={[styles.exampleEyebrow, { color: accent }]}>
                        {ui.flashcards.inRealSpeech}
                      </Text>
                      <TactilePressable
                        onPress={(e) => {
                          stopWebPropagation(e);
                          void handleSpeak(currentVocabCard.exampleText!, 'vocab-example', 0.9);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={
                          playingKey === 'vocab-example'
                            ? ui.common.stop
                            : ui.common.listen
                        }
                        style={[
                          styles.miniListenBtn,
                          {
                            backgroundColor:
                              playingKey === 'vocab-example' ? accent : accentSoft,
                          },
                        ]}>
                        <Ionicons
                          name={
                            playingKey === 'vocab-example' ? 'stop' : 'volume-high-outline'
                          }
                          size={13}
                          color={playingKey === 'vocab-example' ? onAccentText : accent}
                        />
                        <Text
                          style={[
                            styles.miniListenText,
                            {
                              color: playingKey === 'vocab-example' ? onAccentText : accent,
                            },
                          ]}>
                          {playingKey === 'vocab-example' ? ui.common.stop : ui.common.listen}
                        </Text>
                      </TactilePressable>
                    </View>

                    <FuriganaText
                      segments={
                        currentVocabCard.exampleSegments &&
                        currentVocabCard.exampleSegments.length > 0
                          ? currentVocabCard.exampleSegments
                          : [{ text: currentVocabCard.exampleText }]
                      }
                      language={language}
                      showFurigana={settings.showFurigana}
                      fontSize={16}
                      accentColor={accent}
                    />

                    {currentVocabCard.exampleMeaning ? (
                      <Text style={[styles.exampleMeaning, { color: colors.textSecondary }]}>
                        {currentVocabCard.exampleMeaning}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {currentVocabCard.note ? (
                  <View
                    style={[styles.noteBox, { backgroundColor: colors.backgroundElement }]}>
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={14}
                      color={colors.textSecondary}
                    />
                    <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                      {currentVocabCard.note}
                    </Text>
                  </View>
                ) : null}

                {currentVocabCard.curatedId ? (
                  <TactilePressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      toggleSavedPhrase({
                        language,
                        text: currentVocabCard.frontText,
                        segments: currentVocabCard.frontSegments,
                        meaning: currentVocabCard.meaning,
                        note: currentVocabCard.note,
                        source: 'practice',
                      });
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.savePhraseBtn,
                      {
                        backgroundColor: currentVocabSaved
                          ? accentSoft
                          : colors.backgroundElement,
                      },
                    ]}>
                    <Ionicons
                      name={currentVocabSaved ? 'bookmark' : 'bookmark-outline'}
                      size={15}
                      color={currentVocabSaved ? accent : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.savePhraseBtnText,
                        { color: currentVocabSaved ? accent : colors.textSecondary },
                      ]}>
                      {currentVocabSaved
                        ? ui.flashcards.savedInPhrasebook
                        : ui.flashcards.saveToPhrasebook}
                    </Text>
                  </TactilePressable>
                ) : null}
              </View>
            )}

            {/* Flip Footer Cue */}
            <View style={[styles.flipFooter, { borderTopColor: colors.border }]}>
              <Ionicons name="repeat-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.flipFooterText, { color: colors.textMuted }]}>
                {isFlipped
                  ? ui.flashcards.tapToFlipBack
                  : direction === 'meaning-first'
                    ? ui.flashcards.sayAndFlip
                    : ui.flashcards.tapToFlip}
              </Text>
            </View>
          </TactilePressable>
        </Animated.View>
      ) : activeSubDeck === 'accent' && currentAccentCard ? (
        /* 2. ACCENT & FLOW DRILL CARD */
        <Animated.View style={flipCardAnimatedStyle}>
          <View
            style={[
              styles.paperCard,
              styles.accentPaperCard,
              getPaperCardShadow(isDark),
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
                borderTopColor: accent,
              },
            ]}>
            {/* Top Row: PenpalAvatar + focusLabel badge + familiarity badge */}
            <View style={styles.conjTopRow}>
              <View style={styles.cardHeaderIdentity}>
                <PenpalAvatar language={language} size={32} expression={liveExpression} />
                <View style={[styles.focusLabelPill, { backgroundColor: accentSoft }]}>
                  <Ionicons name="ear-outline" size={12} color={accent} />
                  <Text style={[styles.focusLabelText, { color: accent }]} numberOfLines={2}>
                    {currentAccentCard.focusLabel}
                  </Text>
                </View>
              </View>
              {renderFamiliarityBadge(currentAccentFam)}
            </View>

            {/* Contrast Pair Highlight */}
            <View
              style={[
                styles.contrastHighlightBox,
                {
                  backgroundColor: colors.amberSoft,
                },
              ]}>
              <Ionicons name="swap-horizontal" size={14} color={colors.amber} />
              <Text style={[styles.contrastPairText, { color: colors.text }]}>
                {currentAccentCard.contrastPair}
              </Text>
            </View>

            {/* Target Phrase + optional phoneticCue badge */}
            <View style={styles.accentPhraseBlock}>
              <FuriganaText
                segments={
                  currentAccentCard.segments.length > 0
                    ? currentAccentCard.segments
                    : [{ text: currentAccentCard.targetPhrase }]
                }
                language={language}
                showFurigana={settings.showFurigana}
                fontSize={21}
                accentColor={accent}
              />

              {currentAccentCard.phoneticCue ? (
                <View
                  style={[
                    styles.phoneticCueBadge,
                    {
                      backgroundColor: colors.backgroundElement,
                    },
                  ]}>
                  <Ionicons name="radio-outline" size={12} color={accent} />
                  <Text style={[styles.phoneticCueText, { color: colors.textSecondary }]}>
                    {currentAccentCard.phoneticCue}
                  </Text>
                </View>
              ) : null}

              {currentAccentCard.meaning ? (
                <Text style={[styles.conjBackMeaning, { color: colors.textSecondary }]}>
                  “{currentAccentCard.meaning}”
                </Text>
              ) : null}
            </View>

            {/* Concrete Mouth-Feel Cue Card */}
            <View
              style={[
                styles.mouthFeelCard,
                {
                  backgroundColor: colors.background,
                  borderLeftColor: accent,
                },
              ]}>
              <Text style={[styles.mouthFeelEyebrow, { color: accent }]}>
                {ui.flashcards.mouthFeelCue}
              </Text>
              <Text style={[styles.mouthFeelText, { color: colors.text }]}>
                {currentAccentCard.mouthFeelCue}
              </Text>
            </View>

            {/* Listen 1.0x + 0.75x */}
            <View style={styles.audioRow}>
              <TactilePressable
                onPress={(e) => {
                  stopWebPropagation(e);
                  void handleSpeak(currentAccentCard.targetPhrase, 'accent-normal', 0.94);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  playingKey === 'accent-normal'
                    ? ui.common.stop
                    : fmt(ui.echo.hearWord, { word: currentAccentCard.targetPhrase })
                }
                style={[
                  styles.audioPrimaryBtn,
                  {
                    backgroundColor: playingKey === 'accent-normal' ? accent : accentSoft,
                  },
                ]}>
                <Ionicons
                  name={playingKey === 'accent-normal' ? 'stop' : 'volume-high'}
                  size={15}
                  color={playingKey === 'accent-normal' ? onAccentText : accent}
                />
                <Text
                  style={[
                    styles.audioPrimaryText,
                    { color: playingKey === 'accent-normal' ? onAccentText : accent },
                  ]}>
                  {playingKey === 'accent-normal' ? ui.common.stop : `1.0× ${ui.common.listen}`}
                </Text>
              </TactilePressable>

              <TactilePressable
                onPress={(e) => {
                  stopWebPropagation(e);
                  void handleSpeak(currentAccentCard.targetPhrase, 'accent-slow', 0.75);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  playingKey === 'accent-slow'
                    ? ui.common.stop
                    : ui.practice.listenSlow075
                }
                style={[
                  styles.audioSecondaryBtn,
                  {
                    backgroundColor:
                      playingKey === 'accent-slow' ? accent : colors.backgroundElement,
                  },
                ]}>
                <Ionicons
                  name={playingKey === 'accent-slow' ? 'stop' : 'ear-outline'}
                  size={14}
                  color={playingKey === 'accent-slow' ? onAccentText : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.audioSecondaryText,
                    {
                      color:
                        playingKey === 'accent-slow' ? onAccentText : colors.textSecondary,
                    },
                  ]}>
                  {playingKey === 'accent-slow' ? ui.common.stop : '0.75×'}
                </Text>
              </TactilePressable>
            </View>

            {/* Inline Speak & Check + A -> B Accent Coaching */}
            {activeSpokenTarget ? renderInlineSpeakCheckPanel(activeSpokenTarget) : null}
          </View>
        </Animated.View>
      ) : activeSubDeck === 'conjugation' && currentConjCard ? (
        /* 3. SPOKEN CONJUGATION MUSCLE CARD (works for fr, es, de, ja, ko & any pack with conjugationCards) */
        <Animated.View style={flipCardAnimatedStyle}>
          <View
            style={[
              styles.paperCard,
              getPaperCardShadow(isDark),
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: isFlipped ? `${accent}50` : colors.border,
                borderTopColor: accent,
              },
            ]}>
            <TactilePressable
              pressedScale={0.98}
              pressedOpacity={0.96}
              onPress={handleToggleFlip}
              accessibilityRole="button"
              accessibilityLabel={
                isFlipped
                  ? ui.flashcards.tapAboveFlipBack
                  : ui.flashcards.tapAboveSeePattern
              }
              style={styles.conjFlipZone}>
              {/* Top PenpalAvatar + Infinitive + Tense + Familiarity Row */}
              <View style={styles.conjTopRow}>
                <View style={styles.cardHeaderIdentity}>
                  <PenpalAvatar language={language} size={32} expression={liveExpression} />
                  <View style={styles.conjMetaPills}>
                    <View style={[styles.infinitivePill, { backgroundColor: accentSoft }]}>
                      <Text style={[styles.infinitivePillText, { color: accent }]}>
                        {currentConjCard.infinitive}
                      </Text>
                    </View>
                    <View style={[styles.tenseBadge, { backgroundColor: colors.amberSoft }]}>
                      <Text style={[styles.tenseBadgeText, { color: colors.amber }]}>
                        {currentConjCard.tenseLabel}
                      </Text>
                    </View>
                  </View>
                </View>
                {renderFamiliarityBadge(currentConjFam)}
              </View>

              {!isFlipped ? (
                <View style={styles.cardMainBody}>
                  <View style={styles.pronounRow}>
                    <Text style={[styles.pronounLabel, { color: colors.textMuted }]}>
                      {ui.flashcards.speakerCue}
                    </Text>
                    <View style={[styles.pronounChip, { backgroundColor: accent }]}>
                      <Text style={[styles.pronounChipText, { color: onAccentText }]}>
                        {currentConjCard.pronoun}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.conjPromptWrap}>
                    {renderPromptSentenceWithBlank(
                      currentConjCard.promptSentence,
                      accent,
                      accentSoft,
                      colors.text,
                    )}
                  </View>

                  <Text style={[styles.conjMeaningHint, { color: colors.textSecondary }]}>
                    “{currentConjCard.meaning}”
                  </Text>
                </View>
              ) : (
                <View style={styles.cardMainBody}>
                  {/* Highlighted Answer Form */}
                  <View style={styles.answerCalloutRow}>
                    <View
                      style={[
                        styles.answerPill,
                        { backgroundColor: accentSoft },
                      ]}>
                      <Text style={[styles.answerPronoun, { color: colors.textSecondary }]}>
                        {currentConjCard.pronoun}
                      </Text>
                      <Ionicons name="arrow-forward" size={14} color={accent} />
                      <Text style={[styles.answerFormText, { color: accent }]}>
                        {currentConjCard.answerForm}
                      </Text>
                    </View>
                  </View>

                  {/* Full Natural Sentence */}
                  <View style={styles.conjFullSentenceWrap}>
                    <FuriganaText
                      segments={
                        currentConjCard.fullSegments.length > 0
                          ? currentConjCard.fullSegments
                          : [{ text: currentConjCard.fullSentence }]
                      }
                      language={language}
                      showFurigana={settings.showFurigana}
                      fontSize={21}
                      accentColor={accent}
                    />
                  </View>

                  <Text style={[styles.conjBackMeaning, { color: colors.textSecondary }]}>
                    {currentConjCard.meaning}
                  </Text>

                  {/* Audio Row */}
                  <View style={styles.audioRow}>
                    <TactilePressable
                      onPress={(e) => {
                        stopWebPropagation(e);
                        void handleSpeak(currentConjCard.fullSentence, 'conj-normal', 0.94);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        playingKey === 'conj-normal'
                          ? ui.common.stop
                          : fmt(ui.echo.hearWord, { word: currentConjCard.fullSentence })
                      }
                      style={[
                        styles.audioPrimaryBtn,
                        {
                          backgroundColor: playingKey === 'conj-normal' ? accent : accentSoft,
                        },
                      ]}>
                      <Ionicons
                        name={playingKey === 'conj-normal' ? 'stop' : 'volume-high'}
                        size={15}
                        color={playingKey === 'conj-normal' ? onAccentText : accent}
                      />
                      <Text
                        style={[
                          styles.audioPrimaryText,
                          { color: playingKey === 'conj-normal' ? onAccentText : accent },
                        ]}>
                        {playingKey === 'conj-normal'
                          ? ui.common.stop
                          : `1.0× ${ui.common.listen}`}
                      </Text>
                    </TactilePressable>

                    <TactilePressable
                      onPress={(e) => {
                        stopWebPropagation(e);
                        void handleSpeak(currentConjCard.fullSentence, 'conj-slow', 0.75);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        playingKey === 'conj-slow'
                          ? ui.common.stop
                          : ui.practice.listenSlow075
                      }
                      style={[
                        styles.audioSecondaryBtn,
                        {
                          backgroundColor:
                            playingKey === 'conj-slow' ? accent : colors.backgroundElement,
                        },
                      ]}>
                      <Ionicons
                        name={playingKey === 'conj-slow' ? 'stop' : 'ear-outline'}
                        size={14}
                        color={
                          playingKey === 'conj-slow' ? onAccentText : colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.audioSecondaryText,
                          {
                            color:
                              playingKey === 'conj-slow' ? onAccentText : colors.textSecondary,
                          },
                        ]}>
                        {playingKey === 'conj-slow' ? ui.common.stop : '0.75×'}
                      </Text>
                    </TactilePressable>
                  </View>

                  {/* Hear the Pattern Row */}
                  {currentConjCard.miniPattern.length > 0 ? (
                    <View
                      style={[
                        styles.patternBox,
                        {
                          backgroundColor: colors.background,
                        },
                      ]}>
                      <View style={styles.patternHeader}>
                        <Ionicons name="musical-notes-outline" size={13} color={accent} />
                        <Text style={[styles.patternTitle, { color: accent }]}>
                          {ui.flashcards.hearPattern}
                        </Text>
                      </View>
                      <View style={styles.patternChipsRow}>
                        {currentConjCard.miniPattern.map((form, idx) => {
                          const chipKey = `pattern-${currentConjCard.id}-${idx}`;
                          const isSpeaking = playingKey === chipKey;
                          const normalizedAnswer = currentConjCard.answerForm
                            .toLowerCase()
                            .trim();
                          const normalizedForm = form.toLowerCase().trim();
                          const formTokens = normalizedForm
                            .split(/[\s’'.,!?;:、。！？「」()→/]+/)
                            .filter(Boolean);
                          const matchesAnswer =
                            normalizedAnswer.length > 0 &&
                            (normalizedForm === normalizedAnswer ||
                              formTokens.includes(normalizedAnswer) ||
                              ((usesRuby || language === 'ko') &&
                                normalizedForm.includes(normalizedAnswer)));

                          const spokenForm = form
                            .replace(/\s*→\s*/g, language === 'ja' ? '、' : ', ')
                            .trim();

                          return (
                            <TactilePressable
                              key={chipKey}
                              onPress={(e) => {
                                stopWebPropagation(e);
                                void handleSpeak(spokenForm, chipKey, 0.88);
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={
                                isSpeaking
                                  ? ui.common.stop
                                  : fmt(ui.echo.hearWord, { word: form })
                              }
                              style={[
                                styles.patternChip,
                                {
                                  backgroundColor: isSpeaking
                                    ? accent
                                    : matchesAnswer
                                      ? accentSoft
                                      : colors.backgroundPaper,
                                  borderColor: isSpeaking
                                    ? accent
                                    : matchesAnswer
                                      ? `${accent}55`
                                      : colors.border,
                                },
                              ]}>
                              <Ionicons
                                name={isSpeaking ? 'stop' : 'volume-medium-outline'}
                                size={13}
                                color={
                                  isSpeaking
                                    ? onAccentText
                                    : matchesAnswer
                                      ? accent
                                      : colors.textSecondary
                                }
                              />
                              <Text
                                style={[
                                  styles.patternChipText,
                                  {
                                    color: isSpeaking
                                      ? onAccentText
                                      : matchesAnswer
                                        ? accent
                                        : colors.text,
                                  },
                                ]}>
                                {form}
                              </Text>
                            </TactilePressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </View>
              )}

              {/* Flip Footer Cue */}
              <View style={[styles.flipFooter, { borderTopColor: colors.border }]}>
                <Ionicons name="repeat-outline" size={14} color={colors.textMuted} />
                <Text style={[styles.flipFooterText, { color: colors.textMuted }]}>
                  {isFlipped
                    ? ui.flashcards.tapAboveFlipBack
                    : ui.flashcards.tapAboveSeePattern}
                </Text>
              </View>
            </TactilePressable>

            {/* Inline Speak & Check Microphone + A -> B Voice Check */}
            {activeSpokenTarget ? renderInlineSpeakCheckPanel(activeSpokenTarget) : null}
          </View>
        </Animated.View>
      ) : null}
          </DirectionalCardSlide>

      {/* Gentle Toast Feedback */}
      {sessionToast ? (
        <Reanimated.View
          entering={EXPAND_ENTERING}
          exiting={EXPAND_EXITING}
          style={[styles.toastPill, { backgroundColor: colors.backgroundElement }]}>
          <Ionicons name="sparkles-outline" size={13} color={accent} />
          <Text style={[styles.toastText, { color: colors.textSecondary }]}>{sessionToast}</Text>
        </Reanimated.View>
      ) : null}

      {/* Tight One-Thumb Footer: Inline Familiarity Row + Slim Stepper */}
      <View style={styles.oneThumbFooter}>
        {activeSubDeck === 'accent' && currentAccentCard ? (
          <View style={styles.confidenceRow}>
            {(
              [
                {
                  value: 'new' as PhraseFamiliarity,
                  label: ui.journal.familiarityNew,
                  icon: 'leaf-outline' as const,
                },
                {
                  value: 'warming_up' as PhraseFamiliarity,
                  label: ui.journal.familiarityWarming,
                  icon: 'sunny-outline' as const,
                },
                {
                  value: 'natural' as PhraseFamiliarity,
                  label: ui.journal.familiarityNatural,
                  icon: 'checkmark-circle-outline' as const,
                },
              ] as const
            ).map((opt) => {
              const effectiveFam = currentAccentFam ?? 'new';
              const isSelected = effectiveFam === opt.value;
              const isHigherAlready =
                Boolean(currentAccentFam) &&
                FAMILIARITY_RANK[opt.value] < FAMILIARITY_RANK[currentAccentFam!];
              const activeBg =
                opt.value === 'natural'
                  ? colors.sageSoft
                  : opt.value === 'warming_up'
                    ? colors.amberSoft
                    : accentSoft;
              const activeFg =
                opt.value === 'natural'
                  ? colors.sage
                  : opt.value === 'warming_up'
                    ? colors.amber
                    : accent;

              return (
                <TactilePressable
                  key={opt.value}
                  haptic="selection"
                  onPress={() => handleAccentFamiliarity(opt.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={opt.label}
                  style={[
                    styles.confidenceBtn,
                    {
                      backgroundColor: isSelected ? activeBg : colors.backgroundElement,
                      opacity: isHigherAlready ? 0.55 : 1,
                    },
                  ]}>
                  <Ionicons
                    name={opt.icon}
                    size={14}
                    color={isSelected ? activeFg : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.confidenceBtnText,
                      { color: isSelected ? activeFg : colors.textSecondary },
                    ]}
                    numberOfLines={1}>
                    {opt.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.confidenceRow}>
            <TactilePressable
              haptic="selection"
              onPress={() => handleConfidenceAction('again')}
              accessibilityRole="button"
              accessibilityLabel={ui.flashcards.againSoon}
              style={[
                styles.confidenceBtn,
                {
                  backgroundColor: colors.backgroundElement,
                },
              ]}>
              <Ionicons name="refresh-outline" size={14} color={colors.text} />
              <Text style={[styles.confidenceBtnText, { color: colors.text }]} numberOfLines={1}>
                {ui.flashcards.againSoon}
              </Text>
            </TactilePressable>

            <TactilePressable
              haptic="selection"
              onPress={() => handleConfidenceAction('getting')}
              accessibilityRole="button"
              accessibilityLabel={ui.flashcards.gettingIt}
              style={[
                styles.confidenceBtn,
                {
                  backgroundColor: colors.amberSoft,
                },
              ]}>
              <Ionicons name="sunny-outline" size={14} color={colors.amber} />
              <Text style={[styles.confidenceBtnText, { color: colors.amber }]} numberOfLines={1}>
                {ui.flashcards.gettingIt}
              </Text>
            </TactilePressable>

            <TactilePressable
              haptic="selection"
              onPress={() => handleConfidenceAction('got')}
              accessibilityRole="button"
              accessibilityLabel={ui.flashcards.gotIt}
              style={[
                styles.confidenceBtn,
                {
                  backgroundColor: colors.sageSoft,
                },
              ]}>
              <Ionicons name="checkmark-circle-outline" size={14} color={colors.sage} />
              <Text style={[styles.confidenceBtnText, { color: colors.sage }]} numberOfLines={1}>
                {ui.flashcards.gotIt}
              </Text>
            </TactilePressable>
          </View>
        )}

        {/* Slim Prev / Shuffle / Next Navigation */}
        <View style={styles.stepperRow}>
          <TactilePressable
            haptic="selection"
            onPress={() => handleStep(-1)}
            accessibilityRole="button"
            accessibilityLabel={ui.common.previous}
            style={[
              styles.stepperBtn,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="chevron-back" size={15} color={colors.text} />
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>
              {ui.common.previous}
            </Text>
          </TactilePressable>

          <TactilePressable
            haptic="selection"
            onPress={handleShuffle}
            accessibilityRole="button"
            accessibilityLabel={ui.common.shuffle}
            style={[
              styles.shuffleBtn,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="shuffle-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.shuffleBtnText, { color: colors.textSecondary }]}>
              {ui.common.shuffle}
            </Text>
          </TactilePressable>

          <TactilePressable
            haptic="selection"
            onPress={() => handleStep(1)}
            accessibilityRole="button"
            accessibilityLabel={ui.common.next}
            style={[
              styles.stepperBtn,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>
              {ui.common.next}
            </Text>
            <Ionicons name="chevron-forward" size={15} color={colors.text} />
          </TactilePressable>
        </View>
      </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm + 2,
  },
  progressHeader: {
    gap: 6,
  },
  subDeckBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
    gap: 3,
  },
  subDeckPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.sm + 2,
  },
  subDeckPillCompact: {
    gap: 4,
    paddingHorizontal: 5,
    paddingVertical: 7,
  },
  subDeckPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  subDeckPillTextCompact: {
    fontSize: 11,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  directionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  directionPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  paperCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderTopWidth: 4,
    padding: Spacing.md + 2,
    gap: Spacing.sm + 2,
    minHeight: 240,
    justifyContent: 'space-between',
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  accentPaperCard: {
    minHeight: 0,
  },
  conjFlipZone: {
    gap: Spacing.sm + 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardHeaderIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 1,
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  famBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  famBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardMainBody: {
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  cardEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  backHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  targetWordWrap: {
    paddingVertical: Spacing.sm,
  },
  meaningHeadline: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    lineHeight: 30,
  },
  meaningFrontHint: {
    fontSize: 13,
    lineHeight: 19,
  },
  subtleMeaningRecall: {
    fontSize: 15,
    fontFamily: Fonts?.serif,
    fontStyle: 'italic',
    lineHeight: 22,
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  audioPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  audioPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  audioSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  audioSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  backDetailsStack: {
    gap: Spacing.sm + 2,
    paddingTop: Spacing.xs,
  },
  exampleBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  exampleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  exampleEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  miniListenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 1,
    maxWidth: 210,
  },
  miniListenText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  exampleMeaning: {
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  savePhraseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  savePhraseBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  flipFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
  },
  flipFooterText: {
    fontSize: 12,
    fontWeight: '500',
  },
  /* Accent & Flow Card Styles */
  focusLabelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 1,
  },
  focusLabelText: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  contrastHighlightBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  contrastPairText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  accentPhraseBlock: {
    gap: 6,
    paddingVertical: 1,
  },
  phoneticCueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    maxWidth: '100%',
  },
  phoneticCueText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  mouthFeelCard: {
    borderRadius: Radius.md,
    borderLeftWidth: 3,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: 3,
  },
  mouthFeelEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  mouthFeelText: {
    fontSize: 13,
    lineHeight: 19,
  },
  /* Inline Speak & Check + Compact A->B Voice Check */
  inlineSpeakSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm + 2,
    gap: 6,
  },
  speakActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cancelRecBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  speakBtnWrap: {
    flex: 1,
    minWidth: 0,
  },
  speakCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  speakCheckBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  demoCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  demoCheckBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  speakMicroHint: {
    fontSize: 11,
    textAlign: 'center',
  },
  speechErrorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: Spacing.sm + 2,
    borderRadius: Radius.md,
  },
  speechErrorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  voiceCheckCard: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  abControlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  abPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  abPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  coachBody: {
    gap: Spacing.sm,
  },
  coachHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  coachHeaderIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  coachTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: Fonts?.serif,
    flexShrink: 1,
  },
  offlinePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  offlinePillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  heardRow: {
    borderRadius: Radius.sm + 2,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    gap: 3,
  },
  heardMicroLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  coachFeedbackText: {
    fontSize: 13,
    lineHeight: 19,
  },
  rhythmTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm + 2,
  },
  rhythmTipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  spotlightsStack: {
    gap: Spacing.xs + 2,
  },
  spotlightBox: {
    borderRadius: Radius.sm + 2,
    padding: Spacing.sm + 2,
    gap: 6,
  },
  spotlightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  spotlightLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  hearSpotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    maxWidth: 170,
  },
  hearSpotBtnText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  spotlightCueText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  naturalVariantBox: {
    borderRadius: Radius.sm + 2,
    padding: Spacing.sm + 2,
    gap: 4,
  },
  naturalVariantLabel: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  /* Conjugation Muscle Card Styles */
  conjTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  conjMetaPills: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  infinitivePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    maxWidth: '100%',
  },
  infinitivePillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tenseBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    maxWidth: '100%',
  },
  tenseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pronounRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pronounLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  pronounChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    flexShrink: 1,
  },
  pronounChipText: {
    fontSize: 13,
    fontWeight: '800',
  },
  conjPromptWrap: {
    paddingVertical: Spacing.sm,
  },
  conjPromptSentence: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    lineHeight: 32,
  },
  conjBlankInline: {
    fontWeight: '800',
    borderRadius: 6,
    overflow: 'hidden',
  },
  conjMeaningHint: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  answerCalloutRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  answerPill: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    maxWidth: '100%',
  },
  answerPronoun: {
    fontSize: 14,
    fontWeight: '600',
  },
  answerFormText: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: Fonts?.serif,
  },
  conjFullSentenceWrap: {
    paddingVertical: 2,
  },
  conjBackMeaning: {
    fontSize: 13.5,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  patternBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  patternHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  patternTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  patternChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  patternChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  patternChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  /* Toast + One-Thumb Footer (Familiarity + Stepper) */
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  toastText: {
    fontSize: 12,
    fontWeight: '600',
  },
  oneThumbFooter: {
    gap: Spacing.sm,
  },
  confidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  confidenceBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
  },
  confidenceBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  stepperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepperBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  shuffleBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
