import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { PENPALS } from '@/constants/penpals';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { playAudioUri, speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { KeyPhrase, LanguageCode, TextSegment, TurnMessage } from '@/types/penpal';

interface TurnCardProps {
  message: TurnMessage;
  language: LanguageCode;
  showFurigana: boolean;
  showMeaningByDefault: boolean;
  showPronunciationTips?: boolean;
  isPhraseSaved: (text: string) => boolean;
  onToggleSavePhrase: (phrase: {
    text: string;
    segments: TextSegment[];
    meaning: string;
    note?: string;
    source: 'recast' | 'penpal' | 'spoken';
  }) => void;
}

function formatDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) return '';
  const totalSec = Math.max(1, Math.round(durationMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function TurnCard({
  message,
  language,
  showFurigana,
  showMeaningByDefault,
  showPronunciationTips = true,
  isPhraseSaved,
  onToggleSavePhrase,
}: TurnCardProps) {
  const { colors, isDark } = useTheme();
  const penpal = PENPALS[language];
  const [meaningVisible, setMeaningVisible] = useState(showMeaningByDefault);
  const [playingMode, setPlayingMode] = useState<'none' | 'normal' | 'slow'>('none');
  const [pronunciationExpanded, setPronunciationExpanded] = useState(false);
  const [playingCueWord, setPlayingCueWord] = useState(false);

  useEffect(() => {
    setMeaningVisible(showMeaningByDefault);
  }, [showMeaningByDefault]);

  useEffect(() => {
    setPronunciationExpanded(false);
    setPlayingCueWord(false);
  }, [message.id]);

  const handlePlayMessage = async (slow = false) => {
    const requestedMode = slow ? 'slow' : 'normal';
    if (playingMode === requestedMode) {
      await stopAllAudioPlayback();
      setPlayingMode('none');
      return;
    }

    setPlayingMode(requestedMode);
    const finish = () => setPlayingMode('none');

    try {
      if (message.audioUri) {
        await playAudioUri(message.audioUri, {
          rate: slow ? 0.78 : 1.0,
          onFinish: finish,
        });
      } else {
        await speakWithDeviceVoice(message.text, language, {
          rate: slow ? 0.72 : 0.94,
          onFinish: finish,
        });
      }
    } catch {
      await speakWithDeviceVoice(message.text, language, {
        rate: slow ? 0.72 : 0.94,
        onFinish: finish,
      }).catch(finish);
    }
  };

  if (message.role === 'user') {
    const recastSaved = message.recast ? isPhraseSaved(message.recast.text) : false;
    const pronunciationCue =
      showPronunciationTips && message.inputMode === 'voice'
        ? message.pronunciationCue
        : undefined;
    const cueBg = isDark ? '#25202B' : '#F3EFF7';
    const cueBorder = isDark ? '#3C3347' : '#DDD3E8';
    const cueAccent = isDark ? '#C3B1DC' : '#6B5785';
    const cuePillBg = isDark ? '#322B3B' : '#E7DFF1';

    const handleSpeakCueWord = async (targetWord: string) => {
      if (playingCueWord) {
        await stopAllAudioPlayback();
        setPlayingCueWord(false);
        return;
      }
      setPlayingCueWord(true);
      try {
        await speakWithDeviceVoice(targetWord, language, {
          rate: 0.8,
          onFinish: () => setPlayingCueWord(false),
        });
      } catch {
        setPlayingCueWord(false);
      }
    };

    return (
      <View style={styles.userWrapper}>
        <View
          style={[
            styles.userCard,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
            },
          ]}>
          <View style={styles.cardHeader}>
            <View style={styles.roleBadgeRow}>
              <Ionicons
                name={message.inputMode === 'text' ? 'create-outline' : 'mic-outline'}
                size={14}
                color={colors.textSecondary}
              />
              <Text style={[styles.roleLabel, { color: colors.textSecondary }]}>
                You said
                {message.durationMs ? ` · ${formatDuration(message.durationMs)}` : ''}
              </Text>
            </View>

            {message.audioUri ? (
              <Pressable
                onPress={() => handlePlayMessage(false)}
                style={[
                  styles.smallPillButton,
                  {
                    backgroundColor:
                      playingMode !== 'none'
                        ? isDark
                          ? penpal.accentSoftDark
                          : penpal.accentSoft
                        : colors.backgroundElement,
                  },
                ]}>
                <Ionicons
                  name={playingMode !== 'none' ? 'stop' : 'play'}
                  size={12}
                  color={playingMode !== 'none' ? penpal.accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.smallPillLabel,
                    { color: playingMode !== 'none' ? penpal.accent : colors.textSecondary },
                  ]}>
                  {playingMode !== 'none' ? 'Stop' : 'Replay'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <FuriganaText
            segments={message.segments}
            language={language}
            showFurigana={showFurigana}
            fontSize={16}
            accentColor={penpal.accent}
          />

          {message.mixedLanguageBridges && message.mixedLanguageBridges.length > 0 ? (
            <View style={styles.bridgesRow}>
              {message.mixedLanguageBridges.map((bridge, idx) => (
                <Pressable
                  key={`${bridge.english}-${idx}`}
                  onPress={() => speakWithDeviceVoice(bridge.target, language, { rate: 0.85 })}
                  style={[
                    styles.bridgePill,
                    {
                      backgroundColor: colors.amberSoft,
                      borderColor: `${colors.amber}35`,
                    },
                  ]}>
                  <Text style={[styles.bridgeEnglish, { color: colors.amber }]}>
                    {bridge.english}
                  </Text>
                  <Ionicons name="arrow-forward" size={11} color={colors.amber} />
                  <Text style={[styles.bridgeTarget, { color: colors.text }]}>
                    {bridge.target}
                  </Text>
                  <Ionicons name="volume-medium-outline" size={13} color={colors.amber} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {message.recast ? (
            <View
              style={[
                styles.recastBox,
                {
                  backgroundColor: colors.sageSoft,
                  borderColor: `${colors.sage}30`,
                },
              ]}>
              <View style={styles.recastHeader}>
                <View style={styles.roleBadgeRow}>
                  <Ionicons name="sparkles-outline" size={14} color={colors.sage} />
                  <Text style={[styles.recastLabel, { color: colors.sage }]}>
                    Naturally
                  </Text>
                </View>

                <View style={styles.recastActions}>
                  <Pressable
                    onPress={() =>
                      speakWithDeviceVoice(message.recast!.text, language, { rate: 0.88 })
                    }
                    style={styles.iconActionBtn}
                    accessibilityLabel="Hear natural version">
                    <Ionicons name="volume-high-outline" size={16} color={colors.sage} />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      onToggleSavePhrase({
                        text: message.recast!.text,
                        segments: message.recast!.segments,
                        meaning: message.recast!.meaning || message.meaning || '',
                        note: message.recast!.note,
                        source: 'recast',
                      })
                    }
                    style={styles.iconActionBtn}
                    accessibilityLabel={recastSaved ? 'Remove saved phrase' : 'Save phrase'}>
                    <Ionicons
                      name={recastSaved ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={colors.sage}
                    />
                  </Pressable>
                </View>
              </View>

              <FuriganaText
                segments={message.recast.segments}
                language={language}
                showFurigana={showFurigana}
                fontSize={16}
                accentColor={colors.sage}
              />

              {message.recast.note ? (
                <Text style={[styles.recastNote, { color: colors.textSecondary }]}>
                  {message.recast.note}
                </Text>
              ) : null}
            </View>
          ) : null}

          {pronunciationCue ? (
            pronunciationExpanded ? (
              <View
                style={[
                  styles.pronunciationCard,
                  {
                    backgroundColor: cueBg,
                    borderColor: cueBorder,
                  },
                ]}>
                <Pressable
                  onPress={() => setPronunciationExpanded(false)}
                  style={styles.pronunciationHeader}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: true }}
                  accessibilityLabel="Collapse sound and mouth feel cue">
                  <View style={styles.pronunciationHeaderLeft}>
                    <Ionicons name="ear-outline" size={14} color={cueAccent} />
                    <Text
                      style={[styles.pronunciationTitle, { color: cueAccent }]}
                      numberOfLines={1}>
                      Sound & mouth feel · {pronunciationCue.soundLabel}
                    </Text>
                  </View>
                  <Ionicons name="chevron-up" size={15} color={cueAccent} />
                </Pressable>

                <View style={styles.pronunciationWordRow}>
                  <Text style={[styles.pronunciationWord, { color: colors.text }]}>
                    {pronunciationCue.targetWord}
                  </Text>
                  <Pressable
                    onPress={() => void handleSpeakCueWord(pronunciationCue.targetWord)}
                    style={[
                      styles.pronunciationHearBtn,
                      {
                        backgroundColor: playingCueWord ? cueAccent : cuePillBg,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Hear ${pronunciationCue.targetWord} slowly`}>
                    <Ionicons
                      name={playingCueWord ? 'stop' : 'volume-high-outline'}
                      size={13}
                      color={playingCueWord ? '#FFFFFF' : cueAccent}
                    />
                    <Text
                      style={[
                        styles.pronunciationHearText,
                        { color: playingCueWord ? '#FFFFFF' : cueAccent },
                      ]}>
                      {playingCueWord ? 'Stop' : 'Hear 0.8×'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={[styles.pronunciationObserved, { color: colors.textSecondary }]}>
                  {pronunciationCue.whatWasHeard}
                </Text>

                <View
                  style={[
                    styles.mouthFeelBox,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: cueBorder,
                    },
                  ]}>
                  <Text style={[styles.mouthFeelLabel, { color: cueAccent }]}>
                    Try feeling
                  </Text>
                  <Text style={[styles.mouthFeelText, { color: colors.text }]}>
                    {pronunciationCue.mouthFeelCue}
                  </Text>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => setPronunciationExpanded(true)}
                style={[
                  styles.pronunciationCollapsedPill,
                  {
                    backgroundColor: cueBg,
                    borderColor: cueBorder,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ expanded: false }}
                accessibilityLabel={`Expand sound and mouth feel cue for ${pronunciationCue.soundLabel}`}>
                <Ionicons name="ear-outline" size={13} color={cueAccent} />
                <Text
                  style={[styles.pronunciationPillLabel, { color: cueAccent }]}
                  numberOfLines={1}>
                  Sound & mouth feel · {pronunciationCue.soundLabel}
                </Text>
                <Ionicons name="chevron-down" size={13} color={cueAccent} />
              </Pressable>
            )
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.penpalWrapper}>
      <View
        style={[
          styles.penpalCard,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
            borderLeftColor: penpal.accent,
          },
        ]}>
        <View style={styles.cardHeader}>
          <View style={styles.penpalIdentity}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft },
              ]}>
              <Text style={[styles.avatarText, { color: penpal.accent }]}>{penpal.monogram}</Text>
            </View>
            <View style={styles.penpalIdentityText}>
              <Text style={[styles.penpalName, { color: colors.text }]} numberOfLines={1}>
                {penpal.name}
              </Text>
              <Text style={[styles.penpalCity, { color: colors.textMuted }]} numberOfLines={1}>
                {penpal.city} · tap words
              </Text>
            </View>
          </View>

          <View style={styles.audioControls}>
            <Pressable
              onPress={() => handlePlayMessage(false)}
              style={[
                styles.smallPillButton,
                {
                  backgroundColor:
                    playingMode === 'normal'
                      ? penpal.accent
                      : isDark
                        ? penpal.accentSoftDark
                        : penpal.accentSoft,
                },
              ]}>
              <Ionicons
                name={playingMode === 'normal' ? 'stop' : 'volume-high'}
                size={13}
                color={playingMode === 'normal' ? '#FFFFFF' : penpal.accent}
              />
              <Text
                style={[
                  styles.smallPillLabel,
                  { color: playingMode === 'normal' ? '#FFFFFF' : penpal.accent },
                ]}>
                {playingMode === 'normal' ? 'Stop' : 'Listen'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handlePlayMessage(true)}
              style={[
                styles.smallPillButton,
                {
                  backgroundColor:
                    playingMode === 'slow' ? penpal.accent : colors.backgroundElement,
                },
              ]}>
              <Text
                style={[
                  styles.smallPillLabel,
                  { color: playingMode === 'slow' ? '#FFFFFF' : colors.textSecondary },
                ]}>
                0.75×
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.penpalBody}>
          <FuriganaText
            segments={message.segments}
            language={language}
            showFurigana={showFurigana}
            fontSize={18}
            accentColor={penpal.accent}
          />
        </View>

        {message.meaning ? (
          <View style={styles.meaningSection}>
            <Pressable
              onPress={() => setMeaningVisible((v) => !v)}
              style={styles.meaningToggle}
              hitSlop={6}>
              <Ionicons
                name={meaningVisible ? 'eye-off-outline' : 'eye-outline'}
                size={14}
                color={colors.textMuted}
              />
              <Text style={[styles.meaningToggleText, { color: colors.textMuted }]}>
                {meaningVisible ? 'Hide meaning' : 'Peek meaning'}
              </Text>
            </Pressable>
            {meaningVisible ? (
              <Text style={[styles.meaningText, { color: colors.textSecondary }]}>
                {message.meaning}
              </Text>
            ) : null}
          </View>
        ) : null}

        {message.keyPhrases && message.keyPhrases.length > 0 ? (
          <View style={[styles.keyPhrasesSection, { borderTopColor: colors.border }]}>
            <Text style={[styles.keyPhrasesHeading, { color: colors.textMuted }]}>
              Keep a phrase
            </Text>
            <View style={styles.keyPhrasesList}>
              {message.keyPhrases.map((phrase: KeyPhrase, idx: number) => {
                const saved = isPhraseSaved(phrase.text);
                return (
                  <View
                    key={`${phrase.text}-${idx}`}
                    style={[
                      styles.phraseChip,
                      {
                        backgroundColor: colors.backgroundElement,
                        borderColor: saved ? `${penpal.accent}55` : 'transparent',
                      },
                    ]}>
                    <Pressable
                      onPress={() => speakWithDeviceVoice(phrase.text, language, { rate: 0.85 })}
                      style={styles.phraseChipBody}>
                      <Text style={[styles.phraseChipText, { color: colors.text }]}>
                        {phrase.text}
                      </Text>
                      <Text style={[styles.phraseChipMeaning, { color: colors.textSecondary }]}>
                        {phrase.meaning}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        onToggleSavePhrase({
                          text: phrase.text,
                          segments: phrase.segments,
                          meaning: phrase.meaning,
                          source: 'penpal',
                        })
                      }
                      hitSlop={8}
                      style={styles.phraseSaveBtn}
                      accessibilityLabel={saved ? 'Remove from journal' : 'Save to journal'}>
                      <Ionicons
                        name={saved ? 'bookmark' : 'bookmark-outline'}
                        size={16}
                        color={saved ? penpal.accent : colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  userWrapper: {
    paddingLeft: Spacing.lg,
    marginBottom: Spacing.md,
  },
  userCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  penpalWrapper: {
    paddingRight: Spacing.sm,
    marginBottom: Spacing.md,
  },
  penpalCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  roleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  roleLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  penpalIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  penpalIdentityText: {
    flex: 1,
    minWidth: 0,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  penpalName: {
    fontSize: 14,
    fontWeight: '700',
  },
  penpalCity: {
    fontSize: 11,
  },
  audioControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallPillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  smallPillLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  penpalBody: {
    paddingTop: 2,
  },
  bridgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  bridgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  bridgeEnglish: {
    fontSize: 12,
    fontWeight: '600',
  },
  bridgeTarget: {
    fontSize: 13,
    fontWeight: '600',
  },
  recastBox: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 6,
  },
  recastHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  recastNote: {
    fontSize: 12,
    lineHeight: 17,
  },
  pronunciationCollapsedPill: {
    marginTop: 2,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  pronunciationPillLabel: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  pronunciationCard: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 8,
  },
  pronunciationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pronunciationHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pronunciationTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.15,
    flexShrink: 1,
  },
  pronunciationWordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pronunciationWord: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  pronunciationHearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  pronunciationHearText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pronunciationObserved: {
    fontSize: 13,
    lineHeight: 19,
  },
  mouthFeelBox: {
    borderRadius: Radius.sm + 2,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  mouthFeelLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  mouthFeelText: {
    fontSize: 13,
    lineHeight: 19,
  },
  meaningSection: {
    marginTop: 2,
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
  keyPhrasesSection: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  keyPhrasesHeading: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  keyPhrasesList: {
    gap: 6,
  },
  phraseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  phraseChipBody: {
    flex: 1,
    gap: 2,
  },
  phraseChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  phraseChipMeaning: {
    fontSize: 12,
  },
  phraseSaveBtn: {
    padding: 4,
  },
});
