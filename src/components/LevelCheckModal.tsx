import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedModal, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { PROFICIENCY_LEVELS } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack, getPenpalAccent } from '@/languages/registry';
import { readAudioUriAsBase64 } from '@/services/audioFiles';
import { assessLevelCheckWithGemini } from '@/services/geminiPractice';
import {
  estimateLevelOffline,
  type LevelCheckSampleInput,
} from '@/services/practicePrompt';
import {
  playAudioUri,
  speakWithDeviceVoice,
  stopAllAudioPlayback,
} from '@/services/speech';
import type {
  LanguageCode,
  LevelCheckAssessment,
  ProficiencyLevel,
} from '@/types/penpal';
import { inferLivePenpalExpression } from '@/utils/avatarExpression';

export interface LevelCheckModalProps {
  visible: boolean;
  language: LanguageCode;
  onClose: () => void;
}

interface StepResponseEntry {
  audioUri?: string;
  audioBase64?: string;
  audioMimeType?: string;
  durationMs?: number;
  spokenText?: string;
  skipped?: boolean;
}

function formatTimer(millis: number): string {
  const totalSeconds = Math.max(0, Math.floor(millis / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function LevelCheckModal({
  visible,
  language,
  onClose,
}: LevelCheckModalProps): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const { settings, markLevelChecked } = usePenpal();

  const pack = useMemo(() => getLanguagePack(language), [language]);
  const profile = pack.profile;
  const prompts = pack.levelCheckPrompts;
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? profile.accentSoftDark : profile.accentSoft;
  const primaryTextOnAccent = isDark ? '#161412' : '#FFFFFF';
  const hasApiKey = settings.geminiApiKey.trim().length > 0;

  const [stepIndex, setStepIndex] = useState(0);
  const [entries, setEntries] = useState<Record<string, StepResponseEntry>>({});
  const [showTextInput, setShowTextInput] = useState(false);
  const [meaningVisible, setMeaningVisible] = useState(settings.showMeaningByDefault);
  const [playingKind, setPlayingKind] = useState<'none' | 'prompt' | 'slow' | 'user'>(
    'none',
  );
  const [isAssessing, setIsAssessing] = useState(false);
  const [assessment, setAssessment] = useState<LevelCheckAssessment | null>(null);
  const [usedOfflineFallback, setUsedOfflineFallback] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 120);
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const isRecording = isRecordingLocal || recorderState.isRecording;
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;

  const isMountedRef = useRef(true);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const recordingStartRef = useRef(0);
  const assessSeqRef = useRef(0);
  const bodyScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const safeStepIndex =
    prompts.length > 0 ? Math.min(stepIndex, prompts.length - 1) : 0;
  const currentPrompt = prompts[safeStepIndex] ?? prompts[0];
  const currentEntry = currentPrompt ? entries[currentPrompt.id] : undefined;
  const headerExpression = useMemo(
    () =>
      inferLivePenpalExpression({
        isRecording,
        isProcessing: isAssessing,
        isPlayingAudio: playingKind === 'prompt' || playingKind === 'slow',
        hasSkippedPrompt: Boolean(currentEntry?.skipped),
        spottedWord: Boolean(assessment),
      }),
    [assessment, currentEntry?.skipped, isAssessing, isRecording, playingKind],
  );

  // Reset modal flow whenever opened or language changes.
  useEffect(() => {
    if (!visible) return;
    assessSeqRef.current += 1;
    setStepIndex(0);
    setEntries({});
    setShowTextInput(false);
    setMeaningVisible(settings.showMeaningByDefault);
    setPlayingKind('none');
    setIsAssessing(false);
    setAssessment(null);
    setUsedOfflineFallback(false);
    setErrorBanner(null);
  }, [visible, language, settings.showMeaningByDefault]);

  // Reset per-step UI helpers on step change and scroll smoothly back to top for 3–5 tier comfort.
  useEffect(() => {
    void stopAllAudioPlayback();
    setMeaningVisible(settings.showMeaningByDefault);
    setPlayingKind('none');
    setErrorBanner(null);
    const promptForStep = prompts[safeStepIndex];
    const entry = promptForStep ? entries[promptForStep.id] : undefined;
    setShowTextInput(Boolean(entry?.spokenText && !entry.audioUri));
    bodyScrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [safeStepIndex, language]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (assessment) {
      bodyScrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [assessment]);

  // Cleanup playback & recording on unmount or modal close.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      assessSeqRef.current += 1;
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

  useEffect(() => {
    if (!visible) {
      void stopAllAudioPlayback();
      if (isRecordingRef.current) {
        setIsRecordingLocal(false);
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
    }
  }, [visible, recorder]);

  const recorderDurationRef = useRef<number>(0);
  recorderDurationRef.current = recorderState.durationMillis ?? 0;

  // Recording timer & gentle pulse animation.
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
          toValue: 1.15,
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

  const resetAudioModeAfterRecording = async () => {
    if (Platform.OS !== 'web') {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    }
  };

  const handleClose = async () => {
    assessSeqRef.current += 1;
    await stopAllAudioPlayback();
    if (isRecordingRef.current) {
      setIsRecordingLocal(false);
      try {
        await recorder.stop();
      } catch {
        // Ignore recorder stop errors on close.
      } finally {
        await resetAudioModeAfterRecording();
      }
    } else {
      await resetAudioModeAfterRecording();
    }
    setPlayingKind('none');
    onClose();
  };

  const handlePlayPrompt = async (slow = false) => {
    if (!currentPrompt || isRecording) return;
    const requested = slow ? 'slow' : 'prompt';
    if (playingKind === requested) {
      await stopAllAudioPlayback();
      setPlayingKind('none');
      return;
    }

    setPlayingKind(requested);
    await speakWithDeviceVoice(currentPrompt.promptText, language, {
      rate: slow ? 0.75 : 0.94,
      onFinish: () => {
        if (isMountedRef.current) {
          setPlayingKind((prev) => (prev === requested ? 'none' : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current) setPlayingKind('none');
    });
  };

  const handlePlayUserClip = async () => {
    if (!currentEntry?.audioUri || isRecording) return;
    if (playingKind === 'user') {
      await stopAllAudioPlayback();
      setPlayingKind('none');
      return;
    }

    setPlayingKind('user');
    await playAudioUri(currentEntry.audioUri, {
      rate: 1.0,
      onFinish: () => {
        if (isMountedRef.current) {
          setPlayingKind((prev) => (prev === 'user' ? 'none' : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current) setPlayingKind('none');
    });
  };

  const startRecording = async () => {
    if (isAssessing || isRecordingRef.current || !currentPrompt) return;
    setErrorBanner(null);

    try {
      await stopAllAudioPlayback();
      setPlayingKind('none');

      const permission = await requestRecordingPermissionsAsync();
      if (!isMountedRef.current || !visibleRef.current) {
        await resetAudioModeAfterRecording();
        return;
      }
      if (!permission.granted) {
        setErrorBanner(ui.levelCheck.micPermissionError);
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
      if (!isMountedRef.current || !visibleRef.current) {
        await resetAudioModeAfterRecording();
        return;
      }
      recordingStartRef.current = Date.now();
      recorder.record();
      setIsRecordingLocal(true);
    } catch (err) {
      setIsRecordingLocal(false);
      await resetAudioModeAfterRecording();
      setErrorBanner(
        err instanceof Error ? err.message : ui.levelCheck.startRecordingError,
      );
    }
  };

  const stopRecording = async (discard = false) => {
    if (!isRecordingRef.current || !currentPrompt) return;

    const measuredDuration = Math.max(
      recorderState.durationMillis || 0,
      Date.now() - recordingStartRef.current,
    );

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

      if (discard) return;

      const uri = recorder.uri;
      if (!uri) {
        setErrorBanner(ui.echo.emptyRecordingError);
        return;
      }

      if (measuredDuration < 350) {
        setErrorBanner(ui.levelCheck.shortRecordingError);
        return;
      }

      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      try {
        const encoded = await readAudioUriAsBase64(uri);
        audioBase64 = encoded.base64;
        audioMimeType = encoded.mimeType;
      } catch {
        // Keep duration + URI so offline fallback still works cleanly.
      }

      if (!isMountedRef.current) return;

      setEntries((prev) => ({
        ...prev,
        [currentPrompt.id]: {
          ...prev[currentPrompt.id],
          audioUri: uri,
          audioBase64,
          audioMimeType,
          durationMs: measuredDuration,
          skipped: false,
        },
      }));
      setErrorBanner(null);
    } catch (err) {
      await resetAudioModeAfterRecording();
      setErrorBanner(
        err instanceof Error ? err.message : ui.dock.finishRecordingError,
      );
    }
  };

  const handleToggleMic = () => {
    if (isAssessing) return;
    if (isRecording) {
      void stopRecording(false);
    } else {
      void startRecording();
    }
  };

  const handleChangeTypedText = (text: string) => {
    if (!currentPrompt) return;
    setEntries((prev) => ({
      ...prev,
      [currentPrompt.id]: {
        ...prev[currentPrompt.id],
        spokenText: text,
        skipped: false,
      },
    }));
  };

  const runAssessment = async (finalEntries: Record<string, StepResponseEntry>) => {
    await stopAllAudioPlayback();
    setPlayingKind('none');

    if (isRecordingRef.current) {
      setIsRecordingLocal(false);
      try {
        await recorder.stop();
      } catch {
        // Ignore stop error.
      } finally {
        await resetAudioModeAfterRecording();
      }
    }

    const samples: LevelCheckSampleInput[] = prompts.map((prompt) => {
      const entry = finalEntries[prompt.id];
      return {
        promptId: prompt.id,
        tier: prompt.tier,
        promptText: prompt.promptText,
        spokenText: entry?.spokenText?.trim() || undefined,
        durationMs: entry?.durationMs,
        audioBase64: entry?.audioBase64,
        audioMimeType: entry?.audioMimeType,
      };
    });

    const hasResponse = samples.some(
      (s) => Boolean(s.audioBase64) || Boolean(s.spokenText),
    );

    if (!hasApiKey || !hasResponse) {
      const offlineResult = estimateLevelOffline(language, samples);
      setAssessment(offlineResult);
      setUsedOfflineFallback(true);
      setIsAssessing(false);
      return;
    }

    const seq = ++assessSeqRef.current;
    setIsAssessing(true);
    setErrorBanner(null);
    setUsedOfflineFallback(false);

    try {
      const result = await assessLevelCheckWithGemini({
        apiKey: settings.geminiApiKey,
        model: settings.chatModel,
        language,
        prompts,
        samples,
        nativeLanguage: settings.nativeLanguage,
      });

      if (!isMountedRef.current || assessSeqRef.current !== seq) return;
      setAssessment(result);
      setUsedOfflineFallback(false);
    } catch {
      if (!isMountedRef.current || assessSeqRef.current !== seq) return;
      const offlineResult = estimateLevelOffline(language, samples);
      setAssessment(offlineResult);
      setUsedOfflineFallback(true);
    } finally {
      if (isMountedRef.current && assessSeqRef.current === seq) {
        setIsAssessing(false);
      }
    }
  };

  const handleSkipStep = () => {
    if (!currentPrompt || isRecording || isAssessing) return;
    const nextEntries: Record<string, StepResponseEntry> = {
      ...entries,
      [currentPrompt.id]: { skipped: true },
    };
    setEntries(nextEntries);
    if (safeStepIndex < prompts.length - 1) {
      setStepIndex(safeStepIndex + 1);
    } else {
      void runAssessment(nextEntries);
    }
  };

  const handleAdvanceStep = () => {
    if (isRecording || isAssessing) return;
    if (safeStepIndex < prompts.length - 1) {
      setStepIndex(safeStepIndex + 1);
    } else {
      void runAssessment(entries);
    }
  };

  const handleFinishEarly = () => {
    if (isRecording || isAssessing) return;
    void runAssessment(entries);
  };

  const handleApplyLevel = (chosenLevel: ProficiencyLevel) => {
    markLevelChecked(language, chosenLevel);
    void handleClose();
  };

  const handleRestartCheck = () => {
    void stopAllAudioPlayback();
    if (isRecordingRef.current) {
      setIsRecordingLocal(false);
      void recorder
        .stop()
        .catch(() => {})
        .finally(() => void resetAudioModeAfterRecording());
    }
    setStepIndex(0);
    setEntries({});
    setAssessment(null);
    setUsedOfflineFallback(false);
    setShowTextInput(false);
    setErrorBanner(null);
  };

  const hasCurrentAnswer = Boolean(
    currentEntry?.audioUri || (currentEntry?.spokenText?.trim().length ?? 0) > 0,
  );
  const answeredStepCount = prompts.filter((p) => {
    const e = entries[p.id];
    return Boolean(e?.audioUri || (e?.spokenText?.trim().length ?? 0) > 0);
  }).length;
  const isLastStep = safeStepIndex >= prompts.length - 1;

  return (
    <AnimatedModal
      visible={visible}
      onRequestClose={() => void handleClose()}
      variant="sheet"
      backdropStyle={styles.backdrop}
      contentStyle={[
        styles.sheet,
        {
          backgroundColor: colors.backgroundPaper,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
      backdropAccessibilityLabel={ui.common.close}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerIdentity}>
          <PenpalAvatar language={language} size={44} expression={headerExpression} />
          <View style={styles.headerCopy}>
            <Text style={[styles.kicker, { color: accent }]}>
              {ui.levelCheck.kicker}
            </Text>
            <Text style={[styles.title, { color: colors.text }]}>
              {fmt(ui.levelCheck.title, { name: profile.name })}
            </Text>
          </View>
        </View>

        <TactilePressable
          pressedScale={0.94}
          onPress={() => void handleClose()}
          style={[styles.closeBtn, { backgroundColor: colors.backgroundElement }]}
          accessibilityRole="button"
          accessibilityLabel={ui.common.close}>
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </TactilePressable>
      </View>

      {/* Body */}
      <ScrollView
        ref={bodyScrollRef}
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {isAssessing ? (
          <View style={styles.assessingBox}>
            <ActivityIndicator size="large" color={accent} />
            <Text style={[styles.assessingTitle, { color: colors.text }]}>
              {fmt(ui.levelCheck.assessingTitle, { name: profile.name })}
            </Text>
            <Text style={[styles.assessingCopy, { color: colors.textSecondary }]}>
              {ui.levelCheck.assessingCopy}
            </Text>
          </View>
        ) : assessment ? (
          /* Warm Level Recommendation Card */
          <View style={styles.resultWrap}>
            <View
              style={[
                styles.recommendationCard,
                {
                  backgroundColor: softAccentBg,
                  borderColor: `${accent}50`,
                },
              ]}>
              <View style={styles.recommendationTopRow}>
                <PenpalAvatar language={language} size={44} expression="surprised" />
                <View
                  style={[
                    styles.recommendedBadge,
                    { backgroundColor: colors.backgroundPaper },
                  ]}>
                  <Ionicons name="sparkles" size={13} color={accent} />
                  <Text style={[styles.recommendedBadgeText, { color: accent }]}>
                    {fmt(ui.levelCheck.recommendedPace, {
                      level: ui.levels[assessment.recommendedLevel],
                    })}
                  </Text>
                </View>
              </View>

              <Text style={[styles.recommendationHeading, { color: colors.text }]}>
                {ui.levelFullLabels[assessment.recommendedLevel]}
              </Text>

              <Text style={[styles.recommendationSummary, { color: colors.text }]}>
                {assessment.summary}
              </Text>

              {/* Strengths Chips */}
              {assessment.strengths.length > 0 ? (
                <View style={styles.strengthsWrap}>
                  {assessment.strengths.map((strength, idx) => (
                    <View
                      key={`${strength}-${idx}`}
                      style={[
                        styles.strengthChip,
                        {
                          backgroundColor: colors.backgroundPaper,
                          borderColor: `${colors.sage}45`,
                        },
                      ]}>
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={colors.sage}
                        style={styles.strengthChipIcon}
                      />
                      <Text
                        style={[styles.strengthChipText, { color: colors.text }]}>
                        {strength}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Optional Next Focus */}
              {assessment.nextFocus ? (
                <View
                  style={[
                    styles.nextFocusBox,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Ionicons name="compass-outline" size={15} color={accent} />
                  <Text
                    style={[styles.nextFocusText, { color: colors.textSecondary }]}>
                    {assessment.nextFocus}
                  </Text>
                </View>
              ) : null}

              {usedOfflineFallback ? (
                <Text style={[styles.offlineNote, { color: colors.textMuted }]}>
                  {hasApiKey
                    ? ui.levelCheck.offlineBusyNote
                    : ui.levelCheck.offlineNoKeyNote}
                </Text>
              ) : null}
            </View>

            {/* Primary CTA */}
            <TactilePressable
              onPress={() => handleApplyLevel(assessment.recommendedLevel)}
              accessibilityRole="button"
              accessibilityLabel={fmt(ui.levelCheck.useLevelCta, {
                level: ui.levels[assessment.recommendedLevel],
              })}
              style={[
                styles.primaryResultBtn,
                {
                  backgroundColor: accent,
                },
              ]}>
              <Text
                style={[
                  styles.primaryResultBtnText,
                  { color: primaryTextOnAccent },
                ]}>
                {fmt(ui.levelCheck.useLevelCta, {
                  level: ui.levels[assessment.recommendedLevel],
                })}
              </Text>
              <Ionicons name="arrow-forward" size={16} color={primaryTextOnAccent} />
            </TactilePressable>

            {/* Subtle Other Level Pills */}
            <View style={styles.altLevelsSection}>
              <Text style={[styles.altLevelsLabel, { color: colors.textMuted }]}>
                {ui.levelCheck.orPickAnyPace}
              </Text>
              <View style={styles.altLevelsRow}>
                {PROFICIENCY_LEVELS.map((lvl) => {
                  const isRec = lvl === assessment.recommendedLevel;
                  return (
                    <TactilePressable
                      key={lvl}
                      onPress={() => handleApplyLevel(lvl)}
                      accessibilityRole="button"
                      accessibilityLabel={ui.levelFullLabels[lvl]}
                      style={[
                        styles.altLevelPill,
                        {
                          backgroundColor: isRec
                            ? softAccentBg
                            : colors.backgroundElement,
                          borderColor: isRec ? accent : colors.border,
                        },
                      ]}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.altLevelPillText,
                          { color: isRec ? accent : colors.text },
                        ]}>
                        {ui.levels[lvl]}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>

              <TactilePressable
                onPress={handleRestartCheck}
                style={styles.retryLink}
                accessibilityRole="button">
                <Ionicons name="refresh-outline" size={13} color={colors.textMuted} />
                <Text style={[styles.retryLinkText, { color: colors.textMuted }]}>
                  {ui.levelCheck.tryAgain}
                </Text>
              </TactilePressable>
            </View>
          </View>
        ) : currentPrompt ? (
          /* Active Prompt Step */
          <View style={styles.stepWrap}>
            {/* 3–5 step gentle progress indicator */}
            <View style={styles.progressRow}>
              <View style={styles.progressDots}>
                {prompts.map((p, idx) => {
                  const entry = entries[p.id];
                  const answered = Boolean(
                    entry?.audioUri || entry?.spokenText?.trim(),
                  );
                  const skipped = Boolean(entry?.skipped && !answered);
                  const isCurrent = idx === safeStepIndex;
                  return (
                    <View
                      key={p.id}
                      style={[
                        styles.progressDot,
                        {
                          backgroundColor: isCurrent
                            ? accent
                            : answered
                              ? colors.sage
                              : skipped
                                ? colors.amber
                                : colors.borderStrong,
                          width: isCurrent
                            ? prompts.length >= 5
                              ? 18
                              : 22
                            : 8,
                        },
                      ]}
                    />
                  );
                })}
              </View>

              <View style={styles.stepCounterGroup}>
                <Text
                  style={[styles.stepCounter, { color: colors.textMuted }]}
                  numberOfLines={1}>
                  {fmt(ui.levelCheck.stepCounter, {
                    step: safeStepIndex + 1,
                    total: prompts.length,
                  })}
                </Text>
                <View style={[styles.tierPill, { backgroundColor: softAccentBg }]}>
                  <Text
                    style={[styles.tierPillText, { color: accent }]}
                    numberOfLines={1}>
                    {ui.levels[currentPrompt.tier]}
                  </Text>
                </View>
              </View>
            </View>

            {errorBanner ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: `${colors.danger}45`,
                  },
                ]}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.danger}
                />
                <Text style={[styles.errorBannerText, { color: colors.danger }]}>
                  {errorBanner}
                </Text>
              </View>
            ) : null}

            {/* Prompt Paper Card */}
            <View
              style={[
                styles.promptCard,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}>
              <FuriganaText
                segments={currentPrompt.segments}
                language={language}
                showFurigana={settings.showFurigana}
                fontSize={19}
                accentColor={accent}
              />

              {/* Listen 1.0x + 0.75x + Peek meaning */}
              <View style={styles.promptAudioRow}>
                <TactilePressable
                  onPress={() => void handlePlayPrompt(false)}
                  disabled={isRecording}
                  accessibilityRole="button"
                  accessibilityLabel={
                    playingKind === 'prompt' ? ui.common.stop : ui.common.listen
                  }
                  style={[
                    styles.audioPill,
                    {
                      backgroundColor:
                        playingKind === 'prompt' ? accent : softAccentBg,
                    },
                  ]}>
                  <Ionicons
                    name={playingKind === 'prompt' ? 'stop' : 'volume-high-outline'}
                    size={15}
                    color={
                      playingKind === 'prompt' ? primaryTextOnAccent : accent
                    }
                  />
                  <Text
                    style={[
                      styles.audioPillText,
                      {
                        color:
                          playingKind === 'prompt' ? primaryTextOnAccent : accent,
                      },
                    ]}>
                    {playingKind === 'prompt' ? ui.common.stop : ui.common.listen}
                  </Text>
                </TactilePressable>

                <TactilePressable
                  onPress={() => void handlePlayPrompt(true)}
                  disabled={isRecording}
                  accessibilityRole="button"
                  accessibilityLabel={
                    playingKind === 'slow'
                      ? ui.common.stop
                      : ui.practice.listenSlow075
                  }
                  style={[
                    styles.audioPill,
                    {
                      backgroundColor:
                        playingKind === 'slow'
                          ? accent
                          : colors.backgroundElement,
                    },
                  ]}>
                  <Ionicons
                    name={playingKind === 'slow' ? 'stop' : 'speedometer-outline'}
                    size={14}
                    color={
                      playingKind === 'slow'
                        ? primaryTextOnAccent
                        : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.audioPillText,
                      {
                        color:
                          playingKind === 'slow'
                            ? primaryTextOnAccent
                            : colors.textSecondary,
                      },
                    ]}>
                    0.75×
                  </Text>
                </TactilePressable>

                <TactilePressable
                  onPress={() => setMeaningVisible((v) => !v)}
                  accessibilityRole="button"
                  style={[
                    styles.peekPill,
                    { borderColor: colors.border },
                  ]}>
                  <Text style={[styles.peekPillText, { color: colors.textSecondary }]}>
                    {meaningVisible ? ui.turnCard.hideMeaning : ui.turnCard.peekMeaning}
                  </Text>
                </TactilePressable>
              </View>

              {meaningVisible ? (
                <Text
                  style={[styles.promptMeaning, { color: colors.textSecondary }]}>
                  {currentPrompt.meaning}
                </Text>
              ) : null}

              {/* Gentle Cue */}
              <View
                style={[
                  styles.cueBox,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor: colors.border,
                  },
                ]}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={14}
                  color={accent}
                />
                <Text style={[styles.cueText, { color: colors.textSecondary }]}>
                  {currentPrompt.cue}
                </Text>
              </View>
            </View>

            {/* Speak Aloud Control */}
            <View style={styles.responseBox}>
              <View style={styles.micRow}>
                {isRecording ? (
                  <TactilePressable
                    pressedScale={0.94}
                    onPress={() => void stopRecording(true)}
                    accessibilityRole="button"
                    accessibilityLabel={ui.dock.a11yCancelRecording}
                    style={[
                      styles.cancelRecBtn,
                      { backgroundColor: colors.backgroundElement },
                    ]}>
                    <Ionicons name="close" size={18} color={colors.textSecondary} />
                  </TactilePressable>
                ) : null}

                <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                  <TactilePressable
                    onPress={handleToggleMic}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isRecording ? ui.common.stop : ui.levelCheck.speakAloud
                    }
                    style={[
                      styles.micButton,
                      {
                        backgroundColor: isRecording ? colors.danger : accent,
                      },
                    ]}>
                    <Ionicons
                      name={isRecording ? 'stop' : 'mic'}
                      size={20}
                      color={isRecording ? '#FFFFFF' : primaryTextOnAccent}
                    />
                    <Text
                      style={[
                        styles.micButtonText,
                        { color: isRecording ? '#FFFFFF' : primaryTextOnAccent },
                      ]}>
                      {isRecording
                        ? fmt(ui.levelCheck.stopTimer, {
                            time: formatTimer(elapsedMs),
                          })
                        : currentEntry?.audioUri
                          ? ui.levelCheck.rerecordAloud
                          : ui.levelCheck.speakAloud}
                    </Text>
                  </TactilePressable>
                </Animated.View>
              </View>

              {/* Saved Voice Clip Preview */}
              {currentEntry?.audioUri && !isRecording ? (
                <View
                  style={[
                    styles.savedClipRow,
                    {
                      backgroundColor: colors.sageSoft,
                      borderColor: `${colors.sage}40`,
                    },
                  ]}>
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.sage}
                  />
                  <Text style={[styles.savedClipText, { color: colors.text }]}>
                    {ui.levelCheck.voiceClipReady}
                    {currentEntry.durationMs
                      ? ` (${formatTimer(currentEntry.durationMs)})`
                      : ''}
                  </Text>
                  <TactilePressable
                    onPress={() => void handlePlayUserClip()}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingKind === 'user' ? ui.common.stop : ui.common.hear
                    }
                    style={[
                      styles.clipPlayBtn,
                      { backgroundColor: colors.backgroundPaper },
                    ]}>
                    <Ionicons
                      name={playingKind === 'user' ? 'stop' : 'play'}
                      size={13}
                      color={colors.sage}
                    />
                    <Text style={[styles.clipPlayText, { color: colors.sage }]}>
                      {playingKind === 'user' ? ui.common.stop : ui.common.hear}
                    </Text>
                  </TactilePressable>
                </View>
              ) : null}

              {/* Secondary options: Type quietly + Too tricky / Skip */}
              <View style={styles.secondaryOptionsRow}>
                <TactilePressable
                  onPress={() => setShowTextInput((v) => !v)}
                  disabled={isRecording}
                  accessibilityRole="button"
                  style={[
                    styles.quietBtn,
                    {
                      backgroundColor: showTextInput
                        ? softAccentBg
                        : colors.backgroundElement,
                      borderColor: showTextInput ? `${accent}45` : colors.border,
                    },
                  ]}>
                  <Ionicons
                    name="keypad-outline"
                    size={14}
                    color={showTextInput ? accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.quietBtnText,
                      { color: showTextInput ? accent : colors.textSecondary },
                    ]}>
                    {ui.levelCheck.typeQuietly}
                  </Text>
                </TactilePressable>

                <TactilePressable
                  onPress={handleSkipStep}
                  disabled={isRecording}
                  accessibilityRole="button"
                  style={[
                    styles.skipBtn,
                    {
                      backgroundColor: colors.backgroundElement,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[styles.skipBtnText, { color: colors.textSecondary }]}>
                    {ui.levelCheck.tooTrickySkip}
                  </Text>
                </TactilePressable>
              </View>

              {showTextInput ? (
                <TextInput
                  value={currentEntry?.spokenText ?? ''}
                  onChangeText={handleChangeTypedText}
                  placeholder={fmt(ui.levelCheck.typePlaceholder, {
                    language: ui.languageNames[language],
                  })}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[
                    styles.quietInput,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              ) : null}
            </View>

            {/* Step Navigation Footer */}
            <View style={[styles.stepFooter, { borderTopColor: colors.border }]}>
              <View style={styles.stepFooterNavRow}>
                {safeStepIndex > 0 ? (
                  <TactilePressable
                    onPress={() => setStepIndex(Math.max(0, safeStepIndex - 1))}
                    disabled={isRecording}
                    accessibilityRole="button"
                    accessibilityLabel={ui.common.previous}
                    style={[
                      styles.navGhostBtn,
                      { backgroundColor: colors.backgroundElement },
                    ]}>
                    <Ionicons
                      name="chevron-back"
                      size={15}
                      color={colors.textSecondary}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.navGhostText, { color: colors.textSecondary }]}>
                      {ui.common.previous}
                    </Text>
                  </TactilePressable>
                ) : (
                  <View />
                )}

                {hasCurrentAnswer ? (
                  <TactilePressable
                    onPress={handleAdvanceStep}
                    disabled={isRecording}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isLastStep ? ui.levelCheck.seeMyMatch : ui.common.next
                    }
                    style={[styles.nextStepBtn, { backgroundColor: accent }]}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.nextStepBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      {isLastStep ? ui.levelCheck.seeMyMatch : ui.common.next}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={15}
                      color={primaryTextOnAccent}
                    />
                  </TactilePressable>
                ) : null}
              </View>

              {!isLastStep && (answeredStepCount > 0 || safeStepIndex > 0) ? (
                <TactilePressable
                  onPress={handleFinishEarly}
                  disabled={isRecording}
                  accessibilityRole="button"
                  style={styles.finishEarlyLink}>
                  <Text
                    style={[styles.finishEarlyLinkText, { color: colors.textMuted }]}>
                    {ui.levelCheck.finishEarly}
                  </Text>
                </TactilePressable>
              ) : null}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </AnimatedModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 20, 18, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '88%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.24,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  avatarBadge: {
    width: 38,
    height: 38,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarMonogram: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  assessingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.md,
  },
  assessingTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    textAlign: 'center',
  },
  assessingCopy: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 320,
  },
  stepWrap: {
    gap: Spacing.md,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  progressDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  progressDot: {
    height: 8,
    borderRadius: Radius.pill,
  },
  stepCounterGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  stepCounter: {
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 0,
  },
  tierPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    flexShrink: 1,
  },
  tierPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  promptCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  promptAudioRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  audioPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  peekPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  peekPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  promptMeaning: {
    fontSize: 13.5,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  cueBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: Spacing.sm + 2,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cueText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  responseBox: {
    gap: Spacing.md,
    alignItems: 'center',
  },
  micRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  cancelRecBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: Radius.pill,
    minWidth: 172,
  },
  micButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  savedClipRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  savedClipText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  clipPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  clipPlayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  secondaryOptionsRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  quietBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  quietBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  skipBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  skipBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  quietInput: {
    width: '100%',
    minHeight: 72,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  stepFooter: {
    gap: Spacing.xs + 2,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stepFooterNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'nowrap',
    gap: Spacing.sm,
  },
  navGhostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  navGhostText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  nextStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    marginLeft: 'auto',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  nextStepBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  finishEarlyLink: {
    alignSelf: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  finishEarlyLinkText: {
    fontSize: 12,
    fontWeight: '600',
  },
  resultWrap: {
    gap: Spacing.md,
  },
  recommendationCard: {
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  recommendationTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  recommendedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  recommendedBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  recommendationHeading: {
    fontSize: 19,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  recommendationSummary: {
    fontSize: 14,
    lineHeight: 21,
  },
  strengthsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
    width: '100%',
  },
  strengthChip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  strengthChipIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  strengthChipText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    flexShrink: 1,
    minWidth: 0,
  },
  nextFocusBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: Spacing.sm + 2,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  nextFocusText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  offlineNote: {
    fontSize: 11.5,
    fontStyle: 'italic',
  },
  primaryResultBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
  },
  primaryResultBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  altLevelsSection: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: 2,
  },
  altLevelsLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  altLevelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    width: '100%',
  },
  altLevelPill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  altLevelPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  retryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
  },
  retryLinkText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
