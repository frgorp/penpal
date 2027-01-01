import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import Reanimated, {
  cancelAnimation,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import {
  darkenHexColor,
  EXPAND_ENTERING,
  RecordingWaveform,
  SMOOTH_EASING,
  TactilePressable,
  WAVE_EASING,
} from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { primeWebAudioForPlayback, stopAllAudioPlayback } from '@/services/speech';
import type { LanguageCode } from '@/types/penpal';

interface PushToTalkDockProps {
  language: LanguageCode;
  isProcessing: boolean;
  statusMessage?: string | null;
  customMicHint?: string;
  accentOverride?: string;
  disabled?: boolean;
  sparksOpen?: boolean;
  onToggleSparks?: () => void;
  onRecordingChange?: (recording: boolean) => void;
  onAudioRecorded: (payload: { uri: string; durationMs: number }) => void;
  onSendText: (text: string) => void;
  onError: (message: string) => void;
}

const MIN_RECORDING_DURATION_MS = 450;

/** Prevents iOS Safari long-press text-selection & copy callout menus on push-to-talk controls. */
const WEB_NO_SELECT_STYLE: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'manipulation',
      } as unknown as ViewStyle)
    : undefined;

let cachedWebMicPermissionGranted = false;

function isMicPermissionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybeErr = err as { name?: unknown; message?: unknown };
  if (
    maybeErr.name === 'NotAllowedError' ||
    maybeErr.name === 'PermissionDeniedError' ||
    maybeErr.name === 'SecurityError'
  ) {
    return true;
  }
  if (
    typeof maybeErr.message === 'string' &&
    /notallowederror|permission|not allowed|denied/i.test(maybeErr.message)
  ) {
    return true;
  }
  return false;
}

function formatTimer(millis: number): string {
  const totalSeconds = Math.floor(millis / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function PushToTalkDock({
  language,
  isProcessing,
  statusMessage,
  customMicHint,
  accentOverride,
  disabled,
  sparksOpen,
  onToggleSparks,
  onRecordingChange,
  onAudioRecorded,
  onSendText,
  onError,
}: PushToTalkDockProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const penpal = PENPALS[language];
  const accent = accentOverride ?? getPenpalAccent(language, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 120);

  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [draftText, setDraftText] = useState('');

  const pressStartRef = useRef<number | null>(null);
  const recordingStartRef = useRef<number>(0);
  const isStartingRef = useRef<boolean>(false);
  const pendingStopAfterStartRef = useRef<boolean>(false);
  const stoppingOnTapRef = useRef<boolean>(false);
  const webMicPermissionGrantedRef = useRef<boolean>(cachedWebMicPermissionGranted);
  const recorderDurationRef = useRef<number>(0);
  recorderDurationRef.current = recorderState.durationMillis ?? 0;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rippleAnim = useRef(new Animated.Value(0)).current;

  const isRecording = isRecordingLocal || recorderState.isRecording;
  const isMicIdle = !showKeyboard && !isRecording && !isProcessing && !disabled;

  const idleHaloScale = useSharedValue(1);
  const idleHaloOpacity = useSharedValue(0.14);

  useEffect(() => {
    if (!isMicIdle) {
      cancelAnimation(idleHaloScale);
      cancelAnimation(idleHaloOpacity);
      idleHaloScale.value = 1;
      idleHaloOpacity.value = 0;
      return;
    }

    idleHaloScale.value = 1;
    idleHaloOpacity.value = 0.14;
    idleHaloScale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1500, easing: WAVE_EASING }),
        withTiming(1.0, { duration: 1500, easing: WAVE_EASING }),
      ),
      -1,
      false,
    );
    idleHaloOpacity.value = withRepeat(
      withSequence(
        withTiming(0.32, { duration: 1500, easing: WAVE_EASING }),
        withTiming(0.14, { duration: 1500, easing: WAVE_EASING }),
      ),
      -1,
      false,
    );

    return () => {
      cancelAnimation(idleHaloScale);
      cancelAnimation(idleHaloOpacity);
    };
  }, [idleHaloOpacity, idleHaloScale, isMicIdle]);

  const idleHaloStyle = useAnimatedStyle(() => ({
    opacity: idleHaloOpacity.value,
    transform: [{ scale: idleHaloScale.value }],
  }));

  const micBgColor = isRecording
    ? colors.danger
    : isProcessing || disabled
      ? colors.backgroundSelected
      : accent;
  const micLipColor = darkenHexColor(micBgColor, 0.24);

  useEffect(() => {
    onRecordingChange?.(isRecording);
  }, [isRecording, onRecordingChange]);

  useEffect(() => {
    if (!isRecording) {
      recordingStartRef.current = 0;
      setElapsedMs(0);
      pulseAnim.setValue(1);
      rippleAnim.setValue(0);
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

    const useNativeDriver = Platform.OS !== 'web';
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.18,
          duration: 650,
          useNativeDriver,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 650,
          useNativeDriver,
        }),
      ]),
    );
    const rippleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(rippleAnim, {
          toValue: 1,
          duration: 1300,
          useNativeDriver,
        }),
        Animated.timing(rippleAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver,
        }),
      ]),
    );
    pulseLoop.start();
    rippleLoop.start();

    return () => {
      clearInterval(interval);
      pulseLoop.stop();
      rippleLoop.stop();
    };
  }, [isRecording, pulseAnim, rippleAnim]);

  const startRecording = async () => {
    if (disabled || isProcessing || isRecording || isStartingRef.current) return;
    isStartingRef.current = true;
    pendingStopAfterStartRef.current = false;

    try {
      await stopAllAudioPlayback();
      const skipWebPermissionRoundTrip =
        Platform.OS === 'web' && webMicPermissionGrantedRef.current;

      if (!skipWebPermissionRoundTrip) {
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) {
          if (Platform.OS === 'web') {
            webMicPermissionGrantedRef.current = false;
            cachedWebMicPermissionGranted = false;
          }
          onError(ui.dock.micPermissionError);
          return;
        }
        if (Platform.OS === 'web') {
          webMicPermissionGrantedRef.current = true;
          cachedWebMicPermissionGranted = true;
        }
      }

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }

      // If the user already held and released before audio setup finished, cancel cleanly
      // instead of starting a stale recording or sending an empty clip.
      if (pendingStopAfterStartRef.current) {
        pendingStopAfterStartRef.current = false;
        if (Platform.OS !== 'web') {
          await setAudioModeAsync({
            allowsRecording: false,
            playsInSilentMode: true,
          }).catch(() => {});
        }
        onError(ui.dock.shortRecordingError);
        return;
      }

      try {
        await recorder.prepareToRecordAsync();
      } catch (prepareErr) {
        if (
          Platform.OS === 'web' &&
          skipWebPermissionRoundTrip &&
          isMicPermissionError(prepareErr)
        ) {
          // Cached Safari permission was revoked or stale — re-request once cleanly.
          webMicPermissionGrantedRef.current = false;
          cachedWebMicPermissionGranted = false;
          const retryPermission = await requestRecordingPermissionsAsync();
          if (!retryPermission.granted) {
            onError(ui.dock.micPermissionError);
            return;
          }
          webMicPermissionGrantedRef.current = true;
          cachedWebMicPermissionGranted = true;
          if (pendingStopAfterStartRef.current) {
            pendingStopAfterStartRef.current = false;
            onError(ui.dock.shortRecordingError);
            return;
          }
          await recorder.prepareToRecordAsync();
        } else {
          if (Platform.OS === 'web' && isMicPermissionError(prepareErr)) {
            webMicPermissionGrantedRef.current = false;
            cachedWebMicPermissionGranted = false;
          }
          throw prepareErr;
        }
      }

      if (pendingStopAfterStartRef.current) {
        pendingStopAfterStartRef.current = false;
        if (Platform.OS !== 'web') {
          await setAudioModeAsync({
            allowsRecording: false,
            playsInSilentMode: true,
          }).catch(() => {});
        }
        onError(ui.dock.shortRecordingError);
        return;
      }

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
      onError(msg);
    } finally {
      isStartingRef.current = false;
    }
  };

  const stopRecording = async (discard = false) => {
    if (!isRecording) return;

    const wallElapsed =
      recordingStartRef.current > 0 ? Math.max(0, Date.now() - recordingStartRef.current) : 0;
    const measuredDuration = Math.max(recorderState.durationMillis || 0, wallElapsed);

    setIsRecordingLocal(false);
    recordingStartRef.current = 0;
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

      if (discard) {
        return;
      }

      const uri = recorder.uri;
      if (!uri) {
        onError(ui.dock.emptyRecordingError);
        return;
      }

      if (measuredDuration < MIN_RECORDING_DURATION_MS) {
        onError(ui.dock.shortRecordingError);
        return;
      }

      onAudioRecorded({ uri, durationMs: measuredDuration });
    } catch (err) {
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
      }
      const msg = err instanceof Error ? err.message : ui.dock.finishRecordingError;
      onError(msg);
    }
  };

  const handleMicPressIn = () => {
    if (disabled || isProcessing || isStartingRef.current) return;
    if (isRecording) {
      // Tapping while already recording stops and sends — unlock Safari audio synchronously.
      pressStartRef.current = null;
      stoppingOnTapRef.current = true;
      primeWebAudioForPlayback();
      void stopRecording(false);
      return;
    }

    stoppingOnTapRef.current = false;
    pressStartRef.current = Date.now();
    void startRecording();
  };

  const handleMicPressOut = () => {
    if (stoppingOnTapRef.current) {
      stoppingOnTapRef.current = false;
      primeWebAudioForPlayback();
      return;
    }
    if (!pressStartRef.current) return;
    const heldMs = Date.now() - pressStartRef.current;
    pressStartRef.current = null;

    // If user held the button (> 400ms), treat as hold-to-talk and send on release.
    // If they tapped briefly (< 400ms), keep recording hands-free until they tap again.
    if (heldMs >= 400) {
      primeWebAudioForPlayback();
      if (isRecording) {
        void stopRecording(false);
      } else if (isStartingRef.current) {
        pendingStopAfterStartRef.current = true;
      }
    }
  };

  const handleSubmitText = () => {
    const cleaned = draftText.trim();
    if (!cleaned || isProcessing || disabled) return;
    primeWebAudioForPlayback();
    setDraftText('');
    onSendText(cleaned);
  };

  return (
    <View
      style={[
        styles.dockContainer,
        {
          backgroundColor: colors.backgroundPaper,
          borderTopColor: colors.border,
        },
      ]}>
      <View style={styles.dockInner}>
      {isProcessing ? (
        <Reanimated.View
          entering={EXPAND_ENTERING}
          style={styles.processingBanner}>
          <PenpalAvatar language={language} expression="listening" size={24} />
          <ActivityIndicator size="small" color={accent} />
          <Text style={[styles.processingText, { color: colors.textSecondary }]}>
            {statusMessage || fmt(ui.talk.listeningStatus, { name: penpal.name })}
          </Text>
        </Reanimated.View>
      ) : null}

      {showKeyboard ? (
        <Reanimated.View
          entering={FadeIn.duration(180).easing(SMOOTH_EASING)}
          style={styles.textInputRow}>
          <TactilePressable
            pressedScale={0.94}
            onPress={() => setShowKeyboard(false)}
            style={[
              styles.sideButton,
              WEB_NO_SELECT_STYLE,
              { backgroundColor: colors.backgroundElement },
            ]}
            accessibilityRole="button"
            accessibilityLabel={ui.dock.a11ySwitchToMic}>
            <Ionicons name="mic-outline" size={20} color={colors.text} />
          </TactilePressable>
          <TextInput
            value={draftText}
            onChangeText={setDraftText}
            placeholder={ui.talk.typeMessagePlaceholder}
            placeholderTextColor={colors.textMuted}
            editable={!isProcessing && !disabled}
            onSubmitEditing={handleSubmitText}
            returnKeyType="send"
            style={[
              styles.textInput,
              {
                backgroundColor: colors.backgroundElement,
                color: colors.text,
              },
            ]}
          />
          <TactilePressable
            pressedScale={0.94}
            onPress={handleSubmitText}
            disabled={!draftText.trim() || isProcessing || disabled}
            accessibilityRole="button"
            accessibilityLabel={ui.common.send}
            style={[
              styles.sendTextButton,
              WEB_NO_SELECT_STYLE,
              {
                backgroundColor:
                  draftText.trim() && !isProcessing && !disabled
                    ? accent
                    : colors.backgroundSelected,
              },
            ]}>
            <Ionicons
              name="arrow-up"
              size={18}
              color={draftText.trim() && !isProcessing && !disabled ? onAccentText : '#FFFFFF'}
            />
          </TactilePressable>
        </Reanimated.View>
      ) : (
        <Reanimated.View
          entering={FadeIn.duration(180).easing(SMOOTH_EASING)}
          style={[styles.voiceDockContent, WEB_NO_SELECT_STYLE]}>
          <View style={styles.sideSlot}>
            {isRecording ? (
              <TactilePressable
                pressedScale={0.94}
                onPress={() => stopRecording(true)}
                style={[
                  styles.sideButton,
                  WEB_NO_SELECT_STYLE,
                  { backgroundColor: colors.dangerSoft },
                ]}
                accessibilityRole="button"
                accessibilityLabel={ui.dock.a11yCancelRecording}>
                <Ionicons name="close" size={20} color={colors.danger} />
              </TactilePressable>
            ) : (
              <TactilePressable
                pressedScale={0.94}
                onPress={() => setShowKeyboard(true)}
                disabled={isProcessing}
                style={[
                  styles.sideButton,
                  WEB_NO_SELECT_STYLE,
                  { backgroundColor: colors.backgroundElement },
                ]}
                accessibilityRole="button"
                accessibilityLabel={ui.dock.a11yTypeInstead}>
                <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
              </TactilePressable>
            )}
          </View>

          <View style={[styles.micCenterColumn, WEB_NO_SELECT_STYLE]}>
            <View style={[styles.micHaloWrapper, WEB_NO_SELECT_STYLE]}>
              {isRecording ? (
                <>
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.pulseRing,
                      {
                        backgroundColor: `${colors.danger}22`,
                        opacity: rippleAnim.interpolate({
                          inputRange: [0, 0.7, 1],
                          outputRange: [0.55, 0.18, 0],
                        }),
                        transform: [
                          {
                            scale: rippleAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.92, 1.48],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.pulseRing,
                      {
                        backgroundColor: `${colors.danger}2A`,
                        transform: [{ scale: pulseAnim }],
                      },
                    ]}
                  />
                </>
              ) : isMicIdle ? (
                <Reanimated.View
                  pointerEvents="none"
                  style={[
                    styles.idleHaloRing,
                    { backgroundColor: accent },
                    idleHaloStyle,
                  ]}
                />
              ) : null}

              <Pressable
                onPressIn={handleMicPressIn}
                onPressOut={handleMicPressOut}
                disabled={isProcessing || disabled}
                accessibilityRole="button"
                accessibilityLabel={
                  isRecording
                    ? ui.dock.a11yStopAndSend
                    : fmt(ui.dock.a11yTalkTo, { name: penpal.name })
                }
                style={({ pressed }) => {
                  const isDepressed = pressed && !isProcessing && !disabled;
                  return [
                    styles.micButton,
                    WEB_NO_SELECT_STYLE,
                    {
                      backgroundColor: micBgColor,
                      borderBottomWidth: 4,
                      borderBottomColor: micLipColor,
                      transform: [
                        { translateY: isDepressed ? 2 : 0 },
                        { scale: isDepressed ? 0.96 : 1 },
                      ],
                    },
                  ];
                }}>
                <Ionicons
                  name={isRecording ? 'stop' : 'mic'}
                  size={28}
                  color={isRecording || isProcessing || disabled ? '#FFFFFF' : onAccentText}
                />
              </Pressable>
            </View>

            {isRecording ? (
              <View style={styles.recordingHintRow}>
                <RecordingWaveform color={colors.danger} />
                <Text
                  selectable={false}
                  style={[
                    styles.micHint,
                    {
                      color: colors.danger,
                    },
                  ]}>
                  {formatTimer(elapsedMs)} · {ui.talk.tapToStop}
                </Text>
              </View>
            ) : (
              <Text
                selectable={false}
                style={[
                  styles.micHint,
                  {
                    color: colors.textSecondary,
                  },
                ]}>
                {isProcessing
                  ? fmt(ui.talk.listeningStatus, { name: penpal.name })
                  : customMicHint || ui.talk.holdOrTapToSpeak}
              </Text>
            )}
          </View>

          <View style={styles.sideSlot}>
            {!isRecording && onToggleSparks ? (
              <TactilePressable
                pressedScale={0.94}
                onPress={onToggleSparks}
                disabled={isProcessing}
                style={[
                  styles.sideButton,
                  WEB_NO_SELECT_STYLE,
                  {
                    backgroundColor: sparksOpen
                      ? isDark
                        ? penpal.accentSoftDark
                        : penpal.accentSoft
                      : colors.backgroundElement,
                    borderWidth: sparksOpen ? 1 : 0,
                    borderColor: sparksOpen ? `${accent}55` : 'transparent',
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ expanded: Boolean(sparksOpen) }}
                accessibilityLabel={
                  sparksOpen ? ui.dock.a11yHideHints : ui.dock.a11yShowHints
                }>
                <Ionicons
                  name={sparksOpen ? 'bulb' : 'bulb-outline'}
                  size={19}
                  color={sparksOpen ? accent : colors.textSecondary}
                />
              </TactilePressable>
            ) : null}
          </View>
        </Reanimated.View>
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dockContainer: {
    width: '100%',
    borderTopWidth: 1,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
  },
  dockInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  processingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingBottom: 2,
  },
  processingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  voiceDockContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideSlot: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micCenterColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  micHaloWrapper: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: Radius.pill,
  },
  idleHaloRing: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: Radius.pill,
  },
  micButton: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  micHint: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  recordingHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  textInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  textInput: {
    flex: 1,
    height: 44,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    fontSize: 15,
  },
  sendTextButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
