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
import Reanimated from 'react-native-reanimated';

import { FuriganaText } from '@/components/FuriganaText';
import {
  AnimatedProgressBar,
  CARD_ENTERING,
  DirectionalCardSlide,
  RoundCompletePostcard,
  TactilePressable,
} from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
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
  LanguageCode,
  NativeLanguageCode,
  PenpalExpression,
  PhraseFamiliarity,
} from '@/types/penpal';
import { inferLivePenpalExpression } from '@/utils/avatarExpression';

function formatTimer(millis: number): string {
  const totalSeconds = Math.max(0, Math.floor(millis / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function phraseKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

interface PracticeCoachingCardProps {
  coach: EchoCoachResponse;
  language: LanguageCode;
  showFurigana: boolean;
  expression?: PenpalExpression;
  isOfflinePreview?: boolean;
  onSaveNaturalVariant?: () => void;
  isNaturalVariantSaved?: boolean;
  onRetry?: () => void;
  onNext?: () => void;
  nextLabel?: string;
}

export function PracticeCoachingCard({
  coach,
  language,
  showFurigana,
  expression = 'surprised',
  isOfflinePreview = false,
  onSaveNaturalVariant,
  isNaturalVariantSaved = false,
  onRetry,
  onNext,
  nextLabel,
}: PracticeCoachingCardProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const resolvedNextLabel = nextLabel ?? ui.practice.nextPhrase;
  const [speakingSpotlightKey, setSpeakingSpotlightKey] = useState<string | null>(null);
  const [speakingRecast, setSpeakingRecast] = useState(false);

  const handleHearSpotlight = (targetWord: string, key: string) => {
    if (speakingSpotlightKey === key) {
      void stopAllAudioPlayback();
      setSpeakingSpotlightKey(null);
      return;
    }

    setSpeakingRecast(false);
    setSpeakingSpotlightKey(key);
    void speakWithDeviceVoice(targetWord, language, {
      rate: 0.8,
      onFinish: () => {
        setSpeakingSpotlightKey((prev) => (prev === key ? null : prev));
      },
    }).catch(() => {
      setSpeakingSpotlightKey((prev) => (prev === key ? null : prev));
    });
  };

  const handleHearRecast = () => {
    if (!coach.naturalVariant) return;
    if (speakingRecast) {
      void stopAllAudioPlayback();
      setSpeakingRecast(false);
      return;
    }

    setSpeakingSpotlightKey(null);
    setSpeakingRecast(true);
    void speakWithDeviceVoice(coach.naturalVariant.text, language, {
      rate: 0.88,
      onFinish: () => setSpeakingRecast(false),
    }).catch(() => setSpeakingRecast(false));
  };

  const coachingExpression: PenpalExpression =
    speakingSpotlightKey !== null || speakingRecast ? 'talking' : expression;

  return (
    <Reanimated.View
      entering={CARD_ENTERING}
      style={[
        coachingStyles.card,
        getPaperCardShadow(isDark),
        {
          backgroundColor: colors.backgroundPaper,
          borderColor: colors.border,
          borderLeftColor: accent,
        },
      ]}>
      <View style={coachingStyles.headerRow}>
        <View style={coachingStyles.headerLeft}>
          <PenpalAvatar language={language} size={44} expression={coachingExpression} />
          <Text style={[coachingStyles.headerTitle, { color: colors.text }]}>
            {fmt(ui.echo.penpalsEar, { name: penpal.name })}
          </Text>
        </View>

        {isOfflinePreview ? (
          <View
            style={[
              coachingStyles.previewPill,
              { backgroundColor: colors.amberSoft },
            ]}>
            <Ionicons name="sparkles-outline" size={11} color={colors.amber} />
            <Text style={[coachingStyles.previewPillText, { color: colors.amber }]}>
              {ui.echo.offlinePreview}
            </Text>
          </View>
        ) : null}
      </View>

      {/* What was heard */}
      <View
        style={[
          coachingStyles.heardBox,
          { backgroundColor: colors.backgroundElement },
        ]}>
        <Text style={[coachingStyles.microLabel, { color: colors.textMuted }]}>
          {isOfflinePreview ? ui.echo.samplePhraseEchoed : ui.echo.whatYouSaid}
        </Text>
        <FuriganaText
          segments={coach.heardSegments}
          language={language}
          showFurigana={showFurigana}
          fontSize={16}
          accentColor={accent}
        />
      </View>

      {/* Warm feedback */}
      <Text style={[coachingStyles.warmFeedback, { color: colors.text }]}>
        {coach.warmFeedback}
      </Text>

      {/* Optional Rhythm Tip */}
      {coach.rhythmTip ? (
        <View
          style={[
            coachingStyles.rhythmBox,
            {
              backgroundColor: colors.amberSoft,
            },
          ]}>
          <Ionicons name="musical-notes-outline" size={15} color={colors.amber} />
          <Text style={[coachingStyles.rhythmText, { color: colors.text }]}>
            {coach.rhythmTip}
          </Text>
        </View>
      ) : null}

      {/* Mouth-Feel Sound Spotlights */}
      {coach.soundSpotlights && coach.soundSpotlights.length > 0 ? (
        <View style={coachingStyles.spotlightsSection}>
          <View style={coachingStyles.sectionHeadingRow}>
            <Ionicons name="ear-outline" size={14} color={accent} />
            <Text style={[coachingStyles.sectionHeading, { color: accent }]}>
              {ui.echo.mouthFeelSpotlight}
            </Text>
          </View>

          {coach.soundSpotlights.map((spotlight, idx) => {
            const spotKey = `${spotlight.targetWord}-${idx}`;
            const isSpeaking = speakingSpotlightKey === spotKey;
            return (
              <View
                key={spotKey}
                style={[
                  coachingStyles.spotlightCard,
                  {
                    backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                  },
                ]}>
                <View style={coachingStyles.spotlightTopRow}>
                  <View
                    style={[
                      coachingStyles.soundLabelPill,
                      { backgroundColor: colors.backgroundPaper },
                    ]}>
                    <Text
                      style={[coachingStyles.soundLabelText, { color: accent }]}
                      numberOfLines={2}>
                      {spotlight.soundLabel}
                    </Text>
                  </View>

                  <TactilePressable
                    onPress={() => handleHearSpotlight(spotlight.targetWord, spotKey)}
                    style={[
                      coachingStyles.hearWordButton,
                      {
                        backgroundColor: isSpeaking ? accent : colors.backgroundPaper,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isSpeaking
                        ? ui.common.stop
                        : fmt(ui.echo.hearWord, { word: spotlight.targetWord })
                    }>
                    <Ionicons
                      name={isSpeaking ? 'stop' : 'volume-high-outline'}
                      size={14}
                      color={isSpeaking ? onAccentText : accent}
                    />
                    <Text
                      style={[
                        coachingStyles.hearWordText,
                        { color: isSpeaking ? onAccentText : accent },
                      ]}
                      numberOfLines={1}>
                      {isSpeaking
                        ? ui.common.stop
                        : fmt(ui.echo.hearWord, { word: spotlight.targetWord })}
                    </Text>
                  </TactilePressable>
                </View>

                <Text style={[coachingStyles.whatWasHeardText, { color: colors.textSecondary }]}>
                  {spotlight.whatWasHeard}
                </Text>

                <View
                  style={[
                    coachingStyles.mouthCueBox,
                    { backgroundColor: colors.backgroundPaper },
                  ]}>
                  <Text style={[coachingStyles.mouthCueLabel, { color: accent }]}>
                    {ui.echo.feelIt}
                  </Text>
                  <Text style={[coachingStyles.mouthCueText, { color: colors.text }]}>
                    {spotlight.mouthFeelCue}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Optional Gentle Natural Variant */}
      {coach.naturalVariant ? (
        <View
          style={[
            coachingStyles.recastBox,
            {
              backgroundColor: colors.sageSoft,
            },
          ]}>
          <View style={coachingStyles.recastHeader}>
            <View style={coachingStyles.recastLabelRow}>
              <Ionicons name="sparkles-outline" size={14} color={colors.sage} />
              <Text style={[coachingStyles.recastLabel, { color: colors.sage }]}>
                {ui.turnCard.naturally}
              </Text>
            </View>
            <View style={coachingStyles.recastActions}>
              <TactilePressable
                pressedScale={0.94}
                onPress={handleHearRecast}
                style={coachingStyles.iconActionBtn}
                accessibilityRole="button"
                accessibilityLabel={
                  speakingRecast
                    ? ui.common.stop
                    : `${ui.common.hear} · ${ui.turnCard.naturally}`
                }>
                <Ionicons
                  name={speakingRecast ? 'stop' : 'volume-high-outline'}
                  size={16}
                  color={colors.sage}
                />
              </TactilePressable>
              {onSaveNaturalVariant ? (
                <TactilePressable
                  pressedScale={0.94}
                  onPress={onSaveNaturalVariant}
                  style={coachingStyles.iconActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isNaturalVariantSaved ? ui.common.saved : ui.takeaways.savePhrase
                  }>
                  <Ionicons
                    name={isNaturalVariantSaved ? 'bookmark' : 'bookmark-outline'}
                    size={16}
                    color={colors.sage}
                  />
                </TactilePressable>
              ) : null}
            </View>
          </View>

          <FuriganaText
            segments={coach.naturalVariant.segments}
            language={language}
            showFurigana={showFurigana}
            fontSize={16}
            accentColor={colors.sage}
          />

          {coach.naturalVariant.meaning ? (
            <Text style={[coachingStyles.recastMeaning, { color: colors.textSecondary }]}>
              {coach.naturalVariant.meaning}
            </Text>
          ) : null}

          {coach.naturalVariant.note ? (
            <Text style={[coachingStyles.recastNote, { color: colors.textMuted }]}>
              {coach.naturalVariant.note}
            </Text>
          ) : null}
        </View>
      ) : null}

      {onRetry || onNext ? (
        <View style={[coachingStyles.actionFooter, { borderTopColor: colors.border }]}>
          {onRetry ? (
            <TactilePressable
              onPress={() => {
                void stopAllAudioPlayback();
                onRetry();
              }}
              style={[
                coachingStyles.retryBtn,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={ui.common.retry}>
              <Ionicons name="refresh-outline" size={14} color={colors.text} />
              <Text style={[coachingStyles.retryBtnText, { color: colors.text }]}>
                {ui.common.retry}
              </Text>
            </TactilePressable>
          ) : null}

          {onNext ? (
            <TactilePressable
              haptic="selection"
              onPress={() => {
                void stopAllAudioPlayback();
                onNext();
              }}
              style={[coachingStyles.nextBtn, { backgroundColor: accent }]}
              accessibilityRole="button"
              accessibilityLabel={resolvedNextLabel}>
              <Text style={[coachingStyles.nextBtnText, { color: onAccentText }]}>
                {resolvedNextLabel}
              </Text>
              <Ionicons name="arrow-forward" size={14} color={onAccentText} />
            </TactilePressable>
          ) : null}
        </View>
      ) : null}
    </Reanimated.View>
  );
}

interface EchoStudioProps {
  initialPhraseId?: string | null;
  onConsumedInitialPhrase?: () => void;
  nativeLanguage?: NativeLanguageCode;
  practiceDeck?: EchoPracticeItem[];
  adaptiveKey?: string;
}

export function EchoStudio({
  initialPhraseId,
  onConsumedInitialPhrase,
  nativeLanguage,
  practiceDeck,
  adaptiveKey,
}: EchoStudioProps) {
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

  // Stabilize deck order by normalized text key so saving a phrase or updating familiarity
  // keeps the current card pinned in place instead of jumping out from under the user.
  const [orderedKeys, setOrderedKeys] = useState<string[]>(() =>
    liveDeck.map((item) => phraseKey(item.text)),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [roundComplete, setRoundComplete] = useState(false);
  const [slideDirection, setSlideDirection] = useState<-1 | 0 | 1>(0);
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
      const focusedIdx = initialPhraseId
        ? liveDeck.findIndex((item) => item.phraseId === initialPhraseId)
        : -1;
      setCurrentIndex(focusedIdx >= 0 ? focusedIdx : 0);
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
  }, [initialPhraseId, liveDeck, resolvedAdaptiveKey]);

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

  // Focus a specific saved phrase when routed from Journal.
  useEffect(() => {
    if (!initialPhraseId || deck.length === 0) return;
    const matchIdx = deck.findIndex((item) => item.phraseId === initialPhraseId);
    if (matchIdx >= 0) {
      setCurrentIndex(matchIdx);
      setSlideDirection(0);
      setRoundComplete(false);
      onConsumedInitialPhrase?.();
    } else if (!phrases.some((p) => p.id === initialPhraseId)) {
      onConsumedInitialPhrase?.();
    }
  }, [deck, initialPhraseId, onConsumedInitialPhrase, phrases]);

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

  const [meaningVisible, setMeaningVisible] = useState(settings.showMeaningByDefault);
  const [playingMode, setPlayingMode] = useState<'none' | 'penpal' | 'slow' | 'user'>('none');
  const [userRecordingUri, setUserRecordingUri] = useState<string | null>(null);
  const [userDurationMs, setUserDurationMs] = useState<number>(0);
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

  const echoExpression = useMemo(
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

  // Reset per-card state when switching items or language (keyed by phrase text so saving doesn't wipe coaching).
  useEffect(() => {
    requestSeqRef.current += 1;
    setMeaningVisible(settings.showMeaningByDefault);
    setPlayingMode('none');
    setUserRecordingUri(null);
    setUserDurationMs(0);
    setIsEvaluating(false);
    setCoachResponse(null);
    setIsOfflinePreview(false);
    setErrorBanner(null);
  }, [currentItemKey, activeLanguage, settings.showMeaningByDefault]);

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

  const startRecording = async () => {
    if (isEvaluating || isRecording || !currentItem) return;
    setErrorBanner(null);

    try {
      await stopAllAudioPlayback();
      setPlayingMode('none');

      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setErrorBanner(ui.echo.micPermissionError);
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
        setErrorBanner(ui.echo.shortRecordingError);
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
          mode: 'echo',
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

  const handleToggleMic = () => {
    if (isEvaluating) return;
    if (isRecording) {
      void stopRecording(false);
    } else {
      void startRecording();
    }
  };

  const handlePreviewOfflineCoach = () => {
    if (!currentItem) return;
    setErrorBanner(null);
    setCoachResponse(getOfflineEchoDemoCoach(currentItem));
    setIsOfflinePreview(true);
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
      const matched = item.phraseId
        ? phrases.find((p) => p.id === item.phraseId)
        : phrases.find(
            (p) =>
              p.language === activeLanguage &&
              p.text.trim() === item.text.trim(),
          );
      if (matched?.familiarity === 'warming_up') warmed += 1;
      else if (matched?.familiarity === 'natural') natural += 1;
    }
    return { warmedUpCount: warmed, naturalCount: natural };
  }, [activeLanguage, deck, phrases]);

  if (!currentItem) {
    return null;
  }

  const currentFamiliarity: PhraseFamiliarity = matchedSavedPhrase?.familiarity ?? 'new';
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
      {/* Top Phrase Meta + Animated Progress Bar */}
      <View style={styles.progressHeader}>
        <View style={styles.metaRow}>
          <View
            style={[
              styles.sourcePill,
              {
                backgroundColor:
                  currentItem.source === 'phrasebook'
                    ? isDark
                      ? penpal.accentSoftDark
                      : penpal.accentSoft
                    : colors.backgroundElement,
              },
            ]}>
            <Ionicons
              name={currentItem.source === 'phrasebook' ? 'bookmark' : 'leaf-outline'}
              size={12}
              color={currentItem.source === 'phrasebook' ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.sourcePillText,
                {
                  color: currentItem.source === 'phrasebook' ? accent : colors.textSecondary,
                },
              ]}>
              {currentItem.source === 'phrasebook'
                ? ui.echo.fromPhrasebook
                : ui.echo.everydayExpression}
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
          {/* Unified Calm Stationery Stage: Target Phrase + Listen + Mic */}
          <DirectionalCardSlide
            cardKey={`${activeLanguage}:${currentItemKey}`}
            direction={slideDirection}>
            <View
              style={[
                styles.stageCard,
                getPaperCardShadow(isDark),
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                  borderLeftColor: accent,
                },
              ]}>
              <View style={styles.phraseCardHeader}>
                <View style={styles.phraseCardIdentity}>
                  <PenpalAvatar
                    language={activeLanguage}
                    size={44}
                    expression={echoExpression}
                  />
                  <Text style={[styles.cardEyebrow, { color: colors.textMuted }]} numberOfLines={1}>
                    {ui.echo.cardEyebrow}
                  </Text>
                </View>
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
              style={[
                styles.savePill,
                { backgroundColor: colors.backgroundElement },
              ]}
              accessibilityRole="button"
              accessibilityLabel={ui.flashcards.saveToPhrasebook}>
              <Ionicons name="bookmark-outline" size={13} color={colors.textSecondary} />
              <Text style={[styles.savePillText, { color: colors.textSecondary }]}>
                {ui.takeaways.savePhrase}
              </Text>
            </TactilePressable>
          ) : null}
        </View>

        <View style={styles.phraseBody}>
          <FuriganaText
            segments={currentItem.segments}
            language={activeLanguage}
            showFurigana={settings.showFurigana}
            fontSize={21}
            accentColor={accent}
          />
        </View>

        <Text style={[styles.contextHint, { color: colors.textSecondary }]}>
          {currentItem.contextHint}
        </Text>

        {/* Collapsible Peek Meaning */}
        <View style={styles.meaningSection}>
          <TactilePressable
            onPress={() => setMeaningVisible((v) => !v)}
            accessibilityRole="button"
            style={styles.meaningToggle}
            hitSlop={6}>
            <Ionicons
              name={meaningVisible ? 'eye-off-outline' : 'eye-outline'}
              size={14}
              color={colors.textMuted}
            />
            <Text style={[styles.meaningToggleText, { color: colors.textMuted }]}>
              {meaningVisible ? ui.turnCard.hideMeaning : ui.turnCard.peekMeaning}
            </Text>
          </TactilePressable>
          {meaningVisible ? (
            <Text style={[styles.meaningText, { color: colors.text }]}>
              {currentItem.meaning}
            </Text>
          ) : null}
        </View>

        {/* Listen Controls */}
        <View style={styles.listenControlsRow}>
          <TactilePressable
            onPress={() => void handlePlayPenpal(false)}
            accessibilityRole="button"
            style={[
              styles.listenPrimaryBtn,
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
              size={16}
              color={playingMode === 'penpal' ? onAccentText : accent}
            />
            <Text
              style={[
                styles.listenPrimaryText,
                { color: playingMode === 'penpal' ? onAccentText : accent },
              ]}>
              {playingMode === 'penpal' ? ui.common.stop : ui.practice.listen1x}
            </Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => void handlePlayPenpal(true)}
            accessibilityRole="button"
            style={[
              styles.listenSecondaryBtn,
              {
                backgroundColor:
                  playingMode === 'slow' ? accent : colors.backgroundElement,
              },
            ]}>
            <Ionicons
              name={playingMode === 'slow' ? 'stop' : 'ear-outline'}
              size={15}
              color={playingMode === 'slow' ? onAccentText : colors.textSecondary}
            />
            <Text
              style={[
                styles.listenSecondaryText,
                { color: playingMode === 'slow' ? onAccentText : colors.textSecondary },
              ]}>
              {playingMode === 'slow' ? ui.common.stop : ui.practice.listenSlow075}
            </Text>
          </TactilePressable>
        </View>

        {/* Soft Divider + Integrated Echo Mic Action */}
        <View style={[styles.micStageDivider, { borderTopColor: colors.border }]}>
          <View style={styles.recorderRow}>
            <View style={styles.recorderSideLeft}>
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
                onPress={handleToggleMic}
                disabled={isEvaluating}
                accessibilityRole="button"
                accessibilityLabel={
                  isRecording
                    ? ui.common.stop
                    : fmt(ui.echo.tapToEchoBeside, { name: penpal.name })
                }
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

            <View style={styles.recorderSideRight}>
              {!hasApiKey && !isRecording && !coachResponse ? (
                <TactilePressable
                  pressedScale={0.95}
                  onPress={handlePreviewOfflineCoach}
                  accessibilityRole="button"
                  accessibilityLabel={ui.echo.previewCoaching}
                  style={[
                    styles.demoPill,
                    { backgroundColor: colors.backgroundElement },
                  ]}>
                  <Ionicons name="sparkles-outline" size={13} color={accent} />
                  <Text
                    style={[styles.demoPillText, { color: colors.textSecondary }]}
                    numberOfLines={1}>
                    {ui.flashcards.demo}
                  </Text>
                </TactilePressable>
              ) : null}
            </View>
          </View>

          <Text
            style={[
              styles.micHint,
              { color: isRecording ? colors.danger : colors.textSecondary },
            ]}>
            {isRecording
              ? fmt(ui.echo.listeningTimer, { time: formatTimer(elapsedMs) })
              : isEvaluating
                ? fmt(ui.talk.echoListeningStatus, { name: penpal.name })
                : userRecordingUri
                  ? ui.echo.tapAnotherEcho
                  : fmt(ui.echo.tapToEchoBeside, { name: penpal.name })}
          </Text>

          {/* Side-by-side voice comparison once recorded */}
          {userRecordingUri ? (
            <View style={[styles.compareBox, { borderTopColor: colors.border }]}>
              <Text style={[styles.compareLabel, { color: colors.textMuted }]}>
                {ui.echo.compareSideBySide}
              </Text>
              <View style={styles.compareRow}>
                <TactilePressable
                  onPress={() => void handlePlayUserRecording()}
                  accessibilityRole="button"
                  style={[
                    styles.compareBtn,
                    {
                      backgroundColor:
                        playingMode === 'user' ? accent : colors.backgroundElement,
                    },
                  ]}>
                  <Ionicons
                    name={playingMode === 'user' ? 'stop' : 'play'}
                    size={15}
                    color={playingMode === 'user' ? onAccentText : colors.text}
                  />
                  <Text
                    style={[
                      styles.compareBtnText,
                      { color: playingMode === 'user' ? onAccentText : colors.text },
                    ]}
                    numberOfLines={1}>
                    {playingMode === 'user'
                      ? ui.echo.stopYours
                      : userDurationMs
                        ? fmt(ui.echo.replayYoursTimed, { time: formatTimer(userDurationMs) })
                        : ui.echo.replayYours}
                  </Text>
                </TactilePressable>

                <TactilePressable
                  onPress={() => void handlePlayPenpal(false)}
                  accessibilityRole="button"
                  style={[
                    styles.compareBtn,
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
                    size={15}
                    color={playingMode === 'penpal' ? onAccentText : accent}
                  />
                  <Text
                    style={[
                      styles.compareBtnText,
                      { color: playingMode === 'penpal' ? onAccentText : accent },
                    ]}
                    numberOfLines={1}>
                    {playingMode === 'penpal'
                      ? ui.common.stop
                      : fmt(ui.echo.penpalsVoice, { name: penpal.name })}
                  </Text>
                </TactilePressable>
              </View>
            </View>
          ) : null}
        </View>
            </View>
          </DirectionalCardSlide>

      {/* Error Banner */}
      {errorBanner ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.dangerSoft,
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

      {/* Warm Coaching Card (live Gemini or offline preview) */}
      {coachResponse ? (
        <PracticeCoachingCard
          coach={coachResponse}
          language={activeLanguage}
          showFurigana={settings.showFurigana}
          expression={echoExpression}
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

      {/* Compact Familiarity Selector + Stepper One-Thumb Footer */}
      <View style={styles.footerStack}>
        {matchedSavedPhrase ? (
          <View style={styles.familiarityRow}>
            {(
              [
                { value: 'new', label: ui.journal.familiarityNew },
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
                  onPress={() => updatePhraseFamiliarity(matchedSavedPhrase.id, opt.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.familiarityPill,
                    {
                      backgroundColor: selected ? activeBg : colors.backgroundElement,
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
        ) : null}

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
      </View>
        </>
      )}
    </View>
  );
}

const coachingStyles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.lg,
    gap: Spacing.md,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarBadge: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  previewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  previewPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heardBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 5,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  warmFeedback: {
    fontSize: 14,
    lineHeight: 21,
  },
  rhythmBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  rhythmText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  spotlightsSection: {
    gap: Spacing.sm,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  spotlightCard: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  spotlightTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  soundLabelPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    flexShrink: 1,
  },
  soundLabelText: {
    fontSize: 12,
    fontWeight: '700',
  },
  hearWordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  hearWordText: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 150,
  },
  whatWasHeardText: {
    fontSize: 13,
    lineHeight: 19,
  },
  mouthCueBox: {
    borderRadius: Radius.sm + 2,
    padding: Spacing.md,
    gap: 4,
  },
  mouthCueLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mouthCueText: {
    fontSize: 13,
    lineHeight: 20,
  },
  recastBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  recastHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recastLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recastLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  recastActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconActionBtn: {
    padding: 4,
  },
  recastMeaning: {
    fontSize: 13,
    fontStyle: 'italic',
  },
  recastNote: {
    fontSize: 12,
    lineHeight: 17,
  },
  actionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  nextBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm + 2,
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
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  sourcePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stageCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.md + 2,
    gap: Spacing.sm,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  phraseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  phraseCardIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  cardEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  savePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  savePillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  phraseBody: {
    paddingVertical: 2,
  },
  contextHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  meaningSection: {
    gap: 4,
  },
  meaningToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  meaningToggleText: {
    fontSize: 12,
    fontWeight: '500',
  },
  meaningText: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  listenControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 2,
  },
  listenPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  listenPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listenSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
  },
  listenSecondaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  micStageDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.xs,
    paddingTop: Spacing.md,
    gap: 6,
  },
  errorBanner: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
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
  recorderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recorderSideLeft: {
    width: 76,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  recorderSideRight: {
    width: 76,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  cancelBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micHaloWrapper: {
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 66,
    height: 66,
    borderRadius: Radius.pill,
  },
  micButton: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#23201D',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  demoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  demoPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  micHint: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 17,
  },
  compareBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
    paddingTop: Spacing.sm + 2,
    gap: Spacing.xs + 2,
  },
  compareLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  compareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.pill,
  },
  compareBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerStack: {
    gap: Spacing.sm,
  },
  familiarityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  familiarityPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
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
  stepperCounter: {
    fontSize: 12,
    fontWeight: '600',
  },
});
