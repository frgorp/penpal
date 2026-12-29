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
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PracticeCoachingCard } from '@/components/EchoStudio';
import { FuriganaText } from '@/components/FuriganaText';
import {
  AnimatedProgressBar,
  DirectionalCardSlide,
  RoundCompletePostcard,
  TactilePressable,
} from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS, supportsRubyReadings } from '@/constants/penpals';
import { buildPracticeDeck, getOfflineEchoDemoCoach } from '@/constants/practiceData';
import { Fonts, getPaperCardShadow, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { readAudioUriAsBase64 } from '@/services/audioFiles';
import { evaluateSpokenPracticeWithGemini } from '@/services/geminiPractice';
import { playAudioUri, speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type {
  EchoCoachResponse,
  EchoPracticeItem,
  NativeLanguageCode,
  PhraseFamiliarity,
  TextSegment,
} from '@/types/penpal';
import { inferLivePenpalExpression } from '@/utils/avatarExpression';

const NON_SPOKEN_REGEX = /^[\s.,!?;:¿¡()«»「」『』、。！？…—–-]+$/;

function formatTimer(millis: number): string {
  const totalSeconds = Math.max(0, Math.floor(millis / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function phraseKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Extracts a gentle opening chunk (first word or short phrase opening) for the Recall hint.
 */
function getOpeningHintSegments(item: EchoPracticeItem): TextSegment[] {
  const segments = item.segments.length > 0 ? item.segments : [{ text: item.text }];
  const meaningfulIndices: number[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    if (!NON_SPOKEN_REGEX.test(segments[i].text)) {
      meaningfulIndices.push(i);
    }
  }
  if (meaningfulIndices.length <= 1) {
    const first = item.text.trim();
    const sliceLen = Math.max(1, Math.min(2, Math.ceil(first.length / 3)));
    return [{ text: first.slice(0, sliceLen) }];
  }

  const firstIdx = meaningfulIndices[0];
  const firstText = segments[firstIdx].text.trim();
  const isSpaceSeparated = !supportsRubyReadings(item.language);
  const takeSecond =
    meaningfulIndices.length >= 4 &&
    ((isSpaceSeparated && firstText.length <= 3) ||
      (!isSpaceSeparated && firstText.length === 1));

  const endIdx = takeSecond ? meaningfulIndices[1] : firstIdx;
  return segments.slice(0, endIdx + 1);
}

interface RecallDeckProps {
  nativeLanguage?: NativeLanguageCode;
  practiceDeck?: EchoPracticeItem[];
  adaptiveKey?: string;
}

export function RecallDeck({
  nativeLanguage,
  practiceDeck,
  adaptiveKey,
}: RecallDeckProps = {}) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    settings,
    activeLanguage,
    phrases,
    learnerMemory,
    isPhraseSaved,
    toggleSavedPhrase,
    updatePhraseFamiliarity,
  } = usePenpal();

  const penpal = PENPALS[activeLanguage];
  const accent = getPenpalAccent(activeLanguage, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const hasApiKey = settings.geminiApiKey.trim().length > 0;

  const activeLevel = settings.levels[activeLanguage] ?? 'seedling';
  const weakSoundHints = useMemo(
    () => learnerMemory[activeLanguage]?.weakSoundHints ?? [],
    [activeLanguage, learnerMemory],
  );
  const liveDeck = useMemo(
    () =>
      practiceDeck ??
      buildPracticeDeck(activeLanguage, phrases, {
        level: activeLevel,
        weakSoundHints,
      }),
    [activeLanguage, activeLevel, phrases, practiceDeck, weakSoundHints],
  );
  const resolvedAdaptiveKey =
    adaptiveKey ?? `${activeLanguage}|${activeLevel}|${weakSoundHints.join('|')}`;

  // Stabilize order by normalized text key so saving or updating familiarity keeps the card pinned.
  const [orderedKeys, setOrderedKeys] = useState<string[]>(() =>
    liveDeck.map((item) => phraseKey(item.text)),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [roundComplete, setRoundComplete] = useState(false);
  const [slideDirection, setSlideDirection] = useState<-1 | 0 | 1>(0);
  const [localFamiliarity, setLocalFamiliarity] = useState<Record<string, PhraseFamiliarity>>({});
  const lastAdaptiveKeyRef = useRef<string>(resolvedAdaptiveKey);

  const liveByKey = useMemo(() => {
    const map = new Map<string, EchoPracticeItem>();
    for (const item of liveDeck) {
      map.set(phraseKey(item.text), item);
    }
    return map;
  }, [liveDeck]);

  useEffect(() => {
    const liveKeys = liveDeck.map((item) => phraseKey(item.text));
    if (lastAdaptiveKeyRef.current !== resolvedAdaptiveKey) {
      lastAdaptiveKeyRef.current = resolvedAdaptiveKey;
      setOrderedKeys(liveKeys);
      setCurrentIndex(0);
      setSlideDirection(0);
      setRoundComplete(false);
      return;
    }

    setOrderedKeys((prev) => {
      const liveKeySet = new Set(liveKeys);
      const kept = prev.filter((k) => liveKeySet.has(k));
      const keptSet = new Set(kept);
      const added = liveKeys.filter((k) => !keptSet.has(k));
      if (added.length === 0 && kept.length === prev.length) {
        return prev;
      }
      return [...added, ...kept];
    });
  }, [liveDeck, resolvedAdaptiveKey]);

  const deck = useMemo(() => {
    const ordered: EchoPracticeItem[] = [];
    for (const key of orderedKeys) {
      const found = liveByKey.get(key);
      if (found) ordered.push(found);
    }
    return ordered.length > 0 ? ordered : liveDeck;
  }, [liveByKey, liveDeck, orderedKeys]);

  const safeIndex = deck.length > 0 ? Math.min(currentIndex, deck.length - 1) : 0;
  const currentItem = deck[safeIndex] ?? liveDeck[0];
  const currentItemKey = currentItem ? phraseKey(currentItem.text) : '';

  const matchedSavedPhrase = useMemo(() => {
    if (!currentItem) return undefined;
    if (currentItem.phraseId) {
      const byId = phrases.find((p) => p.id === currentItem.phraseId);
      if (byId) return byId;
    }
    const normalized = currentItem.text.trim();
    return phrases.find(
      (p) => p.language === activeLanguage && p.text.trim() === normalized,
    );
  }, [activeLanguage, currentItem, phrases]);

  const [revealStage, setRevealStage] = useState<'hidden' | 'hint' | 'revealed'>('hidden');
  const [playingMode, setPlayingMode] = useState<'none' | 'penpal' | 'slow' | 'user'>('none');
  const [userRecordingUri, setUserRecordingUri] = useState<string | null>(null);
  const [userDurationMs, setUserDurationMs] = useState(0);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [coachResponse, setCoachResponse] = useState<EchoCoachResponse | null>(null);
  const [isOfflinePreview, setIsOfflinePreview] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 120);
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const isRecording = isRecordingLocal || recorderState.isRecording;
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;

  const recallExpression = useMemo(
    () =>
      inferLivePenpalExpression({
        isRecording,
        isProcessing: isEvaluating,
        isPlayingAudio: playingMode === 'penpal' || playingMode === 'slow',
        spottedWord: Boolean(coachResponse),
      }),
    [coachResponse, isEvaluating, isRecording, playingMode],
  );

  const isMountedRef = useRef(true);
  const recordingStartRef = useRef(0);
  const requestSeqRef = useRef(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestSeqRef.current += 1;
      void stopAllAudioPlayback();
      if (isRecordingRef.current) {
        void recorder.stop().catch(() => {});
        if (Platform.OS !== 'web') {
          void setAudioModeAsync({
            allowsRecording: false,
            playsInSilentMode: true,
          }).catch(() => {});
        }
      }
    };
  }, [recorder]);

  useEffect(() => {
    requestSeqRef.current += 1;
    setRevealStage('hidden');
    setPlayingMode('none');
    setUserRecordingUri(null);
    setUserDurationMs(0);
    setIsEvaluating(false);
    setCoachResponse(null);
    setIsOfflinePreview(false);
    setErrorBanner(null);
  }, [currentItemKey, activeLanguage]);

  const recorderDurationRef = useRef<number>(0);
  recorderDurationRef.current = recorderState.durationMillis ?? 0;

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
          toValue: 1.18,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 650,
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

  const hintSegments = useMemo(
    () => (currentItem ? getOpeningHintSegments(currentItem) : []),
    [currentItem],
  );

  const handlePlayPenpal = async (slow = false) => {
    if (!currentItem) return;
    const requested = slow ? 'slow' : 'penpal';
    if (playingMode === requested) {
      await stopAllAudioPlayback();
      setPlayingMode('none');
      return;
    }

    setPlayingMode(requested);
    await speakWithDeviceVoice(currentItem.text, activeLanguage, {
      rate: slow ? 0.72 : 0.94,
      onFinish: () => {
        if (isMountedRef.current) {
          setPlayingMode((prev) => (prev === requested ? 'none' : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current) setPlayingMode('none');
    });
  };

  const handlePlayUserRecording = async () => {
    if (!userRecordingUri) return;
    if (playingMode === 'user') {
      await stopAllAudioPlayback();
      setPlayingMode('none');
      return;
    }

    setPlayingMode('user');
    await playAudioUri(userRecordingUri, {
      rate: 1.0,
      onFinish: () => {
        if (isMountedRef.current) {
          setPlayingMode((prev) => (prev === 'user' ? 'none' : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current) setPlayingMode('none');
    });
  };

  const handleHint = () => {
    if (!currentItem || revealStage === 'revealed') return;
    setRevealStage('hint');
    const hintText = hintSegments.map((s) => s.text).join('').trim();
    if (hintText) {
      setPlayingMode('penpal');
      void speakWithDeviceVoice(hintText, activeLanguage, {
        rate: 0.84,
        onFinish: () => {
          if (isMountedRef.current) {
            setPlayingMode((prev) => (prev === 'penpal' ? 'none' : prev));
          }
        },
      }).catch(() => {
        if (isMountedRef.current) setPlayingMode('none');
      });
    }
  };

  const handleRevealAndHear = () => {
    if (!currentItem) return;
    setRevealStage('revealed');
    void handlePlayPenpal(false);
  };

  const startRecording = async () => {
    if (isEvaluating || isRecording || !currentItem) return;
    setErrorBanner(null);

    try {
      await stopAllAudioPlayback();
      setPlayingMode('none');

      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setErrorBanner(ui.recall.micPermissionError);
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
      recordingStartRef.current = Date.now();
      recorder.record();
      setIsRecordingLocal(true);
    } catch (err) {
      setIsRecordingLocal(false);
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
      }
      const msg = err instanceof Error ? err.message : ui.dock.startRecordingError;
      setErrorBanner(msg);
    }
  };

  const stopRecording = async (discard = false) => {
    if (!isRecording) return;

    const measuredDuration = Math.max(
      recorderState.durationMillis || 0,
      Date.now() - recordingStartRef.current,
    );

    setIsRecordingLocal(false);
    try {
      await recorder.stop();
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
        await Haptics.notificationAsync(
          discard
            ? Haptics.NotificationFeedbackType.Warning
            : Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
      }

      if (discard || !currentItem) return;

      const uri = recorder.uri;
      if (!uri) {
        setErrorBanner(ui.echo.emptyRecordingError);
        return;
      }

      if (measuredDuration < 350) {
        setErrorBanner(ui.recall.shortRecordingError);
        return;
      }

      setUserRecordingUri(uri);
      setUserDurationMs(measuredDuration);
      setErrorBanner(null);

      if (!hasApiKey) {
        return;
      }

      const seq = ++requestSeqRef.current;
      setIsEvaluating(true);
      setIsOfflinePreview(false);

      try {
        const encoded = await readAudioUriAsBase64(uri);
        const result = await evaluateSpokenPracticeWithGemini({
          apiKey: settings.geminiApiKey,
          model: settings.chatModel,
          language: activeLanguage,
          targetText: currentItem.text,
          targetMeaning: currentItem.meaning,
          mode: 'recall',
          audioBase64: encoded.base64,
          audioMimeType: encoded.mimeType,
          nativeLanguage: nativeLanguage ?? settings.nativeLanguage,
        });

        if (!isMountedRef.current || requestSeqRef.current !== seq) return;
        setCoachResponse(result);
        setIsOfflinePreview(false);
      } catch (err) {
        if (!isMountedRef.current || requestSeqRef.current !== seq) return;
        const msg =
          err instanceof Error ? err.message : ui.echo.geminiFeedbackError;
        setErrorBanner(msg);
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsEvaluating(false);
        }
      }
    } catch (err) {
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
      }
      const msg = err instanceof Error ? err.message : ui.dock.finishRecordingError;
      setErrorBanner(msg);
    }
  };

  const handleSelectFamiliarity = (familiarity: PhraseFamiliarity) => {
    if (!currentItem) return;
    if (matchedSavedPhrase) {
      updatePhraseFamiliarity(matchedSavedPhrase.id, familiarity);
    } else {
      setLocalFamiliarity((prev) => ({ ...prev, [currentItemKey]: familiarity }));
    }
  };

  const handleStep = async (delta: number) => {
    if (isRecording) {
      await stopRecording(true);
    }
    await stopAllAudioPlayback();
    if (delta > 0 && safeIndex >= deck.length - 1) {
      setRoundComplete(true);
      return;
    }
    if (deck.length <= 1) return;
    setSlideDirection(delta > 0 ? 1 : -1);
    setCurrentIndex((prev) => (prev + delta + deck.length) % deck.length);
  };

  const { warmedUpCount, naturalCount } = useMemo(() => {
    let warmed = 0;
    let natural = 0;
    for (const item of deck) {
      const key = phraseKey(item.text);
      const matched = item.phraseId
        ? phrases.find((p) => p.id === item.phraseId)
        : phrases.find(
            (p) =>
              p.language === activeLanguage &&
              p.text.trim() === item.text.trim(),
          );
      const fam = matched?.familiarity ?? localFamiliarity[key];
      if (fam === 'warming_up') warmed += 1;
      else if (fam === 'natural') natural += 1;
    }
    return { warmedUpCount: warmed, naturalCount: natural };
  }, [activeLanguage, deck, localFamiliarity, phrases]);

  if (!currentItem) {
    return null;
  }

  const currentFamiliarity: PhraseFamiliarity =
    matchedSavedPhrase?.familiarity ?? localFamiliarity[currentItemKey] ?? 'new';

  const naturalVariantSaved = coachResponse?.naturalVariant
    ? isPhraseSaved(activeLanguage, coachResponse.naturalVariant.text)
    : false;
  const deckProgress = roundComplete
    ? 1
    : deck.length > 0
      ? (safeIndex + 1) / deck.length
      : 0;

  return (
    <View style={styles.container}>
      {/* Meta Row + Animated Progress Bar */}
      <View style={styles.progressHeader}>
        <View style={styles.metaRow}>
          <View
            style={[
              styles.eyebrowPill,
              { backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft },
            ]}>
            <Ionicons name="bulb-outline" size={12} color={accent} />
            <Text style={[styles.eyebrowPillText, { color: accent }]}>
              {ui.recall.badge}
            </Text>
          </View>
          <Text style={[styles.counterText, { color: colors.textMuted }]}>
            {fmt(ui.practice.counterOf, {
              current: roundComplete ? deck.length : safeIndex + 1,
              total: deck.length,
            })}
          </Text>
        </View>
        <AnimatedProgressBar
          progress={deckProgress}
          color={accent}
          trackColor={colors.backgroundElement}
        />
      </View>

      {roundComplete ? (
        <RoundCompletePostcard
          language={activeLanguage}
          penpalName={penpal.name}
          accent={accent}
          count={deck.length}
          warmedUpCount={warmedUpCount}
          naturalCount={naturalCount}
          onChatWithPenpal={() => {
            void stopAllAudioPlayback();
            router.navigate('/');
          }}
          onAnotherRound={() => {
            void stopAllAudioPlayback();
            setSlideDirection(0);
            setCurrentIndex(0);
            setRoundComplete(false);
          }}
        />
      ) : (
        <>
          {/* English Cue Card */}
          <DirectionalCardSlide
            cardKey={`${activeLanguage}:${currentItemKey}`}
            direction={slideDirection}>
            <View
              style={[
                styles.cueCard,
                getPaperCardShadow(isDark),
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                  borderLeftColor: accent,
                },
              ]}>
              <View style={styles.cueHeaderRow}>
                <PenpalAvatar
                  language={activeLanguage}
                  size={44}
                  expression={recallExpression}
                />
                <View style={styles.cueHeaderCopy}>
                  <Text style={[styles.cueHeading, { color: colors.textMuted }]}>
                    {fmt(ui.recall.promptHeading, { name: penpal.name })}
                  </Text>
                  <Text style={[styles.englishMeaning, { color: colors.text }]}>
                    “{currentItem.meaning}”
                  </Text>
                </View>
              </View>

              <Text style={[styles.contextHint, { color: colors.textSecondary }]}>
                {currentItem.contextHint}
              </Text>

        {/* Veiled / Hint / Revealed Target Phrase Area */}
        <View
          style={[
            styles.veilBox,
            {
              backgroundColor:
                revealStage === 'revealed'
                  ? colors.background
                  : colors.backgroundElement,
              borderColor:
                revealStage === 'revealed' ? `${accent}40` : colors.border,
            },
          ]}>
          {revealStage === 'hidden' ? (
            <View style={styles.hiddenContent}>
              <Ionicons name="sparkles-outline" size={18} color={colors.textMuted} />
              <Text style={[styles.hiddenPrompt, { color: colors.textSecondary }]}>
                {ui.recall.hiddenPrompt}
              </Text>
            </View>
          ) : revealStage === 'hint' ? (
            <View style={styles.hintContent}>
              <Text style={[styles.hintEyebrow, { color: accent }]}>
                {ui.recall.openingHint}
              </Text>
              <View style={styles.hintPhraseRow}>
                <FuriganaText
                  segments={hintSegments}
                  language={activeLanguage}
                  showFurigana={settings.showFurigana}
                  fontSize={19}
                  accentColor={accent}
                />
                <Text style={[styles.hintEllipsis, { color: colors.textMuted }]}>…</Text>
              </View>
            </View>
          ) : (
            <View style={styles.revealedContent}>
              <View style={styles.revealedHeaderRow}>
                <Text style={[styles.hintEyebrow, { color: accent }]}>
                  {ui.recall.oneNaturalWay}
                </Text>
                {!matchedSavedPhrase ? (
                  <TactilePressable
                    onPress={() =>
                      toggleSavedPhrase({
                        language: activeLanguage,
                        text: currentItem.text,
                        segments: currentItem.segments,
                        meaning: currentItem.meaning,
                        note: currentItem.contextHint,
                        source: 'practice',
                      })
                    }
                    accessibilityRole="button"
                    style={[
                      styles.saveMiniBtn,
                      { backgroundColor: colors.backgroundElement },
                    ]}>
                    <Ionicons name="bookmark-outline" size={13} color={colors.textSecondary} />
                    <Text style={[styles.saveMiniText, { color: colors.textSecondary }]}>
                      {ui.common.save}
                    </Text>
                  </TactilePressable>
                ) : null}
              </View>

              <FuriganaText
                segments={currentItem.segments}
                language={activeLanguage}
                showFurigana={settings.showFurigana}
                fontSize={20}
                accentColor={accent}
              />

              <View style={styles.revealedAudioRow}>
                <TactilePressable
                  onPress={() => void handlePlayPenpal(false)}
                  accessibilityRole="button"
                  style={[
                    styles.audioChip,
                    {
                      backgroundColor:
                        playingMode === 'penpal'
                          ? accent
                          : isDark
                            ? penpal.accentSoftDark
                            : penpal.accentSoft,
                    },
                  ]}>
                  <Ionicons
                    name={playingMode === 'penpal' ? 'stop' : 'volume-high'}
                    size={14}
                    color={playingMode === 'penpal' ? onAccentText : accent}
                  />
                  <Text
                    style={[
                      styles.audioChipText,
                      { color: playingMode === 'penpal' ? onAccentText : accent },
                    ]}>
                    {playingMode === 'penpal' ? ui.common.stop : ui.practice.listen1x}
                  </Text>
                </TactilePressable>

                <TactilePressable
                  onPress={() => void handlePlayPenpal(true)}
                  accessibilityRole="button"
                  style={[
                    styles.audioChip,
                    {
                      backgroundColor:
                        playingMode === 'slow' ? accent : colors.backgroundElement,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.audioChipText,
                      { color: playingMode === 'slow' ? onAccentText : colors.textSecondary },
                    ]}>
                    {playingMode === 'slow' ? ui.common.stop : ui.practice.listenSlow075}
                  </Text>
                </TactilePressable>
              </View>
            </View>
          )}
        </View>

        {/* Hint & Reveal Controls */}
        {revealStage !== 'revealed' ? (
          <View style={styles.revealActionsRow}>
            <TactilePressable
              onPress={handleHint}
              accessibilityRole="button"
              style={[
                styles.hintBtn,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="bulb-outline" size={15} color={colors.text} />
              <Text style={[styles.hintBtnText, { color: colors.text }]}>
                {revealStage === 'hint' ? ui.recall.hearHintAgain : ui.recall.hint}
              </Text>
            </TactilePressable>

            <TactilePressable
              onPress={handleRevealAndHear}
              accessibilityRole="button"
              style={[
                styles.revealBtn,
                {
                  backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                  borderColor: `${accent}40`,
                },
              ]}>
              <Ionicons name="eye-outline" size={15} color={accent} />
              <Text style={[styles.revealBtnText, { color: accent }]}>
                {ui.recall.revealAndHear}
              </Text>
            </TactilePressable>
          </View>
        ) : null}
            </View>
          </DirectionalCardSlide>

      {/* Error Banner */}
      {errorBanner ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.dangerSoft,
              borderColor: `${colors.danger}45`,
            },
          ]}>
          <Ionicons name="alert-circle-outline" size={17} color={colors.danger} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>{errorBanner}</Text>
          <TactilePressable
            pressedScale={0.94}
            onPress={() => setErrorBanner(null)}
            accessibilityRole="button"
            accessibilityLabel={ui.common.close}
            hitSlop={8}>
            <Ionicons name="close" size={17} color={colors.danger} />
          </TactilePressable>
        </View>
      ) : null}

      {/* Voice Recall Recorder Card */}
      <View
        style={[
          styles.recorderCard,
          getPaperCardShadow(isDark),
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
          },
        ]}>
        <View style={styles.recorderRow}>
          <View style={styles.recorderSideSlot}>
            {isRecording ? (
              <TactilePressable
                pressedScale={0.94}
                onPress={() => void stopRecording(true)}
                style={[styles.cancelBtn, { backgroundColor: colors.dangerSoft }]}
                accessibilityRole="button"
                accessibilityLabel={ui.dock.a11yCancelRecording}>
                <Ionicons name="close" size={20} color={colors.danger} />
              </TactilePressable>
            ) : null}
          </View>

          <View style={styles.micCenter}>
            <View style={styles.micHaloWrapper}>
              {isRecording ? (
                <Animated.View
                  style={[
                    styles.pulseRing,
                    {
                      backgroundColor: `${accent}28`,
                      transform: [{ scale: pulseAnim }],
                    },
                  ]}
                />
              ) : null}
              <TactilePressable
                depth="chunky"
                haptic="light"
                onPress={() => {
                  if (isEvaluating) return;
                  if (isRecording) {
                    void stopRecording(false);
                  } else {
                    void startRecording();
                  }
                }}
                disabled={isEvaluating}
                accessibilityRole="button"
                accessibilityLabel={isRecording ? ui.common.stop : ui.recall.tapToSpeak}
                style={[
                  styles.micButton,
                  {
                    backgroundColor: isRecording
                      ? colors.danger
                      : isEvaluating
                        ? colors.backgroundSelected
                        : accent,
                  },
                ]}>
                {isEvaluating ? (
                  <ActivityIndicator size="small" color={accent} />
                ) : (
                  <Ionicons
                    name={isRecording ? 'stop' : 'mic'}
                    size={24}
                    color={isRecording ? '#FFFFFF' : onAccentText}
                  />
                )}
              </TactilePressable>
            </View>

            <Text
              style={[
                styles.micHint,
                { color: isRecording ? colors.danger : colors.textSecondary },
              ]}>
              {isRecording
                ? fmt(ui.echo.listeningTimer, { time: formatTimer(elapsedMs) })
                : isEvaluating
                  ? fmt(ui.recall.penpalListening, { name: penpal.name })
                  : ui.recall.tapToSpeak}
            </Text>
          </View>

          <View style={styles.recorderSideSlot} />
        </View>

        {userRecordingUri ? (
          <View style={[styles.replayRow, { borderTopColor: colors.border }]}>
            <TactilePressable
              onPress={() => void handlePlayUserRecording()}
              accessibilityRole="button"
              style={[
                styles.replayBtn,
                {
                  backgroundColor:
                    playingMode === 'user' ? accent : colors.backgroundElement,
                },
              ]}>
              <Ionicons
                name={playingMode === 'user' ? 'stop' : 'play'}
                size={14}
                color={playingMode === 'user' ? onAccentText : colors.text}
              />
              <Text
                style={[
                  styles.replayBtnText,
                  { color: playingMode === 'user' ? onAccentText : colors.text },
                ]}>
                {playingMode === 'user'
                  ? ui.echo.stopYours
                  : fmt(ui.echo.replayYoursTimed, { time: formatTimer(userDurationMs) })}
              </Text>
            </TactilePressable>
          </View>
        ) : null}

        {!hasApiKey ? (
          <View style={[styles.offlineRow, { borderTopColor: colors.border }]}>
            <TactilePressable
              onPress={() => {
                setErrorBanner(null);
                setCoachResponse(getOfflineEchoDemoCoach(currentItem));
                setIsOfflinePreview(true);
              }}
              accessibilityRole="button"
              style={[
                styles.offlinePreviewBtn,
                {
                  backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                  borderColor: `${accent}35`,
                },
              ]}>
              <Ionicons name="sparkles-outline" size={14} color={accent} />
              <Text style={[styles.offlinePreviewText, { color: accent }]}>
                {ui.echo.previewCoaching}
              </Text>
            </TactilePressable>
          </View>
        ) : null}
      </View>

      {/* Coaching Card */}
      {coachResponse ? (
        <PracticeCoachingCard
          coach={coachResponse}
          language={activeLanguage}
          showFurigana={settings.showFurigana}
          expression={recallExpression}
          isOfflinePreview={isOfflinePreview}
          isNaturalVariantSaved={naturalVariantSaved}
          onSaveNaturalVariant={
            coachResponse.naturalVariant
              ? () =>
                  toggleSavedPhrase({
                    language: activeLanguage,
                    text: coachResponse.naturalVariant!.text,
                    segments: coachResponse.naturalVariant!.segments,
                    meaning: coachResponse.naturalVariant!.meaning || currentItem.meaning,
                    note: coachResponse.naturalVariant!.note,
                    source: 'practice',
                  })
              : undefined
          }
          onRetry={() => {
            setCoachResponse(null);
            setIsOfflinePreview(false);
            setErrorBanner(null);
            void startRecording();
          }}
          onNext={() => void handleStep(1)}
        />
      ) : null}

      {/* Soft Non-Punitive Familiarity Selector */}
      <View
        style={[
          styles.familiarityCard,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
          },
        ]}>
        <Text style={[styles.familiarityLabel, { color: colors.textSecondary }]}>
          {ui.flashcards.howDidThatFeel}
        </Text>
        <View style={styles.familiarityRow}>
          {(
            [
              { value: 'new', label: ui.recall.stillNew },
              { value: 'warming_up', label: ui.journal.familiarityWarming },
              { value: 'natural', label: ui.journal.feelsNatural },
            ] as const
          ).map((opt) => {
            const selected = currentFamiliarity === opt.value;
            const activeBg =
              opt.value === 'natural'
                ? colors.sageSoft
                : opt.value === 'warming_up'
                  ? colors.amberSoft
                  : isDark
                    ? penpal.accentSoftDark
                    : penpal.accentSoft;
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
                onPress={() => handleSelectFamiliarity(opt.value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.familiarityPill,
                  {
                    backgroundColor: selected ? activeBg : colors.backgroundElement,
                    borderColor: selected ? `${activeFg}55` : 'transparent',
                  },
                ]}>
                <Text
                  style={[
                    styles.familiarityPillText,
                    { color: selected ? activeFg : colors.textSecondary },
                  ]}
                  numberOfLines={1}>
                  {opt.label}
                </Text>
              </TactilePressable>
            );
          })}
        </View>
      </View>

      {/* Prev / Next Navigation */}
      <View style={styles.stepperRow}>
        <TactilePressable
          haptic="selection"
          onPress={() => void handleStep(-1)}
          accessibilityRole="button"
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
        </TactilePressable>

        <Text style={[styles.stepperCounter, { color: colors.textMuted }]}>
          {safeIndex + 1} / {deck.length}
        </Text>

        <TactilePressable
          haptic="selection"
          onPress={() => void handleStep(1)}
          accessibilityRole="button"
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
        </TactilePressable>
      </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  progressHeader: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  eyebrowPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cueCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cueHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  cueHeaderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  cueHeading: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  englishMeaning: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    lineHeight: 28,
  },
  contextHint: {
    fontSize: 13,
    lineHeight: 19,
  },
  veilBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    minHeight: 78,
    justifyContent: 'center',
  },
  hiddenContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  hiddenPrompt: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  hintContent: {
    gap: 6,
  },
  hintEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  hintPhraseRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 4,
  },
  hintEllipsis: {
    fontSize: 20,
    fontWeight: '600',
    paddingBottom: 2,
  },
  revealedContent: {
    gap: Spacing.sm,
  },
  revealedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  saveMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  saveMiniText: {
    fontSize: 11,
    fontWeight: '600',
  },
  revealedAudioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 2,
  },
  audioChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  audioChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  revealActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  hintBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  hintBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  revealBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  revealBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorBanner: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  recorderCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  recorderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recorderSideSlot: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  micHaloWrapper: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: Radius.pill,
  },
  micButton: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  micHint: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  replayRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    alignItems: 'center',
  },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  replayBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  offlineRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    alignItems: 'center',
  },
  offlinePreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  offlinePreviewText: {
    fontSize: 12,
    fontWeight: '700',
  },
  familiarityCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  familiarityLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  familiarityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  familiarityPill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  familiarityPillText: {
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
  stepperCounter: {
    fontSize: 12,
    fontWeight: '600',
  },
});
