import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { FuriganaText } from '@/components/FuriganaText';
import { DRAWER_ENTERING } from '@/components/Motion';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fallbackSegmentText } from '@/services/penpalPrompt';
import { playAudioUri, speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type {
  FluencyAssessment,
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

export interface VoiceFeedbackCardProps {
  mode: 'echo' | 'response';
  language: LanguageCode;
  showFurigana: boolean;
  heardText?: string;
  heardSegments?: TextSegment[];
  warmFeedback?: string;
  recast?: VoiceFeedbackRecast;
  fluency?: FluencyAssessment;
  pronunciationCue?: SoundSpotlight;
  mouthTip?: string;
  spotlightWord?: string;
  userAudioUri?: string;
  isCommitting?: boolean;
  onRetry: () => void;
  onContinue: () => void;
}

/**
 * Compact review & retry card shown immediately after an echo or spoken reply
 * so the user sees transcription, natural phrasing, and mouth-feel feedback
 * and can retry before moving the conversation forward.
 */
export function VoiceFeedbackCard({
  mode,
  language,
  showFurigana,
  heardText,
  heardSegments,
  warmFeedback,
  recast,
  fluency,
  pronunciationCue,
  mouthTip,
  spotlightWord,
  userAudioUri,
  isCommitting = false,
  onRetry,
  onContinue,
}: VoiceFeedbackCardProps) {
  const { colors, isDark } = useTheme();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';

  const [playingKey, setPlayingKey] = useState<'none' | 'user' | 'recast' | 'cue'>('none');

  useEffect(() => {
    setPlayingKey('none');
  }, [heardText, userAudioUri, mode]);

  const handlePlayUser = async () => {
    if (!userAudioUri) return;
    if (playingKey === 'user') {
      await stopAllAudioPlayback();
      setPlayingKey('none');
      return;
    }
    setPlayingKey('user');
    try {
      await playAudioUri(userAudioUri, {
        onFinish: () => setPlayingKey((prev) => (prev === 'user' ? 'none' : prev)),
      });
    } catch {
      setPlayingKey('none');
    }
  };

  const handleSpeak = async (key: 'recast' | 'cue', text: string, rate: number) => {
    if (playingKey === key) {
      await stopAllAudioPlayback();
      setPlayingKey('none');
      return;
    }
    setPlayingKey(key);
    try {
      await speakWithDeviceVoice(text, language, {
        rate,
        onFinish: () => setPlayingKey((prev) => (prev === key ? 'none' : prev)),
      });
    } catch {
      setPlayingKey('none');
    }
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

  const badgeLabel =
    mode === 'echo'
      ? 'Step 1 of 2 · Echo feedback'
      : 'Feedback on your reply';

  const retryLabel = mode === 'echo' ? 'Retry echo' : 'Retry';
  const continueLabel =
    mode === 'echo'
      ? 'Continue to reply'
      : `Send to ${penpal.name}`;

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
        <View style={styles.headerLeft}>
          <View style={[styles.badge, { backgroundColor: softAccentBg }]}>
            <Ionicons
              name={mode === 'echo' ? 'repeat-outline' : 'sparkles-outline'}
              size={12}
              color={accent}
            />
            <Text style={[styles.badgeText, { color: accent }]} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>

          {fluency?.vibeLabel ? (
            <View style={[styles.vibeBadge, { backgroundColor: colors.sageSoft }]}>
              <Text style={[styles.vibeText, { color: colors.sage }]} numberOfLines={1}>
                {fluency.vibeLabel}
              </Text>
            </View>
          ) : null}
        </View>

        {userAudioUri ? (
          <Pressable
            onPress={() => void handlePlayUser()}
            disabled={isCommitting}
            style={[
              styles.miniPill,
              {
                backgroundColor:
                  playingKey === 'user' ? accent : colors.backgroundElement,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Replay your recording">
            <Ionicons
              name={playingKey === 'user' ? 'stop' : 'play'}
              size={11}
              color={playingKey === 'user' ? onAccentText : colors.textSecondary}
            />
            <Text
              style={[
                styles.miniPillText,
                {
                  color: playingKey === 'user' ? onAccentText : colors.textSecondary,
                },
              ]}>
              {playingKey === 'user' ? 'Stop' : 'Replay'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Scrollable compact feedback body */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled>
        {displaySegments ? (
          <View style={styles.heardBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              {mode === 'echo' ? 'Heard your echo' : 'Heard you say'}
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
                  More natural phrasing
                </Text>
              </View>
              <Pressable
                onPress={() => void handleSpeak('recast', effectiveRecast.text, 0.88)}
                style={[
                  styles.tipListenPill,
                  {
                    backgroundColor:
                      playingKey === 'recast' ? colors.sage : colors.backgroundPaper,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Hear natural phrasing">
                <Ionicons
                  name={playingKey === 'recast' ? 'stop' : 'volume-high-outline'}
                  size={12}
                  color={playingKey === 'recast' ? '#FFFFFF' : colors.sage}
                />
                <Text
                  style={[
                    styles.tipListenText,
                    { color: playingKey === 'recast' ? '#FFFFFF' : colors.sage },
                  ]}>
                  {playingKey === 'recast' ? 'Stop' : 'Hear it'}
                </Text>
              </Pressable>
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

        {cueText ? (
          <View
            style={[
              styles.tipBox,
              {
                backgroundColor: isDark ? '#25202B' : '#F3EFF7',
                borderColor: isDark ? '#3C3347' : '#DDD3E8',
              },
            ]}>
            <View style={styles.tipHeader}>
              <View style={styles.tipTitleRow}>
                <Ionicons
                  name="ear-outline"
                  size={12}
                  color={isDark ? '#C3B1DC' : '#6B5785'}
                />
                <Text
                  style={[styles.tipTitle, { color: isDark ? '#C3B1DC' : '#6B5785' }]}
                  numberOfLines={1}>
                  {pronunciationCue?.soundLabel
                    ? `Sound & mouth feel · ${pronunciationCue.soundLabel}`
                    : 'Sound & mouth feel'}
                </Text>
              </View>

              {cueWord ? (
                <Pressable
                  onPress={() => void handleSpeak('cue', cueWord, 0.8)}
                  style={[
                    styles.tipListenPill,
                    {
                      backgroundColor:
                        playingKey === 'cue'
                          ? isDark
                            ? '#C3B1DC'
                            : '#6B5785'
                          : colors.backgroundPaper,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Hear ${cueWord}`}>
                  <Ionicons
                    name={playingKey === 'cue' ? 'stop' : 'volume-high-outline'}
                    size={12}
                    color={
                      playingKey === 'cue'
                        ? isDark
                          ? '#161412'
                          : '#FFFFFF'
                        : isDark
                          ? '#C3B1DC'
                          : '#6B5785'
                    }
                  />
                  <Text
                    style={[
                      styles.tipListenText,
                      {
                        color:
                          playingKey === 'cue'
                            ? isDark
                              ? '#161412'
                              : '#FFFFFF'
                            : isDark
                              ? '#C3B1DC'
                              : '#6B5785',
                      },
                    ]}
                    numberOfLines={1}>
                    {playingKey === 'cue' ? 'Stop' : cueWord}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={[styles.tipNote, { color: colors.text }]}>{cueText}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Retry vs Continue Actions */}
      <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
        <Pressable
          onPress={() => {
            void stopAllAudioPlayback();
            setPlayingKey('none');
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
        </Pressable>

        <Pressable
          onPress={() => {
            void stopAllAudioPlayback();
            setPlayingKey('none');
            onContinue();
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
        </Pressable>
      </View>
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
  miniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  miniPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bodyScroll: {
    maxHeight: 220,
  },
  bodyContent: {
    gap: 8,
    paddingBottom: 2,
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
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: 8,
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
