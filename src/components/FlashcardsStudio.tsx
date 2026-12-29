import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  type GestureResponderEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Reanimated from 'react-native-reanimated';

import { FuriganaText } from '@/components/FuriganaText';
import { EXPAND_ENTERING, EXPAND_EXITING } from '@/components/Motion';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack, getPenpalAccent } from '@/languages/registry';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type {
  ConjugationCard,
  LanguageCode,
  PhraseFamiliarity,
  SavedPhrase,
  TextSegment,
  VocabFlashcard,
} from '@/types/penpal';

type SubDeckMode = 'vocab' | 'conjugation';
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

interface FlashcardsStudioProps {
  language?: LanguageCode;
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

export function FlashcardsStudio({ language: propLanguage }: FlashcardsStudioProps = {}) {
  const { colors, isDark } = useTheme();
  const { ui } = useI18n();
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

  const conjugationCards: ConjugationCard[] = useMemo(
    () => pack.conjugationCards ?? [],
    [pack.conjugationCards],
  );
  const hasConjugationDeck = conjugationCards.length > 0;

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

  const liveConjById = useMemo(() => {
    const map = new Map<string, ConjugationCard>();
    for (const card of conjugationCards) {
      map.set(card.id, card);
    }
    return map;
  }, [conjugationCards]);

  // Local session queues so "Again soon" re-queues cleanly 2 spots ahead and saving doesn't jump cards.
  const [vocabQueue, setVocabQueue] = useState<string[]>(() =>
    liveVocabDeck.map((c) => c.key),
  );
  const [vocabIndex, setVocabIndex] = useState(0);

  const [conjQueue, setConjQueue] = useState<string[]>(() =>
    conjugationCards.map((c) => c.id),
  );
  const [conjIndex, setConjIndex] = useState(0);

  const [isFlipped, setIsFlipped] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [sessionToast, setSessionToast] = useState<string | null>(null);

  const lastLanguageRef = useRef<LanguageCode>(language);
  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flipAnim = useRef(new Animated.Value(1)).current;
  const flipRotateAnim = useRef(new Animated.Value(0)).current;
  const isFlippingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      void stopAllAudioPlayback();
    };
  }, []);

  // Reset sub-deck and queues cleanly when switching languages.
  useEffect(() => {
    const vocabKeys = liveVocabDeck.map((c) => c.key);
    const conjIds = conjugationCards.map((c) => c.id);

    if (lastLanguageRef.current !== language) {
      lastLanguageRef.current = language;
      if (!hasConjugationDeck) {
        setSubDeck('vocab');
      }
      setVocabQueue(vocabKeys);
      setVocabIndex(0);
      setConjQueue(conjIds);
      setConjIndex(0);
      setIsFlipped(false);
      setPlayingKey(null);
      setSessionToast(null);
      void stopAllAudioPlayback();
      return;
    }

    // Reconcile newly added/removed phrases without disturbing current card position.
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
  }, [conjugationCards, hasConjugationDeck, language, liveVocabDeck]);

  const orderedVocabDeck = useMemo(() => {
    const out: UnifiedVocabCard[] = [];
    for (const key of vocabQueue) {
      const card = liveVocabByKey.get(key);
      if (card) out.push(card);
    }
    return out.length > 0 ? out : liveVocabDeck;
  }, [liveVocabByKey, liveVocabDeck, vocabQueue]);

  const orderedConjDeck = useMemo(() => {
    const out: ConjugationCard[] = [];
    for (const id of conjQueue) {
      const card = liveConjById.get(id);
      if (card) out.push(card);
    }
    return out.length > 0 ? out : conjugationCards;
  }, [conjQueue, conjugationCards, liveConjById]);

  const activeSubDeck: SubDeckMode = hasConjugationDeck ? subDeck : 'vocab';
  const safeVocabIndex =
    orderedVocabDeck.length > 0 ? Math.min(vocabIndex, orderedVocabDeck.length - 1) : 0;
  const safeConjIndex =
    orderedConjDeck.length > 0 ? Math.min(conjIndex, orderedConjDeck.length - 1) : 0;

  const currentVocabCard = orderedVocabDeck[safeVocabIndex];
  const currentConjCard = orderedConjDeck[safeConjIndex];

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

  const getConjFamiliarity = (card: ConjugationCard): PhraseFamiliarity | undefined =>
    cardFamMap[card.id];

  const vocabNaturalCount = useMemo(() => {
    let count = 0;
    for (const card of orderedVocabDeck) {
      const fam = card.phraseId
        ? phrases.find((p) => p.id === card.phraseId)?.familiarity ??
          (card.curatedId ? cardFamMap[card.curatedId] : undefined)
        : cardFamMap[card.cardId];
      if (fam === 'natural') count += 1;
    }
    return count;
  }, [cardFamMap, orderedVocabDeck, phrases]);

  const conjNaturalCount = useMemo(
    () => orderedConjDeck.filter((card) => cardFamMap[card.id] === 'natural').length,
    [cardFamMap, orderedConjDeck],
  );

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

  const triggerFlipAnimation = () => {
    flipRotateAnim.setValue(0);
    flipAnim.setValue(0.95);
    Animated.spring(flipAnim, {
      toValue: 1,
      friction: 8,
      tension: 130,
      useNativeDriver: true,
    }).start();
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

  const handleSpeak = async (text: string, key: string, rate = 0.94) => {
    if (playingKey === key) {
      await stopAllAudioPlayback();
      setPlayingKey(null);
      return;
    }

    setPlayingKey(key);
    await speakWithDeviceVoice(text, language, {
      rate,
      onFinish: () => {
        if (isMountedRef.current) {
          setPlayingKey((prev) => (prev === key ? null : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current) {
        setPlayingKey((prev) => (prev === key ? null : prev));
      }
    });
  };

  const handleSwitchSubDeck = (next: SubDeckMode) => {
    if (next === activeSubDeck) return;
    void stopAllAudioPlayback();
    setPlayingKey(null);
    setIsFlipped(false);
    setSessionToast(null);
    setSubDeck(next);
  };

  const handleToggleDirection = () => {
    void stopAllAudioPlayback();
    setPlayingKey(null);
    setIsFlipped(false);
    setDirection((prev) => (prev === 'target-first' ? 'meaning-first' : 'target-first'));
  };

  const handleStep = (delta: number) => {
    void stopAllAudioPlayback();
    setPlayingKey(null);
    setIsFlipped(false);
    if (activeSubDeck === 'vocab') {
      if (orderedVocabDeck.length <= 1) return;
      setVocabIndex((prev) => (prev + delta + orderedVocabDeck.length) % orderedVocabDeck.length);
    } else {
      if (orderedConjDeck.length <= 1) return;
      setConjIndex((prev) => (prev + delta + orderedConjDeck.length) % orderedConjDeck.length);
    }
    triggerFlipAnimation();
  };

  const handleShuffle = () => {
    void stopAllAudioPlayback();
    setPlayingKey(null);
    setIsFlipped(false);
    if (activeSubDeck === 'vocab') {
      setVocabQueue(shuffleStrings(orderedVocabDeck.map((c) => c.key)));
      setVocabIndex(0);
    } else {
      setConjQueue(shuffleStrings(orderedConjDeck.map((c) => c.id)));
      setConjIndex(0);
    }
    showToast('Deck shuffled gently');
    triggerFlipAnimation();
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
      // Currently at the last card: wrap to start and place this card 2 spots in.
      const insertAt = Math.min(2, withoutCurrent.length);
      const nextQueue = [...withoutCurrent];
      nextQueue.splice(insertAt, 0, currentKey);
      return { nextQueue, nextIndex: 0 };
    }
    // Stay at `idx` (which now points to the following card) and insert currentKey 2 cards ahead.
    const insertAt = Math.min(idx + 2, withoutCurrent.length);
    const nextQueue = [...withoutCurrent];
    nextQueue.splice(insertAt, 0, currentKey);
    return { nextQueue, nextIndex: idx };
  };

  const handleConfidenceAction = (action: 'again' | 'getting' | 'got') => {
    void stopAllAudioPlayback();
    setPlayingKey(null);

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(
        action === 'got'
          ? Haptics.ImpactFeedbackStyle.Light
          : Haptics.ImpactFeedbackStyle.Soft,
      ).catch(() => {});
    }

    if (activeSubDeck === 'vocab' && currentVocabCard) {
      const existingFam = getVocabFamiliarity(currentVocabCard);

      const persistVocabFamiliarity = (nextFam: PhraseFamiliarity) => {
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
        if (!existingFam) {
          persistVocabFamiliarity('new');
        }
        const currentKeys = orderedVocabDeck.map((c) => c.key);
        const { nextQueue, nextIndex } = requeueTwoAhead(currentKeys, safeVocabIndex);
        setVocabQueue(nextQueue);
        setVocabIndex(nextIndex);
        setIsFlipped(false);
        showToast(
          currentKeys.length > 1
            ? 'Tucked back in 2 cards ahead'
            : 'Keep looping this one anytime',
        );
        triggerFlipAnimation();
        return;
      }

      persistVocabFamiliarity(action === 'got' ? 'natural' : 'warming_up');
      if (orderedVocabDeck.length > 1) {
        setVocabIndex((prev) => (prev + 1) % orderedVocabDeck.length);
      }
      setIsFlipped(false);
      showToast(action === 'got' ? 'Marked as feeling natural' : 'Marked as warming up');
      triggerFlipAnimation();
      return;
    }

    if (activeSubDeck === 'conjugation' && currentConjCard) {
      const existingFam = getConjFamiliarity(currentConjCard);

      if (action === 'again') {
        if (!existingFam) {
          updateCardFamiliarity(language, currentConjCard.id, 'new');
        }
        const currentIds = orderedConjDeck.map((c) => c.id);
        const { nextQueue, nextIndex } = requeueTwoAhead(currentIds, safeConjIndex);
        setConjQueue(nextQueue);
        setConjIndex(nextIndex);
        setIsFlipped(false);
        showToast(
          currentIds.length > 1
            ? 'Tucked back in 2 cards ahead'
            : 'Keep looping this one anytime',
        );
        triggerFlipAnimation();
        return;
      }

      updateCardFamiliarity(
        language,
        currentConjCard.id,
        action === 'got' ? 'natural' : 'warming_up',
      );
      if (orderedConjDeck.length > 1) {
        setConjIndex((prev) => (prev + 1) % orderedConjDeck.length);
      }
      setIsFlipped(false);
      showToast(action === 'got' ? 'Feels natural!' : 'Getting the rhythm!');
      triggerFlipAnimation();
    }
  };

  const renderFamiliarityBadge = (familiarity?: PhraseFamiliarity) => {
    const label =
      familiarity === 'natural'
        ? 'Feels natural'
        : familiarity === 'warming_up'
          ? 'Warming up'
          : 'New';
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

  const deckCount =
    activeSubDeck === 'vocab' ? orderedVocabDeck.length : orderedConjDeck.length;
  const activeIndex = activeSubDeck === 'vocab' ? safeVocabIndex : safeConjIndex;
  const naturalCount = activeSubDeck === 'vocab' ? vocabNaturalCount : conjNaturalCount;

  const currentVocabSaved = currentVocabCard
    ? isPhraseSaved(language, currentVocabCard.frontText)
    : false;
  const currentVocabFam = currentVocabCard ? getVocabFamiliarity(currentVocabCard) : undefined;
  const currentConjFam = currentConjCard ? getConjFamiliarity(currentConjCard) : undefined;

  return (
    <View style={styles.container}>
      {/* Optional Sub-Deck Toggle (rendered ONLY for inflected languages with conjugationCards) */}
      {hasConjugationDeck ? (
        <View
          style={[
            styles.subDeckBar,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Pressable
            onPress={() => handleSwitchSubDeck('vocab')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSubDeck === 'vocab' }}
            style={[
              styles.subDeckPill,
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
              size={14}
              color={activeSubDeck === 'vocab' ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.subDeckPillText,
                { color: activeSubDeck === 'vocab' ? colors.text : colors.textSecondary },
              ]}
              numberOfLines={1}>
              Vocab & Phrases
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleSwitchSubDeck('conjugation')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSubDeck === 'conjugation' }}
            style={[
              styles.subDeckPill,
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
              size={14}
              color={activeSubDeck === 'conjugation' ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.subDeckPillText,
                { color: activeSubDeck === 'conjugation' ? colors.text : colors.textSecondary },
              ]}
              numberOfLines={1}>
              Conjugation Muscle
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Top Progress + Direction Controls */}
      <View style={styles.controlsRow}>
        <Text style={[styles.progressText, { color: colors.textSecondary }]} numberOfLines={1}>
          Card {deckCount > 0 ? activeIndex + 1 : 0} of {deckCount} · {naturalCount} feel natural
        </Text>

        {activeSubDeck === 'vocab' ? (
          <Pressable
            onPress={handleToggleDirection}
            accessibilityRole="button"
            accessibilityLabel="Switch flashcard front side"
            style={({ pressed }) => [
              styles.directionPill,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
                opacity: pressed ? 0.82 : 1,
              },
            ]}>
            <Ionicons name="swap-horizontal" size={13} color={accent} />
            <Text style={[styles.directionPillText, { color: colors.text }]} numberOfLines={1}>
              {direction === 'target-first' ? 'Target → Meaning' : 'Meaning → Target'}
            </Text>
          </Pressable>
        ) : (
          <View style={[styles.reflexPill, { backgroundColor: accentSoft }]}>
            <Ionicons name="mic-outline" size={12} color={accent} />
            <Text style={[styles.reflexPillText, { color: accent }]}>
              {ui.practice.spokenReflex}
            </Text>
          </View>
        )}
      </View>

      {/* Tactile Paper Flip Card */}
      {activeSubDeck === 'vocab' && currentVocabCard ? (
        <Animated.View style={flipCardAnimatedStyle}>
          <Pressable
            onPress={handleToggleFlip}
            accessibilityRole="button"
            accessibilityLabel={
              isFlipped ? 'Flashcard back. Tap to flip to front.' : 'Flashcard front. Tap to flip.'
            }
            style={({ pressed }) => [
              styles.paperCard,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: isFlipped ? `${accent}50` : colors.border,
                borderTopColor: accent,
                shadowColor: colors.shadow,
                opacity: pressed ? 0.97 : 1,
              },
            ]}>
            {/* Card Header */}
            <View style={styles.cardTopRow}>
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
                  ]}>
                  {currentVocabCard.source === 'phrasebook'
                    ? 'Your phrasebook'
                    : `With ${penpal.name}`}
                </Text>
              </View>

              {renderFamiliarityBadge(currentVocabFam)}
            </View>

            {/* Card Face Content */}
            {(!isFlipped && direction === 'target-first') ||
            (isFlipped && direction === 'meaning-first') ? (
              <View style={styles.cardMainBody}>
                <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
                  {isFlipped
                    ? `IN ${penpal.languageLabel.toUpperCase()} · TAP ANY WORD`
                    : 'TAP ANY WORD TO HEAR IT'}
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
                  <Pressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentVocabCard.frontText, 'vocab-normal', 0.94);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen to ${currentVocabCard.frontText}`}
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
                      {playingKey === 'vocab-normal' ? 'Stop' : '1.0× Listen'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentVocabCard.frontText, 'vocab-slow', 0.72);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen slowly to ${currentVocabCard.frontText}`}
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
                      {playingKey === 'vocab-slow' ? 'Stop' : '0.75× Slow'}
                    </Text>
                  </Pressable>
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
                            borderColor: colors.border,
                          },
                        ]}>
                        <View style={styles.exampleHeader}>
                          <Text style={[styles.exampleEyebrow, { color: accent }]}>
                            IN REAL SPEECH
                          </Text>
                          <Pressable
                            onPress={(e) => {
                              stopWebPropagation(e);
                              void handleSpeak(
                                currentVocabCard.exampleText!,
                                'vocab-example',
                                0.9,
                              );
                            }}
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
                              {playingKey === 'vocab-example' ? 'Stop' : 'Listen'}
                            </Text>
                          </Pressable>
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
                      <Pressable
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
                        style={[
                          styles.savePhraseBtn,
                          {
                            backgroundColor: currentVocabSaved
                              ? accentSoft
                              : colors.backgroundElement,
                            borderColor: currentVocabSaved ? `${accent}45` : 'transparent',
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
                          {currentVocabSaved ? 'Saved in Phrasebook' : 'Save to Phrasebook'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : !isFlipped && direction === 'meaning-first' ? (
              <View style={styles.cardMainBody}>
                <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
                  HOW WOULD YOU SAY THIS?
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
                  <Pressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentVocabCard.frontText, 'vocab-back-echo', 0.92);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Hear ${currentVocabCard.frontText}`}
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
                  </Pressable>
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
                        borderColor: colors.border,
                      },
                    ]}>
                    <View style={styles.exampleHeader}>
                      <Text style={[styles.exampleEyebrow, { color: accent }]}>
                        IN REAL SPEECH
                      </Text>
                      <Pressable
                        onPress={(e) => {
                          stopWebPropagation(e);
                          void handleSpeak(currentVocabCard.exampleText!, 'vocab-example', 0.9);
                        }}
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
                          {playingKey === 'vocab-example' ? 'Stop' : 'Listen'}
                        </Text>
                      </Pressable>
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
                  <Pressable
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
                    style={[
                      styles.savePhraseBtn,
                      {
                        backgroundColor: currentVocabSaved
                          ? accentSoft
                          : colors.backgroundElement,
                        borderColor: currentVocabSaved ? `${accent}45` : 'transparent',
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
                      {currentVocabSaved ? 'Saved in Phrasebook' : 'Save to Phrasebook'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            {/* Flip Footer Cue */}
            <View style={[styles.flipFooter, { borderTopColor: colors.border }]}>
              <Ionicons name="repeat-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.flipFooterText, { color: colors.textMuted }]}>
                {isFlipped
                  ? 'Tap card to flip back'
                  : direction === 'meaning-first'
                    ? 'Say it aloud, then tap card to flip'
                    : 'Tap card to flip'}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      ) : activeSubDeck === 'conjugation' && currentConjCard ? (
        /* Conjugation Muscle Flip Card */
        <Animated.View style={flipCardAnimatedStyle}>
          <Pressable
            onPress={handleToggleFlip}
            accessibilityRole="button"
            accessibilityLabel={
              isFlipped
                ? 'Conjugation card back. Tap to flip to front.'
                : 'Conjugation card front. Say it aloud then tap to flip.'
            }
            style={({ pressed }) => [
              styles.paperCard,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: isFlipped ? `${accent}50` : colors.border,
                borderTopColor: accent,
                shadowColor: colors.shadow,
                opacity: pressed ? 0.97 : 1,
              },
            ]}>
            {/* Top Infinitive + Tense + Familiarity Row */}
            <View style={styles.conjTopRow}>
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
              {renderFamiliarityBadge(currentConjFam)}
            </View>

            {!isFlipped ? (
              <View style={styles.cardMainBody}>
                <View style={styles.pronounRow}>
                  <Text style={[styles.pronounLabel, { color: colors.textMuted }]}>
                    SPEAKER CUE
                  </Text>
                  <View
                    style={[
                      styles.pronounChip,
                      { backgroundColor: accent },
                    ]}>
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
                  <View style={[styles.answerPill, { backgroundColor: accentSoft, borderColor: `${accent}45` }]}>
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
                  <Pressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentConjCard.fullSentence, 'conj-normal', 0.94);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen to ${currentConjCard.fullSentence}`}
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
                      {playingKey === 'conj-normal' ? 'Stop' : '1.0× Listen'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={(e) => {
                      stopWebPropagation(e);
                      void handleSpeak(currentConjCard.fullSentence, 'conj-slow', 0.72);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen slowly to ${currentConjCard.fullSentence}`}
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
                      {playingKey === 'conj-slow' ? 'Stop' : '0.75× Slow'}
                    </Text>
                  </Pressable>
                </View>

                {/* Hear the Pattern Row */}
                {currentConjCard.miniPattern.length > 0 ? (
                  <View
                    style={[
                      styles.patternBox,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}>
                    <View style={styles.patternHeader}>
                      <Ionicons name="musical-notes-outline" size={13} color={accent} />
                      <Text style={[styles.patternTitle, { color: accent }]}>
                        HEAR THE PATTERN · TAP ANY FORM
                      </Text>
                    </View>
                    <View style={styles.patternChipsRow}>
                      {currentConjCard.miniPattern.map((form, idx) => {
                        const chipKey = `pattern-${currentConjCard.id}-${idx}`;
                        const isSpeaking = playingKey === chipKey;
                        const formTokens = form
                          .toLowerCase()
                          .split(/[\s’'.,!?;:]+/)
                          .filter(Boolean);
                        const matchesAnswer = formTokens.includes(
                          currentConjCard.answerForm.toLowerCase().trim(),
                        );
                        return (
                          <Pressable
                            key={chipKey}
                            onPress={(e) => {
                              stopWebPropagation(e);
                              void handleSpeak(form, chipKey, 0.88);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Hear ${form}`}
                            style={({ pressed }) => [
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
                                opacity: pressed ? 0.85 : 1,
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
                          </Pressable>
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
                {isFlipped ? 'Tap card to flip back' : 'Say it aloud, then tap to flip'}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}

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

      {/* Organic Confidence Actions */}
      <View
        style={[
          styles.confidenceCard,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
          },
        ]}>
        <Text style={[styles.confidenceHeading, { color: colors.textSecondary }]}>
          {isFlipped ? 'How did that feel?' : 'Tap the card to flip, or mark anytime'}
        </Text>

        <View style={styles.confidenceRow}>
          <Pressable
            onPress={() => handleConfidenceAction('again')}
            accessibilityRole="button"
            accessibilityLabel="Practice again soon"
            style={({ pressed }) => [
              styles.confidenceBtn,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.borderStrong,
                opacity: pressed ? 0.84 : 1,
              },
            ]}>
            <Ionicons name="refresh-outline" size={15} color={colors.text} />
            <Text style={[styles.confidenceBtnText, { color: colors.text }]} numberOfLines={1}>
              Again soon
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleConfidenceAction('getting')}
            accessibilityRole="button"
            accessibilityLabel="Getting it"
            style={({ pressed }) => [
              styles.confidenceBtn,
              {
                backgroundColor: colors.amberSoft,
                borderColor: `${colors.amber}45`,
                opacity: pressed ? 0.84 : 1,
              },
            ]}>
            <Ionicons name="sunny-outline" size={15} color={colors.amber} />
            <Text style={[styles.confidenceBtnText, { color: colors.amber }]} numberOfLines={1}>
              Getting it
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleConfidenceAction('got')}
            accessibilityRole="button"
            accessibilityLabel="Got it"
            style={({ pressed }) => [
              styles.confidenceBtn,
              {
                backgroundColor: colors.sageSoft,
                borderColor: `${colors.sage}50`,
                opacity: pressed ? 0.84 : 1,
              },
            ]}>
            <Ionicons name="checkmark-circle-outline" size={15} color={colors.sage} />
            <Text style={[styles.confidenceBtnText, { color: colors.sage }]} numberOfLines={1}>
              Got it
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Subtle Prev / Shuffle / Next Navigation */}
      <View style={styles.stepperRow}>
        <Pressable
          onPress={() => handleStep(-1)}
          accessibilityRole="button"
          accessibilityLabel="Previous card"
          style={[
            styles.stepperBtn,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
            },
          ]}>
          <Ionicons name="chevron-back" size={16} color={colors.text} />
          <Text style={[styles.stepperBtnText, { color: colors.text }]}>
            {ui.common.previous}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleShuffle}
          accessibilityRole="button"
          accessibilityLabel="Shuffle deck"
          style={[
            styles.shuffleBtn,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
            },
          ]}>
          <Ionicons name="shuffle-outline" size={15} color={colors.textSecondary} />
          <Text style={[styles.shuffleBtnText, { color: colors.textSecondary }]}>
            {ui.common.shuffle}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleStep(1)}
          accessibilityRole="button"
          accessibilityLabel="Next card"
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
          <Ionicons name="chevron-forward" size={16} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  subDeckBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  subDeckPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.sm + 2,
  },
  subDeckPillText: {
    fontSize: 12,
    fontWeight: '700',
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
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  directionPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reflexPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  reflexPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  paperCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderTopWidth: 4,
    padding: Spacing.lg,
    gap: Spacing.md,
    minHeight: 270,
    justifyContent: 'space-between',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  famBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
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
    paddingVertical: 10,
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
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  audioSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  backDetailsStack: {
    gap: Spacing.md,
    paddingTop: Spacing.xs,
  },
  exampleBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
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
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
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
  /* Conjugation Muscle Card Styles */
  conjTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  conjMetaPills: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  infinitivePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  infinitivePillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tenseBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  tenseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pronounRow: {
    flexDirection: 'row',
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
  },
  pronounChipText: {
    fontSize: 13,
    fontWeight: '800',
  },
  conjPromptWrap: {
    paddingVertical: Spacing.sm,
  },
  conjPromptSentence: {
    fontSize: 23,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    lineHeight: 33,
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
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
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
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  patternBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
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
  /* Toast + Confidence + Stepper */
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  toastText: {
    fontSize: 12,
    fontWeight: '600',
  },
  confidenceCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  confidenceHeading: {
    fontSize: 12,
    fontWeight: '600',
  },
  confidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  confidenceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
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
    paddingTop: Spacing.xs,
  },
  stepperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  stepperBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  shuffleBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
