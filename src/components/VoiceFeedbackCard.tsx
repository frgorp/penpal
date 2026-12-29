import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { FuriganaText } from '@/components/FuriganaText';
import { DRAWER_ENTERING, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { fallbackSegmentText } from '@/services/penpalPrompt';
import {
  getSpeechStatus,
  playAudioUri,
  speakWithDeviceVoice,
  stopAllAudioPlayback,
} from '@/services/speech';
import type {
  FluencyAssessment,
  GrammarTip,
  LanguageCode,
  SoundSpotlight,
  TextSegment,
} from '@/types/penpal';

export interface VoiceFeedbackRecast {
  text: string;
  segments: TextSegment[];
  meaning?: string;
  note?: string;
}

export interface FocusedDrillTarget {
  kind: 'sound' | 'phrase';
  text: string;
  segments?: TextSegment[];
  meaning?: string;
  label: string;
  cue?: string;
}

export interface FocusedDrillAttempt {
  heardText?: string;
  heardSegments?: TextSegment[];
  warmFeedback: string;
  mouthTip?: string;
  userAudioUri?: string;
}

export interface VoiceFeedbackCardProps {
  mode: 'echo' | 'response';
  language: LanguageCode;
  showFurigana: boolean;
  /** Target penpal text for echo mode so the user can A/B compare against the original prompt. */
  echoTargetText?: string;
  heardText?: string;
  heardSegments?: TextSegment[];
  warmFeedback?: string;
  recast?: VoiceFeedbackRecast;
  grammarTip?: GrammarTip;
  fluency?: FluencyAssessment;
  pronunciationCue?: SoundSpotlight;
  mouthTip?: string;
  spotlightWord?: string;
  userAudioUri?: string;
  isCommitting?: boolean;
  /** Optional focused micro-drill for practicing one specific word or phrase before continuing. */
  focusedDrill?: FocusedDrillTarget | null;
  focusedDrillAttempt?: FocusedDrillAttempt | null;
  onStartFocusedDrill?: (target: FocusedDrillTarget) => void;
  onExitFocusedDrill?: () => void;
  onRetry: () => void;
  onContinue: () => void;
  onCommit?: () => void;
}

type PlaybackKey =
  | 'none'
  | 'user'
  | 'target'
  | 'ab'
  | 'loop'
  | 'recast'
  | 'grammar'
  | 'cue';

/**
 * Compact review & retry card shown immediately after an echo or spoken reply:
 * - Lets the user A/B compare their recording directly against Gemini's recommended sound.
 * - Lets them drill just one specific word or phrase (without losing their conversation turn)
 *   or retry the whole echo/reply before moving on.
 */
export function VoiceFeedbackCard({
  mode,
  language,
  showFurigana,
  echoTargetText,
  heardText,
  heardSegments,
  warmFeedback,
  recast,
  grammarTip,
  fluency,
  pronunciationCue,
  mouthTip,
  spotlightWord,
  userAudioUri,
  isCommitting = false,
  focusedDrill = null,
  focusedDrillAttempt = null,
  onStartFocusedDrill,
  onExitFocusedDrill,
  onRetry,
  onContinue,
  onCommit,
}: VoiceFeedbackCardProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const cueAccent = isDark ? '#C3B1DC' : '#6B5785';
  const cueBg = isDark ? '#25202B' : '#F3EFF7';
  const cueBorder = isDark ? '#3C3347' : '#DDD3E8';
  const handleCommit = onCommit ?? onContinue;

  const [playingKey, setPlayingKey] = useState<PlaybackKey>('none');
  const [slowPlayback, setSlowPlayback] = useState(false);
  const [compareFocus, setCompareFocus] = useState<'pronunciation' | 'phrasing'>('pronunciation');
  const compareSeqRef = useRef(0);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimer = () => {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      compareSeqRef.current += 1;
      clearPendingTimer();
    };
  }, []);

  const stopPlayback = async () => {
    compareSeqRef.current += 1;
    clearPendingTimer();
    await stopAllAudioPlayback();
    setPlayingKey('none');
  };

  const effectiveRecast: VoiceFeedbackRecast | undefined =
    recast ??
    (fluency?.upgradeSuggestion &&
    fluency.upgradeSuggestion.text.trim().length > 0 &&
    fluency.upgradeSuggestion.text.trim() !== heardText?.trim()
      ? {
          text: fluency.upgradeSuggestion.text,
          segments:
            fluency.upgradeSuggestion.segments.length > 0
              ? fluency.upgradeSuggestion.segments
              : fallbackSegmentText(fluency.upgradeSuggestion.text, language),
          meaning: fluency.upgradeSuggestion.meaning,
          note: fluency.upgradeSuggestion.note,
        }
      : undefined);

  const displaySegments =
    heardSegments && heardSegments.length > 0
      ? heardSegments
      : heardText
        ? fallbackSegmentText(heardText, language)
        : undefined;

  const cueWord = pronunciationCue?.targetWord ?? spotlightWord;
  const cueText = pronunciationCue?.mouthFeelCue ?? mouthTip;

  const pronunciationTarget =
    pronunciationCue?.targetWord?.trim() || spotlightWord?.trim() || undefined;
  const phrasingTarget =
    effectiveRecast?.text?.trim() || grammarTip?.naturalSnippet?.trim() || undefined;
  const hasBothCompareTargets =
    !focusedDrill &&
    mode === 'response' &&
    Boolean(pronunciationTarget) &&
    Boolean(phrasingTarget) &&
    pronunciationTarget !== phrasingTarget;

  useEffect(() => {
    compareSeqRef.current += 1;
    clearPendingTimer();
    setPlayingKey('none');
    setCompareFocus('pronunciation');
  }, [
    heardText,
    userAudioUri,
    mode,
    pronunciationTarget,
    phrasingTarget,
    focusedDrill?.text,
    focusedDrillAttempt?.userAudioUri,
  ]);

  // Resolve the active comparison pair (user recording + recommended Gemini sound).
  // In response mode, prioritize pronunciationCue.targetWord first so A -> B compares
  // pronunciation on the target sound rather than pitting sentence X against a full rewrite Y.
  const compareUserUri = focusedDrill
    ? (focusedDrillAttempt?.userAudioUri ?? userAudioUri)
    : userAudioUri;
  const compareTargetText = focusedDrill
    ? focusedDrill.text
    : mode === 'echo'
      ? (pronunciationTarget || echoTargetText)
      : hasBothCompareTargets
        ? compareFocus === 'phrasing'
          ? phrasingTarget
          : pronunciationTarget
        : (pronunciationTarget || phrasingTarget);
  const activeRate = slowPlayback ? 0.75 : 1.0;

  const handlePlayUser = async () => {
    if (!compareUserUri) return;
    if (playingKey === 'user') {
      await stopPlayback();
      return;
    }
    clearPendingTimer();
    const seq = ++compareSeqRef.current;
    setPlayingKey('user');
    try {
      await playAudioUri(compareUserUri, {
        rate: 1.0,
        onFinish: () => {
          if (compareSeqRef.current === seq) {
            setPlayingKey('none');
          }
        },
      });
    } catch {
      if (compareSeqRef.current === seq) {
        setPlayingKey('none');
      }
    }
  };

  const handleSpeak = async (
    key: 'target' | 'recast' | 'grammar' | 'cue',
    text: string,
    rate: number,
  ) => {
    if (playingKey === key) {
      await stopPlayback();
      return;
    }
    clearPendingTimer();
    const seq = ++compareSeqRef.current;
    setPlayingKey(key);
    try {
      await speakWithDeviceVoice(text, language, {
        rate,
        onFinish: () => {
          if (compareSeqRef.current === seq) {
            setPlayingKey('none');
          }
        },
      });
    } catch {
      if (compareSeqRef.current === seq) {
        setPlayingKey('none');
      }
    }
  };

  const handlePlayBackToBackCompare = async () => {
    if (!compareUserUri || !compareTargetText) return;
    if (playingKey === 'ab') {
      await stopPlayback();
      return;
    }
    clearPendingTimer();
    const seq = ++compareSeqRef.current;
    const targetRate = activeRate;
    setPlayingKey('ab');
    try {
      await playAudioUri(compareUserUri, {
        rate: 1.0,
        onFinish: () => {
          if (compareSeqRef.current !== seq) return;
          pendingTimerRef.current = setTimeout(() => {
            pendingTimerRef.current = null;
            if (compareSeqRef.current !== seq) return;
            void speakWithDeviceVoice(compareTargetText, language, {
              rate: targetRate,
              onFinish: () => {
                if (compareSeqRef.current === seq) {
                  setPlayingKey('none');
                }
              },
            }).catch(() => {
              if (compareSeqRef.current === seq) {
                setPlayingKey('none');
              }
            });
          }, 260);
        },
      });
    } catch {
      if (compareSeqRef.current === seq) {
        setPlayingKey('none');
      }
    }
  };

  const handlePlayLoop = async () => {
    if (!compareTargetText) return;
    if (playingKey === 'loop') {
      await stopPlayback();
      return;
    }
    clearPendingTimer();
    const seq = ++compareSeqRef.current;
    const targetRate = activeRate;
    setPlayingKey('loop');
    try {
      await speakWithDeviceVoice(compareTargetText, language, {
        rate: targetRate,
        onFinish: () => {
          if (compareSeqRef.current !== seq) return;
          if (getSpeechStatus().phase === 'error') {
            setPlayingKey('none');
            return;
          }
          pendingTimerRef.current = setTimeout(() => {
            pendingTimerRef.current = null;
            if (compareSeqRef.current !== seq) return;
            void speakWithDeviceVoice(compareTargetText, language, {
              rate: targetRate,
              onFinish: () => {
                if (compareSeqRef.current === seq) {
                  setPlayingKey('none');
                }
              },
            }).catch(() => {
              if (compareSeqRef.current === seq) {
                setPlayingKey('none');
              }
            });
          }, 320);
        },
      });
    } catch {
      if (compareSeqRef.current === seq) {
        setPlayingKey('none');
      }
    }
  };

  const handleSwitchCompareFocus = (nextFocus: 'pronunciation' | 'phrasing') => {
    if (nextFocus === compareFocus) return;
    if (playingKey === 'target' || playingKey === 'ab' || playingKey === 'loop') {
      void stopPlayback();
    }
    setCompareFocus(nextFocus);
  };

  const badgeLabel = focusedDrill
    ? fmt(ui.feedback.drillingBadge, { label: focusedDrill.label })
    : mode === 'echo'
      ? ui.feedback.echoBadge
      : ui.feedback.replyBadge;

  const retryLabel =
    mode === 'echo' ? ui.feedback.retryEcho : ui.feedback.retryReply;
  const focusedPrimaryLabel =
    mode === 'echo' ? ui.feedback.retryFullEcho : ui.feedback.retryFullReply;
  const focusedSecondaryCommitLabel =
    mode === 'echo'
      ? ui.feedback.continueOriginalAnyway
      : ui.feedback.sendOriginalAnyway;
  const continueLabel =
    mode === 'echo'
      ? ui.feedback.continueToReply
      : fmt(ui.feedback.sendToPenpal, { name: penpal.name });

  const drillSegments =
    focusedDrill?.segments && focusedDrill.segments.length > 0
      ? focusedDrill.segments
      : focusedDrill?.text
        ? fallbackSegmentText(focusedDrill.text, language)
        : undefined;

  const drillAttemptSegments =
    focusedDrillAttempt?.heardSegments && focusedDrillAttempt.heardSegments.length > 0
      ? focusedDrillAttempt.heardSegments
      : focusedDrillAttempt?.heardText
        ? fallbackSegmentText(focusedDrillAttempt.heardText, language)
        : undefined;

  const isPlayingNative = playingKey !== 'none' && playingKey !== 'user';
  const avatarExpression = isPlayingNative
    ? 'talking'
    : pronunciationCue
      ? 'surprised'
      : 'happy';

  return (
    <Animated.View
      entering={DRAWER_ENTERING}
      style={[
        styles.container,
        {
          backgroundColor: colors.backgroundPaper,
          borderTopColor: `${accent}48`,
        },
      ]}>
      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <PenpalAvatar
          language={language}
          expression={avatarExpression}
          size={44}
        />
        <View style={styles.headerLeft}>
          <View style={[styles.badge, { backgroundColor: softAccentBg }]}>
            <Ionicons
              name={
                focusedDrill
                  ? 'locate-outline'
                  : mode === 'echo'
                    ? 'repeat-outline'
                    : 'sparkles-outline'
              }
              size={12}
              color={accent}
            />
            <Text style={[styles.badgeText, { color: accent }]} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>

          {!focusedDrill && fluency?.vibeLabel ? (
            <View style={[styles.vibeBadge, { backgroundColor: colors.sageSoft }]}>
              <Text style={[styles.vibeText, { color: colors.sage }]} numberOfLines={1}>
                {fluency.vibeLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Pronunciation focus vs Natural phrasing toggle when both exist in response mode */}
      {hasBothCompareTargets ? (
        <View
          style={[
            styles.focusToggleBar,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
            },
          ]}>
          <TactilePressable
            pressedScale={0.96}
            onPress={() => handleSwitchCompareFocus('pronunciation')}
            disabled={isCommitting}
            style={[
              styles.focusTogglePill,
              compareFocus === 'pronunciation'
                ? {
                    backgroundColor: softAccentBg,
                    borderColor: `${accent}48`,
                  }
                : { borderColor: 'transparent' },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: compareFocus === 'pronunciation' }}
            accessibilityLabel={`${ui.feedback.pronunciationFocus}: ${pronunciationTarget}`}>
            <Ionicons
              name="ear-outline"
              size={12}
              color={compareFocus === 'pronunciation' ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.focusToggleText,
                {
                  color:
                    compareFocus === 'pronunciation' ? accent : colors.textSecondary,
                },
              ]}
              numberOfLines={1}>
              {ui.feedback.pronunciationFocus}
            </Text>
          </TactilePressable>

          <TactilePressable
            pressedScale={0.96}
            onPress={() => handleSwitchCompareFocus('phrasing')}
            disabled={isCommitting}
            style={[
              styles.focusTogglePill,
              compareFocus === 'phrasing'
                ? {
                    backgroundColor: softAccentBg,
                    borderColor: `${accent}48`,
                  }
                : { borderColor: 'transparent' },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: compareFocus === 'phrasing' }}
            accessibilityLabel={ui.feedback.naturalPhrasing}>
            <Ionicons
              name="sparkles-outline"
              size={12}
              color={compareFocus === 'phrasing' ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.focusToggleText,
                {
                  color: compareFocus === 'phrasing' ? accent : colors.textSecondary,
                },
              ]}
              numberOfLines={1}>
              {ui.feedback.naturalPhrasing}
            </Text>
          </TactilePressable>
        </View>
      ) : null}

      {/* Side-by-Side Audio Comparison & Native Playback Bar */}
      {compareUserUri && compareTargetText ? (
        <View
          style={[
            styles.compareCard,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
            },
          ]}>
          <View style={styles.compareRow}>
            <TactilePressable
              pressedScale={0.95}
              onPress={() => void handlePlayUser()}
              disabled={isCommitting}
              style={[
                styles.comparePill,
                {
                  backgroundColor:
                    playingKey === 'user' ? accent : colors.backgroundPaper,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={ui.feedback.replayYours}>
              <Ionicons
                name={playingKey === 'user' ? 'stop' : 'play'}
                size={11}
                color={playingKey === 'user' ? onAccentText : colors.text}
              />
              <Text
                style={[
                  styles.comparePillText,
                  { color: playingKey === 'user' ? onAccentText : colors.text },
                ]}
                numberOfLines={1}>
                {playingKey === 'user' ? ui.common.stop : ui.feedback.yours}
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.95}
              onPress={() => void handleSpeak('target', compareTargetText, activeRate)}
              disabled={isCommitting}
              style={[
                styles.comparePill,
                {
                  backgroundColor:
                    playingKey === 'target' ? accent : colors.backgroundPaper,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${ui.feedback.target}: ${compareTargetText}`}>
              <Ionicons
                name={playingKey === 'target' ? 'stop' : 'volume-high-outline'}
                size={12}
                color={playingKey === 'target' ? onAccentText : accent}
              />
              <Text
                style={[
                  styles.comparePillText,
                  { color: playingKey === 'target' ? onAccentText : accent },
                ]}
                numberOfLines={1}>
                {playingKey === 'target' ? ui.common.stop : ui.feedback.target}
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.95}
              onPress={() => void handlePlayBackToBackCompare()}
              disabled={isCommitting}
              style={[
                styles.comparePillWide,
                {
                  backgroundColor: playingKey === 'ab' ? accent : softAccentBg,
                  borderColor: `${accent}45`,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${ui.feedback.compareAB}: ${compareTargetText}`}>
              <Ionicons
                name={playingKey === 'ab' ? 'stop' : 'swap-horizontal-outline'}
                size={12}
                color={playingKey === 'ab' ? onAccentText : accent}
              />
              <Text
                style={[
                  styles.comparePillText,
                  { color: playingKey === 'ab' ? onAccentText : accent },
                ]}
                numberOfLines={1}>
                {playingKey === 'ab' ? ui.feedback.comparing : ui.feedback.compareAB}
              </Text>
            </TactilePressable>
          </View>

          <View style={[styles.compareUtilityRow, { borderTopColor: colors.border }]}>
            <Text
              style={[styles.compareTargetPreview, { color: colors.textSecondary }]}
              numberOfLines={1}>
              {ui.feedback.target}: {compareTargetText}
            </Text>

            <View style={styles.compareModifierGroup}>
              <TactilePressable
                pressedScale={0.94}
                onPress={() => setSlowPlayback((prev) => !prev)}
                disabled={isCommitting}
                style={[
                  styles.modifierPill,
                  {
                    backgroundColor: slowPlayback ? accent : colors.backgroundPaper,
                    borderColor: slowPlayback ? accent : colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: slowPlayback }}
                accessibilityLabel={`${ui.common.slow} 0.75×`}>
                <Text
                  style={[
                    styles.modifierPillText,
                    { color: slowPlayback ? onAccentText : colors.textSecondary },
                  ]}>
                  0.75×
                </Text>
              </TactilePressable>

              <TactilePressable
                pressedScale={0.94}
                onPress={() => void handlePlayLoop()}
                disabled={isCommitting}
                style={[
                  styles.modifierPill,
                  {
                    backgroundColor:
                      playingKey === 'loop' ? accent : colors.backgroundPaper,
                    borderColor: playingKey === 'loop' ? accent : colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={
                  playingKey === 'loop' ? ui.common.stop : ui.feedback.loop2x
                }>
                <Ionicons
                  name={playingKey === 'loop' ? 'stop' : 'repeat-outline'}
                  size={12}
                  color={playingKey === 'loop' ? onAccentText : accent}
                />
                <Text
                  style={[
                    styles.modifierPillText,
                    { color: playingKey === 'loop' ? onAccentText : accent },
                  ]}>
                  {playingKey === 'loop' ? ui.common.stop : ui.feedback.loop2x}
                </Text>
              </TactilePressable>
            </View>
          </View>
        </View>
      ) : compareTargetText ? (
        <View
          style={[
            styles.compareCard,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
            },
          ]}>
          <View style={styles.compareRow}>
            <TactilePressable
              pressedScale={0.95}
              onPress={() => void handleSpeak('target', compareTargetText, activeRate)}
              disabled={isCommitting}
              style={[
                styles.comparePillWide,
                {
                  backgroundColor:
                    playingKey === 'target' ? accent : colors.backgroundPaper,
                  borderColor: `${accent}45`,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${ui.feedback.target}: ${compareTargetText}`}>
              <Ionicons
                name={playingKey === 'target' ? 'stop' : 'volume-high-outline'}
                size={12}
                color={playingKey === 'target' ? onAccentText : accent}
              />
              <Text
                style={[
                  styles.comparePillText,
                  { color: playingKey === 'target' ? onAccentText : accent },
                ]}
                numberOfLines={1}>
                {playingKey === 'target' ? ui.common.stop : ui.feedback.target}
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.94}
              onPress={() => setSlowPlayback((prev) => !prev)}
              disabled={isCommitting}
              style={[
                styles.modifierPill,
                {
                  backgroundColor: slowPlayback ? accent : colors.backgroundPaper,
                  borderColor: slowPlayback ? accent : colors.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: slowPlayback }}
              accessibilityLabel={`${ui.common.slow} 0.75×`}>
              <Text
                style={[
                  styles.modifierPillText,
                  { color: slowPlayback ? onAccentText : colors.textSecondary },
                ]}>
                0.75×
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.94}
              onPress={() => void handlePlayLoop()}
              disabled={isCommitting}
              style={[
                styles.modifierPill,
                {
                  backgroundColor:
                    playingKey === 'loop' ? accent : colors.backgroundPaper,
                  borderColor: playingKey === 'loop' ? accent : colors.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                playingKey === 'loop' ? ui.common.stop : ui.feedback.loop2x
              }>
              <Ionicons
                name={playingKey === 'loop' ? 'stop' : 'repeat-outline'}
                size={12}
                color={playingKey === 'loop' ? onAccentText : accent}
              />
              <Text
                style={[
                  styles.modifierPillText,
                  { color: playingKey === 'loop' ? onAccentText : accent },
                ]}>
                {playingKey === 'loop' ? ui.common.stop : ui.feedback.loop2x}
              </Text>
            </TactilePressable>
          </View>
        </View>
      ) : compareUserUri ? (
        <View style={styles.singleReplayRow}>
          <TactilePressable
            pressedScale={0.95}
            onPress={() => void handlePlayUser()}
            disabled={isCommitting}
            style={[
              styles.comparePill,
              {
                backgroundColor:
                  playingKey === 'user' ? accent : colors.backgroundElement,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={ui.feedback.replayYours}>
            <Ionicons
              name={playingKey === 'user' ? 'stop' : 'play'}
              size={11}
              color={playingKey === 'user' ? onAccentText : colors.text}
            />
            <Text
              style={[
                styles.comparePillText,
                { color: playingKey === 'user' ? onAccentText : colors.text },
              ]}>
              {playingKey === 'user' ? ui.common.stop : ui.feedback.replayYours}
            </Text>
          </TactilePressable>
        </View>
      ) : null}

      {/* Scrollable compact feedback body */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled>
        {focusedDrill ? (
          /* Focused Single Word / Phrase Micro-Drill View */
          <View style={styles.drillBody}>
            <View
              style={[
                styles.tipBox,
                {
                  backgroundColor: softAccentBg,
                  borderColor: `${accent}40`,
                },
              ]}>
              <Text style={[styles.sectionLabel, { color: accent }]}>
                {focusedDrill.kind === 'sound'
                  ? ui.feedback.sayJustWord
                  : ui.feedback.sayJustPhrase}
              </Text>
              {drillSegments ? (
                <FuriganaText
                  segments={drillSegments}
                  language={language}
                  showFurigana={showFurigana}
                  fontSize={18}
                  accentColor={accent}
                />
              ) : null}
              {focusedDrill.cue ? (
                <Text style={[styles.tipNote, { color: colors.textSecondary }]}>
                  {focusedDrill.cue}
                </Text>
              ) : null}
            </View>

            {focusedDrillAttempt ? (
              <View
                style={[
                  styles.tipBox,
                  {
                    backgroundColor: colors.sageSoft,
                    borderColor: `${colors.sage}38`,
                  },
                ]}>
                {drillAttemptSegments ? (
                  <View style={styles.heardBlock}>
                    <Text style={[styles.sectionLabel, { color: colors.sage }]}>
                      {ui.feedback.latestAttemptHeard}
                    </Text>
                    <FuriganaText
                      segments={drillAttemptSegments}
                      language={language}
                      showFurigana={showFurigana}
                      fontSize={15}
                      accentColor={colors.sage}
                    />
                  </View>
                ) : null}
                <Text style={[styles.warmFeedbackText, { color: colors.text }]}>
                  {focusedDrillAttempt.warmFeedback}
                </Text>
                {focusedDrillAttempt.mouthTip ? (
                  <Text style={[styles.tipNote, { color: colors.textSecondary }]}>
                    {focusedDrillAttempt.mouthTip}
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text style={[styles.drillPromptHint, { color: colors.textSecondary }]}>
                {focusedDrill.kind === 'sound'
                  ? ui.feedback.drillPromptWord
                  : ui.feedback.drillPromptPhrase}
              </Text>
            )}
          </View>
        ) : (
          /* Full Echo / Reply Feedback View */
          <>
            {displaySegments ? (
              <View style={styles.heardBlock}>
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  {mode === 'echo' ? ui.feedback.heardEcho : ui.feedback.heardYouSay}
                </Text>
                <FuriganaText
                  segments={displaySegments}
                  language={language}
                  showFurigana={showFurigana}
                  fontSize={16}
                  accentColor={accent}
                />
              </View>
            ) : null}

            {warmFeedback ? (
              <Text style={[styles.warmFeedbackText, { color: colors.text }]}>
                {warmFeedback}
              </Text>
            ) : null}

            {effectiveRecast ? (
              <View
                style={[
                  styles.tipBox,
                  {
                    backgroundColor: colors.sageSoft,
                    borderColor: `${colors.sage}38`,
                  },
                ]}>
                <View style={styles.tipHeader}>
                  <View style={styles.tipTitleRow}>
                    <Ionicons name="sparkles-outline" size={12} color={colors.sage} />
                    <Text style={[styles.tipTitle, { color: colors.sage }]}>
                      {ui.feedback.moreNatural}
                    </Text>
                  </View>
                  <View style={styles.tipActionRow}>
                    <TactilePressable
                      pressedScale={0.95}
                      onPress={() => void handleSpeak('recast', effectiveRecast.text, activeRate)}
                      style={[
                        styles.tipListenPill,
                        {
                          backgroundColor:
                            playingKey === 'recast' ? colors.sage : colors.backgroundPaper,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${ui.common.hear} · ${ui.feedback.moreNatural}`}>
                      <Ionicons
                        name={playingKey === 'recast' ? 'stop' : 'volume-high-outline'}
                        size={12}
                        color={playingKey === 'recast' ? onAccentText : colors.sage}
                      />
                      <Text
                        style={[
                          styles.tipListenText,
                          { color: playingKey === 'recast' ? onAccentText : colors.sage },
                        ]}>
                        {playingKey === 'recast' ? ui.common.stop : ui.common.hear}
                      </Text>
                    </TactilePressable>

                    {onStartFocusedDrill ? (
                      <TactilePressable
                        pressedScale={0.95}
                        onPress={() => {
                          void stopPlayback();
                          onStartFocusedDrill({
                            kind: 'phrase',
                            text: effectiveRecast.text,
                            segments: effectiveRecast.segments,
                            meaning: effectiveRecast.meaning,
                            label: ui.feedback.moreNatural,
                            cue: effectiveRecast.note,
                          });
                        }}
                        style={[
                          styles.tipListenPill,
                          { backgroundColor: colors.backgroundPaper },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${ui.common.practice} · ${ui.feedback.moreNatural}`}>
                        <Ionicons name="mic-outline" size={11} color={colors.sage} />
                        <Text style={[styles.tipListenText, { color: colors.sage }]}>
                          {ui.common.practice}
                        </Text>
                      </TactilePressable>
                    ) : null}
                  </View>
                </View>
                <FuriganaText
                  segments={effectiveRecast.segments}
                  language={language}
                  showFurigana={showFurigana}
                  fontSize={15}
                  accentColor={colors.sage}
                />
                {effectiveRecast.note ? (
                  <Text style={[styles.tipNote, { color: colors.textSecondary }]}>
                    {effectiveRecast.note}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {grammarTip ? (
              <View
                style={[
                  styles.tipBox,
                  {
                    backgroundColor: colors.amberSoft,
                    borderColor: `${colors.amber}40`,
                  },
                ]}>
                <View style={styles.tipHeader}>
                  <View style={styles.tipTitleRow}>
                    <Ionicons name="bulb-outline" size={12} color={colors.amber} />
                    <Text style={[styles.tipTitle, { color: colors.amber }]} numberOfLines={1}>
                      {ui.feedback.grammarNudge}
                    </Text>
                  </View>

                  {grammarTip.naturalSnippet ? (
                    <View style={styles.tipActionRow}>
                      <TactilePressable
                        pressedScale={0.95}
                        onPress={() =>
                          void handleSpeak('grammar', grammarTip.naturalSnippet!, activeRate)
                        }
                        style={[
                          styles.tipListenPill,
                          {
                            backgroundColor:
                              playingKey === 'grammar' ? colors.amber : colors.backgroundPaper,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${ui.common.hear} ${grammarTip.naturalSnippet}`}>
                        <Ionicons
                          name={playingKey === 'grammar' ? 'stop' : 'volume-high-outline'}
                          size={12}
                          color={playingKey === 'grammar' ? onAccentText : colors.amber}
                        />
                        <Text
                          style={[
                            styles.tipListenText,
                            { color: playingKey === 'grammar' ? onAccentText : colors.amber },
                          ]}>
                          {playingKey === 'grammar' ? ui.common.stop : ui.common.hear}
                        </Text>
                      </TactilePressable>

                      {onStartFocusedDrill ? (
                        <TactilePressable
                          pressedScale={0.95}
                          onPress={() => {
                            void stopPlayback();
                            onStartFocusedDrill({
                              kind: 'phrase',
                              text: grammarTip.naturalSnippet!,
                              label: ui.feedback.grammarNudge,
                              cue: grammarTip.tip,
                            });
                          }}
                          style={[
                            styles.tipListenPill,
                            { backgroundColor: colors.backgroundPaper },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${ui.common.practice} ${grammarTip.naturalSnippet}`}>
                          <Ionicons name="mic-outline" size={11} color={colors.amber} />
                          <Text style={[styles.tipListenText, { color: colors.amber }]}>
                            {ui.common.practice}
                          </Text>
                        </TactilePressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>

                {grammarTip.spokenSnippet || grammarTip.naturalSnippet ? (
                  <View style={styles.grammarDiffRow}>
                    {grammarTip.spokenSnippet ? (
                      <Text
                        style={[
                          styles.grammarSpokenPill,
                          {
                            backgroundColor: colors.backgroundPaper,
                            color: colors.textSecondary,
                          },
                        ]}>
                        {grammarTip.spokenSnippet}
                      </Text>
                    ) : null}
                    {grammarTip.spokenSnippet && grammarTip.naturalSnippet ? (
                      <Ionicons name="arrow-forward" size={12} color={colors.amber} />
                    ) : null}
                    {grammarTip.naturalSnippet ? (
                      <Text
                        style={[
                          styles.grammarNaturalPill,
                          {
                            backgroundColor: colors.backgroundPaper,
                            color: colors.text,
                            borderColor: `${colors.amber}45`,
                          },
                        ]}>
                        {grammarTip.naturalSnippet}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                <Text style={[styles.tipNote, { color: colors.text }]}>{grammarTip.tip}</Text>
              </View>
            ) : null}

            {cueText ? (
              <View
                style={[
                  styles.tipBox,
                  {
                    backgroundColor: cueBg,
                    borderColor: cueBorder,
                  },
                ]}>
                <View style={styles.tipHeader}>
                  <View style={styles.tipTitleRow}>
                    <Ionicons name="ear-outline" size={12} color={cueAccent} />
                    <Text style={[styles.tipTitle, { color: cueAccent }]} numberOfLines={1}>
                      {pronunciationCue?.soundLabel
                        ? `${ui.feedback.accentHint} · ${pronunciationCue.soundLabel}`
                        : ui.feedback.accentHint}
                    </Text>
                  </View>

                  {cueWord ? (
                    <View style={styles.tipActionRow}>
                      <TactilePressable
                        pressedScale={0.95}
                        onPress={() => void handleSpeak('cue', cueWord, activeRate)}
                        style={[
                          styles.tipListenPill,
                          {
                            backgroundColor:
                              playingKey === 'cue' ? cueAccent : colors.backgroundPaper,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${ui.common.hear} ${cueWord}`}>
                        <Ionicons
                          name={playingKey === 'cue' ? 'stop' : 'volume-high-outline'}
                          size={12}
                          color={playingKey === 'cue' ? onAccentText : cueAccent}
                        />
                        <Text
                          style={[
                            styles.tipListenText,
                            {
                              color: playingKey === 'cue' ? onAccentText : cueAccent,
                            },
                          ]}
                          numberOfLines={1}>
                          {playingKey === 'cue' ? ui.common.stop : cueWord}
                        </Text>
                      </TactilePressable>

                      {onStartFocusedDrill ? (
                        <TactilePressable
                          pressedScale={0.95}
                          onPress={() => {
                            void stopPlayback();
                            onStartFocusedDrill({
                              kind: 'sound',
                              text: cueWord,
                              label: pronunciationCue?.soundLabel || cueWord,
                              cue: cueText,
                            });
                          }}
                          style={[
                            styles.tipListenPill,
                            { backgroundColor: colors.backgroundPaper },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${ui.common.practice} ${cueWord}`}>
                          <Ionicons name="mic-outline" size={11} color={cueAccent} />
                          <Text style={[styles.tipListenText, { color: cueAccent }]}>
                            {ui.common.practice}
                          </Text>
                        </TactilePressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
                {pronunciationCue?.whatWasHeard ? (
                  <Text style={[styles.tipNote, { color: colors.textSecondary }]}>
                    {pronunciationCue.whatWasHeard}
                  </Text>
                ) : null}
                <Text style={[styles.tipNote, { color: colors.text }]}>{cueText}</Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Retry / Back vs Continue Actions */}
      {focusedDrill ? (
        <View style={[styles.drillActionsWrap, { borderTopColor: colors.border }]}>
          <View style={styles.actionsRowCompact}>
            {onExitFocusedDrill ? (
              <TactilePressable
                pressedScale={0.95}
                haptic="selection"
                onPress={() => {
                  void stopPlayback();
                  onExitFocusedDrill();
                }}
                disabled={isCommitting}
                style={[
                  styles.retryBtn,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.border,
                    opacity: isCommitting ? 0.55 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={ui.feedback.backToFullReply}>
                <Ionicons name="arrow-back-outline" size={14} color={colors.text} />
                <Text style={[styles.retryBtnText, { color: colors.text }]}>
                  {ui.common.back}
                </Text>
              </TactilePressable>
            ) : null}

            <TactilePressable
              depth="chunky"
              haptic="light"
              onPress={() => {
                void stopPlayback();
                onExitFocusedDrill?.();
                onRetry();
              }}
              disabled={isCommitting}
              style={[
                styles.continueBtn,
                {
                  backgroundColor: accent,
                  opacity: isCommitting ? 0.72 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={focusedPrimaryLabel}>
              <Ionicons name="refresh-outline" size={15} color={onAccentText} />
              <Text style={[styles.continueBtnText, { color: onAccentText }]} numberOfLines={1}>
                {focusedPrimaryLabel}
              </Text>
            </TactilePressable>
          </View>

          <TactilePressable
            pressedScale={0.96}
            haptic="selection"
            onPress={() => {
              void stopPlayback();
              handleCommit();
            }}
            disabled={isCommitting}
            hitSlop={6}
            style={[styles.drillSecondaryLink, { opacity: isCommitting ? 0.65 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel={focusedSecondaryCommitLabel}>
            {isCommitting ? (
              <ActivityIndicator size="small" color={colors.textSecondary} />
            ) : (
              <>
                <Text
                  style={[styles.drillSecondaryLinkText, { color: colors.textSecondary }]}
                  numberOfLines={1}>
                  {focusedSecondaryCommitLabel}
                </Text>
                <Ionicons name="arrow-forward" size={12} color={colors.textSecondary} />
              </>
            )}
          </TactilePressable>
        </View>
      ) : (
        <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
          <TactilePressable
            pressedScale={0.95}
            haptic="selection"
            onPress={() => {
              void stopPlayback();
              onRetry();
            }}
            disabled={isCommitting}
            style={[
              styles.retryBtn,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
                opacity: isCommitting ? 0.55 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={retryLabel}>
            <Ionicons name="refresh-outline" size={14} color={colors.text} />
            <Text style={[styles.retryBtnText, { color: colors.text }]}>{retryLabel}</Text>
          </TactilePressable>

          <TactilePressable
            depth="chunky"
            haptic="light"
            onPress={() => {
              void stopPlayback();
              handleCommit();
            }}
            disabled={isCommitting}
            style={[
              styles.continueBtn,
              {
                backgroundColor: accent,
                opacity: isCommitting ? 0.72 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={continueLabel}>
            {isCommitting ? (
              <ActivityIndicator size="small" color={onAccentText} />
            ) : (
              <>
                <Text style={[styles.continueBtnText, { color: onAccentText }]} numberOfLines={1}>
                  {continueLabel}
                </Text>
                <Ionicons name="arrow-forward" size={14} color={onAccentText} />
              </>
            )}
          </TactilePressable>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1.5,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  vibeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  vibeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  focusToggleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 3,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  focusTogglePill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  focusToggleText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  compareCard: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 5,
    gap: 5,
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compareUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 5,
    paddingHorizontal: 3,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  compareTargetPreview: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    fontWeight: '600',
  },
  compareModifierGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  modifierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modifierPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  singleReplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  comparePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  comparePillWide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  comparePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bodyScroll: {
    maxHeight: 220,
  },
  bodyContent: {
    gap: 8,
    paddingBottom: 2,
  },
  drillBody: {
    gap: 8,
  },
  drillPromptHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  heardBlock: {
    gap: 2,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.35,
    textTransform: 'uppercase',
  },
  warmFeedbackText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  tipBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 5,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  tipTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tipTitle: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  tipActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  tipListenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  tipListenText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tipNote: {
    fontSize: 12,
    lineHeight: 17,
  },
  grammarDiffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  grammarSpokenPill: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  grammarNaturalPill: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  drillActionsWrap: {
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  actionsRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  drillSecondaryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 3,
  },
  drillSecondaryLinkText: {
    fontSize: 11,
    fontWeight: '600',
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
  continueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  continueBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
